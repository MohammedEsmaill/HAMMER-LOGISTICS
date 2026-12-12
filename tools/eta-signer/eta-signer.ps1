# HAMMER LINE: the e-invoice signing program.
#
# It signs the invoices with the companies' USB tokens (ePass2003) on the computer the
# token is plugged into, for the system to send them to the tax portal signed (1.0).
# It listens on this computer only (http://localhost:4590) and answers:
#   - the system's page in this computer's browser (its address set at -Install): the
#     page gets the documents' text from the server, this program signs it, the page
#     sends the signatures back. Each user signs with the token on his own computer.
#   - the system's server, when it runs on this same computer (ETA_SIGNER_URL).
# Pages of any other address are refused.
#
#   eta-signer.ps1 -Install -Origin https://...   installs it for this Windows user: it
#                  starts by itself at sign-in, and the system's address is allowed
#   eta-signer.ps1 -Setup   ties a company's tax number to a certificate by hand, and saves its PIN
#   eta-signer.ps1 -List    shows the certificates Windows sees, with the tax number read in each
#   eta-signer.ps1          runs it
#
# Any token plugged in is used: the company's tax number is read from its certificate
# (or tied by hand with -Setup when the certificate does not carry it).
# The token's PIN: asked once in a small window (or at -Setup), kept encrypted for this
# Windows user on this computer (DPAPI: another user or computer cannot read it), and
# given to the token so it signs without asking. A saved PIN the token refuses is
# forgotten at once, never tried again, for the token locks after a few wrong tries.
param(
  [switch]$Setup,
  [switch]$List,
  [switch]$Install,
  [string]$Origin,
  [string]$Config = (Join-Path $PSScriptRoot 'signer.json')
)
$ErrorActionPreference = 'Stop'
try { Add-Type -AssemblyName System.Security } catch { }
try { Add-Type -AssemblyName System.Core } catch { }
$Version = '2'
$LogFile = Join-Path (Split-Path $Config) 'signer.log'

function Log([string]$text) {
  $line = '{0:yyyy-MM-dd HH:mm:ss} {1}' -f (Get-Date), $text
  Write-Host $line
  try { Add-Content -Path $LogFile -Value $line -Encoding UTF8 } catch { }
}

# ---- the settings: the companies tied by hand, the saved PINs, the allowed addresses ----

function Read-Settings {
  $s = if (Test-Path $Config) { Get-Content -Raw -Encoding UTF8 $Config | ConvertFrom-Json } else { $null }
  $companies = [ordered]@{}
  $pins = [ordered]@{}
  if ($s -and $s.companies) { foreach ($p in $s.companies.PSObject.Properties) { $companies[$p.Name] = [string]$p.Value } }
  if ($s -and $s.pins) { foreach ($p in $s.pins.PSObject.Properties) { $pins[$p.Name] = [string]$p.Value } }
  [ordered]@{
    port      = if ($s -and $s.port) { [int]$s.port } else { 4590 }
    # 32: the token's driver works in 32-bit programs only (set by itself when it finds so)
    bits      = if ($s -and $s.bits) { [int]$s.bits } else { 64 }
    origins   = @(if ($s -and $s.origins) { $s.origins | ForEach-Object { [string]$_ } })
    companies = $companies
    pins      = $pins
  }
}

function Save-Settings($s) {
  $dir = Split-Path $Config
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
  [ordered]@{ port = $s.port; bits = $s.bits; origins = @($s.origins); companies = $s.companies; pins = $s.pins } |
    ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $Config
}

# ---- the certificates on the tokens ----

function Get-SigningCertificates {
  foreach ($location in 'CurrentUser', 'LocalMachine') {
    $store = [System.Security.Cryptography.X509Certificates.X509Store]::new('My', $location)
    try {
      $store.Open('ReadOnly')
      foreach ($c in $store.Certificates) { if ($c.HasPrivateKey) { $c } }
    } catch { } finally { $store.Close() }
  }
}

# The company's tax number in its certificate: a 9-digit number in its subject
# (organizationIdentifier, serial number, ...), or null.
function Tax-Of([System.Security.Cryptography.X509Certificates.X509Certificate2]$cert) {
  $m = [regex]::Match($cert.Subject, '(?<!\d)(\d{9})(?!\d)')
  if ($m.Success) { $m.Groups[1].Value } else { $null }
}

