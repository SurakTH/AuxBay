using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Threading.Tasks;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class PingMonitorService
{
    private const int MaxSamples = 40;
    private readonly List<double> _history = new();
    private readonly List<bool> _results = new();
    private string _currentHost = "1.1.1.1";

    public void SetHost(string host)
    {
        string trimmed = (host ?? "").Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return;
        if (!trimmed.Equals(_currentHost, StringComparison.OrdinalIgnoreCase))
        {
            _currentHost = trimmed;
            _history.Clear();
            _results.Clear();
        }
    }

    public async Task<PingSnapshot> SampleAsync()
    {
        string host = _currentHost;
        double? rtt = null;
        bool ok = false;

        try
        {
            using var ping = new Ping();
            var reply = await ping.SendPingAsync(host, 1500);
            if (reply.Status == IPStatus.Success)
            {
                rtt = reply.RoundtripTime;
                ok = true;
            }
        }
        catch
        {
            ok = false;
        }

        _results.Add(ok);
        if (_results.Count > MaxSamples) _results.RemoveAt(0);

        _history.Add(rtt ?? 0);
        if (_history.Count > MaxSamples) _history.RemoveAt(0);

        var valid = _history.Where((_, i) => _results[i]).ToList();
        double avg = valid.Count > 0 ? Math.Round(valid.Average(), 1) : 0;
        double jitter = 0;
        if (valid.Count >= 2)
        {
            double diffSum = 0;
            for (int i = 1; i < valid.Count; i++)
            {
                diffSum += Math.Abs(valid[i] - valid[i - 1]);
            }
            jitter = Math.Round(diffSum / (valid.Count - 1), 1);
        }

        int lost = _results.Count(r => !r);
        double lossPct = _results.Count > 0 ? Math.Round(100.0 * lost / _results.Count, 1) : 0;

        return new PingSnapshot
        {
            Host = host,
            CurrentMs = rtt,
            AvgMs = avg,
            JitterMs = jitter,
            LossPercent = lossPct,
            LocalIp = GetLocalIpv4(),
            Online = ok,
            HistoryMs = _history.ToList()
        };
    }

    private static string GetLocalIpv4()
    {
        try
        {
            foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (nic.OperationalStatus != OperationalStatus.Up) continue;
                if (nic.NetworkInterfaceType is NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel) continue;

                foreach (var addr in nic.GetIPProperties().UnicastAddresses)
                {
                    if (addr.Address.AddressFamily == AddressFamily.InterNetwork)
                    {
                        return addr.Address.ToString();
                    }
                }
            }
        }
        catch
        {
            // Ignore network enum errors.
        }
        return "0.0.0.0";
    }
}
