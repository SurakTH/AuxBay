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
            string url = $"https://api.open-meteo.com/v1/forecast?latitude={latStr}&longitude={lonStr}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto";

            using var resp = await Http.GetAsync(url);
            resp.EnsureSuccessStatusCode();
            string json = await resp.Content.ReadAsStringAsync();

            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("current", out var current))
            {
                return BuildError(cityName, lat, lon, "Unexpected response format");
            }

            int code = current.TryGetProperty("weather_code", out var cEl) ? cEl.GetInt32() : 0;
            var snapshot = new WeatherSnapshot
            {
                Available = true,
                LocationName = cityName,
                Latitude = lat,
                Longitude = lon,
                TemperatureC = Math.Round(current.TryGetProperty("temperature_2m", out var tEl) ? tEl.GetDouble() : 0, 1),
                FeelsLikeC = Math.Round(current.TryGetProperty("apparent_temperature", out var fEl) ? fEl.GetDouble() : 0, 1),
                HumidityPercent = current.TryGetProperty("relative_humidity_2m", out var hEl) ? hEl.GetInt32() : 0,
                WindKph = Math.Round(current.TryGetProperty("wind_speed_10m", out var wEl) ? wEl.GetDouble() : 0, 1),
                WeatherCode = code,
                ConditionLabel = MapWeatherCode(code),
                UpdatedAtIso = DateTimeOffset.Now.ToString("HH:mm")
            };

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