function Show-Certificates {
  $i = 0
  foreach ($c in Get-SigningCertificates) {
    $i++
    $tax = Tax-Of $c
    Write-Host ("[{0}] {1}" -f $i, $c.Subject)
    Write-Host ("     issued by: {0}" -f $c.Issuer)
    Write-Host ("     valid until: {0:yyyy-MM-dd}   tax number read: {1}" -f $c.NotAfter, $(if ($tax) { $tax } else { 'none (tie it with setup)' }))
  }
  if ($i -eq 0) { Write-Host 'No certificate with a private key: is the token plugged in, with its driver installed?' }
}

# The certificate a company signs with: tied by hand, else the valid one carrying its tax number.
function Find-Certificate([string]$tax) {
  $all = @(Get-SigningCertificates)
  $thumbprint = $settings.companies[$tax]
  if ($thumbprint) { return $all | Where-Object { $_.Thumbprint -eq $thumbprint } | Select-Object -First 1 }
  $all | Where-Object { (Tax-Of $_) -eq $tax -and $_.NotAfter -gt (Get-Date) } |
    Sort-Object NotAfter -Descending | Select-Object -First 1
}

# Every company this computer can sign for now: tied by hand, or read from a plugged token.
function Companies {
  $seen = @{}
  foreach ($tax in $settings.companies.Keys) { $seen[$tax] = $true }
  foreach ($c in Get-SigningCertificates) {
    $tax = Tax-Of $c
    if ($tax -and $c.NotAfter -gt (Get-Date)) { $seen[$tax] = $true }
  }
  foreach ($tax in ($seen.Keys | Sort-Object)) {
    $cert = Find-Certificate $tax
    [ordered]@{
      taxNumber = $tax
      found     = [bool]$cert
      subject   = if ($cert) { $cert.Subject } else { $null }
      notAfter  = if ($cert) { $cert.NotAfter.ToString('yyyy-MM-dd') } else { $null }
      pin       = Pin-State $tax
    }
  }
}

# ---- the PIN ----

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
  throw 'The key of this certificate is of a kind this program does not know (neither CSP nor CNG).'
}

# A small window asking for a token's PIN (hidden as typed), with "save it". Null when cancelled.
function Ask-Pin([string]$tax, [string]$subject) {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'HAMMER LINE - token PIN'
  $form.Size = New-Object System.Drawing.Size(460, 220)
  $form.StartPosition = 'CenterScreen'
  $form.TopMost = $true
  $form.FormBorderStyle = 'FixedDialog'
  $form.MaximizeBox = $false
  $label = New-Object System.Windows.Forms.Label
  $label.Text = "Token PIN of company $tax`n$subject"
  $label.Location = New-Object System.Drawing.Point(12, 12)
  $label.Size = New-Object System.Drawing.Size(420, 44)
  $box = New-Object System.Windows.Forms.TextBox
  $box.UseSystemPasswordChar = $true
  $box.Location = New-Object System.Drawing.Point(12, 62)
  $box.Size = New-Object System.Drawing.Size(420, 24)
  $keep = New-Object System.Windows.Forms.CheckBox
  $keep.Text = 'Save it on this computer, so it signs without asking'
  $keep.Checked = $true
  $keep.Location = New-Object System.Drawing.Point(12, 96)
  $keep.Size = New-Object System.Drawing.Size(420, 24)
  $ok = New-Object System.Windows.Forms.Button
  $ok.Text = 'OK'
  $ok.DialogResult = 'OK'
  $ok.Location = New-Object System.Drawing.Point(266, 134)
  $cancel = New-Object System.Windows.Forms.Button
  $cancel.Text = 'Cancel'
  $cancel.DialogResult = 'Cancel'
  $cancel.Location = New-Object System.Drawing.Point(352, 134)
  $form.Controls.AddRange(@($label, $box, $keep, $ok, $cancel))
  $form.AcceptButton = $ok
  $form.CancelButton = $cancel
  $form.Add_Shown({ $form.Activate(); $box.Focus() })
  $answer = $form.ShowDialog()
  $text = $box.Text
  $box.Text = ''
  $form.Dispose()
  if ($answer -ne 'OK' -or -not $text) { return $null }
  $secure = New-Object Security.SecureString
  foreach ($ch in $text.ToCharArray()) { $secure.AppendChar($ch) }
  $text = $null
  @{ pin = $secure; keep = $keep.Checked }
}

