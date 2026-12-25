param(
    [string]$BearRun = $env:BEAR_RUN_HOME,
    [string]$SdkArchive,
    [switch]$Alternate
)
$ErrorActionPreference = 'Stop'
if (!$BearRun) { $BearRun = 'D:\Codex\bear-run-live' }
$project = Split-Path -Parent $PSScriptRoot
# Keep the active copy untouched while a second stage is being checked.
$target = Join-Path $project $(if ($Alternate) { 'dist\windows-30b' } else { 'dist\windows-30' })
$web = Join-Path $target 'web'
$sdk = Join-Path $project 'dist\windows-sdk'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$node = Join-Path $BearRun 'yierbubu-live\runtime\win-x64\node.exe'
$audio = Join-Path $BearRun 'tools\BearWindowAudio.cs'
foreach ($file in @($compiler, $node, $audio)) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing dependency: $file" }
}
Push-Location $project
try {
    & $node 'build/pack.mjs'
    if ($LASTEXITCODE) { throw 'Web build failed' }
    & $node 'build/icon.mjs'
    if ($LASTEXITCODE) { throw 'School icon build failed' }
    New-Item -ItemType Directory -Path $web,$sdk -Force | Out-Null
    if (!$SdkArchive) {
        $SdkArchive = Join-Path $sdk 'webview2.zip'
        if (!(Test-Path -LiteralPath $SdkArchive)) {
            $version = '1.0.3405.78'
            Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $SdkArchive
        }
    }
    if ((Get-FileHash -LiteralPath $SdkArchive -Algorithm SHA256).Hash -ne 'D035807B2AABA871E8C014759626F566E96934E6CE6F0587056EE81D5228C373') {
        throw 'WebView2 SDK checksum mismatch'
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $SdkArchive).Path)
    try {
        foreach ($entry in @('lib/net462/Microsoft.Web.WebView2.Core.dll', 'lib/net462/Microsoft.Web.WebView2.WinForms.dll', 'build/native/x64/WebView2Loader.dll', 'LICENSE.txt', 'NOTICE.txt')) {
            $dest = Join-Path $target ([IO.Path]::GetFileName($entry))
            [IO.Compression.ZipFileExtensions]::ExtractToFile($archive.GetEntry($entry), $dest, $true)
        }
    } finally { $archive.Dispose() }

    # Only the desktop build loads a local AudioWorklet from its virtual origin.
    $html = [IO.File]::ReadAllText((Join-Path $project 'dist\index.html'))
    $html = $html.Replace("script-src 'unsafe-inline';", "script-src 'unsafe-inline' 'self';")
    [IO.File]::WriteAllText((Join-Path $web 'index.html'), $html, [Text.UTF8Encoding]::new($false))
    Copy-Item -LiteralPath 'native\pcm-worklet.js' -Destination $web -Force
    $icon = Join-Path $sdk 'school.ico'
    $writer = [IO.BinaryWriter]::new([IO.File]::Create($icon))
    try {
        $png = [IO.File]::ReadAllBytes((Join-Path $project 'dist\BearSchool.iconset\icon_256x256.png'))
        $writer.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
        $writer.Write([int]$png.Length)
        $writer.Write([int]22)
        $writer.Write($png)
    } finally { $writer.Dispose() }
    $exe = Join-Path $target $(if ($Alternate) { 'BearClassB.exe' } else { 'BearSchool30.exe' })
    $flags = @('/nologo','/optimize+','/target:winexe','/platform:x64','/codepage:65001',
        "/out:$exe","/win32icon:$icon",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll',
        "/r:$target\Microsoft.Web.WebView2.Core.dll","/r:$target\Microsoft.Web.WebView2.WinForms.dll")
    if ($Alternate) { $flags += '/define:ALT_STAGE' }
    & $compiler @flags 'native\BearSchoolLive.cs' $audio
    if ($LASTEXITCODE) { throw 'Windows build failed' }
    Write-Host $exe
} finally { Pop-Location }
