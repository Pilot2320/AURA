using System.Diagnostics;
using System.IO.Compression;
using System.Runtime.InteropServices;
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
                key.SetValue("AURA", $"\"{path}\"");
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

public static class SingleInstance
{
    public static bool IsPrimary { get; private set; }
    public static event Action<string>? LaunchRequested;
    private static Mutex? gate;

    public static void Start(string launchText)
    {
        gate = new Mutex(true, @"Local\space.auraoff.desktop", out var created);
        _ = gate;
        IsPrimary = created;
        if (!created)
        {
            try
            {
                using var client = new System.IO.Pipes.NamedPipeClientStream(".", "space.auraoff.desktop", System.IO.Pipes.PipeDirection.Out);
                client.Connect(1500);
                using var writer = new StreamWriter(client) { AutoFlush = true };
                writer.Write(launchText);
            }
            catch
            {
                /* первое окно уже закрывается */
            }
            return;
        }
        _ = Task.Run(async () =>
        {
            while (true)
            {
                try
                {
                    using var server = new System.IO.Pipes.NamedPipeServerStream("space.auraoff.desktop", System.IO.Pipes.PipeDirection.In, 1, System.IO.Pipes.PipeTransmissionMode.Byte, System.IO.Pipes.PipeOptions.Asynchronous);
                    await server.WaitForConnectionAsync();
                    using var reader = new StreamReader(server);
                    var text = await reader.ReadToEndAsync();
                    LaunchRequested?.Invoke(text);
                }
                catch (Exception error)
                {
                    Log.Error(error.Message);
                    await Task.Delay(500);
                }
            }
        });
    }
}

public sealed class UpdateStatus
{
    public string Label { get; init; } = "";
    public string? Version { get; init; }
    public string? Notes { get; init; }
    public string? DownloadUrl { get; init; }
}

public static class UpdateService
{
    public static async Task<UpdateStatus> CheckAsync(Settings settings)
    {
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        var json = await client.GetStringAsync(settings.UpdateManifestUrl);
        var platform = RuntimeInformation.OSArchitecture == Architecture.Arm64 ? "windows-arm64" : "windows-x64";
        var offer = UpdateCheck.Offer(json, AppVersion.Current, platform);
        if (offer is null)
            return new UpdateStatus { Label = $"Установлена последняя версия {AppVersion.Current}", Version = AppVersion.Current };
        return new UpdateStatus
        {
            Label = $"Доступна версия {offer.Version}",
            Version = offer.Version,
            Notes = offer.Notes,
            DownloadUrl = offer.Url,
        };
    }

    public static async Task DownloadAndInstallAsync(string url)
    {
        var zip = Path.Combine(Path.GetTempPath(), $"Aura-{Guid.NewGuid():N}.zip");
        using (var client = new HttpClient { Timeout = TimeSpan.FromMinutes(10) })
        await using (var input = await client.GetStreamAsync(url))
        await using (var output = File.Create(zip))
        {
            await input.CopyToAsync(output);
        }
        var exe = Environment.ProcessPath;
        if (exe is null || !exe.EndsWith("Aura.exe", StringComparison.OrdinalIgnoreCase))
        {
            Process.Start(new ProcessStartInfo(zip) { UseShellExecute = true });
            throw new InvalidOperationException("Эта копия запущена не из Aura.exe. Архив открыт, его можно распаковать вручную.");
        }
        var staging = Path.Combine(Path.GetTempPath(), "AuraUpdate-" + Guid.NewGuid().ToString("N"));
        ZipFile.ExtractToDirectory(zip, staging);
        var source = File.Exists(Path.Combine(staging, "Aura.exe"))
            ? staging
            : Directory.GetDirectories(staging).FirstOrDefault(directory => File.Exists(Path.Combine(directory, "Aura.exe")))
              ?? throw new InvalidOperationException("В архиве нет Aura.exe.");
        var destination = AppContext.BaseDirectory.TrimEnd('\\');
        var script = Path.Combine(staging, "swap.cmd");
        await File.WriteAllTextAsync(script, $"""
            @echo off
            timeout /t 2 /nobreak >nul
            robocopy "{source}" "{destination}" /E /NFL /NDL /NJH /NJS /nc /ns /np
            start "" "{Path.Combine(destination, "Aura.exe")}"
            """);
        DesktopState.Current.SealForQuit();
        MainWindow.AllowExit = true;
        Process.Start(new ProcessStartInfo(script) { UseShellExecute = true, CreateNoWindow = true });
        Environment.Exit(0);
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
        menu.Items.Add("Выйти", null, (_, _) =>
        {
            MainWindow.AllowExit = true;
            System.Windows.Application.Current.Shutdown();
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
