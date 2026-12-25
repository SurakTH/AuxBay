using System;
using System.Runtime.InteropServices;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class AudioVolumeService
{
    private const int ERender = 0;
    private const int EConsole = 0;
    private const int StgmRead = 0;
    private static readonly Guid IidIAudioEndpointVolume = new("5CDF2C82-841E-4546-9722-0CF74078229A");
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
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice? endpoint);
        [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice? device);
        [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr client);
        [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr client);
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

    // Exact vtable order matching Endpointvolume.h IAudioEndpointVolume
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

    [DllImport("ole32.dll")]
    private static extern int PropVariantClear(ref PropVariant pvar);

    public AudioSnapshot GetSnapshot()
    {
        IMMDeviceEnumerator? enumerator = null;
        IMMDevice? device = null;
        IAudioEndpointVolume? volume = null;
        IPropertyStore? store = null;

        try
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            if (enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out device) != 0 || device is null)
                return new AudioSnapshot { Available = false, DeviceName = "No output device" };

            Guid iid = IidIAudioEndpointVolume;
            if (device.Activate(ref iid, 23 /* CLSCTX_ALL */, IntPtr.Zero, out object? obj) != 0 || obj is not IAudioEndpointVolume vol)
                return new AudioSnapshot { Available = false, DeviceName = "Audio unavailable" };

            volume = vol;
            volume.GetMasterVolumeLevelScalar(out float scalar);
            volume.GetMute(out bool muted);

            string deviceName = "Default Output";
            if (device.OpenPropertyStore(StgmRead, out store) == 0 && store is not null)
            {
                var key = FriendlyNameKey;
                if (store.GetValue(ref key, out PropVariant val) == 0)
                {
                    if (val.Vt == 31 /* VT_LPWSTR */ && val.PtrValue != IntPtr.Zero)
                    {
                        deviceName = Marshal.PtrToStringUni(val.PtrValue) ?? deviceName;
                    }
                    PropVariantClear(ref val);
                }
            }

            return new AudioSnapshot
            {
                Available = true,
                VolumePercent = (int)Math.Clamp(Math.Round(scalar * 100f), 0, 100),
                IsMuted = muted,
                DeviceName = deviceName
            };
        }
        catch
        {
            return new AudioSnapshot { Available = false, DeviceName = "Audio unavailable" };
        }
        finally
        {
            if (store is not null) Marshal.ReleaseComObject(store);
            if (volume is not null) Marshal.ReleaseComObject(volume);
            if (device is not null) Marshal.ReleaseComObject(device);
            if (enumerator is not null) Marshal.ReleaseComObject(enumerator);
        }
    }

    public AudioSnapshot SetVolumePercent(int percent)
    {
        float scalar = Math.Clamp(percent, 0, 100) / 100f;
        WithEndpoint(vol =>
        {
            Guid ctx = Guid.Empty;
            vol.SetMasterVolumeLevelScalar(scalar, ref ctx);
            if (percent > 0)
            {
                vol.SetMute(false, ref ctx);
            }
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

    private static void WithEndpoint(Action<IAudioEndpointVolume> action)
    {
        IMMDeviceEnumerator? enumerator = null;
        IMMDevice? device = null;
        IAudioEndpointVolume? volume = null;

        try
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            if (enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out device) != 0 || device is null)
                return;

            Guid iid = IidIAudioEndpointVolume;
            if (device.Activate(ref iid, 23, IntPtr.Zero, out object? obj) != 0 || obj is not IAudioEndpointVolume vol)
                return;

            volume = vol;
            action(volume);
        }
        catch
        {
            // Ignore audio control failures when device disconnects.
        }
        finally
        {
            if (volume is not null) Marshal.ReleaseComObject(volume);
            if (device is not null) Marshal.ReleaseComObject(device);
            if (enumerator is not null) Marshal.ReleaseComObject(enumerator);
        }
    }
}
