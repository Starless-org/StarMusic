# weak-pc.ps1: lanza un programa dentro de un Job Object que se parece a un PC débil.
#
#   . ./weak-pc.ps1
#   $p = Start-Weak "star-spike.exe" -Cores 2 -Speed 0.4
#
# Por qué un Job Object y no la afinidad sola: la afinidad reduce los núcleos pero cada
# uno sigue yendo a toda velocidad, y un PC débil tiene los dos problemas. El tope duro
# de CPU (HARD_CAP) hace que el sistema detenga el proceso apenas gasta su cuota en cada
# ventana, y es lo que se parece a un procesador más lento. No sustituye a una máquina
# real —la GPU, la memoria y el disco siguen siendo los de esta—, pero deja de medir
# sólo "qué rápido es mi procesador".
#
# El tope se mide sobre TODA la máquina, no sobre los núcleos del proceso, así que
# se reparte: cuota = núcleos * velocidad / núcleos_totales.

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class WeakJob {
  [StructLayout(LayoutKind.Sequential)]
  struct BasicLimit {
    public long PerProcessUserTimeLimit;
    public long PerJobUserTimeLimit;
    public uint LimitFlags;
    public UIntPtr MinimumWorkingSetSize;
    public UIntPtr MaximumWorkingSetSize;
    public uint ActiveProcessLimit;
    public UIntPtr Affinity;
    public uint PriorityClass;
    public uint SchedulingClass;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct CpuRate { public uint ControlFlags; public uint CpuRatePercent; }

  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateJobObject(IntPtr a, string n);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetInformationJobObject(IntPtr j, int c, IntPtr i, uint l);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);

  public static IntPtr Create(int cores, double speed) {
    var job = CreateJobObject(IntPtr.Zero, null);
    if (job == IntPtr.Zero) throw new Exception("CreateJobObject " + Marshal.GetLastWin32Error());

    var basic = new BasicLimit { LimitFlags = 0x10 /* LIMIT_AFFINITY */, Affinity = (UIntPtr)((1UL << cores) - 1) };
    Set(job, 2 /* BasicLimitInformation */, basic);

    // CpuRate va en centésimas de punto porcentual (10000 = toda la máquina).
    double share = cores * speed / Environment.ProcessorCount;
    var rate = new CpuRate { ControlFlags = 1 /* ENABLE */ | 4 /* HARD_CAP */, CpuRatePercent = (uint)Math.Max(1, Math.Round(share * 10000)) };
    Set(job, 15 /* CpuRateControlInformation */, rate);
    return job;
  }

  static void Set<T>(IntPtr job, int cls, T v) where T : struct {
    int n = Marshal.SizeOf(typeof(T));
    IntPtr p = Marshal.AllocHGlobal(n);
    try {
      Marshal.StructureToPtr(v, p, false);
      if (!SetInformationJobObject(job, cls, p, (uint)n))
        throw new Exception("SetInformationJobObject(" + cls + ") " + Marshal.GetLastWin32Error());
    } finally { Marshal.FreeHGlobal(p); }
  }

  public static void Assign(IntPtr job, IntPtr process) {
    if (!AssignProcessToJobObject(job, process))
      throw new Exception("AssignProcessToJobObject " + Marshal.GetLastWin32Error());
  }
}
'@

# Devuelve el proceso ya dentro del job. Se asigna justo después de crearlo: lo que
# alcanza a correr antes es la carga del ejecutable, no `main`, así que no cuenta en
# lo que se mide.
function Start-Weak {
  param([string]$Exe, [int]$Cores = 2, [double]$Speed = 0.4, [string]$Out)
  $job = [WeakJob]::Create($Cores, $Speed)
  $a = @{ FilePath = $Exe; PassThru = $true }
  if ($Out) { $a.RedirectStandardOutput = $Out }
  $p = Start-Process @a
  [WeakJob]::Assign($job, $p.Handle)
  $script:LastJob = $job   # el handle vive mientras viva la sesión de PowerShell
  $p
}
