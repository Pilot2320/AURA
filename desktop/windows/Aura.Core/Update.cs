namespace Aura.Core;

public readonly record struct Semver(int Major, int Minor, int Patch, string Prerelease) : IComparable<Semver>
{
    public static Semver? Parse(string raw)
    {
        var text = raw.Trim();
        if (text.StartsWith("v", StringComparison.OrdinalIgnoreCase)) text = text[1..];
        var dash = text.IndexOf('-');
        var numbers = (dash >= 0 ? text[..dash] : text).Split('.');
        var pre = dash >= 0 ? text[(dash + 1)..] : "";
        if (numbers.Length is < 1 or > 3) return null;
        if (!int.TryParse(numbers[0], out var major)) return null;
        var minor = 0;
        var patch = 0;
        if (numbers.Length > 1 && !int.TryParse(numbers[1], out minor)) return null;
        if (numbers.Length > 2 && !int.TryParse(numbers[2], out patch)) return null;
        return new Semver(major, minor, patch, pre);
    }

    public int CompareTo(Semver other)
    {
        var major = Major.CompareTo(other.Major);
        if (major != 0) return major;
        var minor = Minor.CompareTo(other.Minor);
        if (minor != 0) return minor;
        var patch = Patch.CompareTo(other.Patch);
        if (patch != 0) return patch;
        if (Prerelease == other.Prerelease) return 0;
        if (Prerelease.Length == 0) return 1;
        if (other.Prerelease.Length == 0) return -1;
        return string.CompareOrdinal(Prerelease, other.Prerelease);
    }
}

public sealed class UpdateAsset
{
    public string Url { get; set; } = "";
}

public sealed class UpdateManifest
{
    public string Version { get; set; } = "";
    public string? Notes { get; set; }
    public Dictionary<string, UpdateAsset> Platforms { get; set; } = new();
}

public sealed record UpdateOffer(string Version, string Notes, string Url, string Platform);

public static class UpdateCheck
{
    public static UpdateAsset? NewerAsset(string current, UpdateManifest manifest, string platform)
    {
        var have = Semver.Parse(current);
        var next = Semver.Parse(manifest.Version);
        if (have is null || next is null || have.Value.CompareTo(next.Value) >= 0) return null;
        return manifest.Platforms.TryGetValue(platform, out var asset) ? asset : null;
    }

    public static string? FeedUrl(string manifestUrl, string platform)
    {
        if (!Uri.TryCreate(manifestUrl, UriKind.Absolute, out var uri)) return null;
        var path = uri.AbsolutePath;
        string next;
        if (path.EndsWith("/current", StringComparison.Ordinal))
            next = path[..^"/current".Length] + "/feed";
        else if (path.EndsWith("/update.json", StringComparison.Ordinal))
            next = "/desktop/updates/feed";
        else if (path.EndsWith("/feed", StringComparison.Ordinal))
            next = path;
        else
            return null;
        var builder = new UriBuilder(uri) { Path = next, Query = "platform=" + Uri.EscapeDataString(platform) };
        return builder.Uri.AbsoluteUri;
    }

    public static UpdateOffer? Offer(string json, string current, string platform)
    {
        using var document = System.Text.Json.JsonDocument.Parse(json);
        return Offer(document.RootElement, current, platform);
    }

    public static UpdateOffer? Offer(System.Text.Json.JsonElement json, string current, string platform)
    {
        if (json.ValueKind != System.Text.Json.JsonValueKind.Object) return null;
        if (json.TryGetProperty("update", out var update) && Direct(update, current, platform) is UpdateOffer nested)
            return nested;
        if (Direct(json, current, platform) is UpdateOffer direct)
            return direct;
        if (!json.TryGetProperty("version", out var versionEl) || versionEl.GetString() is not string version)
            return null;
        if (!json.TryGetProperty("platforms", out var platforms) || !platforms.TryGetProperty(platform, out var asset))
            return null;
        if (!asset.TryGetProperty("url", out var urlEl) || urlEl.GetString() is not string url || url.Length == 0)
            return null;
        if (!IsNewer(version, current)) return null;
        var notes = json.TryGetProperty("notes", out var notesEl) ? notesEl.GetString() ?? "" : "";
        return new UpdateOffer(version, notes, url, platform);
    }

    private static UpdateOffer? Direct(System.Text.Json.JsonElement json, string current, string platform)
    {
        if (!json.TryGetProperty("version", out var versionEl) || versionEl.GetString() is not string version)
            return null;
        if (!json.TryGetProperty("url", out var urlEl) || urlEl.GetString() is not string url || url.Length == 0)
            return null;
        if (json.TryGetProperty("platform", out var platformEl) && platformEl.GetString() is string announced &&
            announced.Length > 0 && announced != platform)
            return null;
        if (!IsNewer(version, current)) return null;
        var notes = json.TryGetProperty("notes", out var notesEl) ? notesEl.GetString() ?? "" : "";
        return new UpdateOffer(version, notes, url, platform);
    }

    private static bool IsNewer(string version, string current)
    {
        var have = Semver.Parse(current);
        var next = Semver.Parse(version);
        return have is not null && next is not null && have.Value.CompareTo(next.Value) < 0;
    }
}
