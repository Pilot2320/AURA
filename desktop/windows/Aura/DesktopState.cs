using System.Net;
using System.Text;
using System.Text.Json;
using Aura.Core;
using Profile = Aura.Core.Settings;
using Microsoft.Web.WebView2.Core;

namespace Aura.Desktop;

public interface IShell
{
    void Load(string url);
    void Reload();
    void GoBack();
    void GoForward();
    void SetZoom(double zoom);
    Task EvaluateAsync(string script);
    void ShowFind();
    Task DownloadAsync(string url, string filename);
    void Minimize();
    void ToggleMaximize();
    void CloseToTray();
    void ToggleFullScreen();
    void Flash();
    void SetBadge(int count);
    void SetAlwaysOnTop(bool value);
    void ShowMain();
    CoreWebView2CookieManager? Cookies { get; }
}

public sealed class DesktopState
{
    public static DesktopState Current { get; } = new();

    public Profile Settings { get; private set; }
    public IShell? Shell { get; set; }
    public List<DeviceItem> Devices { get; private set; } = new();
    public Dictionary<string, List<string>> WebDeviceNames { get; } = new();
    public string UpdateLabel { get; private set; } = "Обновления ещё не проверялись";
    public bool UpdateBusy { get; private set; }
    public UpdateTransfer? UpdateProgress { get; private set; }
    public string Presence { get; private set; } = "online";
    public string Activity { get; private set; } = "";
    public bool OpenedWithLink { get; private set; }
    public bool Unlocked { get; private set; }
    public bool NeedsPasscode { get; private set; }
    public string LockError { get; private set; } = "";
    public UpdateOffer? AvailableUpdate { get; private set; }
    public event Action? Changed;
    private byte[]? contentKey;
    private DateTime lastInput = DateTime.UtcNow;
    private CancellationTokenSource? updates;
    private string? dismissedUpdate;
    private readonly HashSet<string> announcedUpdates = new();

