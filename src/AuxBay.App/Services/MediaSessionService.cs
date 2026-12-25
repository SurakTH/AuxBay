using System;
using System.IO;
using System.Threading.Tasks;
using AuxBay.App.Models;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace AuxBay.App.Services;

public sealed class MediaSessionService
{
    private GlobalSystemMediaTransportControlsSessionManager? _manager;
    private bool _initAttempted;
    private string _cachedThumbKey = "";
    private string? _cachedThumbDataUrl;

    public async Task<MediaSnapshot> GetSnapshotAsync()
    {
        try
        {
            if (!_initAttempted)
            {
                _initAttempted = true;
                _manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            }

            if (_manager is null)
            {
                return new MediaSnapshot { HasSession = false };
            }

            var session = _manager.GetCurrentSession();
            if (session is null)
            {
                return new MediaSnapshot { HasSession = false };
            }

            var props = await session.TryGetMediaPropertiesAsync();
            var playback = session.GetPlaybackInfo();

            string title = props?.Title ?? "";
            string artist = props?.Artist ?? "";
            string album = props?.AlbumTitle ?? "";
            string appName = FormatAppName(session.SourceAppUserModelId ?? "");
            bool isPlaying = playback?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;

            string thumbKey = $"{appName}|{title}|{artist}|{album}";
            if (thumbKey != _cachedThumbKey)
            {
                _cachedThumbKey = thumbKey;
                _cachedThumbDataUrl = await ReadThumbnailAsync(props?.Thumbnail);
            }

            return new MediaSnapshot
            {
                HasSession = !string.IsNullOrWhiteSpace(title) || !string.IsNullOrWhiteSpace(artist),
                Title = title,
                Artist = artist,
                Album = album,
                AppName = appName,
                IsPlaying = isPlaying,
                ThumbnailDataUrl = _cachedThumbDataUrl
            };
        }
        catch
        {
            return new MediaSnapshot { HasSession = false };
        }
    }

    public async Task ExecuteCommandAsync(string command)
    {
        try
        {
            if (_manager is null)
            {
                _manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            }

            var session = _manager?.GetCurrentSession();
            if (session is null) return;

            switch (command.ToLowerInvariant())
            {
                case "playpause":
                case "toggle":
                    await session.TryTogglePlayPauseAsync();
                    break;
                case "next":
                    await session.TrySkipNextAsync();
                    break;
                case "prev":
                case "previous":
                    await session.TrySkipPreviousAsync();
                    break;
            }
        }
        catch
        {
            // Ignore transient media session control errors.
        }
    }

    private static async Task<string?> ReadThumbnailAsync(IRandomAccessStreamReference? thumbRef)
    {
        if (thumbRef is null) return null;
        try
        {
            using IRandomAccessStreamWithContentType stream = await thumbRef.OpenReadAsync();
            if (stream.Size == 0 || stream.Size > 2_000_000)
                return null;

            using var netStream = stream.AsStreamForRead();
            using var ms = new MemoryStream();
            await netStream.CopyToAsync(ms);
            string contentType = string.IsNullOrWhiteSpace(stream.ContentType) ? "image/png" : stream.ContentType;
            return $"data:{contentType};base64,{Convert.ToBase64String(ms.ToArray())}";
        }
        catch
        {
            return null;
        }
    }

    private static string FormatAppName(string rawId)
    {
        if (string.IsNullOrWhiteSpace(rawId)) return "Media";
        string lower = rawId.ToLowerInvariant();
        if (lower.Contains("spotify")) return "Spotify";
        if (lower.Contains("chrome")) return "Chrome";
        if (lower.Contains("msedge") || lower.Contains("edge")) return "Edge";
        if (lower.Contains("firefox")) return "Firefox";
        if (lower.Contains("vlc")) return "VLC";
        if (lower.Contains("applemusic")) return "Apple Music";
        if (lower.Contains("youtube")) return "YouTube";
        if (lower.Contains("zune") || lower.Contains("media")) return "Media Player";

        string trimmed = rawId.Split('!')[0];
        if (trimmed.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
            trimmed = trimmed[..^4];
        return trimmed.Length > 18 ? trimmed[..18] : trimmed;
    }
}
