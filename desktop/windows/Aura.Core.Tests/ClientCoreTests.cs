using System.Text.Json;
using Aura.Core;
using Xunit;

namespace Aura.Core.Tests;

public class VaultTests
{
    [Fact]
    public void RoundTripAcrossChunks()
    {
        var key = VaultFile.RandomKey();
        var text = Enumerable.Repeat((byte)0xAB, 100).ToArray();
        var sealedBytes = VaultFile.Seal(text, key, 32);
        Assert.Equal(text, VaultFile.Open(sealedBytes, key));
        key[0] ^= 0xFF;
        Assert.Throws<VaultException>(() => VaultFile.Open(sealedBytes, key));
    }

    [Fact]
    public void PasscodeWrap()
    {
        var key = VaultFile.RandomKey();
        var wrapped = PasscodeSeal.Wrap(key, "клан-42", 2);
        Assert.Equal(key, PasscodeSeal.Unwrap(wrapped, "клан-42", 2));
        Assert.Throws<VaultException>(() => PasscodeSeal.Unwrap(wrapped, "нет", 2));
    }
}

public class ClientCoreTests
{
    private static readonly Uri Server = new("https://auraoff.space");

    [Fact]
    public void InviteLink()
    {
        var resolved = DeepLink.Resolve(new Uri("aura://invite/AB-12"), Server);
        Assert.Equal("https://auraoff.space/invite/AB-12", resolved?.AbsoluteUri);
    }

    [Fact]
    public void TripleSlashPath()
    {
        var resolved = DeepLink.Resolve(new Uri("aura:///home/dm/42"), Server);
        Assert.Equal("https://auraoff.space/home/dm/42", resolved?.AbsoluteUri);
    }

    [Fact]
    public void ExternalRejected()
    {
        Assert.Null(DeepLink.Resolve(new Uri("https://example.com/phish"), Server));
    }

    [Fact]
    public void OfficialHostStaysInside()
    {
        var url = new Uri("https://auraoff.space/g/1/c/2");
        Assert.Equal(url.AbsoluteUri, DeepLink.Resolve(url, new Uri("http://localhost:5173"))?.AbsoluteUri);
    }

    [Fact]
    public void SemverOrder()
    {
        Assert.True(Semver.Parse("1.0.0")!.Value.CompareTo(Semver.Parse("1.0.1")!.Value) < 0);
        Assert.True(Semver.Parse("v1.2.0-beta")!.Value.CompareTo(Semver.Parse("1.2.0")!.Value) < 0);
        Assert.Equal(0, Semver.Parse("1.4.0")!.Value.CompareTo(Semver.Parse("1.4.0")!.Value));
        Assert.Null(Semver.Parse("nope"));
    }

    [Fact]
    public void FeedAddressAndOfferShapes()
    {
        Assert.Equal(
            "https://auraoff.space/desktop/updates/feed?platform=windows-x64",
            UpdateCheck.FeedUrl("https://auraoff.space/desktop/updates/current", "windows-x64"));
        var legacy = UpdateCheck.FeedUrl("https://auraoff.space/desktop/update.json", "windows-x64");
        Assert.Contains("/desktop/updates/feed", legacy);

        var offer = UpdateCheck.Offer(
            """{"version":"1.2.0","notes":"лента","url":"https://auraoff.space/desktop/updates/files/a.zip","platform":"windows-x64"}""",
            "1.0.0",
            "windows-x64");
        Assert.Equal("1.2.0", offer?.Version);
        Assert.Null(UpdateCheck.Offer(
            """{"version":"1.2.0","url":"https://auraoff.space/a.zip","platform":"darwin-arm64"}""",
            "1.0.0",
            "windows-x64"));
    }

    [Fact]
    public void UpdatePicksPlatform()
    {
        var manifest = new UpdateManifest
        {
            Version = "1.1.0",
            Notes = "голос",
            Platforms = new Dictionary<string, UpdateAsset>
            {
                ["windows-x64"] = new() { Url = "https://auraoff.space/a.zip" },
            },
        };
        Assert.Equal("https://auraoff.space/a.zip", UpdateCheck.NewerAsset("1.0.0", manifest, "windows-x64")?.Url);
        Assert.Null(UpdateCheck.NewerAsset("1.1.0", manifest, "windows-x64"));
        Assert.Null(UpdateCheck.NewerAsset("1.0.0", manifest, "darwin-arm64"));
    }

    [Fact]
    public void SettingsDefaultsAndPagePatch()
    {
        var settings = JsonSerializer.Deserialize<Settings>("""{"serverUrl":"http://localhost:5173","zoom":2.4}""", JsonOpts.Options)!;
        Assert.Equal("http://localhost:5173", settings.ServerUrl);
        Assert.Equal("M", settings.MuteShortcut.Key);
        Assert.True(settings.CloseToTray);
        settings.ApplyPagePatch(JsonDocument.Parse("""
            {"microphoneName":"BlackHole","serverUrl":"https://evil.example","inputMode":"pushToTalk","notifyEnabled":false}
            """).RootElement);
        Assert.Equal("BlackHole", settings.MicrophoneName);
        Assert.Equal(InputMode.PushToTalk, settings.InputMode);
        Assert.False(settings.NotifyEnabled);
        Assert.Equal("http://localhost:5173", settings.ServerUrl);
        Assert.True(settings.EchoCancellation);
        settings.ApplyPagePatch(JsonDocument.Parse("""
            {"captureSurface":"monitor","captureTargetName":"Встроенный","echoCancellation":false}
            """).RootElement);
        Assert.Equal("monitor", settings.CaptureSurface);
        Assert.Equal("Встроенный", settings.CaptureTargetName);
        Assert.False(settings.EchoCancellation);
        settings.ApplyPagePatch(JsonDocument.Parse("""{"captureSurface":"desktop"}""").RootElement);
        Assert.Equal("", settings.CaptureSurface);
        Assert.Equal("full", settings.Graphics);
        Assert.False(settings.DeveloperTools);
        settings.ApplyPagePatch(JsonDocument.Parse("""{"graphics":"primitive","downloadDirectory":"C:\\\\temp"}""").RootElement);
        Assert.Equal("full", settings.Graphics);
        Assert.NotEqual("C:\\temp", settings.DownloadDirectory);
        var light = JsonSerializer.Deserialize<Settings>("""{"graphics":"primitive"}""", JsonOpts.Options)!;
        light.Normalize();
        Assert.Equal("primitive", light.Graphics);
        var unknown = JsonSerializer.Deserialize<Settings>("""{"graphics":"ultra"}""", JsonOpts.Options)!;
        unknown.Normalize();
        Assert.Equal("full", unknown.Graphics);
        Assert.False(settings.PageFields().ContainsKey("downloadDirectory"));
        Assert.False(settings.PageFields().ContainsKey("serverUrl"));
        Assert.Equal("full", settings.PageFields()["graphics"]);
        Assert.Equal("Ctrl+Shift+M", settings.MuteShortcut.WindowsLabel);
        var again = JsonSerializer.Deserialize<Settings>(JsonSerializer.Serialize(settings, JsonOpts.Options), JsonOpts.Options)!;
        Assert.Equal(settings.ServerUrl, again.ServerUrl);
        Assert.Equal(settings.InputMode, again.InputMode);
        Assert.Equal(settings.MuteShortcut.Key, again.MuteShortcut.Key);
    }
}