    public string SettingsPath { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AURA", "settings.json");

    private DesktopState()
    {
        Settings = new Profile();
    }

    public void OpenVault()
    {
        if (WindowsVault.PasscodeEnabled)
        {
            NeedsPasscode = true;
            Unlocked = false;
            Changed?.Invoke();
            return;
        }
        contentKey = WindowsVault.LoadOrCreateKey();
        Reveal();
    }

    public void SubmitPasscode(string passcode)
    {
        if (!NeedsPasscode || Unlocked) return;
        try
        {
            contentKey = PasscodeSeal.Unwrap(File.ReadAllBytes(WindowsVault.PasscodeWrap), passcode);
            LockError = "";
            Reveal();
        }
        catch
        {
            LockError = "Неверный код";
            Changed?.Invoke();
        }
    }

    public void EnablePasscode(string passcode)
    {
        if (passcode.Length < 4) throw new InvalidOperationException("Минимум 4 символа");
        var key = contentKey ?? WindowsVault.LoadOrCreateKey();
        contentKey = key;
        File.WriteAllBytes(WindowsVault.PasscodeWrap, PasscodeSeal.Wrap(key, passcode));
        WindowsVault.DeleteKey();
        Update(settings =>
        {
            settings.LockEnabled = true;
            if (settings.LockAfterMinutes == 0) settings.LockAfterMinutes = 5;
        });
    }

    public void DisablePasscode(string passcode)
    {
        var key = PasscodeSeal.Unwrap(File.ReadAllBytes(WindowsVault.PasscodeWrap), passcode);
        contentKey = key;
        WindowsVault.StoreKey(key);
        File.Delete(WindowsVault.PasscodeWrap);
        Update(settings => settings.LockEnabled = false);
    }

    public async void LockNow()
    {
        if (!Unlocked || !WindowsVault.PasscodeEnabled || contentKey is null) return;
        Persist();
        var key = contentKey;
        contentKey = null;
        updates?.Cancel();
        Unlocked = false;
        NeedsPasscode = false;
        Changed?.Invoke();
        if (Shell is MainWindow window) await window.StopWebAsync();
        WindowsVault.SealProfile(key);
        System.Security.Cryptography.CryptographicOperations.ZeroMemory(key);
        NeedsPasscode = true;
        Changed?.Invoke();
    }
    public void SealForQuit()
    {
        Persist();
        if (contentKey is byte[] key) WindowsVault.SealProfile(key);
    }

    public void NoteActivity() => lastInput = DateTime.UtcNow;

    public void ConsiderIdleLock()
    {
        if (!Settings.LockEnabled || Settings.LockAfterMinutes <= 0 || !Unlocked) return;
        if (DateTime.UtcNow - lastInput >= TimeSpan.FromMinutes(Settings.LockAfterMinutes)) LockNow();
    }

    private void Reveal()
    {
        if (contentKey is null) return;
        Settings = WindowsVault.LoadSettings(contentKey);
        WindowsVault.UnsealProfile(contentKey);
        Unlocked = true;
        NeedsPasscode = false;
        StartupService.Sync(Settings.LaunchAtLogin);
        Changed?.Invoke();
        StartUpdateChecks();
        _ = CheckUpdatesAsync(false);
    }

    public void Present(UpdateOffer offer, bool announce)
    {
        if (!Unlocked || dismissedUpdate == offer.Version || UpdateService.PackageUri(offer) is null) return;
        AvailableUpdate = offer;
        UpdateLabel = $"Доступна версия {offer.Version}";
        Changed?.Invoke();
        if (!announce || !announcedUpdates.Add(offer.Version)) return;
        if (Shell is MainWindow window && window.IsActive) return;
        Notify("Доступно обновление", string.IsNullOrWhiteSpace(offer.Notes) ? $"AURA {offer.Version}" : offer.Notes, "update-" + offer.Version, "");
    }

    public void DismissUpdate()
    {
        dismissedUpdate = AvailableUpdate?.Version;
        AvailableUpdate = null;
        Changed?.Invoke();
    }

    private void StartUpdateChecks()
    {
        updates?.Cancel();
        updates?.Dispose();
        if (!UpdateService.HasReleaseKey) return;
        updates = new CancellationTokenSource();
        _ = WatchUpdatesAsync(updates.Token);
    }

    private async Task WatchUpdatesAsync(CancellationToken token)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(20));
        try
        {
            while (await timer.WaitForNextTickAsync(token)) await CheckUpdatesAsync(false);
        }
        catch (OperationCanceledException) when (token.IsCancellationRequested) { }
    }
    private void Persist()
    {
        if (contentKey is null) return;
        try { WindowsVault.Save(Settings, contentKey); }
        catch (Exception error) { Log.Error(error.Message); }
    }

    public string InitialUrl()
    {
        var pending = PendingUrl;
        PendingUrl = null;
        return pending ?? Settings.ServerUrl;
    }

    public string? PendingUrl { get; private set; }

    public void Open(string raw)
    {
        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri)) return;
        OpenedWithLink = true;
        var resolved = DeepLink.Resolve(uri, Settings.ServerUri);
        if (resolved is null)
        {
            if (uri.Scheme is "http" or "https") System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
            return;
        }
        Shell?.ShowMain();
        if (Shell is null) PendingUrl = resolved.AbsoluteUri;
        else Shell.Load(resolved.AbsoluteUri);
    }

    public void HandleLaunch(string text)
    {
        foreach (var line in text.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (line.StartsWith('-')) continue;
            Open(line);
        }
    }

    public void Update(Action<Profile> change)
    {
        change(Settings);
        Settings.Normalize();
        Persist();
        Shell?.SetZoom(Settings.Zoom);
        Shell?.SetAlwaysOnTop(Settings.AlwaysOnTop);
        StartupService.Sync(Settings.LaunchAtLogin);
        EmitSettings();
        Changed?.Invoke();
    }

    public void RememberWindow(double x, double y, double width, double height, bool maximized)
    {
        Settings.WindowX = x;
        Settings.WindowY = y;
        Settings.WindowWidth = width;
        Settings.WindowHeight = height;
        Settings.WindowMaximized = maximized;
        Persist();
    }

    public async Task RefreshDevicesAsync()
    {
        Devices = await DeviceCatalog.ListAsync();
        Changed?.Invoke();
    }

    public IEnumerable<string> DeviceNames(string kind, string webKind)
    {
        var names = Devices.Where(device => device.Kind == kind).Select(device => device.Name).ToList();
        if (WebDeviceNames.TryGetValue(webKind, out var extra))
        {
            foreach (var label in extra)
            {
                if (!names.Contains(label)) names.Add(label);
            }
        }
        return names;
    }

    public void Hotkey(string action)
    {
        Emit("hotkey", new { action });
    }

    public async Task HandleAsync(JsonElement message)
    {
        var id = message.GetProperty("id").GetString() ?? "";
        var method = message.GetProperty("method").GetString() ?? "";
        var hasParams = message.TryGetProperty("params", out var parameters) && parameters.ValueKind == JsonValueKind.Object;
        try
        {
            var result = await PerformAsync(method, hasParams ? parameters : default);
            await ResolveAsync(id, result);
        }
        catch (Exception error)
        {
            Log.Error(error.Message);
            await RejectAsync(id, error.Message);
        }
    }

    private async Task<JsonElement?> PerformAsync(string method, JsonElement parameters)
    {
        switch (method)
        {
            case "ready":
                return null;
            case "getInfo":
                return Json(new { platform = "windows", version = AppVersion.Current, serverUrl = Settings.ServerUrl, mediaTransport = "livekit" });
            case "getSettings":
                return Json(Settings.PageFields());
            case "updateSettings":
                Settings.ApplyPagePatch(parameters);
                Persist();
                EmitSettings();
                Changed?.Invoke();
                return Json(Settings.PageFields());
            case "listDevices":
                await RefreshDevicesAsync();
                return Json(new { devices = Devices.Select(device => new { device.Id, device.Name, device.Kind }) });
            case "listCaptureTargets":
                await RefreshDevicesAsync();
                return Json(new { targets = Devices.Where(device => device.Kind == "screen").Select(device => new { device.Id, device.Name, device.Kind }) });
            case "reportWebDevices":
                RememberWebDevices(parameters);
                return null;
            case "devicesChanged":
                await RefreshDevicesAsync();
                return null;
            case "notify":
                Notify(Str(parameters, "title"), Str(parameters, "body"), Str(parameters, "tag"), Str(parameters, "url"));
                return null;
            case "setBadge":
                Shell?.SetBadge(Int(parameters, "count"));
                return null;
            case "setPresence":
                Presence = Str(parameters, "presence");
                if (string.IsNullOrEmpty(Presence)) Presence = "online";
                Changed?.Invoke();
                return null;
            case "setActivity":
                Activity = Clip(Str(parameters, "text"), 120);
                Changed?.Invoke();
                return null;
            case "openExternal":
                var external = Str(parameters, "url");
                if (!Uri.TryCreate(external, UriKind.Absolute, out var externalUri) || externalUri.Scheme is not ("http" or "https"))
                    throw new InvalidOperationException("Можно открыть только http и https");
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(externalUri.AbsoluteUri) { UseShellExecute = true });
                return null;
            case "download":
                var fileUrl = Str(parameters, "url");
                if (!Uri.TryCreate(fileUrl, UriKind.Absolute, out var downloadUri) || DeepLink.Resolve(downloadUri, Settings.ServerUri) is null)
                    throw new InvalidOperationException("Скачивать можно только файлы сервера AURA");
                if (Shell is not null) await Shell.DownloadAsync(downloadUri.AbsoluteUri, Str(parameters, "filename"));
                return null;
            case "windowControl":
                switch (Str(parameters, "action"))
                {
                    case "minimize": Shell?.Minimize(); break;
                    case "toggleMaximize": Shell?.ToggleMaximize(); break;
                    case "fullscreen": Shell?.ToggleFullScreen(); break;
                    case "close": Shell?.CloseToTray(); break;
                }
                return null;
            case "setZoom":
                var value = Num(parameters, "value");
                var delta = Num(parameters, "delta");
                Update(settings =>
                {
                    if (value is not null) settings.Zoom = value.Value;
                    if (delta is not null) settings.Zoom += delta.Value;
                });
                return Json(new { zoom = Settings.Zoom });
            case "openFind":
                Shell?.ShowFind();
                return null;
            case "openSettings":
                Shell?.ShowMain();
                SettingsWindow.ShowOnce();
                return null;
            case "checkForUpdates":
                await CheckUpdatesAsync(interactive: false);
                return Json(new { label = UpdateLabel });
            case "reload":
                Shell?.Reload();
                return null;
            case "flash":
                Shell?.Flash();
                return null;
            case "log":
                var text = Clip(Str(parameters, "message"), 500);
                if (Str(parameters, "level") == "error") Log.Error(text);
                else Log.Info(text);
                return null;
            default:
                throw new InvalidOperationException($"Неизвестный метод {method}");
        }
    }

    public void Notify(string title, string body, string tag, string url)
    {
        if (!Settings.NotifyEnabled || Settings.DoNotDisturb) return;
        var visible = Shell is MainWindow window && window.IsActive;
        if (Settings.NotifyOnlyWhenHidden && visible) return;
        NotificationService.Show(string.IsNullOrWhiteSpace(title) ? "AURA" : Clip(title, 80), Clip(body, 180), url, Settings.NotifySound);
        if (!visible) Shell?.Flash();
    }

    public async Task CheckUpdatesAsync(bool interactive)
    {
        if (!Unlocked || UpdateBusy) return;
        if (!UpdateService.HasReleaseKey)
        {
            UpdateLabel = "Проверка обновлений доступна в подписанной релизной сборке.";
            Changed?.Invoke();
            if (interactive) System.Windows.MessageBox.Show(UpdateLabel, "Обновления");
            return;
        }

        UpdateBusy = true;
        Changed?.Invoke();
        try
        {
            var offer = await UpdateService.CheckAsync();
            if (!Unlocked) return;
            if (offer is not null)
            {
                if (interactive) dismissedUpdate = null;
                Present(offer, announce: !interactive);
            }
            else
            {
                AvailableUpdate = null;
                UpdateLabel = $"Установлена последняя версия {AppVersion.Current}";
            }
            if (interactive) System.Windows.MessageBox.Show(UpdateLabel, "Обновления");
        }
        catch (Exception error)
        {
            UpdateLabel = "Не удалось проверить обновления";
            Log.Error("Проверка обновлений: " + error.GetType().Name);
            if (interactive) System.Windows.MessageBox.Show(UpdateLabel, "Обновления");
        }
        finally
        {
            UpdateBusy = false;
            Changed?.Invoke();
        }
    }

    public async Task InstallUpdateAsync()
    {
        if (!Unlocked || AvailableUpdate is not { } offer || UpdateBusy) return;
        UpdateBusy = true;
        UpdateProgress = new UpdateTransfer("Подключаемся к серверу обновлений");
        Changed?.Invoke();
        try
        {
            await UpdateService.DownloadAndInstallAsync(offer, progress =>
            {
                UpdateProgress = progress;
                Changed?.Invoke();
            });
        }
        catch (Exception error)
        {
            System.Windows.MessageBox.Show(error.Message, "Обновление");
        }
        finally
        {
            UpdateBusy = false;
            UpdateProgress = null;
            Changed?.Invoke();
        }
    }
    public void EmitSettings() => Emit("settings", Settings.PageFields());

    public void Find(string query, bool forward) => Emit("find", new { query, forward });

    public void OpenNotification(string url)
    {
        Shell?.ShowMain();
        if (url.StartsWith('/')) Emit("notification-click", new { url });
    }

    public string SupportInfo =>
        $"AURA {AppVersion.Current}\n{Environment.OSVersion.VersionString}\nсервер {Settings.ServerUrl}";

    private void Emit(string name, object payload)
    {
        if (Shell is null) return;
        var json = JsonSerializer.Serialize(payload, JsonOpts.Options);
        _ = Shell.EvaluateAsync($"window.auraDesktop&&window.auraDesktop.__emit({Js(name)},{json})");
    }

    private async Task ResolveAsync(string id, JsonElement? value)
    {
        if (Shell is null) return;
        var script = value is null
            ? $"window.auraDesktop&&window.auraDesktop.__resolve({Js(id)},null)"
            : $"window.auraDesktop&&window.auraDesktop.__resolve({Js(id)},{Js(Convert.ToBase64String(Encoding.UTF8.GetBytes(value.Value.GetRawText())))})";
        await Shell.EvaluateAsync(script);
    }

    private async Task RejectAsync(string id, string message)
    {
        if (Shell is null) return;
        await Shell.EvaluateAsync($"window.auraDesktop&&window.auraDesktop.__reject({Js(id)},{Js(message)})");
    }

    private static JsonElement Json(object value) =>
        JsonSerializer.SerializeToElement(value, JsonOpts.Options);

    private void RememberWebDevices(JsonElement parameters)
    {
        if (!parameters.TryGetProperty("devices", out var devices) || devices.ValueKind != JsonValueKind.Array) return;
        WebDeviceNames.Clear();
        foreach (var device in devices.EnumerateArray())
        {
            var kind = device.TryGetProperty("kind", out var kindValue) ? kindValue.GetString() ?? "" : "";
            var label = device.TryGetProperty("label", out var labelValue) ? (labelValue.GetString() ?? "").Trim() : "";
            if (kind.Length == 0 || label.Length == 0) continue;
            if (!WebDeviceNames.TryGetValue(kind, out var names)) WebDeviceNames[kind] = names = new List<string>();
            if (!names.Contains(label)) names.Add(label);
        }
        Changed?.Invoke();
    }

    private static string Str(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? ""
            : "";

    private static int Int(JsonElement element, string name)
    {
        if (element.ValueKind != JsonValueKind.Object || !element.TryGetProperty(name, out var value)) return 0;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number)) return number;
        return 0;
    }

    private static double? Num(JsonElement element, string name)
    {
        if (element.ValueKind != JsonValueKind.Object || !element.TryGetProperty(name, out var value)) return null;
        return value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out var number) ? number : null;
    }

    private static string Js(string value) => JsonSerializer.Serialize(value);

    private static string Clip(string text, int limit) => text.Length <= limit ? text : text[..limit];
}

