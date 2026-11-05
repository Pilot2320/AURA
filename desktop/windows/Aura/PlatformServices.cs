using System.Diagnostics;
using Aura.Core;
using Microsoft.Win32;

namespace Aura.Desktop;

public static class StartupService
{
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

    public static void Sync(bool enabled)
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RunKey, writable: true);
            if (key is null) return;
            if (enabled && Environment.ProcessPath is string path)
                key.SetValue("AURA", $"\"{path}\" --startup");
            else
                key.DeleteValue("AURA", throwOnMissingValue: false);
        }
        catch (Exception error)
        {
            Log.Error("Автозапуск: " + error.Message);
        }
    }
}

public static class ProtocolService
{
    public static void Register()
    {
        try
        {
            if (Environment.ProcessPath is not string path) return;
            using var key = Registry.CurrentUser.CreateSubKey(@"Software\Classes\aura");
            key.SetValue("", "URL:AURA");
            key.SetValue("URL Protocol", "");
            using var command = key.CreateSubKey(@"shell\open\command");
            command.SetValue("", $"\"{path}\" \"%1\"");
        }
        catch (Exception error)
        {
            Log.Error("Протокол aura://: " + error.Message);
        }
    }
}

public enum SingleInstanceResult { Primary, Forwarded, Unavailable }

public static class SingleInstance
{
    private static Mutex? gate;

    public static SingleInstanceResult Start(string launchText, Action<string> onLaunch)
    {
        var mutex = new Mutex(true, @"Local\space.auraoff.desktop", out var created);
        if (!created)
        {
            try
            {
                using (var client = new System.IO.Pipes.NamedPipeClientStream(".", "space.auraoff.desktop", System.IO.Pipes.PipeDirection.Out))
                {
                    client.Connect(1500);
                    using var writer = new StreamWriter(client);
                    writer.Write(launchText);
                }
                mutex.Dispose();
                return SingleInstanceResult.Forwarded;
            }
            catch (Exception error) when (error is TimeoutException or IOException or UnauthorizedAccessException)
            {
                // The previous process may have exited between opening the mutex and connecting.
                try
                {
                    if (!mutex.WaitOne(0))
                    {
                        mutex.Dispose();
                        return SingleInstanceResult.Unavailable;
                    }
                }
                catch (AbandonedMutexException) { /* The caller now owns the mutex. */ }
            }
        }
        gate = mutex;
        _ = Task.Run(async () =>
        {
            while (true)
            {
                try
                {
                    using var server = new System.IO.Pipes.NamedPipeServerStream("space.auraoff.desktop", System.IO.Pipes.PipeDirection.In, 1, System.IO.Pipes.PipeTransmissionMode.Byte, System.IO.Pipes.PipeOptions.Asynchronous | System.IO.Pipes.PipeOptions.CurrentUserOnly);
                    await server.WaitForConnectionAsync();
                    using var reader = new StreamReader(server);
                    var text = await reader.ReadToEndAsync();
                    onLaunch(text);
                }
                catch (Exception error)
                {
                    Log.Error(error.Message);
                    await Task.Delay(500);
                }
            }
        });
        return SingleInstanceResult.Primary;
    }

    public static void Stop()
    {
        if (gate is null) return;
        gate.ReleaseMutex();
        gate.Dispose();
        gate = null;
    }
}

public sealed record UpdateTransfer(string Phase, int? Percent = null, TimeSpan? Remaining = null)
{
    public string Text => Phase + (Percent is int percent ? $" · {percent} %" : "") +
        (Remaining is TimeSpan remaining
            ? $" · осталось около {Math.Max(1, (int)Math.Ceiling(remaining.TotalSeconds))} с"
            : "");
}

public static class UpdateService
{
    public const string Platform = "windows-x64";
    private static readonly Uri Origin = new(AppVersion.DefaultServer);

    public static bool HasReleaseKey =>
        typeof(UpdateService).Assembly.GetManifestResourceInfo("Updates.PublicKey.pem") is not null;

    public static Uri ManifestUri => new(Origin, "/desktop/updates/current?platform=" + Platform);