# ---- signing ----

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
# the token, so Windows must not ask; when the token wants it all the same, Windows asks
# (unless $askIfNeeded is off).
function Sign-Text([string]$text, [System.Security.Cryptography.X509Certificates.X509Certificate2]$cert, [bool]$silent, [bool]$askIfNeeded = $true) {
  $data = [System.Text.Encoding]::UTF8.GetBytes($text)
  $content = [System.Security.Cryptography.Pkcs.ContentInfo]::new([System.Security.Cryptography.Oid]::new('1.2.840.113549.1.7.5'), $data)
  $cms = [System.Security.Cryptography.Pkcs.SignedCms]::new($content, $true)
  $signer = [System.Security.Cryptography.Pkcs.CmsSigner]::new([System.Security.Cryptography.Pkcs.SubjectIdentifierType]::IssuerAndSerialNumber, $cert)
  $signer.DigestAlgorithm = [System.Security.Cryptography.Oid]::new('2.16.840.1.101.3.4.2.1')
  # the token's certificate only, as the portal takes it: no chain is built, so the
  # issuer's root (Egypt Trust ...) need not be installed on this computer
  $signer.IncludeOption = [System.Security.Cryptography.X509Certificates.X509IncludeOption]::EndCertOnly
  [void]$signer.SignedAttributes.Add([System.Security.Cryptography.Pkcs.Pkcs9SigningTime]::new([DateTime]::UtcNow))
  [void]$signer.SignedAttributes.Add([System.Security.Cryptography.AsnEncodedData]::new('1.2.840.113549.1.9.16.2.47', (SigningCertificateV2 $cert)))
  try { $cms.ComputeSignature($signer, $silent) }
  catch {
    $e = $_.Exception
    while ($e.InnerException -and $e.HResult -ne $SilentRefused) { $e = $e.InnerException }
    if (-not $silent -or $e.HResult -ne $SilentRefused) { throw }
    if (-not $askIfNeeded) { throw 'TOKEN_ASKS' }
    Log 'the token asked for its PIN all the same: Windows asks it'
    $cms.ComputeSignature($signer, $false)
  }
  [Convert]::ToBase64String($cms.Encode())
}

# Smart card codes of a wrong PIN, and of a token locked by wrong ones
$WrongPin = @((0x8010006B -as [int]), (0x8010006C -as [int]))

# Whether a failure is the token refusing the PIN (and not anything else).
function Is-WrongPin($exception) {
  $e = $exception
  while ($e) {
    if ($WrongPin -contains $e.HResult) { return $true }
    $e = $e.InnerException
  }
  $exception.Message -match 'PIN|password|CHV'
}

# Tries a PIN (one try only: the token locks after a few wrong ones), then one signature.
#   ok        the token took the PIN and signed
#   asks      took it, but its driver asks on every signing all the same
#   refused   the token refused the PIN
#   unsupported  the PIN could not be given this way (the driver's own window asks it)
#   error     the PIN was taken, the signing failed for another reason (message)
function Test-Pin($cert, [Security.SecureString]$pin) {
  try { $key = Open-Key $cert $pin }
  catch {
    if (Is-WrongPin $_.Exception) { return @{ result = 'refused'; message = $_.Exception.Message } }
    return @{ result = 'unsupported'; message = $_.Exception.Message }
  }
  try {
    [void](Sign-Text 'HAMMER LINE signing test' $cert $true $false)
    @{ result = 'ok'; key = $key }
  } catch {
    if ($_.Exception.Message -eq 'TOKEN_ASKS') { return @{ result = 'asks' } }
    @{ result = 'error'; key = $key; message = $_.Exception.Message }
  }
}

# ---- starting by itself ----

# Windows PowerShell, 64-bit or 32-bit (the token's driver may come in 32-bit only)
function PowerShell-Path([int]$bits) {
  if ($bits -eq 32 -and [Environment]::Is64BitOperatingSystem) { return "$env:windir\SysWOW64\WindowsPowerShell\v1.0\powershell.exe" }
  "$env:windir\System32\WindowsPowerShell\v1.0\powershell.exe"
}

