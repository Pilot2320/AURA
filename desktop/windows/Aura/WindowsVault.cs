using System.IO.Compression;
using System.Security.Cryptography;
using Aura.Core;

namespace Aura.Desktop;

static class WindowsVault
{
    private static readonly byte[] Entropy = "space.auraoff.desktop"u8.ToArray();

    public static string Support { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AURA");
    public static string WebRoot { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Aura", "WebView2");
    public static string SettingsVault => Path.Combine(Support, "settings.vault");
    public static string ProfileVault => Path.Combine(Support, "profile.vault");
    public static string PasscodeWrap => Path.Combine(Support, "passcode.wrap");
    private static string KeyFile => Path.Combine(Support, "key.bin");

    public static bool PasscodeEnabled => File.Exists(PasscodeWrap);

    public static byte[] LoadOrCreateKey()
    {
        Directory.CreateDirectory(Support);
        if (File.Exists(KeyFile))
            return ProtectedData.Unprotect(File.ReadAllBytes(KeyFile), Entropy, DataProtectionScope.CurrentUser);
        var key = VaultFile.RandomKey();
        File.WriteAllBytes(KeyFile, ProtectedData.Protect(key, Entropy, DataProtectionScope.CurrentUser));
        return key;
    }

    public static void StoreKey(byte[] key)
    {
        Directory.CreateDirectory(Support);
        File.WriteAllBytes(KeyFile, ProtectedData.Protect(key, Entropy, DataProtectionScope.CurrentUser));
    }

    public static void DeleteKey()
    {
        if (File.Exists(KeyFile)) File.Delete(KeyFile);
    }

    public static Settings LoadSettings(byte[] key)
    {
        if (File.Exists(SettingsVault))
        {
            try
            {
                var plain = VaultFile.Open(File.ReadAllBytes(SettingsVault), key);
                var loaded = System.Text.Json.JsonSerializer.Deserialize<Settings>(plain, JsonOpts.Options) ?? new Settings();
                if (loaded.UpdateManifestUrl == "https://auraoff.space/desktop/update.json")
                    loaded.UpdateManifestUrl = AppVersion.DefaultUpdateManifest;
                loaded.Normalize();
                return loaded;
            }
            catch (Exception error)
            {
                Log.Error("Настройки хранилища: " + error.Message);
            }
        }
        var legacyPath = Path.Combine(Support, "settings.json");
        var legacy = Settings.Load(legacyPath);
        if (File.Exists(legacyPath))
        {
            try
            {
                Save(legacy, key);
                File.Delete(legacyPath);
            }
            catch (Exception error)
            {
                Log.Error(error.Message);
            }
        }
        return legacy;
    }

    public static void Save(Settings settings, byte[] key)
    {
        Directory.CreateDirectory(Support);
        var plain = System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(settings, JsonOpts.Options);
        var sealedBytes = VaultFile.Seal(plain, key);
        var temporary = SettingsVault + ".tmp";
        File.WriteAllBytes(temporary, sealedBytes);
        File.Move(temporary, SettingsVault, overwrite: true);
    }

    public static void UnsealProfile(byte[] key)
    {
        if (!File.Exists(ProfileVault) || DirectoryHasFiles(WebRoot)) return;
        var zip = Path.Combine(Path.GetTempPath(), "aura-profile-" + Guid.NewGuid().ToString("N") + ".zip");
        try
        {
            VaultFile.OpenFile(ProfileVault, zip, key);
            Directory.CreateDirectory(WebRoot);
            ZipFile.ExtractToDirectory(zip, WebRoot);
            File.Delete(ProfileVault);
        }
        catch (Exception error)
        {
            Log.Error("Не удалось открыть хранилище: " + error.Message);
        }
        finally
        {
            if (File.Exists(zip)) File.Delete(zip);
        }
    }

    public static void SealProfile(byte[] key)
    {
        if (!DirectoryHasFiles(WebRoot)) return;
        var zip = Path.Combine(Path.GetTempPath(), "aura-seal-" + Guid.NewGuid().ToString("N") + ".zip");
        try
        {
            if (File.Exists(ProfileVault)) File.Delete(ProfileVault);
            ZipFile.CreateFromDirectory(WebRoot, zip, CompressionLevel.Fastest, includeBaseDirectory: false);
            VaultFile.SealFile(zip, ProfileVault, key);
            Directory.Delete(WebRoot, recursive: true);
        }
        catch (Exception error)
        {
            Log.Error("Не удалось закрыть хранилище: " + error.Message);
        }
        finally
        {
            if (File.Exists(zip)) File.Delete(zip);
        }
    }

    private static bool DirectoryHasFiles(string path) =>
        Directory.Exists(path) && Directory.EnumerateFileSystemEntries(path).Any();
}
