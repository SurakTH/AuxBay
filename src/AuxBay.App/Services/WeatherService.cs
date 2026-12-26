using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using AuxBay.App.Models;

namespace AuxBay.App.Services;

public sealed class WeatherService
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(8) };

    private WeatherSnapshot? _cached;
    private DateTimeOffset _cachedAt = DateTimeOffset.MinValue;
    private string _cachedKey = "";

    public async Task<WeatherSnapshot> GetWeatherAsync(string cityName, double lat, double lon, bool forceRefresh = false)
    {
        string key = $"{lat:F3},{lon:F3}";
        if (!forceRefresh && _cached is not null && _cachedKey == key && (DateTimeOffset.UtcNow - _cachedAt) < TimeSpan.FromMinutes(20))
        {
            return _cached;
        }

        try
        {
            string latStr = lat.ToString("F4", CultureInfo.InvariantCulture);
            string lonStr = lon.ToString("F4", CultureInfo.InvariantCulture);
            string url = $"https://api.open-meteo.com/v1/forecast?latitude={latStr}&longitude={lonStr}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&forecast_hours=13&timezone=auto";

            using var resp = await Http.GetAsync(url);
            resp.EnsureSuccessStatusCode();
            string json = await resp.Content.ReadAsStringAsync();

            var snapshot = ParseForecastJson(json, cityName, lat, lon);
            if (!snapshot.Available)
            {
                return snapshot;
            }

            _cached = snapshot;
            _cachedAt = DateTimeOffset.UtcNow;
            _cachedKey = key;
            return snapshot;
        }
        catch (Exception ex)
        {
            if (_cached is not null && _cachedKey == key)
            {
                return _cached;
            }
            return BuildError(cityName, lat, lon, ex.Message);
        }
    }

    public static WeatherSnapshot ParseForecastJson(string json, string cityName, double lat, double lon)
    {
        using var doc = JsonDocument.Parse(json);
        if (!doc.RootElement.TryGetProperty("current", out var current))
        {
            return BuildError(cityName, lat, lon, "Unexpected response format");
        }

        int code = current.TryGetProperty("weather_code", out var cEl) && cEl.ValueKind == JsonValueKind.Number ? cEl.GetInt32() : 0;
        var snapshot = new WeatherSnapshot
        {
            Available = true,
            LocationName = cityName,
            Latitude = lat,
            Longitude = lon,
            TemperatureC = Math.Round(current.TryGetProperty("temperature_2m", out var tEl) && tEl.ValueKind == JsonValueKind.Number ? tEl.GetDouble() : 0, 1),
            FeelsLikeC = Math.Round(current.TryGetProperty("apparent_temperature", out var fEl) && fEl.ValueKind == JsonValueKind.Number ? fEl.GetDouble() : 0, 1),
            HumidityPercent = current.TryGetProperty("relative_humidity_2m", out var hEl) && hEl.ValueKind == JsonValueKind.Number ? hEl.GetInt32() : 0,
            WindKph = Math.Round(current.TryGetProperty("wind_speed_10m", out var wEl) && wEl.ValueKind == JsonValueKind.Number ? wEl.GetDouble() : 0, 1),
            WeatherCode = code,
            ConditionLabel = MapWeatherCode(code),
            UpdatedAtIso = DateTimeOffset.Now.ToString("HH:mm")
        };

        if (doc.RootElement.TryGetProperty("daily", out var daily) && daily.ValueKind == JsonValueKind.Object)
        {
            if (daily.TryGetProperty("temperature_2m_max", out var maxArr) && maxArr.ValueKind == JsonValueKind.Array && maxArr.GetArrayLength() > 0 && maxArr[0].ValueKind == JsonValueKind.Number)
                snapshot.HighTempC = Math.Round(maxArr[0].GetDouble(), 1);
            if (daily.TryGetProperty("temperature_2m_min", out var minArr) && minArr.ValueKind == JsonValueKind.Array && minArr.GetArrayLength() > 0 && minArr[0].ValueKind == JsonValueKind.Number)
                snapshot.LowTempC = Math.Round(minArr[0].GetDouble(), 1);
            if (daily.TryGetProperty("precipitation_probability_max", out var rainArr) && rainArr.ValueKind == JsonValueKind.Array && rainArr.GetArrayLength() > 0 && rainArr[0].ValueKind == JsonValueKind.Number)
                snapshot.RainChancePercent = rainArr[0].GetInt32();
        }

        if (doc.RootElement.TryGetProperty("hourly", out var hourly) && hourly.ValueKind == JsonValueKind.Object &&
            hourly.TryGetProperty("time", out var timeArr) && timeArr.ValueKind == JsonValueKind.Array &&
            hourly.TryGetProperty("temperature_2m", out var tempArr) && tempArr.ValueKind == JsonValueKind.Array)
        {
            bool hasRain = hourly.TryGetProperty("precipitation_probability", out var hRainArr) && hRainArr.ValueKind == JsonValueKind.Array;
            bool hasCode = hourly.TryGetProperty("weather_code", out var hCodeArr) && hCodeArr.ValueKind == JsonValueKind.Array;

            int count = Math.Min(timeArr.GetArrayLength(), tempArr.GetArrayLength());
            int[] offsets = count >= 13 ? new[] { 3, 6, 9, 12 } : new[] { 1, 2, 3, 4 };

            foreach (int idx in offsets)
            {
                if (idx >= count) break;
                string rawTime = timeArr[idx].GetString() ?? "";
                string label = rawTime.Length >= 13 ? $"{rawTime.Substring(11, 2)}H" : rawTime;
                double tempVal = tempArr[idx].ValueKind == JsonValueKind.Number ? Math.Round(tempArr[idx].GetDouble(), 1) : 0;
                int rainVal = hasRain && idx < hRainArr.GetArrayLength() && hRainArr[idx].ValueKind == JsonValueKind.Number
                    ? hRainArr[idx].GetInt32()
                    : 0;
                int codeVal = hasCode && idx < hCodeArr.GetArrayLength() && hCodeArr[idx].ValueKind == JsonValueKind.Number
                    ? hCodeArr[idx].GetInt32()
                    : 0;

                snapshot.Hourly.Add(new WeatherHourlySlot
                {
                    TimeLabel = label,
                    TemperatureC = tempVal,
                    RainChancePercent = rainVal,
                    WeatherCode = codeVal
                });
            }
        }

        return snapshot;
    }

    public async Task<List<CitySearchResult>> SearchCitiesAsync(string query)
    {
        var results = new List<CitySearchResult>();
        if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 2)
            return results;

        try
        {
            string url = $"https://geocoding-api.open-meteo.com/v1/search?name={Uri.EscapeDataString(query.Trim())}&count=6&language=en&format=json";
            using var resp = await Http.GetAsync(url);
            resp.EnsureSuccessStatusCode();
            string json = await resp.Content.ReadAsStringAsync();

            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("results", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return results;

            foreach (var item in arr.EnumerateArray())
            {
                results.Add(new CitySearchResult
                {
                    Name = item.TryGetProperty("name", out var n) ? n.GetString() ?? "" : "",
                    Admin1 = item.TryGetProperty("admin1", out var a) ? a.GetString() ?? "" : "",
                    Country = item.TryGetProperty("country", out var c) ? c.GetString() ?? "" : "",
                    Latitude = item.TryGetProperty("latitude", out var lat) ? lat.GetDouble() : 0,
                    Longitude = item.TryGetProperty("longitude", out var lon) ? lon.GetDouble() : 0
                });
            }
        }
        catch
        {
            // Return empty list if offline.
        }

        return results;
    }

    private static WeatherSnapshot BuildError(string cityName, double lat, double lon, string error) => new()
    {
        Available = false,
        LocationName = cityName,
        Latitude = lat,
        Longitude = lon,
        ConditionLabel = "Offline",
        Error = error
    };

    public static string MapWeatherCode(int code) => code switch
    {
        0 => "Clear sky",
        1 => "Mainly clear",
        2 => "Partly cloudy",
        3 => "Overcast",
        45 or 48 => "Foggy",
        51 or 53 or 55 => "Drizzle",
        56 or 57 => "Freezing drizzle",
        61 or 63 or 65 => "Rain",
        66 or 67 => "Freezing rain",
        71 or 73 or 75 or 77 => "Snow",
        80 or 81 or 82 => "Rain showers",
        85 or 86 => "Snow showers",
        95 => "Thunderstorm",
        96 or 99 => "Thunderstorm + hail",
        _ => "Cloudy"
    };
}
