# 整卷 PaddleOCR 的驱动：每 400 页新开一个 python 进程（长跑会内存泄漏/malloc 失败），已完成的页自动跳过，失败则重试。
# 用法（后台）：pwsh -File scripts/missale/rml-paddle-run.ps1 [卷列表=1,2,3,4]
param([string]$Vols = '1,2,3,4')
$env:PYTHONUTF8 = '1'
$env:PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK = 'True'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$total = @{ '1' = 1985; '2' = 1936; '3' = 2036; '4' = 1836 }
foreach ($v in $Vols.Split(',')) {
  $f = Join-Path $here "out\paddle\vol$v.jsonl"
  for ($a = 0; $a -lt $total[$v]; $a += 400) {
    $b = [Math]::Min($a + 399, $total[$v] - 1)
    for ($try = 1; $try -le 4; $try++) {
      python -I (Join-Path $here 'rml-paddle-vol.py') $v $a $b 2>&1 | Select-String -Pattern '完成|ERR|Error' | ForEach-Object { "$(Get-Date -Format HH:mm:ss) vol$v [$a-$b] $_" } | Add-Content (Join-Path $here 'out\paddle\run.log')
      $done = 0
      if (Test-Path $f) { $done = (Get-Content $f | ForEach-Object { try { ($_ | ConvertFrom-Json).p } catch { -1 } } | Where-Object { $_ -ge $a -and $_ -le $b } | Measure-Object).Count }
      if ($done -ge ($b - $a + 1)) { break }
      Add-Content (Join-Path $here 'out\paddle\run.log') "$(Get-Date -Format HH:mm:ss) vol$v [$a-$b] 只完成 $done/$($b - $a + 1)，重试 $try"
    }
  }
}
Add-Content (Join-Path $here 'out\paddle\run.log') "$(Get-Date -Format HH:mm:ss) 全部结束"
