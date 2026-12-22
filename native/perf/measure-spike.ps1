# measure-spike.ps1 <exe> [-Cores 2 -Speed 0.4]: las mediciones del prototipo dentro de un
# PC "débil" (ver weak-pc.ps1). Con -Cores 0 corre sin límites: la columna Normal.
#
# Cada medición es un proceso nuevo dentro de su propio job, porque el tope de CPU se
# reparte por job y un job compartido repartiría la cuota entre mediciones.
param([Parameter(Mandatory)][string]$Exe, [int]$Cores = 2, [double]$Speed = 0.4, [int]$Runs = 5)
. "$PSScriptRoot/weak-pc.ps1"

function Launch($out) {
  if ($Cores -gt 0) { Start-Weak $Exe -Cores $Cores -Speed $Speed -Out $out }
  else { Start-Process $Exe -PassThru -RedirectStandardOutput $out }
}

$tmp = Join-Path $env:TEMP "star-spike-weak-out.txt"
"== {0} | {1}" -f $Exe, $(if ($Cores -gt 0) { "$Cores núcleos al $([int]($Speed*100))%" } else { "sin límite" })

"--- arranque: primer cuadro desde main ($Runs veces)"
$env:STAR_SPIKE_EXIT_AFTER_FIRST = "1"
foreach ($i in 1..$Runs) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $p = Launch $tmp
  $p.WaitForExit()
  "{0} | proceso entero {1} ms" -f ((Get-Content $tmp) -join ' '), $sw.ElapsedMilliseconds
}
Remove-Item Env:STAR_SPIKE_EXIT_AFTER_FIRST

function Steady($label) {
  $p = Launch $tmp
  Start-Sleep 5
  $p.Refresh(); $c0 = $p.TotalProcessorTime.TotalMilliseconds
  Start-Sleep 10
  $p.Refresh(); $c1 = $p.TotalProcessorTime.TotalMilliseconds
  "{0}: CPU {1:N2}% de un núcleo | ws {2:N0} MB | privada {3:N0} MB" -f $label, (($c1 - $c0) / 100), ($p.WorkingSet64 / 1MB), ($p.PrivateMemorySize64 / 1MB)
  Stop-Process $p -Force
}
"--- reposo (10 s)"
Steady "reposo"
"--- sonando (10 s)"
$env:STAR_SPIKE_PLAY = "1"
Steady "sonando"
Remove-Item Env:STAR_SPIKE_PLAY

"--- desplazamiento automático, 160 pasos ($Runs veces)"
$env:STAR_SPIKE_AUTOSCROLL = "1"
foreach ($i in 1..$Runs) {
  $p = Launch $tmp
  $p.WaitForExit()
  (Get-Content $tmp) -join ' '
}
Remove-Item Env:STAR_SPIKE_AUTOSCROLL
