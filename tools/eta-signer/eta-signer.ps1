# HAMMER LINE: the e-invoice signing service.
#
# It signs the invoices with the companies' USB tokens (ePass2003), on the computer the
# tokens are plugged into, for the system to send them to the tax portal signed (1.0).
# It listens on this computer only (http://localhost:4590): the system sends it the
# document's text, it answers with the signature (CAdES-BES, as the portal asks).
#
#   eta-signer.ps1 -Setup   picks each company's certificate on its token, and saves its PIN
#   eta-signer.ps1 -List    shows the certificates Windows sees
#   eta-signer.ps1          runs the service (start.bat starts it)
#
# The token's PIN: saved by -Setup, encrypted for this Windows user on this computer
# (DPAPI: another user or computer cannot read it), and given to the token so it signs
# without asking. A PIN the token refuses is not tried again until -Setup runs, for the
# token locks after a few wrong tries. Without a saved PIN, Windows asks for it (its
# window) the first time a token signs.
param(
  [switch]$Setup,
  [switch]$List,
  [string]$Config = (Join-Path $PSScriptRoot 'signer.json')
)
$ErrorActionPreference = 'Stop'
try { Add-Type -AssemblyName System.Security } catch { }
try { Add-Type -AssemblyName System.Core } catch { }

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

function Find-Certificate([string]$thumbprint) {
  Get-SigningCertificates | Where-Object { $_.Thumbprint -eq $thumbprint } | Select-Object -First 1
}

# the PIN as text, only for the moment it is handed to the token
function Plain([Security.SecureString]$secure) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

# Opens the certificate's key on its token with the PIN, so the signing that follows in
# this process does not ask for it. The token's driver is either a CSP (CryptoAPI) or a
# smart card key storage provider (CNG). Throws when the token refuses the PIN.
function Open-Key([System.Security.Cryptography.X509Certificates.X509Certificate2]$cert, [Security.SecureString]$pin) {
  $capi = $null
  try { $capi = $cert.PrivateKey } catch { }
  if ($capi -is [System.Security.Cryptography.RSACryptoServiceProvider]) {
    $info = $capi.CspKeyContainerInfo
    $p = [System.Security.Cryptography.CspParameters]::new($info.ProviderType, $info.ProviderName, $info.KeyContainerName)
    $p.KeyNumber = [int]$info.KeyNumber
    $p.Flags = [System.Security.Cryptography.CspProviderFlags]::UseExistingKey
    $p.KeyPassword = $pin
    # the PIN is given to the token here: a wrong one throws
    return [System.Security.Cryptography.RSACryptoServiceProvider]::new($p)
  }
  $cng = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
  if ($cng -is [System.Security.Cryptography.RSACng]) {
    $bytes = [System.Text.Encoding]::Unicode.GetBytes((Plain $pin) + [char]0)
    try {
      $cng.Key.SetProperty([System.Security.Cryptography.CngProperty]::new('SmartCardPin', $bytes, [System.Security.Cryptography.CngPropertyOptions]::None))
    } finally { [array]::Clear($bytes, 0, $bytes.Length) }
    return $cng
  }
  throw 'The key of this certificate is of a kind this service does not know (neither CSP nor CNG).'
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

# NTE_SILENT_CONTEXT: the token wants its PIN and may not ask (no PIN given to it)
$SilentRefused = 0x80090022 -as [int]

# CAdES-BES, detached, over the document's text (UTF-8). Silent: the PIN was given to
# the token, so Windows must not ask; when the token wants it all the same, Windows asks.
function Sign-Text([string]$text, [System.Security.Cryptography.X509Certificates.X509Certificate2]$cert, [bool]$silent, [bool]$askIfNeeded = $true) {
  $data = [System.Text.Encoding]::UTF8.GetBytes($text)
  $content = [System.Security.Cryptography.Pkcs.ContentInfo]::new([System.Security.Cryptography.Oid]::new('1.2.840.113549.1.7.5'), $data)
  $cms = [System.Security.Cryptography.Pkcs.SignedCms]::new($content, $true)
  $signer = [System.Security.Cryptography.Pkcs.CmsSigner]::new([System.Security.Cryptography.Pkcs.SubjectIdentifierType]::IssuerAndSerialNumber, $cert)
  $signer.DigestAlgorithm = [System.Security.Cryptography.Oid]::new('2.16.840.1.101.3.4.2.1')
  [void]$signer.SignedAttributes.Add([System.Security.Cryptography.Pkcs.Pkcs9SigningTime]::new([DateTime]::UtcNow))
  [void]$signer.SignedAttributes.Add([System.Security.Cryptography.AsnEncodedData]::new('1.2.840.113549.1.9.16.2.47', (SigningCertificateV2 $cert)))
  try { $cms.ComputeSignature($signer, $silent) }
  catch {
    $e = $_.Exception
    while ($e.InnerException -and $e.HResult -ne $SilentRefused) { $e = $e.InnerException }
    if (-not $silent -or $e.HResult -ne $SilentRefused) { throw }
    if (-not $askIfNeeded) { throw 'TOKEN_ASKS' }
    Write-Host ("{0:HH:mm:ss} the token asked for its PIN all the same: Windows asks it" -f (Get-Date))
    $cms.ComputeSignature($signer, $false)
  }
  [Convert]::ToBase64String($cms.Encode())
}

if ($List) { Show-Certificates; exit 0 }

if ($Setup) {
  $certs = @(Get-SigningCertificates)
  if (-not $certs.Count) { Show-Certificates; exit 1 }
  Show-Certificates
  $companies = [ordered]@{}
  $pins = [ordered]@{}
  while ($true) {
    $tax = Read-Host 'Company tax number (9 digits), or Enter to finish'
    if (-not $tax) { break }
    if ($tax -notmatch '^\d{9}$') { Write-Host 'The tax number is 9 digits.'; continue }
    $n = Read-Host 'The number of its certificate from the list above'
    if ($n -notmatch '^\d+$' -or [int]$n -lt 1 -or [int]$n -gt $certs.Count) { Write-Host 'Not in the list.'; continue }
    $cert = $certs[[int]$n - 1]
    $companies[$tax] = $cert.Thumbprint
    Write-Host ("  {0} -> {1}" -f $tax, $cert.Subject)
    $save = Read-Host 'Save the token PIN so it signs without asking? (Y/N)'
    if ($save -notmatch '^[Yy]') { Write-Host '  Not saved: Windows asks for the PIN the first time it signs.'; continue }
    $pin = Read-Host 'Token PIN (hidden)' -AsSecureString
    if (-not $pin.Length) { Write-Host '  No PIN typed: not saved.'; continue }
    # one try only: the token locks after a few wrong ones
    try {
      $key = Open-Key $cert $pin
      [void](Sign-Text 'HAMMER LINE signing test' $cert $true $false)
      if ($key -is [IDisposable]) { $key.Dispose() }
      $pins[$tax] = ConvertFrom-SecureString $pin
      Write-Host '  Test signature... OK. PIN saved (encrypted for this Windows user).'
    } catch {
      if ($_.Exception.Message -eq 'TOKEN_ASKS') {
        Write-Host '  The PIN was accepted, but this token driver asks for it on every signing all the same.'
        Write-Host '  PIN NOT saved: Windows asks for it the first time each token signs after start.bat.'
        continue
      }
      Write-Host ("  The token refused: {0}" -f $_.Exception.Message)
      Write-Host '  PIN NOT saved. Check it and run setup.bat again (the token locks after a few wrong tries).'
    }
  }
  [ordered]@{ port = 4590; companies = $companies; pins = $pins } | ConvertTo-Json | Set-Content -Encoding UTF8 $Config
  Write-Host "Saved $Config. In apps\api\.env put: ETA_SIGNER_URL=http://localhost:4590"
  exit 0
}

if (-not (Test-Path $Config)) {
  Write-Host "No $Config yet: run eta-signer.ps1 -Setup first."
  exit 1
}
$settings = Get-Content -Raw -Encoding UTF8 $Config | ConvertFrom-Json
$port = if ($settings.port) { [int]$settings.port } else { 4590 }

# per company: its saved PIN, the key opened with it, and a PIN the token refused
$savedPins = @{}
$unreadable = @{}
if ($settings.pins) {
  foreach ($p in $settings.pins.PSObject.Properties) {
    try { $savedPins[$p.Name] = ConvertTo-SecureString $p.Value }
    catch { $unreadable[$p.Name] = $true }
  }
}
$openKeys = @{}
$refused = @{}

function Pin-State([string]$tax) {
  if ($refused[$tax]) { 'refused' } elseif ($unreadable[$tax]) { 'unreadable' } elseif ($savedPins[$tax]) { 'saved' } else { 'ask' }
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
      pin       = Pin-State $p.Name
    }
  }
}

