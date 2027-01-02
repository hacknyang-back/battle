# 무거운 시험은 이 PC에서 한 번에 하나만 돌린다. 잠금을 못 얻으면 75로 끝난다.
# 사용: powershell -NoProfile -File tools/with-lock.ps1 -WaitSeconds 600 npm.cmd test
param([int]$WaitSeconds=600,[Parameter(ValueFromRemainingArguments=$true)][string[]]$Command)
$lock=New-Object System.Threading.Mutex($false,'Local\HackNyang-Bench-Exclusive-v1')
$held=$false
try{
  try{$held=$lock.WaitOne($WaitSeconds*1000)}catch [System.Threading.AbandonedMutexException]{$held=$true}
  if(-not $held){Write-Output 'LOCK-BUSY';exit 75}
  $rest=@($Command | Select-Object -Skip 1)
  $clock=[Diagnostics.Stopwatch]::StartNew()
  & $Command[0] @rest
  $code=$LASTEXITCODE
  Write-Output ("LOCK-DONE exit={0} seconds={1:N1}" -f $code,$clock.Elapsed.TotalSeconds)
  exit $code
}finally{if($held){$lock.ReleaseMutex()};$lock.Dispose()}