# It starts by itself at sign-in, hidden, and again if it stops.
function Register-Task([int]$bits) {
  $action = New-ScheduledTaskAction -Execute (PowerShell-Path $bits) -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}"' -f $PSCommandPath)
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  $options = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
  $principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName 'HAMMER LINE Signer' -Action $action -Trigger $trigger -Settings $options -Principal $principal -Force | Out-Null
}

# NTE_PROVIDER_DLL_FAIL: the token's driver (its CSP) cannot load in this program
$ProviderFail = 0x8009001D -as [int]
function Is-ProviderFail($exception) {
  $e = $exception
  while ($e) {
    if ($e.HResult -eq $ProviderFail) { return $true }
    $e = $e.InnerException
  }
  $exception.Message -match 'Provider DLL failed'
}

# ---- -List, -Setup, -Install ----

if ($List) { Show-Certificates; exit 0 }

if ($Setup) {
  $settings = Read-Settings
  $certs = @(Get-SigningCertificates)
  if (-not $certs.Count) { Show-Certificates; exit 1 }
  Show-Certificates
  while ($true) {
    $tax = Read-Host 'Company tax number (9 digits), or Enter to finish'
    if (-not $tax) { break }
    if ($tax -notmatch '^\d{9}$') { Write-Host 'The tax number is 9 digits.'; continue }
    $n = Read-Host 'The number of its certificate from the list above'
    if ($n -notmatch '^\d+$' -or [int]$n -lt 1 -or [int]$n -gt $certs.Count) { Write-Host 'Not in the list.'; continue }
    $cert = $certs[[int]$n - 1]
    $settings.companies[$tax] = $cert.Thumbprint
    $settings.pins.Remove($tax)
    Write-Host ("  {0} -> {1}" -f $tax, $cert.Subject)
    $save = Read-Host 'Save the token PIN so it signs without asking? (Y/N)'
    if ($save -notmatch '^[Yy]') { Write-Host '  Not saved: it is asked the first time it signs.'; continue }
    $pin = Read-Host 'Token PIN (hidden)' -AsSecureString
    if (-not $pin.Length) { Write-Host '  No PIN typed: not saved.'; continue }
    $t = Test-Pin $cert $pin
    if ($t.result -eq 'ok') {
      $settings.pins[$tax] = ConvertFrom-SecureString $pin
      Write-Host '  Test signature... OK. PIN saved (encrypted for this Windows user).'
    } elseif ($t.result -eq 'asks') {
      Write-Host '  The PIN was accepted, but this token driver asks for it on every signing all the same: not saved.'
    } elseif ($t.result -eq 'error') {
      $settings.pins[$tax] = ConvertFrom-SecureString $pin
      Write-Host '  The PIN was accepted and saved, but the test signature failed:'
      Write-Host ("  {0}" -f $t.message)
    } elseif ($t.result -eq 'unsupported') {
      Write-Host ("  The PIN could not be given to this token this way ({0}): not saved, its own window asks it." -f $t.message)
    } else {
      Write-Host ("  The token refused: {0}" -f $t.message)
      Write-Host '  PIN NOT saved. Check it and run setup again (the token locks after a few wrong tries).'
    }
  }
  Save-Settings $settings
  Write-Host "Saved $Config."
  exit 0
}

if ($Install) {
  $settings = Read-Settings
  if ($Origin) {
    $o = $Origin.TrimEnd('/')
    if ($settings.origins -notcontains $o) { $settings.origins = @($settings.origins) + $o }
  }
  Save-Settings $settings
  Write-Host 'HAMMER LINE signing program'
  Write-Host "  installed in: $PSScriptRoot"
  Write-Host ("  the system it signs for: {0}" -f ($settings.origins -join ', '))
  # it starts by itself at sign-in, hidden, and again if it stops
  try {
    Register-Task $settings.bits
    Stop-ScheduledTask -TaskName 'HAMMER LINE Signer' -ErrorAction SilentlyContinue
    Start-ScheduledTask -TaskName 'HAMMER LINE Signer'
    Write-Host '  It starts by itself when you sign in to Windows. Started now.'
  } catch {
    Write-Host ("  Could not set it to start by itself: {0}" -f $_.Exception.Message)
  }
  Write-Host ''
  Write-Host 'The tokens plugged in now:'
  Show-Certificates
  Write-Host ''
  Write-Host 'Done. On the e-invoice page it shows as connected; the first time a token signs,'
  Write-Host 'a small window asks for its PIN once.'
  exit 0
}

