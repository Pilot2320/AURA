using Aura.Core;
using Xunit;

namespace Aura.Core.Tests;

public class StudioSettingsTests
{
    [Fact]
    public void MigratesLegacyPerformanceAndRetainsAudioPreferences()
    {
        var settings = new Settings { StreamingPerformance = true, EchoCancellation = false, AutoGain = false };
        settings.Normalize();
        Assert.NotNull(settings.StudioCapture);
        Assert.Equal(360, settings.StudioCapture.Height);
        Assert.Equal(15, settings.StudioCapture.Fps);
        Assert.False(settings.StudioCapture.EchoCancellation);
        Assert.False(settings.StudioCapture.AutoGainControl);
    }

    [Fact]
    public void RecognizesCatalogEffectsAndNormalizesOutOfRangeCaptureSettings()
    {
        var settings = new Settings
        {
            StreamingBackground = "alpine",
            StreamingMask = "masquerade",
            StudioCapture = new() { Height = 8000, Fps = 120, Blur = 0, Matte = "unknown" },
        };
        settings.Normalize();
        Assert.Equal("alpine", settings.StreamingBackground);
        Assert.Equal("masquerade", settings.StreamingMask);
        Assert.Equal(720, settings.StudioCapture.Height);
        Assert.Equal(24, settings.StudioCapture.Fps);
        Assert.Equal(15, settings.StudioCapture.Blur);
        Assert.Equal("balanced", settings.StudioCapture.Matte);

        settings.StreamingBackground = "https://example.test/background";
        settings.StreamingMask = "unknown";
        settings.Normalize();
        Assert.Equal("off", settings.StreamingBackground);
        Assert.Equal("off", settings.StreamingMask);
    }
}
