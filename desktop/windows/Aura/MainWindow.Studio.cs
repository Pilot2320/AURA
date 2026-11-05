using System.Globalization;
using System.Text.Json;
using System.Windows;
using System.Windows.Media;
using Aura.Core;
using Color = System.Windows.Media.Color;

namespace Aura.Desktop;

public partial class MainWindow
{
    private static readonly (string Token, string Resource)[] PaletteRoles =
    [
        ("bg", "Aura.Bg"), ("surface", "Aura.Card"), ("field", "Aura.Field"), ("text", "Aura.Text"),
        ("muted", "Aura.Hint"), ("line", "Aura.Line"), ("accent", "Aura.Accent"), ("onAccent", "Aura.OnAccent"),
    ];

    private Color captionBackground = Color.FromRgb(25, 29, 33);
    private Color captionText = Color.FromRgb(235, 240, 245);
    private Color captionBorder = Color.FromRgb(60, 70, 76);

    private void ApplyPalette(JsonElement data)
    {
        var colors = new Color[PaletteRoles.Length];
        for (var i = 0; i < colors.Length; i++)
        {
            if (!data.TryGetProperty(PaletteRoles[i].Token, out var value) ||
                value.ValueKind != JsonValueKind.String || value.GetString() is not { Length: 7 } raw ||
                raw[0] != '#' || !uint.TryParse(raw.AsSpan(1), NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture, out var rgb))
                return;
            colors[i] = Color.FromRgb((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb);
        }

        for (var i = 0; i < colors.Length; i++)
        {
            var brush = new SolidColorBrush(colors[i]);
            brush.Freeze();
            System.Windows.Application.Current.Resources[PaletteRoles[i].Resource] = brush;
        }

        captionBackground = colors[1];
        captionText = colors[3];
        captionBorder = colors[5];
        Web.DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, colors[0].R, colors[0].G, colors[0].B);
        ApplyWindowChrome();
        SettingsWindow.RefreshCaption(captionBackground, captionText, captionBorder);
    }

    private static int ColorRef(Color color) => color.R | (color.G << 8) | (color.B << 16);
    private static int DarkCaption(Color color) => (color.R * 299 + color.G * 587 + color.B * 114) < 128_000 ? 1 : 0;

    private void SaveStudio(JsonElement data)
    {
        if (data.ValueKind != JsonValueKind.Object ||
            !data.TryGetProperty("voice", out var voiceData) || voiceData.ValueKind != JsonValueKind.Object ||
            !data.TryGetProperty("background", out var background) || background.ValueKind != JsonValueKind.String ||
            !data.TryGetProperty("mask", out var mask) || mask.ValueKind != JsonValueKind.String ||
            !data.TryGetProperty("capture", out var captureData) || captureData.ValueKind != JsonValueKind.Object ||
            !data.TryGetProperty("noiseSuppression", out var noise) || noise.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) return;
        var voice = voiceData.Deserialize<VoiceStudioSettings>(JsonOpts.Options);
        var capture = captureData.Deserialize<StudioCaptureSettings>(JsonOpts.Options);
        if (voice is null || capture is null) return;
        DesktopState.Current.Update(settings =>
        {
            settings.StreamingBackground = background.GetString() ?? "off";
            settings.StreamingMask = mask.GetString() ?? "off";
            settings.StudioCapture = capture;
            settings.EchoCancellation = capture.EchoCancellation;
            settings.AutoGain = capture.AutoGainControl;
            settings.NoiseSuppression = noise.GetBoolean();
            settings.VoiceStudio = voice;
        });
    }

    private void SetStudioActive(bool active)
    {
        ToolsButton.SetResourceReference(System.Windows.Controls.Control.BorderBrushProperty, active ? "Aura.Accent" : "Aura.Line");
        ToolsButton.ToolTip = active ? "Закрыть студию (Ctrl+Shift+S)" : "Студия камеры и микрофона (Ctrl+Shift+S)";
    }
}
