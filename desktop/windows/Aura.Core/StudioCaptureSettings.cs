using System.Text.Json;

namespace Aura.Core;

public static class StudioCatalog
{
    private const string Resource = "Aura.StudioCatalog.json";
    private static readonly JsonElement Catalog = Read();

    public static Stream Open() => typeof(StudioCatalog).Assembly.GetManifestResourceStream(Resource)!;

    public static bool HasBackground(string id) => Contains("backgrounds", id);
    public static bool HasMask(string id) => Contains("masks", id);

    private static bool Contains(string group, string id) =>
        Catalog.GetProperty(group).EnumerateArray().Any(item => item.GetProperty("id").GetString() == id);

    private static JsonElement Read()
    {
        using var stream = Open();
        using var document = JsonDocument.Parse(stream);
        return document.RootElement.Clone();
    }
}

public sealed record StudioCaptureSettings
{
    public int Height { get; set; } = 720;
    public int Fps { get; set; } = 24;
    public bool MirrorPreview { get; set; } = true;
    public int Brightness { get; set; } = 100;
    public int Contrast { get; set; } = 100;
    public int Saturation { get; set; } = 100;
    public int Zoom { get; set; } = 100;
    public int Blur { get; set; } = 55;
    public string Matte { get; set; } = "balanced";
    public bool EchoCancellation { get; set; } = true;
    public bool AutoGainControl { get; set; } = true;
    public bool Mono { get; set; }

    public void Normalize()
    {
        if (Height is not (360 or 540 or 720 or 1080)) Height = 720;
        if (Fps is not (15 or 24 or 30 or 60)) Fps = 24;
        Brightness = Math.Clamp(Brightness, 65, 145);
        Contrast = Math.Clamp(Contrast, 70, 150);
        Saturation = Math.Clamp(Saturation, 0, 150);
        Zoom = Math.Clamp(Zoom, 100, 180);
        Blur = Math.Clamp(Blur, 15, 100);
        if (Matte is not ("detail" or "privacy")) Matte = "balanced";
    }
}
