using System.Text.Json;
using System.Text.Json.Serialization;

namespace Aura.Core;

public static class AppVersion
{
    public const string Current = "2.0.0";
    public const string DefaultServer = "https://auraoff.space";
    public const string DefaultUpdateManifest = "https://auraoff.space/desktop/updates/current";
}

public static class JsonOpts
{
    public static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };
}

public enum InputMode
{
    VoiceActivity,
    PushToTalk,
}

public sealed class Shortcut
{
    public string Key { get; set; } = "";
    public bool Command { get; set; }
    public bool Shift { get; set; }
    public bool Option { get; set; }
    public bool Control { get; set; }

    public bool IsBound => !string.IsNullOrEmpty(Key);

    public string WindowsLabel
    {
        get
        {
            if (!IsBound) return "Не назначено";
            var parts = new List<string>();
            if (Command || Control) parts.Add("Ctrl");
            if (Option) parts.Add("Alt");
            if (Shift) parts.Add("Shift");
            parts.Add(Key.Length == 1 ? Key.ToUpperInvariant() : Key);
            return string.Join("+", parts);
        }
    }
}

public sealed class Settings
{
    public static readonly HashSet<string> PageEditable = new(StringComparer.Ordinal)
    {
        "microphoneName", "speakerName", "cameraName", "inputMode", "notifyEnabled", "doNotDisturb",
        "echoCancellation", "noiseSuppression", "autoGain", "captureSurface", "captureTargetName",
    };

    public static string AllowedSurface(string? value) => value is "" or "monitor" or "window" or "browser" ? value : "";

    public int Schema { get; set; } = 1;
    public string ServerUrl { get; set; } = AppVersion.DefaultServer;
    public bool LaunchAtLogin { get; set; }
    public bool CloseToTray { get; set; } = true;
    public bool StartMinimized { get; set; }
    public bool NotifyEnabled { get; set; } = true;
    public bool NotifySound { get; set; } = true;
    public bool NotifyOnlyWhenHidden { get; set; } = true;
    public bool DoNotDisturb { get; set; }
    public string MicrophoneName { get; set; } = "";
    public string SpeakerName { get; set; } = "";
    public string CameraName { get; set; } = "";
    public bool EchoCancellation { get; set; } = true;
    public bool NoiseSuppression { get; set; } = true;
    public string StreamingBackground { get; set; } = "off";
    public string StreamingImage { get; set; } = "";
    public string StreamingMask { get; set; } = "off";
    public bool StreamingPerformance { get; set; }
    public StudioCaptureSettings? StudioCapture { get; set; }
    public VoiceStudioSettings VoiceStudio { get; set; } = new();
    public bool AutoGain { get; set; } = true;
    public string CaptureSurface { get; set; } = "";
    public string CaptureTargetName { get; set; } = "";
    public InputMode InputMode { get; set; } = InputMode.VoiceActivity;
    public bool PushToTalkEnabled { get; set; }
    public Shortcut PushToTalkShortcut { get; set; } = new() { Key = "V" };
    public bool GlobalMuteEnabled { get; set; } = true;
    public Shortcut MuteShortcut { get; set; } = new() { Key = "M", Command = true, Shift = true };
    public bool GlobalDeafenEnabled { get; set; } = true;
    public Shortcut DeafenShortcut { get; set; } = new() { Key = "D", Command = true, Shift = true };
    public bool MediaKeysMute { get; set; }
    public bool GamepadPushToTalk { get; set; }
    public bool Spellcheck { get; set; } = true;
    public double Zoom { get; set; } = 1;
    public bool AlwaysOnTop { get; set; }
    public bool HardwareAcceleration { get; set; } = true;
    /// full, balanced или primitive. Страница сама это поле не меняет.
    public string Graphics { get; set; } = "full";
    public bool DeveloperTools { get; set; }
    public string UpdateManifestUrl { get; set; } = AppVersion.DefaultUpdateManifest;
    public string DownloadDirectory { get; set; } = "";
    public double? WindowX { get; set; }
    public double? WindowY { get; set; }
    public double? WindowWidth { get; set; }
    public double? WindowHeight { get; set; }
    public bool WindowMaximized { get; set; }
    public bool LockEnabled { get; set; }
    public int LockAfterMinutes { get; set; }
    public bool HideFromCapture { get; set; }
    public bool ClearClipboard { get; set; }
    public int ClipboardSeconds { get; set; } = 20;

