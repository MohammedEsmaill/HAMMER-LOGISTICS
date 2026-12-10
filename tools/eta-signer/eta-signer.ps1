# HAMMER LINE: the e-invoice signing service.
#
# It signs the invoices with the companies' USB tokens (ePass2003), on the computer the
# tokens are plugged into, for the system to send them to the tax portal signed (1.0).
# It listens on this computer only (http://localhost:4590): the system sends it the
# document's text, it answers with the signature (CAdES-BES, as the portal asks).
#
#   eta-signer.ps1 -Setup   picks each company's certificate on its token (once)
#   eta-signer.ps1 -List    shows the certificates Windows sees
#   eta-signer.ps1          runs the service (start.bat starts it)
#
# The token's PIN is asked by Windows (its window) the first time a token signs.
param(
  [switch]$Setup,
  [switch]$List,
  [string]$Config = (Join-Path $PSScriptRoot 'signer.json')
)
$ErrorActionPreference = 'Stop'
try { Add-Type -AssemblyName System.Security } catch { }

function Get-SigningCertificates {
  foreach ($location in 'CurrentUser', 'LocalMachine') {
    $store = [System.Security.Cryptography.X509Certificates.X509Store]::new('My', $location)
    try {
      $store.Open('ReadOnly')
      foreach ($c in $store.Certificates) { if ($c.HasPrivateKey) { $c } }
    } catch { } finally { $store.Close() }
  }
}

function Show-Certificates {
  $i = 0
  foreach ($c in Get-SigningCertificates) {
    $i++
    Write-Host ("[{0}] {1}" -f $i, $c.Subject)
    Write-Host ("     issued by: {0}" -f $c.Issuer)
    Write-Host ("     valid until: {0:yyyy-MM-dd}   thumbprint: {1}" -f $c.NotAfter, $c.Thumbprint)
  }
  if ($i -eq 0) { Write-Host 'No certificate with a private key: is the token plugged in, with its driver installed?' }
}

if ($List) { Show-Certificates; exit 0 }

if ($Setup) {
  $certs = @(Get-SigningCertificates)
  if (-not $certs.Count) { Show-Certificates; exit 1 }
  Show-Certificates
  $companies = [ordered]@{}
  while ($true) {
    $tax = Read-Host 'Company tax number (9 digits), or Enter to finish'
    if (-not $tax) { break }
    if ($tax -notmatch '^\d{9}$') { Write-Host 'The tax number is 9 digits.'; continue }
    $n = Read-Host 'The number of its certificate from the list above'
    if ($n -notmatch '^\d+$' -or [int]$n -lt 1 -or [int]$n -gt $certs.Count) { Write-Host 'Not in the list.'; continue }
    $companies[$tax] = $certs[[int]$n - 1].Thumbprint
    Write-Host ("  {0} -> {1}" -f $tax, $certs[[int]$n - 1].Subject)
  }
  [ordered]@{ port = 4590; companies = $companies } | ConvertTo-Json | Set-Content -Encoding UTF8 $Config
  Write-Host "Saved $Config. In apps\api\.env put: ETA_SIGNER_URL=http://localhost:4590"
  exit 0
}

if (-not (Test-Path $Config)) {
  Write-Host "No $Config yet: run eta-signer.ps1 -Setup first."
  exit 1
}
$settings = Get-Content -Raw -Encoding UTF8 $Config | ConvertFrom-Json
$port = if ($settings.port) { [int]$settings.port } else { 4590 }

function Find-Certificate([string]$thumbprint) {
  Get-SigningCertificates | Where-Object { $_.Thumbprint -eq $thumbprint } | Select-Object -First 1
}

# DER: a tag, its length, its bytes
function Der([byte]$tag, [byte[]]$content) {
  $n = $content.Length
  if ($n -lt 128) { $len = [byte[]]@($n) }
  else {
    $bytes = [System.BitConverter]::GetBytes([int]$n)
    [array]::Reverse($bytes)
    $bytes = [byte[]]($bytes | Select-Object -SkipWhile { $_ -eq 0 })
    $len = [byte[]](@([byte](0x80 -bor $bytes.Length)) + $bytes)
  }
  [byte[]](@($tag) + $len + $content)
}

