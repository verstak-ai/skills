# Verstak on Windows, the first installation (Windows PowerShell 5.1 and PowerShell 7):
#   irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1 | iex
#   & ([scriptblock]::Create((irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1))) --no-modify-path
# It checks Node, takes the bridge of the latest published release and runs the bridge's own
# `install` with your flags. Everything else - checking the bytes, laying the files, PATH,
# updates, removal - is that command's.
# One closed block: a script cut short by the network does not parse and runs nothing. No `exit`:
# under `iex` it would close the person's window; a failure is a `throw`, the code is in
# $LASTEXITCODE. The words are ASCII: read as Latin-1, they still parse.
if ($true) { & {
  $ErrorActionPreference = 'Stop'
  $flags = $args
  $page = $env:VERSTAK_BRIDGE_RELEASES_PAGE_URL
  if (-not $page) { $page = 'https://github.com/verstak-ai/skills/releases/latest' }
  $raw = $env:VERSTAK_BRIDGE_RAW_URL
  if (-not $raw) { $raw = 'https://raw.githubusercontent.com/verstak-ai/skills' }
  $words = @'
Verstak is not installed: {0}.
Nothing on this computer was changed.
Node 22 or newer is needed, and it is not in PATH
Node 22 or newer is needed, and the one in PATH does not run
Node 22 or newer is needed, and this one is {0}
Install Node 22 or newer (https://nodejs.org/), open a new PowerShell window and run the same command again.
the latest release is not known from {0}
not downloaded: {0}
Check the network or the proxy and run the same command again.
The source is set by the environment: VERSTAK_BRIDGE_RELEASES_PAGE_URL - {0}, VERSTAK_BRIDGE_RAW_URL - {1}
'@
  $words = $words -split '\r?\n'

  function Stop-Install([string]$what, [string]$todo, $cause) {
    if ($cause) { Write-Host $cause.Exception.Message }
    Write-Host ($words[0] -f $what)
    Write-Host $words[1]
    Write-Host $todo
    $global:LASTEXITCODE = 1
    throw 'Verstak install: code 1'
  }
  function Open-Url([string]$url, [bool]$follow) {
    $request = [Net.WebRequest]::Create($url)
    $request.AllowAutoRedirect = $follow
    $request.UserAgent = 'verstak-install'
    $request.Timeout = 30000
    $request.ReadWriteTimeout = 30000
    $request.GetResponse()
  }

  # The bridge speaks UTF-8, and redirected words go through this console's encoding.
  $dir = $null
  $encoding = $null
  try {
    try {
      $encoding = [Console]::OutputEncoding
      [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
    } catch { $encoding = $null }

    # A forgotten variable must not lead the line to another source in silence.
    if ($env:VERSTAK_BRIDGE_RELEASES_PAGE_URL -or $env:VERSTAK_BRIDGE_RAW_URL) {
      [Console]::Error.WriteLine(($words[9] -f $page, $raw))
    }

    $node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $node) { Stop-Install $words[2] $words[5] }
    try { $version = [string](& $node.Source -p process.versions.node) } catch { $version = '' }
    if ($version -notmatch '^(\d+)\.') { Stop-Install $words[3] $words[5] }
    if ([int]$Matches[1] -lt 22) { Stop-Install ($words[4] -f $version) $words[5] }

    # The releases page redirects to the latest tag; GitHub's API would count requests per address.
    $to = ''
    $cause = $null
    try {
      $response = Open-Url $page $false
      $to = [string]$response.Headers['Location']
      $response.Close()
    } catch { $cause = $_ }
    if ($to -notmatch '/releases/tag/(v\d+\.\d+\.\d+[0-9A-Za-z.-]*)$') {
      Stop-Install ($words[6] -f $page) $words[8] $cause
    }
    $url = "$raw/$($Matches[1])/skills/verstak/scripts/verstak-bridge.mjs"

    $dir = Join-Path ([IO.Path]::GetTempPath()) ('verstak-install.' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $dir | Out-Null
    $file = Join-Path $dir 'verstak-bridge.mjs'
    try {
      $response = Open-Url $url $true
      $size = $response.ContentLength
      $to = [IO.File]::Create($file)
      try { $response.GetResponseStream().CopyTo($to) } finally { $to.Close(); $response.Close() }
      # .NET Framework takes a connection closed halfway for the end of the file.
      $have = (Get-Item -LiteralPath $file).Length
      if ($size -ge 0 -and $have -ne $size) { throw "$have / $size" }
    } catch { Stop-Install ($words[7] -f $url) $words[8] $_ }
    & $node.Source $file install @flags
    $code = $LASTEXITCODE
  } finally {
    if ($encoding) { [Console]::OutputEncoding = $encoding }
    if ($dir) { Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue }
  }
  if ($code -ne 0) { throw "Verstak install: code $code" }
} @args }