# ---- the program ----

$settings = Read-Settings
$port = $settings.port
try { if ((Test-Path $LogFile) -and (Get-Item $LogFile).Length -gt 1MB) { Remove-Item $LogFile } } catch { }

# per company: its saved PIN, the key opened with it
$savedPins = @{}
$unreadable = @{}
foreach ($tax in @($settings.pins.Keys)) {
  try { $savedPins[$tax] = ConvertTo-SecureString $settings.pins[$tax] }
  catch { $unreadable[$tax] = $true }
}
$openKeys = @{}
# a company whose PIN window was cancelled: Windows asks from now on (until restart)
$windowsAsks = @{}
# when the token last refused a PIN: not asked again for a while (the rest of a sending)
$refusedAt = @{}

function Pin-State([string]$tax) {
  if ($unreadable[$tax]) { 'unreadable' } elseif ($savedPins[$tax]) { 'saved' } else { 'ask' }
}

# A saved PIN the token refused: forgotten at once, never tried again.
function Forget-Pin([string]$tax) {
  $savedPins.Remove($tax)
  $openKeys.Remove($tax)
  $settings.pins.Remove($tax)
  try { Save-Settings $settings } catch { }
}

function Send-Json($ctx, [int]$status, $body) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 5 -Compress))
  $response = $ctx.Response
  try {
    $response.StatusCode = $status
    $response.ContentType = 'application/json; charset=utf-8'
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
    $response.Close()
  } catch { }
}

# The system's page may call it from the browser: its address only (and a server on this
# computer, which sends no Origin).
function Allow-Origin($ctx) {
  $o = $ctx.Request.Headers['Origin']
  if (-not $o) { return $true }
  if ($settings.origins -notcontains $o.TrimEnd('/')) { return $false }
  $h = $ctx.Response.Headers
  $h['Access-Control-Allow-Origin'] = $o
  $h['Vary'] = 'Origin'
  $h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
  $h['Access-Control-Allow-Headers'] = 'Content-Type'
  # Chrome: a public page asking this computer's local address
  $h['Access-Control-Allow-Private-Network'] = 'true'
  $true
}

