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
    private string _lastPositionKey = "";
    private long _lastTimelineStampMs;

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
            var timeline = session.GetTimelineProperties();

            string title = props?.Title ?? "";
            string artist = props?.Artist ?? "";
            string album = props?.AlbumTitle ?? "";
            string appName = FormatAppName(session.SourceAppUserModelId ?? "");
            bool isPlaying = playback?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;

            double durationSec = 0;
            double positionSec = 0;
            long smtcUpdatedMs = 0;
            if (timeline is not null)
            {
                durationSec = Math.Max(0, (timeline.EndTime - timeline.StartTime).TotalSeconds);
                if (durationSec > 0)
                {
                    positionSec = Math.Clamp((timeline.Position - timeline.StartTime).TotalSeconds, 0, durationSec);
                }
                if (timeline.LastUpdatedTime > DateTimeOffset.MinValue)
                {
                    smtcUpdatedMs = timeline.LastUpdatedTime.ToUnixTimeMilliseconds();
                }
            }

            string thumbKey = $"{appName}|{title}|{artist}|{album}";
            if (thumbKey != _cachedThumbKey)
            {
                _cachedThumbKey = thumbKey;
                _cachedThumbDataUrl = await ReadThumbnailAsync(props?.Thumbnail);
            }

            double roundedPos = Math.Round(positionSec, 1);
            double roundedDur = Math.Round(durationSec, 1);
            string posKey = $"{thumbKey}|{isPlaying}|{roundedPos:F1}|{roundedDur:F1}|{smtcUpdatedMs}";
            if (posKey != _lastPositionKey)
            {
                _lastPositionKey = posKey;
                _lastTimelineStampMs = smtcUpdatedMs > 0
                    ? smtcUpdatedMs
                    : DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            }

            return new MediaSnapshot
            {
                HasSession = !string.IsNullOrWhiteSpace(title) || !string.IsNullOrWhiteSpace(artist),
                Title = title,
                Artist = artist,
                Album = album,
                AppName = appName,
                IsPlaying = isPlaying,
                ThumbnailDataUrl = _cachedThumbDataUrl,
                PositionSeconds = roundedPos,
                DurationSeconds = roundedDur,
                TimelineUpdatedAtMs = _lastTimelineStampMs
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