$pinNote = @{
  saved      = 'PIN saved'
  ask        = 'Windows asks for the PIN'
  unreadable = 'saved PIN unreadable for this Windows user: run setup.bat'
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "HAMMER LINE signing service on http://localhost:$port (Ctrl+C to stop)"
foreach ($c in Companies) {
  Write-Host ("  {0}: {1}" -f $c.taxNumber, $(if ($c.found) { "$($c.subject) (until $($c.notAfter)) - $($pinNote[$c.pin])" } else { 'certificate NOT found: is its token plugged in?' }))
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
    $tax = [string]$body.taxNumber
    $thumbprint = $settings.companies.$tax
    if (-not $thumbprint) {
      Send-Json $ctx.Response 400 @{ error = "No certificate is set for ${tax}: run eta-signer.ps1 -Setup" }
      continue
    }
    $cert = Find-Certificate $thumbprint
    if (-not $cert) {
      Send-Json $ctx.Response 400 @{ error = "The certificate of $tax is not found: is its token plugged in?"; code = 'TOKEN_MISSING' }
      continue
    }
    if ($refused[$tax]) {
      Send-Json $ctx.Response 400 @{ error = "The saved PIN of $tax was refused by the token: run setup.bat"; code = 'PIN_REFUSED' }
      continue
    }
    $silent = $false
    if ($savedPins[$tax]) {
      if (-not $openKeys[$tax]) {
        try { $openKeys[$tax] = Open-Key $cert $savedPins[$tax] }
        catch {
          # not again: the token locks after a few wrong tries
          $refused[$tax] = $true
          Write-Host ("{0:HH:mm:ss} {1}: the token refused the saved PIN ({2}). Not tried again: run setup.bat" -f (Get-Date), $tax, $_.Exception.Message)
          Send-Json $ctx.Response 400 @{ error = "The saved PIN of $tax was refused by the token: run setup.bat"; code = 'PIN_REFUSED' }
          continue
        }
      }
      $silent = $true
    }
    try { $signature = Sign-Text ([string]$body.data) $cert $silent }
    catch {
      # the token was pulled out and plugged in again: open its key afresh next time
      $openKeys.Remove($tax)
      throw
    }
    Write-Host ("{0:HH:mm:ss} signed for {1}" -f (Get-Date), $tax)
    Send-Json $ctx.Response 200 @{ signature = $signature }
  } catch {
    Write-Host ("{0:HH:mm:ss} ERROR: {1}" -f (Get-Date), $_.Exception.Message)
    try { Send-Json $ctx.Response 500 @{ error = $_.Exception.Message } } catch { }
  }
}