public sealed record DeviceItem(string Id, string Name, string Kind);

public static class DeviceCatalog
{
    public static async Task<List<DeviceItem>> ListAsync()
    {
        var list = new List<DeviceItem>();
        await Add(list, Windows.Devices.Enumeration.DeviceClass.AudioCapture, "microphone");
        await Add(list, Windows.Devices.Enumeration.DeviceClass.AudioRender, "speaker");
        await Add(list, Windows.Devices.Enumeration.DeviceClass.VideoCapture, "camera");
        foreach (var screen in System.Windows.Forms.Screen.AllScreens)
        {
            var label = screen.Primary ? screen.DeviceName + " (основной)" : screen.DeviceName;
            list.Add(new DeviceItem("screen:" + screen.DeviceName, label, "screen"));
        }
        return list.OrderBy(device => device.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }

    private static async Task Add(List<DeviceItem> list, Windows.Devices.Enumeration.DeviceClass kind, string name)
    {
        var found = await Windows.Devices.Enumeration.DeviceInformation.FindAllAsync(kind);
        foreach (var device in found)
            list.Add(new DeviceItem(device.Id, device.Name, name));
    }
}

public static class Log
{
    public static string DirectoryPath { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AURA", "logs");

    public static void Info(string message) => Write("INFO", message);
    public static void Error(string message) => Write("ERROR", message);

    private static void Write(string level, string message)
    {
        try
        {
            Directory.CreateDirectory(DirectoryPath);
            File.AppendAllText(Path.Combine(DirectoryPath, "desktop.log"), $"{DateTimeOffset.Now:o} {level} {message}{Environment.NewLine}");
        }
        catch
        {
            /* журнал не должен ронять клиент */
        }
    }
}

public static class CookieDownload
{
    public static async Task SaveAsync(CoreWebView2CookieManager cookies, string url, string filename, string directory)
    {
        var uri = new Uri(url);
        var dialog = new Microsoft.Win32.SaveFileDialog
        {
            FileName = string.IsNullOrWhiteSpace(filename) ? Path.GetFileName(uri.LocalPath) : filename,
            InitialDirectory = directory,
        };
        if (dialog.ShowDialog() != true) return;
        var container = new CookieContainer();
        foreach (var cookie in await cookies.GetCookiesAsync(url))
        {
            try
            {
                container.Add(new Cookie(cookie.Name, cookie.Value, string.IsNullOrEmpty(cookie.Path) ? "/" : cookie.Path, cookie.Domain.TrimStart('.')));
            }
            catch
            {
                /* бисквит с странным доменом просто пропускаем */
            }
        }
        using var handler = new HttpClientHandler { CookieContainer = container, UseCookies = true };
        using var client = new HttpClient(handler);
        await using var input = await client.GetStreamAsync(uri);
        await using var output = File.Create(dialog.FileName);
        await input.CopyToAsync(output);
    }
}
