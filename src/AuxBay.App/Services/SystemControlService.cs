using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class SystemControlService
{
    private const uint ErrorMoreData = 234;
    private const int AccessScheme = 16;
    private const int WmSysCommand = 0x0112;
    private const int ScMonitorPower = 0xF170;
    private static readonly IntPtr HwndBroadcast = new(0xFFFF);

    [DllImport("powrprof.dll")]
    private static extern uint PowerGetActiveScheme(IntPtr userRootPowerKey, out IntPtr activePolicyGuid);

    [DllImport("powrprof.dll")]
    private static extern uint PowerSetActiveScheme(IntPtr userRootPowerKey, ref Guid schemeGuid);

    [DllImport("powrprof.dll")]
    private static extern uint PowerEnumerate(
        IntPtr rootPowerKey,
        IntPtr schemeGuid,
        IntPtr subGroupOfPowerSettingsGuid,
        int accessFlags,
        uint index,
        IntPtr buffer,
        ref uint bufferSize);

    [DllImport("powrprof.dll", CharSet = CharSet.Unicode)]
    private static extern uint PowerReadFriendlyName(
        IntPtr rootPowerKey,
        ref Guid schemeGuid,
        IntPtr subGroupOfPowerSettingsGuid,
        IntPtr powerSettingGuid,
        IntPtr buffer,
        ref uint bufferSize);

    [DllImport("powrprof.dll")]
    private static extern bool SetSuspendState(bool hibernate, bool forceCritical, bool disableWakeEvent);

    [DllImport("kernel32.dll")]
    private static extern IntPtr LocalFree(IntPtr hMem);

    [DllImport("user32.dll")]
    private static extern bool LockWorkStation();

    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    public List<PowerPlanInfo> GetPowerPlans()
    {
        var list = new List<PowerPlanInfo>();
        try
        {
            Guid activeGuid = Guid.Empty;
            if (PowerGetActiveScheme(IntPtr.Zero, out IntPtr activePtr) == 0 && activePtr != IntPtr.Zero)
            {
                activeGuid = Marshal.PtrToStructure<Guid>(activePtr);
                LocalFree(activePtr);
            }

            uint index = 0;
            int guidSize = Marshal.SizeOf<Guid>();
            IntPtr guidBuf = Marshal.AllocHGlobal(guidSize);
            try
            {
                while (true)
                {
                    uint bufSize = (uint)guidSize;
                    uint res = PowerEnumerate(IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, AccessScheme, index, guidBuf, ref bufSize);
                    if (res != 0) break;

                    Guid scheme = Marshal.PtrToStructure<Guid>(guidBuf);
                    string name = ReadFriendlyName(ref scheme);
                    list.Add(new PowerPlanInfo
                    {
                        Guid = scheme.ToString(),
                        Name = string.IsNullOrWhiteSpace(name) ? scheme.ToString() : name,
                        IsActive = scheme == activeGuid
                    });
                    index++;
                }
            }
            finally
            {
                Marshal.FreeHGlobal(guidBuf);
            }
        }
        catch
        {
            // Ignore power enumeration failures.
        }
        return list;
    }

    public bool SetPowerPlan(string guidString)
    {
        if (!Guid.TryParse(guidString, out Guid scheme))
            return false;

        try
        {
            return PowerSetActiveScheme(IntPtr.Zero, ref scheme) == 0;
        }
        catch
        {
            return false;
        }
    }

    public void ExecuteAction(string action)
    {
        switch (action.ToLowerInvariant())
        {
            case "lock":
                LockWorkStation();
                break;
            case "sleep":
                SetSuspendState(false, false, false);
                break;
            case "monitoroff":
                _ = Task.Run(async () =>
                {
                    await Task.Delay(350);
                    PostMessage(HwndBroadcast, WmSysCommand, new IntPtr(ScMonitorPower), new IntPtr(2));
                });
                break;
            case "soundsettings":
                Process.Start(new ProcessStartInfo("ms-settings:sound") { UseShellExecute = true });
                break;
            case "displaysettings":
                Process.Start(new ProcessStartInfo("ms-settings:display") { UseShellExecute = true });
                break;
            case "restartexplorer":
                _ = Task.Run(() =>
                {
                    foreach (var proc in Process.GetProcessesByName("explorer"))
                    {
                        using (proc)
                        {
                            try { proc.Kill(); } catch { }
                        }
                    }
                    try
                    {
                        Process.Start(new ProcessStartInfo("explorer.exe") { UseShellExecute = true });
                    }
                    catch { }
                });
                break;
        }
    }

    private static string ReadFriendlyName(ref Guid scheme)
    {
        uint size = 0;
        uint res = PowerReadFriendlyName(IntPtr.Zero, ref scheme, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, ref size);
        if ((res != 0 && res != ErrorMoreData) || size == 0)
            return "";

        IntPtr buf = Marshal.AllocHGlobal((int)size);
        try
        {
            if (PowerReadFriendlyName(IntPtr.Zero, ref scheme, IntPtr.Zero, IntPtr.Zero, buf, ref size) == 0)
            {
                return Marshal.PtrToStringUni(buf) ?? "";
            }
        }
        finally
        {
            Marshal.FreeHGlobal(buf);
        }
        return "";
    }
}
