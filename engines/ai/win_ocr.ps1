param(
  [Parameter(Mandatory=$true)][string]$ImagePath,
  [string]$LanguageTag = "en-US"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

Function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

[Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null

$fullPath = [System.IO.Path]::GetFullPath($ImagePath)
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($fullPath)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

$engine = $null
try {
  $lang = New-Object Windows.Globalization.Language($LanguageTag)
  if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)) {
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
  }
} catch {}

if ($null -eq $engine) {
  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
}

if ($null -eq $engine) {
  $avail = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
  if ($avail.Count -gt 0) {
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($avail[0])
  }
}

if ($null -eq $engine) {
  Write-Output '{"error":"No Windows OCR language pack available on this device"}'
  exit 2
}

$ocrResult = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$wordsList = @()
$linesList = @()
foreach ($line in $ocrResult.Lines) {
  $linesList += $line.Text
  foreach ($w in $line.Words) {
    $r = $w.BoundingRect
    $wordsList += [PSCustomObject]@{
      text = $w.Text
      x = [Math]::Round($r.X, 2)
      y = [Math]::Round($r.Y, 2)
      w = [Math]::Round($r.Width, 2)
      h = [Math]::Round($r.Height, 2)
    }
  }
}

$out = [PSCustomObject]@{
  text = ($linesList -join "`n")
  language = $engine.RecognizerLanguage.LanguageTag
  width = $bitmap.PixelWidth
  height = $bitmap.PixelHeight
  words = $wordsList
}
$out | ConvertTo-Json -Compress -Depth 4