    public static Uri? PackageUri(UpdateOffer offer)
    {
        if (offer.Platform != Platform || !System.Text.RegularExpressions.Regex.IsMatch(offer.Version, @"\A[0-9]{1,8}\.[0-9]{1,8}\.[0-9]{1,8}\z") ||
            Semver.Parse(offer.Version) is not { } next || next.CompareTo(Semver.Parse(AppVersion.Current)!.Value) <= 0 ||
            !Uri.TryCreate(Origin, offer.Url, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
            uri.IdnHost != Origin.IdnHost || uri.Port != Origin.Port || uri.UserInfo.Length != 0 ||
            uri.Fragment.Length != 0 || uri.Query.Length != 0 ||
            uri.AbsolutePath != $"/desktop/updates/files/AURA-{offer.Version}-win-x64.zip") return null;
        return uri;
    }

    public static HttpClient CreateClient(TimeSpan timeout) =>
        new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = timeout };

    public static async Task<UpdateOffer?> CheckAsync()
    {
        using var client = CreateClient(TimeSpan.FromSeconds(20));
        client.MaxResponseContentBufferSize = 256 * 1024;
        var json = await client.GetStringAsync(ManifestUri);
        var offer = UpdateCheck.Offer(json, AppVersion.Current, Platform);
        return offer is not null && PackageUri(offer) is not null ? offer : null;
    }

