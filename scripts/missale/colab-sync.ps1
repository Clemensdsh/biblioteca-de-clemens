# 每 15 分钟由计划任务 “RML-Colab-Sync” 调用（2026-12-02 第二版）。Colab 的 OCR 脚本在内核里前台执行（由本地“持有进程”colab exec 挂着），
# 内核忙时 colab exec 会排队，所以这里**不对内核发命令**，只用：colab sessions（会话在不在）、colab download（文件接口，取 /content/ocr.log 与 /content/out.tgz）。
# 做的事：①会话不在→只记日志（不自动新建，开 GPU 须用户同意）；②持有进程不在且没完成→重启持有进程（kernel 若仍在跑旧的，新的排队后会跳过已完成的块）；
# ③下载 ocr.log 判断进度/是否完成；④下载 out.tgz 解到 out/rml1977/marker/；⑤83 块（vol3 45 + vol4 38）齐且已完成→colab stop 释放会话。
# 日志 out/rml1977/colab-sync.log；持有进程日志 out/rml1977/colab-holder.log。
$ErrorActionPreference = 'Continue'
$env:PYTHONUTF8 = '1'
$base = Join-Path $PSScriptRoot 'out\rml1977'
$log = Join-Path $base 'colab-sync.log'
$S = 'rml-ocr'
$jobFile = Join-Path $base 'colab-job.json'
$job = if (Test-Path $jobFile) { Get-Content $jobFile -Raw | ConvertFrom-Json } else { [pscustomobject]@{ chunks = 'chunks.json'; tag = ''; vols = @(3, 4); expected = 83 } }
$expected = $job.expected
function Log($m) { Add-Content -Path $log -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m" -Encoding UTF8 }
$dest = Join-Path $base 'marker'
function Summary { ($job.vols | ForEach-Object { "vol$_$($job.tag) $(Count $_)" }) -join '，' }
function Total { ($job.vols | ForEach-Object { Count $_ } | Measure-Object -Sum).Sum }
function Count($v) { (Get-ChildItem (Join-Path $dest "vol$v$($job.tag)") -Recurse -Filter *.md -ErrorAction SilentlyContinue).Count }

$sess = colab sessions 2>&1 | Out-String
if ($sess -notmatch [regex]::Escape($S)) { Log "会话 $S 不在（被回收或已停止）；不自动新建。已有块：$(Summary)（共需 $expected）。续跑须先问用户同意再开 T4。"; exit 0 }

# 取进度日志
$olog = Join-Path $base 'colab-ocr.log'
Remove-Item $olog -ErrorAction SilentlyContinue
colab download /content/ocr.log $olog -s $S 2>&1 | Out-Null
$finished = (Test-Path $olog) -and (Select-String -Path $olog -Pattern '本次完成块数' -Quiet)
$last = if (Test-Path $olog) { (Get-Content $olog -Tail 1) } else { '(无日志)' }

# 持有进程（本地 colab exec …）是否还在
$holder = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine -match 'colab' -and $_.CommandLine -match 'exec' -and $_.CommandLine -match $S -and $_.CommandLine -match 'colab-rml-ocr' }
# VM 上日志是否新鲜（日志时间是 VM 的 UTC）：内核里的 OCR 脚本在本地持有进程掉线后仍会继续跑（2026-12-02 实测），
# 所以“有没有持有进程”不能作为是否重启的依据；只有日志超过 20 分钟没更新且没结束，才认为任务真的停了。
$staleMin = $null
if ($last -match '^(\d\d):(\d\d):(\d\d)') {
  $t = [datetime]::UtcNow.Date.AddHours([int]$Matches[1]).AddMinutes([int]$Matches[2]).AddSeconds([int]$Matches[3])
  if ($t -gt [datetime]::UtcNow) { $t = $t.AddDays(-1) }
  $staleMin = [math]::Round(([datetime]::UtcNow - $t).TotalMinutes)
}
Log "持有进程=$([bool]$holder) 已完成=$finished 日志距今=$staleMin 分钟 | 最新：$last"
if (-not $finished -and $null -ne $staleMin -and $staleMin -gt 20) {
  Log "日志 $staleMin 分钟没更新且未完成：先清掉本地残留的 exec 进程，再重启持有进程"
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine -match 'colab' -and $_.CommandLine -match ' exec ' -and $_.CommandLine -match $S } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  & (Join-Path $PSScriptRoot 'colab-start-holder.ps1')
}

# 下载已完成的块
$tgz = Join-Path $base 'colab-out.tgz'
Remove-Item $tgz -ErrorAction SilentlyContinue
colab download /content/out.tgz $tgz -s $S 2>&1 | Out-Null
if (Test-Path $tgz) {
  tar -xzf $tgz -C $dest
  Log "已下载并解到 marker/：$(Summary)（共需 $expected，已有 $(Total)）"
  if ($finished -and ((Total) -ge $expected)) {
    Log "全部 $expected 块已下载齐，释放会话 $S"
    colab stop -s $S 2>&1 | Out-Null
    Log "释放后会话列表：$((colab sessions 2>&1 | Out-String).Trim())"
  }
} else { Log '暂无可下载的块（out.tgz 还没生成）或下载失败' }