# signingCertificateV2 (ESS): the certificate's SHA-256, as the portal asks
function SigningCertificateV2([System.Security.Cryptography.X509Certificates.X509Certificate2]$cert) {
  $sha256 = [byte[]](0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01)
  $hash = [System.Security.Cryptography.SHA256]::Create().ComputeHash($cert.RawData)
  $essCertIdV2 = Der 0x30 ([byte[]]((Der 0x30 $sha256) + (Der 0x04 $hash)))
  Der 0x30 (Der 0x30 $essCertIdV2)
}

# CAdES-BES, detached, over the document's text (UTF-8)
function Sign-Text([string]$text, [System.Security.Cryptography.X509Certificates.X509Certificate2]$cert) {
  $data = [System.Text.Encoding]::UTF8.GetBytes($text)
  $content = [System.Security.Cryptography.Pkcs.ContentInfo]::new([System.Security.Cryptography.Oid]::new('1.2.840.113549.1.7.5'), $data)
  $cms = [System.Security.Cryptography.Pkcs.SignedCms]::new($content, $true)
  $signer = [System.Security.Cryptography.Pkcs.CmsSigner]::new([System.Security.Cryptography.Pkcs.SubjectIdentifierType]::IssuerAndSerialNumber, $cert)
  $signer.DigestAlgorithm = [System.Security.Cryptography.Oid]::new('2.16.840.1.101.3.4.2.1')
  [void]$signer.SignedAttributes.Add([System.Security.Cryptography.Pkcs.Pkcs9SigningTime]::new([DateTime]::UtcNow))
  [void]$signer.SignedAttributes.Add([System.Security.Cryptography.AsnEncodedData]::new('1.2.840.113549.1.9.16.2.47', (SigningCertificateV2 $cert)))
  # not silent: Windows asks for the token's PIN the first time
  $cms.ComputeSignature($signer, $false)
  [Convert]::ToBase64String($cms.Encode())
}

function Send-Json($response, [int]$status, $body) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 5 -Compress))
  $response.StatusCode = $status
  $response.ContentType = 'application/json; charset=utf-8'
  $response.OutputStream.Write($bytes, 0, $bytes.Length)
  $response.Close()
}

function Companies {
  foreach ($p in $settings.companies.PSObject.Properties) {
    $cert = Find-Certificate $p.Value
    [ordered]@{
      taxNumber = $p.Name
      found     = [bool]$cert
      subject   = if ($cert) { $cert.Subject } else { $null }
      notAfter  = if ($cert) { $cert.NotAfter.ToString('yyyy-MM-dd') } else { $null }
    }
  }
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "HAMMER LINE signing service on http://localhost:$port (Ctrl+C to stop)"
foreach ($c in Companies) {
  Write-Host ("  {0}: {1}" -f $c.taxNumber, $(if ($c.found) { "$($c.subject) (until $($c.notAfter))" } else { 'certificate NOT found: is its token plugged in?' }))
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request
  try {
    if ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/health') {
      Send-Json $ctx.Response 200 @{ ok = $true; companies = @(Companies) }
      continue
    }
    if ($req.HttpMethod -ne 'POST' -or $req.Url.AbsolutePath -ne '/sign') {
      Send-Json $ctx.Response 404 @{ error = 'not found' }
      continue
    }
    $reader = [System.IO.StreamReader]::new($req.InputStream, [System.Text.Encoding]::UTF8)
    $body = $reader.ReadToEnd() | ConvertFrom-Json
    $thumbprint = $settings.companies.($body.taxNumber)
    if (-not $thumbprint) {
      Send-Json $ctx.Response 400 @{ error = "No certificate is set for $($body.taxNumber): run eta-signer.ps1 -Setup" }
      continue
    }
    $cert = Find-Certificate $thumbprint
    if (-not $cert) {
      Send-Json $ctx.Response 400 @{ error = "The certificate of $($body.taxNumber) is not found: is its token plugged in?" }
      continue
    }
    $signature = Sign-Text ([string]$body.data) $cert
    Write-Host ("{0:HH:mm:ss} signed for {1}" -f (Get-Date), $body.taxNumber)
    Send-Json $ctx.Response 200 @{ signature = $signature }
  } catch {
    Write-Host ("{0:HH:mm:ss} ERROR: {1}" -f (Get-Date), $_.Exception.Message)
    try { Send-Json $ctx.Response 500 @{ error = $_.Exception.Message } } catch { }
  }
}
