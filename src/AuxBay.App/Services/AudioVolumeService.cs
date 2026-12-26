using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class AudioVolumeService
{
    private const int ERender = 0;
    private const int EConsole = 0;
    private const int EMultimedia = 1;
    private const int ECommunications = 2;
    private const int DeviceStateActive = 1;
    private const int StgmRead = 0;
    private static readonly Guid IidIAudioEndpointVolume = new("5CDF2C82-841E-4546-9722-0CF74078229A");
    private static readonly Guid IidIAudioSessionManager2 = new("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
    private static PropertyKey FriendlyNameKey = new(new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"), 14);

    [StructLayout(LayoutKind.Sequential)]
    private struct PropertyKey
    {
        public Guid FmtId;
        public uint PId;
        public PropertyKey(Guid fmtId, uint pId)
        {
            FmtId = fmtId;
            PId = pId;
        }
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct PropVariant
    {
        [FieldOffset(0)] public ushort Vt;
        [FieldOffset(8)] public IntPtr PtrValue;
    }

    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumeratorComObject { }

    [ComImport]
    [Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")]
    private class CPolicyConfigClient { }

    [ComImport]
    [Guid("F8679F50-850A-41CF-9C72-430F290290C8")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPolicyConfig
    {
        [PreserveSig] int GetMixFormat([MarshalAs(UnmanagedType.LPWStr)] string deviceId, out IntPtr format);
        [PreserveSig] int GetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string deviceId, int bDefault, out IntPtr format);
        [PreserveSig] int ResetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string deviceId);
        [PreserveSig] int SetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string deviceId, IntPtr endpointFormat, IntPtr mixFormat);
        [PreserveSig] int GetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string deviceId, int bDefault, out long defaultPeriod, out long minPeriod);
        [PreserveSig] int SetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string deviceId, ref long defaultPeriod);
        [PreserveSig] int GetShareMode([MarshalAs(UnmanagedType.LPWStr)] string deviceId, IntPtr mode);
        [PreserveSig] int SetShareMode([MarshalAs(UnmanagedType.LPWStr)] string deviceId, IntPtr mode);
        [PreserveSig] int GetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string deviceId, ref PropertyKey key, out PropVariant value);
        [PreserveSig] int SetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string deviceId, ref PropertyKey key, ref PropVariant value);
        [PreserveSig] int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string deviceId, int role);
        [PreserveSig] int SetEndpointVisibility([MarshalAs(UnmanagedType.LPWStr)] string deviceId, int visible);
    }

    [ComImport]
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection? devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice? endpoint);
        [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice? device);
        [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr client);
        [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr client);
    }

    [ComImport]
    [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceCollection
    {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int Item(uint index, out IMMDevice? device);
    }

    [ComImport]
    [Guid("D666063F-1587-4E43-81F1-B948E807363F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object? iface);
        [PreserveSig] int OpenPropertyStore(int stgmAccess, out IPropertyStore? properties);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetState(out int state);
    }

    [ComImport]
    [Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPropertyStore
    {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int GetAt(uint index, out PropertyKey key);
        [PreserveSig] int GetValue(ref PropertyKey key, out PropVariant value);
        [PreserveSig] int SetValue(ref PropertyKey key, ref PropVariant value);
        [PreserveSig] int Commit();
    }

    [ComImport]
    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioEndpointVolume
    {
        [PreserveSig] int RegisterControlChangeNotify(IntPtr notify);
        [PreserveSig] int UnregisterControlChangeNotify(IntPtr notify);
        [PreserveSig] int GetChannelCount(out uint channelCount);
        [PreserveSig] int SetMasterVolumeLevel(float levelDb, ref Guid eventContext);
        [PreserveSig] int SetMasterVolumeLevelScalar(float level, ref Guid eventContext);
        [PreserveSig] int GetMasterVolumeLevel(out float levelDb);
        [PreserveSig] int GetMasterVolumeLevelScalar(out float level);
        [PreserveSig] int SetChannelVolumeLevel(uint channelNumber, float levelDb, ref Guid eventContext);
        [PreserveSig] int SetChannelVolumeLevelScalar(uint channelNumber, float level, ref Guid eventContext);
        [PreserveSig] int GetChannelVolumeLevel(uint channelNumber, out float levelDb);
        [PreserveSig] int GetChannelVolumeLevelScalar(uint channelNumber, out float level);
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool isMuted, ref Guid eventContext);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool isMuted);
        [PreserveSig] int GetVolumeStepInfo(out uint step, out uint stepCount);
        [PreserveSig] int VolumeStepUp(ref Guid eventContext);
        [PreserveSig] int VolumeStepDown(ref Guid eventContext);
        [PreserveSig] int QueryHardwareSupport(out uint hardwareSupportMask);
        [PreserveSig] int GetVolumeRange(out float minDb, out float maxDb, out float incrementDb);
    }

    [ComImport]
    [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(ref Guid sessionGuid, uint streamFlags, out IntPtr sessionControl);
        [PreserveSig] int GetSimpleAudioVolume(ref Guid sessionGuid, uint streamFlags, out IntPtr audioVolume);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator? sessionEnum);
        [PreserveSig] int RegisterSessionNotification(IntPtr notification);
        [PreserveSig] int UnregisterSessionNotification(IntPtr notification);
        [PreserveSig] int RegisterDuckNotification([MarshalAs(UnmanagedType.LPWStr)] string sessionId, IntPtr notification);
        [PreserveSig] int UnregisterDuckNotification(IntPtr notification);
    }

    [ComImport]
    [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioSessionEnumerator
    {
        [PreserveSig] int GetCount(out int sessionCount);
        [PreserveSig] int GetSession(int sessionIndex, out IAudioSessionControl2? session);
    }

    [ComImport]
    [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioSessionControl2
    {
        // IAudioSessionControl methods
        [PreserveSig] int GetState(out int state);
        [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string displayName);
        [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string value, ref Guid eventContext);
        [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
        [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string value, ref Guid eventContext);
        [PreserveSig] int GetGroupingParam(out Guid groupingId);
        [PreserveSig] int SetGroupingParam(ref Guid groupingId, ref Guid eventContext);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr newNotifications);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr newNotifications);
        // IAudioSessionControl2 methods
        [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string retVal);
        [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string retVal);
        [PreserveSig] int GetProcessId(out uint retVal);
        [PreserveSig] int IsSystemSoundsSession();
        [PreserveSig] int SetDuckingPreference([MarshalAs(UnmanagedType.Bool)] bool optOut);
    }

    [ComImport]
    [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface ISimpleAudioVolume
    {
        [PreserveSig] int SetMasterVolume(float fLevel, ref Guid eventContext);
        [PreserveSig] int GetMasterVolume(out float pfLevel);
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid eventContext);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    [DllImport("ole32.dll")]
    private static extern int PropVariantClear(ref PropVariant pvar);

    public AudioSnapshot GetSnapshot()
    {
        IMMDeviceEnumerator? enumerator = null;
        IMMDevice? device = null;
        IAudioEndpointVolume? volume = null;

        try
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            if (enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out device) != 0 || device is null)
                return new AudioSnapshot { Available = false, DeviceName = "No output device" };

            Guid iid = IidIAudioEndpointVolume;
            if (device.Activate(ref iid, 23, IntPtr.Zero, out object? obj) != 0 || obj is not IAudioEndpointVolume vol)
                return new AudioSnapshot { Available = false, DeviceName = "Audio unavailable" };

            volume = vol;
            volume.GetMasterVolumeLevelScalar(out float scalar);
            volume.GetMute(out bool muted);

            return new AudioSnapshot
            {
                Available = true,
                VolumePercent = (int)Math.Clamp(Math.Round(scalar * 100f), 0, 100),
                IsMuted = muted,
                DeviceName = ReadFriendlyName(device)
            };
        }
        catch
        {
            return new AudioSnapshot { Available = false, DeviceName = "Audio unavailable" };
        }
        finally
        {
            if (volume is not null) Marshal.ReleaseComObject(volume);
            if (device is not null) Marshal.ReleaseComObject(device);
            if (enumerator is not null) Marshal.ReleaseComObject(enumerator);
        }
    }

    public AudioMixerSnapshot GetMixerSnapshot()
    {
        var result = new AudioMixerSnapshot();
        IMMDeviceEnumerator? enumerator = null;
        IMMDeviceCollection? collection = null;
        IMMDevice? defaultDev = null;
        IAudioSessionManager2? mgr = null;
        IAudioSessionEnumerator? sessionEnum = null;

        try
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            string defaultId = "";
            if (enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out defaultDev) == 0 && defaultDev is not null)
            {
                defaultDev.GetId(out defaultId);
            }

            if (enumerator.EnumAudioEndpoints(ERender, DeviceStateActive, out collection) == 0 && collection is not null)
            {
                collection.GetCount(out uint count);
                for (uint i = 0; i < count; i++)
                {
                    if (collection.Item(i, out IMMDevice? dev) != 0 || dev is null) continue;
                    try
                    {
                        dev.GetId(out string id);
                        result.Devices.Add(new AudioDeviceInfo
                        {
                            Id = id ?? "",
                            Name = ReadFriendlyName(dev),
                            IsDefault = !string.IsNullOrEmpty(defaultId) && id == defaultId
                        });
                    }
                    finally
                    {
                        Marshal.ReleaseComObject(dev);
                    }
                }
            }

            if (defaultDev is not null)
            {
                Guid iidMgr = IidIAudioSessionManager2;
                if (defaultDev.Activate(ref iidMgr, 23, IntPtr.Zero, out object? mgrObj) == 0 && mgrObj is IAudioSessionManager2 sessionMgr)
                {
                    mgr = sessionMgr;
                    if (mgr.GetSessionEnumerator(out sessionEnum) == 0 && sessionEnum is not null)
                    {
                        sessionEnum.GetCount(out int sCount);
                        var seenPids = new HashSet<int>();
                        for (int i = 0; i < sCount; i++)
                        {
                            if (sessionEnum.GetSession(i, out IAudioSessionControl2? ctrl) != 0 || ctrl is null) continue;
                            try
                            {
                                ctrl.GetState(out int state);
                                if (state == 2 /* Expired */) continue;

                                ctrl.GetProcessId(out uint pidRaw);
                                int pid = (int)pidRaw;
                                if (ctrl.IsSystemSoundsSession() == 0)
                                    continue; // Skip system sounds entry for cleaner mixer.
                                if (pid <= 0 || !seenPids.Add(pid))
                                    continue;

                                if (ctrl is not ISimpleAudioVolume simpleVol)
                                    continue;

                                simpleVol.GetMasterVolume(out float volScalar);
                                simpleVol.GetMute(out bool muted);

                                string name = ResolveAppName(pid, ctrl);
                                result.Sessions.Add(new AudioAppSession
                                {
                                    Pid = pid,
                                    Name = name,
                                    VolumePercent = (int)Math.Clamp(Math.Round(volScalar * 100f), 0, 100),
                                    IsMuted = muted
                                });
                            }
                            finally
                            {
                                Marshal.ReleaseComObject(ctrl);
                            }
                        }
                    }
                }
            }
        }
        catch
        {
            // Return partial snapshot gracefully.
        }
        finally
        {
            if (sessionEnum is not null) Marshal.ReleaseComObject(sessionEnum);
            if (mgr is not null) Marshal.ReleaseComObject(mgr);
            if (defaultDev is not null) Marshal.ReleaseComObject(defaultDev);
            if (collection is not null) Marshal.ReleaseComObject(collection);
            if (enumerator is not null) Marshal.ReleaseComObject(enumerator);
        }

        result.Sessions = result.Sessions.OrderBy(s => s.Name, StringComparer.OrdinalIgnoreCase).ToList();
        return result;
    }

    public bool SetDefaultOutputDevice(string deviceId)
    {
        if (string.IsNullOrWhiteSpace(deviceId)) return false;
        IPolicyConfig? policy = null;
        try
        {
            policy = (IPolicyConfig)new CPolicyConfigClient();
            policy.SetDefaultEndpoint(deviceId, EConsole);
            policy.SetDefaultEndpoint(deviceId, EMultimedia);
            policy.SetDefaultEndpoint(deviceId, ECommunications);
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            if (policy is not null) Marshal.ReleaseComObject(policy);
        }
    }

    public void SetAppVolume(int pid, int percent)
    {
        float scalar = Math.Clamp(percent, 0, 100) / 100f;
        WithAppSession(pid, vol =>
        {
            Guid ctx = Guid.Empty;
            vol.SetMasterVolume(scalar, ref ctx);
            if (percent > 0) vol.SetMute(false, ref ctx);
        });
    }

    public void ToggleAppMute(int pid)
    {
        WithAppSession(pid, vol =>
        {
            vol.GetMute(out bool muted);
            Guid ctx = Guid.Empty;
            vol.SetMute(!muted, ref ctx);
        });
    }

    public AudioSnapshot SetVolumePercent(int percent)
    {
        float scalar = Math.Clamp(percent, 0, 100) / 100f;
        WithEndpoint(vol =>
        {
            Guid ctx = Guid.Empty;
            vol.SetMasterVolumeLevelScalar(scalar, ref ctx);
            if (percent > 0) vol.SetMute(false, ref ctx);
        });
        return GetSnapshot();
    }

    public AudioSnapshot ToggleMute()
    {
        WithEndpoint(vol =>
        {
            vol.GetMute(out bool muted);
            Guid ctx = Guid.Empty;
            vol.SetMute(!muted, ref ctx);
        });
        return GetSnapshot();
    }

    private static string ResolveAppName(int pid, IAudioSessionControl2 ctrl)
    {
        try
        {
            using var proc = Process.GetProcessById(pid);
            if (!string.IsNullOrWhiteSpace(proc.ProcessName))
            {
                string raw = proc.ProcessName.Trim();
                return raw.Length > 1 ? char.ToUpperInvariant(raw[0]) + raw[1..] : raw.ToUpperInvariant();
            }
        }
        catch
        {
            // Fallback to display name.
        }
        try
        {
            ctrl.GetDisplayName(out string dn);
            if (!string.IsNullOrWhiteSpace(dn) && !dn.StartsWith("@"))
                return dn;
        }
        catch { }
        return $"PID {pid}";
    }

    private static string ReadFriendlyName(IMMDevice device)
    {
        IPropertyStore? store = null;
        try
        {
            if (device.OpenPropertyStore(StgmRead, out store) == 0 && store is not null)
            {
                var key = FriendlyNameKey;
                if (store.GetValue(ref key, out PropVariant val) == 0)
                {
                    string name = val.Vt == 31 && val.PtrValue != IntPtr.Zero
                        ? Marshal.PtrToStringUni(val.PtrValue) ?? "Output"
                        : "Output";
                    PropVariantClear(ref val);
                    return name;
                }
            }
        }
        catch { }
        finally
        {
            if (store is not null) Marshal.ReleaseComObject(store);
        }
        return "Default Output";
    }

    private static void WithAppSession(int targetPid, Action<ISimpleAudioVolume> action)
    {
        IMMDeviceEnumerator? enumerator = null;
        IMMDevice? defaultDev = null;
        IAudioSessionManager2? mgr = null;
        IAudioSessionEnumerator? sessionEnum = null;

        try
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            if (enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out defaultDev) != 0 || defaultDev is null) return;

            Guid iidMgr = IidIAudioSessionManager2;
            if (defaultDev.Activate(ref iidMgr, 23, IntPtr.Zero, out object? mgrObj) != 0 || mgrObj is not IAudioSessionManager2 sessionMgr) return;

            mgr = sessionMgr;
            if (mgr.GetSessionEnumerator(out sessionEnum) != 0 || sessionEnum is null) return;

            sessionEnum.GetCount(out int count);
            for (int i = 0; i < count; i++)
            {
                if (sessionEnum.GetSession(i, out IAudioSessionControl2? ctrl) != 0 || ctrl is null) continue;
                try
                {
                    ctrl.GetProcessId(out uint pid);
                    if ((int)pid == targetPid && ctrl is ISimpleAudioVolume vol)
                    {
                        action(vol);
                    }
                }
                finally
                {
                    Marshal.ReleaseComObject(ctrl);
                }
            }
        }
        catch { }
        finally
        {
            if (sessionEnum is not null) Marshal.ReleaseComObject(sessionEnum);
            if (mgr is not null) Marshal.ReleaseComObject(mgr);
            if (defaultDev is not null) Marshal.ReleaseComObject(defaultDev);
            if (enumerator is not null) Marshal.ReleaseComObject(enumerator);
        }
    }

    private static void WithEndpoint(Action<IAudioEndpointVolume> action)
    {
        IMMDeviceEnumerator? enumerator = null;
        IMMDevice? device = null;
        IAudioEndpointVolume? volume = null;

        try
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            if (enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out device) != 0 || device is null) return;

            Guid iid = IidIAudioEndpointVolume;
            if (device.Activate(ref iid, 23, IntPtr.Zero, out object? obj) != 0 || obj is not IAudioEndpointVolume vol) return;

            volume = vol;
            action(volume);
        }
        catch { }
        finally
        {
            if (volume is not null) Marshal.ReleaseComObject(volume);
            if (device is not null) Marshal.ReleaseComObject(device);
            if (enumerator is not null) Marshal.ReleaseComObject(enumerator);
        }
    }
}
