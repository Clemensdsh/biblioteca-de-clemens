# 每 30 分钟由计划任务 “RML-OCR-Watchdog” 调用：OCR 没在跑且没跑完，就以占空比 0.8 重新启动 rml-marker.ps1（续跑）。
# 同时只能跑一个 Marker：已有 rml-marker.ps1 或 marker_single 进程则不启动。
$base = Join-Path $PSScriptRoot 'out\rml1977'
$wlog = Join-Path $base 'watchdog.log'
$mlog = Join-Path $base 'marker.log'
function Log($m) { Add-Content -Path $wlog -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m" -Encoding UTF8 }

$running = Get-CimInstance Win32_Process | Where-Object {
  $_.Name -eq 'marker_single.exe' -or ($_.CommandLine -and $_.CommandLine -like '*rml-marker.ps1*')
}
if ($running) { Log "在跑（pid $($running.ProcessId -join ',')），不动"; exit 0 }
if ((Test-Path $mlog) -and (Select-String -Path $mlog -Pattern 'RML OCR 完成' -Quiet)) { Log '已完成，不再启动'; exit 0 }
# 本地负责的 vol1、vol2 都有 .md 了就不再启动（vol3/4 在 Colab）
$have = (Get-ChildItem (Join-Path $base 'marker\vol1'),(Join-Path $base 'marker\vol2') -Recurse -Filter *.md -ErrorAction SilentlyContinue).Count
$need = ((Get-Content (Join-Path $base 'chunks.json') -Raw | ConvertFrom-Json) | ForEach-Object { $_.vol1.Count + $_.vol2.Count })
if ($have -ge $need) { Log "vol1+vol2 已齐（$have/$need），本地 OCR 结束，不再启动"; exit 0 }

Log '未在跑且未完成，启动 rml-marker.ps1（Duty 0.8）'
$script = Join-Path $PSScriptRoot 'rml-marker.ps1'
# vol3、vol4 交给 Colab（2026-12-02 起），本地只跑 vol1、vol2
$cmd = "& '$script' -Vols 1,2 -Duty 0.8 *>> '$mlog'"
Start-Process pwsh -WindowStyle Hidden -ArgumentList @('-NoProfile', '-Command', $cmd) -WorkingDirectory (Split-Path $PSScriptRoot -Parent | Split-Path -Parent)