# The key of a company opened for signing: with its saved PIN, or the PIN asked now.
# 'silent' (the token has its PIN), 'windows' (Windows asks), or throws PIN_REFUSED.
function Ready-To-Sign([string]$tax, $cert) {
  if ($openKeys[$tax]) { return 'silent' }
  if ($refusedAt[$tax] -and ((Get-Date) - $refusedAt[$tax]).TotalSeconds -lt 120) { throw 'PIN_REFUSED' }
  if ($savedPins[$tax]) {
    try { $openKeys[$tax] = Open-Key $cert $savedPins[$tax]; return 'silent' }
    catch {
      if (Is-WrongPin $_.Exception) {
        Log ("{0}: the token refused the saved PIN ({1}): forgotten, not tried again" -f $tax, $_.Exception.Message)
        Forget-Pin $tax
        $refusedAt[$tax] = Get-Date
        throw 'PIN_REFUSED'
      }
      Log ("{0}: the saved PIN could not be given to the token ({1}): its own window asks it" -f $tax, $_.Exception.Message)
      $windowsAsks[$tax] = $true
      return 'windows'
    }
  }
  if ($windowsAsks[$tax]) { return 'windows' }
  $asked = Ask-Pin $tax $cert.Subject
  if (-not $asked) { $windowsAsks[$tax] = $true; return 'windows' }
  $t = Test-Pin $cert $asked.pin
  if ($t.result -eq 'refused') {
    Log ("{0}: the token refused the PIN typed ({1})" -f $tax, $t.message)
    $refusedAt[$tax] = Get-Date
    throw 'PIN_REFUSED'
  }
  if ($t.result -eq 'unsupported') {
    Log ("{0}: the PIN could not be given to the token this way ({1}): its own window asks it" -f $tax, $t.message)
    $windowsAsks[$tax] = $true
    return 'windows'
  }
  if ($t.result -eq 'asks') { $windowsAsks[$tax] = $true; return 'windows' }
  # the PIN was taken (also when the test signature then failed: that is not the PIN)
  $openKeys[$tax] = $t.key
  if ($asked.keep) {
    $savedPins[$tax] = $asked.pin
    $settings.pins[$tax] = ConvertFrom-SecureString $asked.pin
    try { Save-Settings $settings; Log "${tax}: PIN saved" } catch { }
  }
  if ($t.result -eq 'error') { Log ("{0}: the PIN was taken; the signing failed: {1}" -f $tax, $t.message) }
  'silent'
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$port/")
try { $listener.Start() }
catch {
  Log "port $port is taken: the signing program is already running"
  exit 0
}
Log "HAMMER LINE signing program on http://localhost:$port, for: $($settings.origins -join ', ')"
foreach ($c in Companies) {
  Log ("  {0}: {1}" -f $c.taxNumber, $(if ($c.found) { "$($c.subject) (until $($c.notAfter)), PIN $($c.pin)" } else { 'certificate NOT found: is its token plugged in?' }))
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request
  try {
    if (-not (Allow-Origin $ctx)) {
      Send-Json $ctx 403 @{ error = 'This address may not use the signing program.'; code = 'ORIGIN' }
      continue
    }
    if ($req.HttpMethod -eq 'OPTIONS') {
      $ctx.Response.StatusCode = 204
      try { $ctx.Response.Close() } catch { }
      continue
    }
    if ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/health') {
      Send-Json $ctx 200 @{ ok = $true; version = $Version; computer = $env:COMPUTERNAME; bits = $(if ([Environment]::Is64BitProcess) { 64 } else { 32 }); companies = @(Companies) }
      continue
    }
    if ($req.HttpMethod -ne 'POST' -or $req.Url.AbsolutePath -ne '/sign') {
      Send-Json $ctx 404 @{ error = 'not found' }
      continue
    }
    $reader = [System.IO.StreamReader]::new($req.InputStream, [System.Text.Encoding]::UTF8)
    $body = $reader.ReadToEnd() | ConvertFrom-Json
    $tax = [string]$body.taxNumber
    $cert = Find-Certificate $tax
    if (-not $cert) {
      Send-Json $ctx 400 @{ error = "No token of $tax is plugged in."; code = 'TOKEN_MISSING' }
      continue
    }
    try { $how = Ready-To-Sign $tax $cert }
    catch {
      if ($_.Exception.Message -ne 'PIN_REFUSED') { throw }
      Send-Json $ctx 400 @{ error = "The token of $tax refused the PIN."; code = 'PIN_REFUSED' }
      continue
    }
    try { $signature = Sign-Text ([string]$body.data) $cert ($how -eq 'silent') }
    catch {
      # the token was pulled out and plugged in again: open its key afresh next time
      $openKeys.Remove($tax)
      throw
    }
    Log "signed for $tax"
    Send-Json $ctx 200 @{ signature = $signature; taxNumber = $tax }
  } catch {
    Log ("ERROR: {0}" -f $_.Exception.Message)
    if ((Is-ProviderFail $_.Exception) -and [Environment]::Is64BitProcess) {
      # the token's driver is 32-bit only: go on as a 32-bit program, now and from now on
      Log 'the token driver does not load in a 64-bit program: starting again as 32-bit'
      $settings.bits = 32
      try { Save-Settings $settings } catch { }
      try { Register-Task 32 } catch { Log ("could not set the 32-bit start: {0}" -f $_.Exception.Message) }
      Send-Json $ctx 503 @{ error = 'Starting again as a 32-bit program for this token driver: send again in a few seconds.'; code = 'SWITCHING' }
      $listener.Stop()
      Start-Process -FilePath (PowerShell-Path 32) -WindowStyle Hidden -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $PSCommandPath))
      exit 0
    }
    if (Is-ProviderFail $_.Exception) {
      Send-Json $ctx 500 @{ error = $_.Exception.Message; code = 'PROVIDER' }
      continue
    }
    try { Send-Json $ctx 500 @{ error = $_.Exception.Message } } catch { }
  }
}