    public static async Task DownloadAndInstallAsync(UpdateOffer offer, Action<UpdateTransfer> progress)
    {
        var uri = PackageUri(offer) ?? throw new InvalidOperationException("Неверный адрес пакета AURA.");
        using var resource = typeof(UpdateService).Assembly.GetManifestResourceStream("Updates.PublicKey.pem")
            ?? throw new InvalidOperationException("В сборку не встроен ключ проверки обновлений AURA.");
        using var reader = new StreamReader(resource);
        var publicKey = await reader.ReadToEndAsync();

        var staging = Directory.CreateTempSubdirectory("AuraUpdate-");
        var zip = Path.Combine(staging.FullName, "update.zip");
        var installer = Path.Combine(staging.FullName, SignedUpdate.InstallerName);
        var launched = false;
        using var cancel = new CancellationTokenSource(TimeSpan.FromMinutes(10));
        try
        {
            using var client = CreateClient(Timeout.InfiniteTimeSpan);
            using var response = await client.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, cancel.Token);
            response.EnsureSuccessStatusCode();
            var limit = SignedUpdate.MaxInstallerBytes + 1024 * 1024;
            var total = response.Content.Headers.ContentLength;
            if (total > limit) throw new InvalidDataException("Пакет AURA слишком большой.");
            var timer = Stopwatch.StartNew();
            var lastReport = TimeSpan.Zero;
            var lastBytes = 0L;
            var speed = 0d;
            progress(new UpdateTransfer("Скачиваем обновление", total > 0 ? 0 : null));

            await using (var input = await response.Content.ReadAsStreamAsync(cancel.Token))
            await using (var output = new FileStream(zip, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None))
            {
                var buffer = new byte[128 * 1024];
                int read;
                while ((read = await input.ReadAsync(buffer, cancel.Token)) > 0)
                {
                    if (output.Length + read > limit) throw new InvalidDataException("Пакет AURA слишком большой.");
                    await output.WriteAsync(buffer.AsMemory(0, read), cancel.Token);
                    var elapsed = timer.Elapsed;
                    if (elapsed - lastReport >= TimeSpan.FromMilliseconds(300))
                    {
                        var instant = (output.Length - lastBytes) / (elapsed - lastReport).TotalSeconds;
                        speed = speed == 0 ? instant : .7 * speed + .3 * instant;
                        var percent = total > 0 ? (int?)Math.Clamp(output.Length * 100 / total.Value, 0, 99) : null;
                        var remaining = total is long size && size > output.Length && elapsed.TotalSeconds >= 1 && speed > 0
                            ? (TimeSpan?)TimeSpan.FromSeconds((size - output.Length) / speed)
                            : null;
                        var phase = total > 0 ? "Скачиваем обновление" : $"Загружено {output.Length / 1048576d:F1} МБ";
                        progress(new UpdateTransfer(phase, percent, remaining));
                        lastReport = elapsed;
                        lastBytes = output.Length;
                    }
                }
                progress(new UpdateTransfer("Проверяем подпись установщика"));
                output.Position = 0;
                await using var setup = new FileStream(installer, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                await SignedUpdate.ExtractVerifiedAsync(output, setup, offer.Version, Platform, publicKey, cancel.Token);
            }
            File.Delete(zip);

            var start = new ProcessStartInfo(installer) { UseShellExecute = false, WorkingDirectory = staging.FullName };
            start.ArgumentList.Add("/NORESTART");
            start.ArgumentList.Add("/DIR=" + Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory));
            start.ArgumentList.Add("/AURAUPDATEPID=" + Environment.ProcessId);
            // Deny modifications from verification through process creation.
            await using var verifiedFile = new FileStream(installer, FileMode.Open, FileAccess.Read, FileShare.Read);
            if (!DesktopState.Current.Unlocked) throw new InvalidOperationException("Разблокируйте AURA перед установкой.");
            progress(new UpdateTransfer("Открываем мастер установки"));
            var window = DesktopState.Current.Shell as MainWindow;
            try
            {
                if (window is not null) await window.PrepareForExitAsync();
                using var process = Process.Start(start) ?? throw new InvalidOperationException("Мастер установки не запустился.");
                launched = true;
            }
            catch
            {
                window?.CancelPreparedExit();
                throw;
            }
            MainWindow.FinishExit();
        }
        finally
        {
            if (!launched)
            {
                try { staging.Delete(recursive: true); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
    }
}
public static class NotificationService
{
    public static void Show(string title, string body, string url, bool sound)
    {
        ToastService.Show(title, body, url, sound);
    }
}

public static class TrayService
{
    private static System.Windows.Forms.NotifyIcon? icon;

    public static void Install()
    {
        var iconImage = System.Drawing.SystemIcons.Application;
        if (Environment.ProcessPath is string path)
        {
            try { iconImage = System.Drawing.Icon.ExtractAssociatedIcon(path) ?? iconImage; }
            catch { /* остаётся системная иконка, если exe ещё без значка */ }
        }
        icon = new System.Windows.Forms.NotifyIcon
        {
            Icon = iconImage,
            Visible = true,
            Text = "AURA",
        };
        icon.DoubleClick += (_, _) => DesktopState.Current.Shell?.ShowMain();
        DesktopState.Current.Changed += OnStateChanged;
        Rebuild();
    }

    public static void Dispose()
    {
        if (icon is null) return;
        icon.Visible = false;
        icon.Dispose();
    }

    private static string? menuStamp;

    private static void OnStateChanged()
    {
        var dispatcher = System.Windows.Application.Current?.Dispatcher;
        if (dispatcher is not null && !dispatcher.CheckAccess())
        {
            dispatcher.BeginInvoke(Rebuild);
            return;
        }
        Rebuild();
    }

    private static void Rebuild()
    {
        if (icon is null) return;
        var state = DesktopState.Current;
        var stamp = $"{state.Presence}\n{state.Activity}\n{state.Settings.DoNotDisturb}";
        if (stamp == menuStamp && icon.ContextMenuStrip is not null) return;
        menuStamp = stamp;
        var menu = new System.Windows.Forms.ContextMenuStrip();
        menu.Items.Add($"AURA — {Presence(state.Presence)}").Enabled = false;
        if (!string.IsNullOrWhiteSpace(state.Activity)) menu.Items.Add(state.Activity).Enabled = false;
        menu.Items.Add(new System.Windows.Forms.ToolStripSeparator());
        menu.Items.Add("Открыть AURA", null, (_, _) => state.Shell?.ShowMain());
        menu.Items.Add("Микрофон", null, (_, _) => state.Hotkey("toggle-mute"));
        menu.Items.Add("Звук", null, (_, _) => state.Hotkey("toggle-deafen"));
        menu.Items.Add(state.Settings.DoNotDisturb ? "Выключить «Не беспокоить»" : "Не беспокоить", null,
            (_, _) => state.Update(settings => settings.DoNotDisturb = !settings.DoNotDisturb));
        menu.Items.Add(new System.Windows.Forms.ToolStripSeparator());
        menu.Items.Add("Настройки…", null, (_, _) => SettingsWindow.ShowOnce());
        menu.Items.Add("Проверить обновления…", null, async (_, _) => await state.CheckUpdatesAsync(true));
        menu.Items.Add(new System.Windows.Forms.ToolStripSeparator());
        menu.Items.Add("Выйти", null, async (_, _) =>
        {
            if (state.Shell is MainWindow window) await window.ExitAsync();
        });
        var previous = icon.ContextMenuStrip;
        icon.ContextMenuStrip = menu;
        previous?.Dispose();
        var tip = string.IsNullOrWhiteSpace(state.Activity) ? $"AURA — {Presence(state.Presence)}" : $"AURA — {state.Activity}";
        icon.Text = tip.Length > 63 ? tip[..63] : tip;
    }

    private static string Presence(string value) => value switch
    {
        "idle" => "отошёл",
        "dnd" => "не беспокоить",
        "invisible" => "невидимка",
        _ => "в сети",
    };
}
