using System;
using System.IO;
using System.Threading;
using System.Windows;

namespace AuxBay.App;

public partial class App : System.Windows.Application
{
    private Mutex? _singleInstanceMutex;

    protected override void OnStartup(StartupEventArgs e)
    {
        _singleInstanceMutex = new Mutex(true, @"Local\AuxBay_SingleInstance", out bool createdNew);
        if (!createdNew)
        {
            Shutdown();
            return;
        }

        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            LogCrash(args.ExceptionObject?.ToString() ?? "Unknown unhandled exception");
        };

        DispatcherUnhandledException += (_, args) =>
        {
            LogCrash(args.Exception.ToString());
            args.Handled = true;
        };

        base.OnStartup(e);
    }

    public void ReleaseSingleInstanceMutex()
    {
        try
        {
            _singleInstanceMutex?.ReleaseMutex();
        }
        catch
        {
            // May not own mutex if already released.
        }
        _singleInstanceMutex?.Dispose();
        _singleInstanceMutex = null;
    }

    public bool TryReacquireSingleInstanceMutex()
    {
        if (_singleInstanceMutex is not null) return true;
        try
        {
            _singleInstanceMutex = new Mutex(true, @"Local\AuxBay_SingleInstance", out bool createdNew);
            if (!createdNew)
            {
                _singleInstanceMutex.Dispose();
                _singleInstanceMutex = null;
                return false;
            }
            return true;
        }
        catch
        {
            return false;
        }
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _singleInstanceMutex?.Dispose();
        base.OnExit(e);
    }

    private static void LogCrash(string message)
    {
        try
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AuxBay");
            Directory.CreateDirectory(dir);
            File.AppendAllText(
                Path.Combine(dir, "crash.log"),
                $"[{DateTime.Now:O}] {message}{Environment.NewLine}{Environment.NewLine}");
        }
        catch
        {
            // Swallow logging errors during crash handling.
        }
    }
}