    public Uri ServerUri =>
        Uri.TryCreate(ServerUrl?.Trim(), UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps &&
        uri.UserInfo.Length == 0 ? uri : new Uri(AppVersion.DefaultServer);

    public void ApplyPagePatch(JsonElement patch)
    {
        if (patch.ValueKind != JsonValueKind.Object) return;
        foreach (var property in patch.EnumerateObject())
        {
            if (!PageEditable.Contains(property.Name)) continue;
            switch (property.Name)
            {
                case "microphoneName":
                    MicrophoneName = property.Value.GetString() ?? "";
                    break;
                case "speakerName":
                    SpeakerName = property.Value.GetString() ?? "";
                    break;
                case "cameraName":
                    CameraName = property.Value.GetString() ?? "";
                    break;
                case "echoCancellation" when property.Value.ValueKind is JsonValueKind.True or JsonValueKind.False:
                    EchoCancellation = property.Value.GetBoolean();
                    break;
                case "noiseSuppression" when property.Value.ValueKind is JsonValueKind.True or JsonValueKind.False:
                    NoiseSuppression = property.Value.GetBoolean();
                    break;
                case "autoGain" when property.Value.ValueKind is JsonValueKind.True or JsonValueKind.False:
                    AutoGain = property.Value.GetBoolean();
                    break;
                case "captureSurface":
                    CaptureSurface = AllowedSurface(property.Value.GetString());
                    break;
                case "captureTargetName":
                    CaptureTargetName = property.Value.GetString() ?? "";
                    break;
                case "inputMode":
                    if (Enum.TryParse<InputMode>(property.Value.GetString(), true, out var mode)) InputMode = mode;
                    break;
                case "notifyEnabled" when property.Value.ValueKind is JsonValueKind.True or JsonValueKind.False:
                    NotifyEnabled = property.Value.GetBoolean();
                    break;
                case "doNotDisturb" when property.Value.ValueKind is JsonValueKind.True or JsonValueKind.False:
                    DoNotDisturb = property.Value.GetBoolean();
                    break;
            }
        }
    }

    public void Normalize()
    {
        ServerUrl = ServerUri.AbsoluteUri;
        if (Graphics is not ("balanced" or "primitive")) Graphics = "full";
        Zoom = Math.Clamp(Zoom, 0.7, 1.6);
        CaptureSurface = AllowedSurface(CaptureSurface);
        if (StreamingImage is null || StreamingImage.Length > 700_000 ||
            !StreamingImage.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal)) StreamingImage = "";
        if (StreamingBackground == "image" && StreamingImage.Length == 0) StreamingBackground = "aurora";
        if (StreamingBackground is not ("blur" or "image") && !StudioCatalog.HasBackground(StreamingBackground)) StreamingBackground = "off";
        if (!StudioCatalog.HasMask(StreamingMask)) StreamingMask = "off";
        StudioCapture ??= new StudioCaptureSettings { Height = StreamingPerformance ? 360 : 720, Fps = StreamingPerformance ? 15 : 24 };
        StudioCapture.Normalize();
        StudioCapture.EchoCancellation = EchoCancellation;
        StudioCapture.AutoGainControl = AutoGain;
        VoiceStudio ??= new();
        VoiceStudio.Normalize();
    }

    public Dictionary<string, object?> PageFields() => new()
    {
        ["microphoneName"] = MicrophoneName,
        ["speakerName"] = SpeakerName,
        ["cameraName"] = CameraName,
        ["echoCancellation"] = EchoCancellation,
        ["noiseSuppression"] = NoiseSuppression,
        ["autoGain"] = AutoGain,
        ["captureSurface"] = CaptureSurface,
        ["captureTargetName"] = CaptureTargetName,
        ["inputMode"] = InputMode == InputMode.PushToTalk ? "pushToTalk" : "voiceActivity",
        ["notifyEnabled"] = NotifyEnabled,
        ["doNotDisturb"] = DoNotDisturb,
        ["spellcheck"] = Spellcheck,
        ["graphics"] = Graphics,
    };

    public static Settings Load(string path)
    {
        try
        {
            if (!File.Exists(path)) return new Settings();
            var settings = JsonSerializer.Deserialize<Settings>(File.ReadAllText(path), JsonOpts.Options) ?? new Settings();
            settings.Normalize();
            return settings;
        }
        catch
        {
            return new Settings();
        }
    }

    public void Save(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = path + ".tmp";
        File.WriteAllText(temporary, JsonSerializer.Serialize(this, JsonOpts.Options));
        File.Move(temporary, path, overwrite: true);
    }
}
