using System.Runtime.InteropServices;

namespace AuxBay.App.Services;

public static class FullscreenGameDetector
{
    private const int QunsRunningD3dFullScreen = 3;

    [DllImport("shell32.dll")]
    private static extern int SHQueryUserNotificationState(out int pquns);

    public static bool IsFullscreenGameActive()
    {
        try
        {
            if (SHQueryUserNotificationState(out int state) == 0)
            {
                return state == QunsRunningD3dFullScreen;
            }
        }
        catch
        {
            // Default to false if shell API unavailable.
        }
        return false;
    }
}
