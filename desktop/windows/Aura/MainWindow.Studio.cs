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
    private static readonly Geometry BrandBlade = Geometry.Parse("M18.1 20 L21.9 20 L20 31.3 Z");
    private static readonly Geometry BrandCrown = Geometry.Parse("M17 8.7 L20 11.7 L23 8.7 L23 10.6 L20 13.6 L17 10.6 Z");
    private static readonly Geometry BrandRaven = Geometry.Parse("M12 48 L22 30 L48 27.5 L60 33.5 L98 46.5 L106 54 L96 52.5 L66 56 L54 63 L40 96 L30 66 Z");
    private static readonly Geometry BrandEye = Geometry.Parse("M33 38.5 L53 42.5 L36 46.5 Z");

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

        var brushes = new SolidColorBrush[colors.Length];
        for (var i = 0; i < colors.Length; i++)
        {
            var brush = new SolidColorBrush(colors[i]);
            brush.Freeze();
            brushes[i] = brush;
            System.Windows.Application.Current.Resources[PaletteRoles[i].Resource] = brush;
        }

        captionBackground = colors[1];
        captionText = colors[3];
        captionBorder = colors[5];
        Icon = CreateThemeIcon(brushes[0], brushes[3], brushes[6]);
        Web.DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, colors[0].R, colors[0].G, colors[0].B);
        ApplyWindowChrome();
        SettingsWindow.RefreshCaption(captionBackground, captionText, captionBorder);
    }

    private static DrawingImage CreateThemeIcon(SolidColorBrush background, SolidColorBrush text, SolidColorBrush accent)
    {
        // The website favicon uses a 40 × 40 view box and a mirrored pair of ravens.
        var drawing = new DrawingGroup();
        using (var context = drawing.Open())
        {
            context.DrawRoundedRectangle(background, null, new Rect(0, 0, 40, 40), 9, 9);
            context.DrawGeometry(text, null, BrandBlade);
            context.DrawGeometry(accent, null, BrandCrown);
            var outline = new System.Windows.Media.Pen(background, 4);
            for (var side = -1; side <= 1; side += 2)
            {
                var transform = Matrix.Identity;
                transform.Translate(-40, -50);
                transform.Scale(.1882, .1882);
                transform.Rotate(22);
                transform.Scale(side, 1);
                transform.Translate(20 + side * 5.27, 15.11);
                context.PushTransform(new MatrixTransform(transform));
                context.DrawGeometry(text, outline, BrandRaven);
                context.DrawGeometry(accent, null, BrandEye);
                context.Pop();
            }
        }
        var icon = new DrawingImage(drawing);
        icon.Freeze();
        return icon;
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
