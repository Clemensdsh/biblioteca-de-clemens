# 用 Marker（Q:\Marker）对 Ordo lectionum Missae 1981 扫描本分块 OCR，可续跑。
# 用法：pwsh scripts/missale/olm-marker.ps1 [起页0基] [止页0基] [块大小=25]
param([int]$From = 0, [int]$To = 599, [int]$Chunk = 25)
. Q:\Marker\activate-cuda.ps1
$base = Join-Path $PSScriptRoot 'out\olm'
$pdf = Join-Path $base 'olm1981.pdf'
for ($s = $From; $s -le $To; $s += $Chunk) {
  $e = [Math]::Min($s + $Chunk - 1, $To)
  $name = '{0:D3}-{1:D3}' -f $s, $e
  $dir = Join-Path $base "marker\$name"
  if (Test-Path (Join-Path $dir 'olm1981\olm1981.md')) { continue }
  Write-Host "$(Get-Date -Format HH:mm:ss) 页 $name"
  marker_single $pdf --output_dir $dir --page_range "$s-$e" --mode balanced 2>&1 | Select-Object -Last 2
}
Write-Host 'OLM OCR 完成'
