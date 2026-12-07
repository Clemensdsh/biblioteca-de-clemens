# 启动“持有进程”：本地后台跑 colab exec，把 colab-rml-ocr.py 在 Colab 内核里前台执行（内核一直忙，Colab 不会当作闲置回收），输出写到 colab-holder.log。
# 任务配置读 out/rml1977/colab-job.json：{ "chunks":"chunks-gap.json", "tag":"x", "vols":[1,2,3,4], "expected":38 }（没有该文件＝第一轮：chunks.json、无 tag、vol3/4、83 块）。
# 已完成的块（本地 marker/vol<N><tag>/ 里已有 md）通过 RML_SKIP 跳过。--timeout 是“内核静默多久算超时”，一块最长约 15 分钟（实测有过 899 秒），设 3600 秒。
$env:PYTHONUTF8 = '1'
$base = Join-Path $PSScriptRoot 'out\rml1977'
$jobFile = Join-Path $base 'colab-job.json'
$job = if (Test-Path $jobFile) { Get-Content $jobFile -Raw | ConvertFrom-Json } else { [pscustomobject]@{ chunks = 'chunks.json'; tag = ''; vols = @(3, 4); expected = 83 } }
$chunks = Get-Content (Join-Path $base $job.chunks) -Raw | ConvertFrom-Json
$skip = @()
foreach ($v in $job.vols) {
  $n = $chunks."vol$v".Count
  for ($k = 0; $k -lt $n; $k++) {
    if (Test-Path (Join-Path $base ('marker\vol{0}{2}\{1:D3}\vol{0}\vol{0}.md' -f $v, $k, $job.tag))) { $skip += "${v}:${k}" }
  }
}
$skipArg = $skip -join ','
$volsArg = ($job.vols -join ',')
$script = Join-Path $PSScriptRoot 'colab-rml-ocr.py'
$hlog = Join-Path $base 'colab-holder.log'
Add-Content $hlog "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') 启动持有进程（$($job.chunks) tag='$($job.tag)' vols=$volsArg），跳过 $($skip.Count) 块" -Encoding UTF8
Start-Process colab -WindowStyle Hidden -RedirectStandardOutput $hlog -RedirectStandardError "$hlog.err" -ArgumentList @(
  'exec', '-s', 'rml-ocr', '--timeout', '3600', '--env', "RML_VOLS=$volsArg", '--env', "RML_SKIP=$skipArg", '--env', 'RML_OUT=/content/out',
  '--env', "RML_CHUNKS=$($job.chunks)", '--env', "RML_TAG=$($job.tag)", '-f', $script)
