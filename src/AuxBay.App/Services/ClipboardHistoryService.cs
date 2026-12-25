using System;
using System.Collections.Generic;
using System.Linq;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class ClipboardHistoryService
{
    private const int MaxEntries = 30;
    private readonly List<ClipboardEntry> _entries = new();
    private readonly object _lock = new();

    public void Add(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return;
        string clean = text.Length > 4000 ? text[..4000] : text;

        lock (_lock)
        {
            if (_entries.Count > 0 && _entries[0].Text == clean)
                return;

            _entries.RemoveAll(e => e.Text == clean);
            _entries.Insert(0, new ClipboardEntry
            {
                Id = Guid.NewGuid().ToString("N")[..8],
                Text = clean,
                Timestamp = DateTime.Now.ToString("HH:mm:ss")
            });

            if (_entries.Count > MaxEntries)
            {
                _entries.RemoveRange(MaxEntries, _entries.Count - MaxEntries);
            }
        }
    }

    public List<ClipboardEntry> GetEntries()
    {
        lock (_lock)
        {
            return _entries.ToList();
        }
    }

    public void Clear()
    {
        lock (_lock)
        {
            _entries.Clear();
        }
    }
}
