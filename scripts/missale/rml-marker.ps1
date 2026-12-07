# 用 Marker（Q:\Marker）对 Missale Romanum cum lectionibus 1977 的“含读经页”分块 OCR，可续跑（已有 .md 的块跳过）。
# 前提：python -I scripts/missale/rml-pages.py 已生成 out/rml1977/chunks.json。同时只能跑一个 Marker。
# 用法：pwsh scripts/missale/rml-marker.ps1 [卷=1,2,3,4]
param([int[]]$Vols = @(1, 2, 3, 4), [switch]$Extra, [double]$Duty = 0.8, [string]$CustomChunks = '', [string]$CustomTag = '')
# $Duty：GPU 占空比上限（0.8＝每块跑完后休眠 耗时×(1-Duty)/Duty 秒，使 GPU 忙的时间平均≤80%）。无管理员权限不能用 nvidia-smi -pl，故用占空比限速。
. Q:\Marker\activate-cuda.ps1
$base = Join-Path $PSScriptRoot 'out\rml1977'
$chunkFile = if ($Extra) { 'chunks-extra.json' } else { 'chunks.json' }
$chunks = Get-Content (Join-Path $base $chunkFile) -Raw | ConvertFrom-Json
$tag = if ($Extra) { 'x' } else { '' }
# 自定义块表与目录后缀：-CustomChunks chunks-gap4.json -CustomTag w  → marker\vol<N>w\<块号>（块表第四轮：续页补 OCR）
if ($CustomChunks) { $chunks = Get-Content (Join-Path $base $CustomChunks) -Raw | ConvertFrom-Json; $tag = $CustomTag }
foreach ($v in $Vols) {
  $list = $chunks."vol$v"
  for ($k = 0; $k -lt $list.Count; $k++) {
    $dir = Join-Path $base ('marker\vol{0}{2}\{1:D3}' -f $v, $k, $tag)
    if (Test-Path (Join-Path $dir "vol$v\vol$v.md")) { continue }
    Write-Host "$(Get-Date -Format HH:mm:ss) vol$v 块 $k/$($list.Count) 页 $($list[$k])"
    $t0 = Get-Date
    marker_single (Join-Path $base "vol$v.pdf") --output_dir $dir --page_range $list[$k] --mode balanced 2>&1 | Select-Object -Last 1
    $busy = ((Get-Date) - $t0).TotalSeconds
    $rest = [math]::Round($busy * (1 - $Duty) / $Duty)
    if ($rest -gt 0) { Write-Host "$(Get-Date -Format HH:mm:ss) 块用时 $([math]::Round($busy)) 秒，休眠 $rest 秒（占空比 $Duty）"; Start-Sleep -Seconds $rest }
  }
}
Write-Host 'RML OCR 完成'
