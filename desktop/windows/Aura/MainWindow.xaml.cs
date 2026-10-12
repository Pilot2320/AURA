using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using KeyEventArgs = System.Windows.Input.KeyEventArgs;
using System.Windows.Interop;
using Aura.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Aura.Desktop;

public partial class MainWindow : Window, IShell
{
    public static bool AllowExit { get; set; }
    private readonly HotkeyService hotkeys = new();
    private CoreWebView2Environment? environment;
    private bool coreReady;
    private bool webStarted;
    private string? queuedUrl;
    private bool fullscreen;
    private WindowStyle previousStyle;
    private WindowState previousState;

    public MainWindow()
    {
        InitializeComponent();
        var settings = DesktopState.Current.Settings;
        if (settings.WindowWidth is double width && settings.WindowHeight is double height && width >= 960 && height >= 640)
        {
            Width = width;
            Height = height;
        }
        if (settings.WindowX is double x && settings.WindowY is double y &&
            double.IsFinite(x) && double.IsFinite(y))
        {
            WindowStartupLocation = WindowStartupLocation.Manual;
            Left = x;
            Top = y;
        }
        if (settings.WindowMaximized) WindowState = WindowState.Maximized;
        Topmost = settings.AlwaysOnTop;
        DesktopState.Current.Shell = this;
        DesktopState.Current.Changed += () => Dispatcher.Invoke(ApplyHotkeys);
        SourceInitialized += (_, _) => ApplyWindowChrome();
        Loaded += OnLoaded;
        LocationChanged += (_, _) => Remember();
        SizeChanged += (_, _) => Remember();
        StateChanged += (_, _) => Remember();
    }

    public CoreWebView2CookieManager? Cookies => Web.CoreWebView2?.CookieManager;

    private void ApplyWindowChrome()
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        if (hwnd == IntPtr.Zero) return;
        int dark = 1;
        DwmSetWindowAttribute(hwnd, 20, ref dark, 4);
        int caption = 0x000E0607;
        int text = 0x00FAF3F4;
        int border = 0x00FF5C8B;
        int corner = 2;
        DwmSetWindowAttribute(hwnd, 35, ref caption, 4);
        DwmSetWindowAttribute(hwnd, 36, ref text, 4);
        DwmSetWindowAttribute(hwnd, 34, ref border, 4);
        DwmSetWindowAttribute(hwnd, 33, ref corner, 4);
        var hide = DesktopState.Current.Settings.HideFromCapture || !DesktopState.Current.Unlocked ? 0x11u : 0u;
        SetWindowDisplayAffinity(hwnd, hide);
    }

    [DllImport("user32.dll")]
    private static extern bool SetWindowDisplayAffinity(IntPtr hwnd, uint affinity);

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        DesktopState.Current.Changed += () => Dispatcher.Invoke(OnStateChanged);
        var idle = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromSeconds(20) };
        idle.Tick += (_, _) => DesktopState.Current.ConsiderIdleLock();
        idle.Start();
        PreviewKeyDown += (_, _) => DesktopState.Current.NoteActivity();
        PreviewMouseDown += (_, _) => DesktopState.Current.NoteActivity();
        OnStateChanged();
        if (DesktopState.Current.Unlocked) await StartWebAsync();
    }

    private async void OnStateChanged()
    {
        ApplyWindowChrome();
        var locked = !DesktopState.Current.Unlocked;
        LockOverlay.Visibility = locked ? Visibility.Visible : Visibility.Collapsed;
        LockCaption.Text = DesktopState.Current.NeedsPasscode
            ? "Сессия и профиль зашифрованы. Введите код-пароль."
            : "Открываем защищённое хранилище";
        LockBox.Visibility = DesktopState.Current.NeedsPasscode ? Visibility.Visible : Visibility.Collapsed;
        LockErrorText.Text = DesktopState.Current.LockError;
        if (Web.CoreWebView2 is not null)
            Web.CoreWebView2.Settings.AreDevToolsEnabled = DesktopState.Current.Settings.DeveloperTools;
        if (DesktopState.Current.AvailableUpdate is UpdateOffer offer)
        {
            UpdateBar.Visibility = Visibility.Visible;
            UpdateText.Text = string.IsNullOrWhiteSpace(offer.Notes)
                ? $"Доступна версия {offer.Version}"
                : $"{offer.Version} · {offer.Notes}";
        }
        else
        {
            UpdateBar.Visibility = Visibility.Collapsed;
        }
        if (DesktopState.Current.Unlocked && !webStarted) await StartWebAsync();
    }

    private void UnlockClick(object sender, RoutedEventArgs e) => DesktopState.Current.SubmitPasscode(LockBox.Password);
    private async void InstallUpdateClick(object sender, RoutedEventArgs e) => await DesktopState.Current.InstallUpdateAsync();
    private void DismissUpdateClick(object sender, RoutedEventArgs e) => DesktopState.Current.DismissUpdate();

    private void LockBoxKey(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter) DesktopState.Current.SubmitPasscode(LockBox.Password);
    }

    private async Task StartWebAsync()
    {
        if (webStarted) return;
        webStarted = true;
        try
        {
            var folder = WindowsVault.WebRoot;
            var options = new CoreWebView2EnvironmentOptions();
            if (!DesktopState.Current.Settings.HardwareAcceleration || DesktopState.Current.Settings.Graphics == "primitive")
                options.AdditionalBrowserArguments = "--disable-gpu";
            environment = await CoreWebView2Environment.CreateAsync(null, folder, options);
            await Web.EnsureCoreWebView2Async(environment);
        }
        catch (Exception error)
        {
            MessageBox.Show(
                "Не найден WebView2 Runtime. Установите его с сайта Microsoft и откройте AURA снова.\n\n" + error.Message,
                "AURA");
            return;
        }
        var core = Web.CoreWebView2;
        core.Settings.AreDevToolsEnabled = DesktopState.Current.Settings.DeveloperTools;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreDefaultContextMenusEnabled = true;
        core.Settings.IsPasswordAutosaveEnabled = true;
        core.Settings.IsGeneralAutofillEnabled = true;
        if (!core.Settings.UserAgent.Contains("AURADesktop", StringComparison.Ordinal))
            core.Settings.UserAgent += " AURADesktop/" + AppVersion.Current;
        Web.DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, 7, 6, 14);
        Web.ZoomFactor = DesktopState.Current.Settings.Zoom;
        var graphics = DesktopState.Current.Settings.Graphics;
        var boot = "window.__AURA_DESKTOP_BOOT={platform:'windows',version:'" + AppVersion.Current + "',graphics:'" + graphics + "'};";
        await core.AddScriptToExecuteOnDocumentCreatedAsync(boot + "\n" + Embedded("aura-bridge.js"));
        core.WebMessageReceived += async (_, args) =>
        {
            if (!Uri.TryCreate(args.Source, UriKind.Absolute, out var source) || DeepLink.Resolve(source, DesktopState.Current.Settings.ServerUri) is null)
                return;
            try
            {
                using var document = JsonDocument.Parse(args.WebMessageAsJson);
                await DesktopState.Current.HandleAsync(document.RootElement);
            }
            catch (Exception error)
            {
                Log.Error(error.Message);
            }
        };
        core.NavigationStarting += OnNavigationStarting;
        core.NavigationCompleted += (_, args) =>
        {
            Loading.Visibility = Visibility.Collapsed;
            if (!args.IsSuccess && args.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                ShowOffline(args.WebErrorStatus.ToString());
            else
                DesktopState.Current.EmitSettings();
        };
        core.PermissionRequested += (_, args) =>
        {
            if (args.PermissionKind is CoreWebView2PermissionKind.Microphone
                or CoreWebView2PermissionKind.Camera
                or CoreWebView2PermissionKind.Notifications
                or CoreWebView2PermissionKind.ClipboardRead)
            {
                args.State = CoreWebView2PermissionState.Allow;
            }
        };
        core.NewWindowRequested += async (_, args) =>
        {
            var deferral = args.GetDeferral();
            args.Handled = true;
            var popup = new PopupWindow(environment!);
            popup.Show();
            await popup.Ready;
            args.NewWindow = popup.Core;
            deferral.Complete();
        };
        core.DownloadStarting += (_, args) =>
        {
            var directory = DesktopState.Current.Settings.DownloadDirectory;
            if (string.IsNullOrWhiteSpace(directory)) return;
            Directory.CreateDirectory(directory);
            args.ResultFilePath = Path.Combine(directory, Path.GetFileName(args.ResultFilePath));
            args.Handled = true;
        };
        var source = (HwndSource)PresentationSource.FromVisual(this)!;
        source.AddHook(WndProc);
        hotkeys.Attach(source.Handle);
        coreReady = true;
        var start = queuedUrl ?? DesktopState.Current.InitialUrl();
        queuedUrl = null;
        core.Navigate(start);
    }

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs args)
    {
        if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out var uri)) return;
        if (uri.Scheme is "javascript" or "data" or "file")
        {
            args.Cancel = true;
            return;
        }
        if (uri.Scheme == "aura")
        {
            args.Cancel = true;
            var resolved = DeepLink.Resolve(uri, DesktopState.Current.Settings.ServerUri);
            if (resolved is not null) Load(resolved.AbsoluteUri);
            return;
        }
        if (uri.Scheme is "mailto" or "tel")
        {
            args.Cancel = true;
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
            return;
        }
        if (args.IsUserInitiated && uri.Scheme is "http" or "https" && DeepLink.Resolve(uri, DesktopState.Current.Settings.ServerUri) is null)
        {
            args.Cancel = true;
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
            return;
        }
        Loading.Visibility = Visibility.Visible;
    }

    public void Load(string url)
    {
        if (!coreReady || Web.CoreWebView2 is null)
        {
            queuedUrl = url;
            return;
        }
        Loading.Visibility = Visibility.Visible;
        try
        {
            Web.CoreWebView2.Navigate(url);
        }
        catch (Exception error)
        {
            ShowOffline(error.Message);
        }
    }

    public void Reload() => Load(DesktopState.Current.Settings.ServerUrl);
    public void GoBack() { if (Web.CanGoBack) Web.GoBack(); }
    public void GoForward() { if (Web.CanGoForward) Web.GoForward(); }
    public void SetZoom(double zoom) { if (Web.CoreWebView2 is not null) Web.ZoomFactor = zoom; }
    public Task EvaluateAsync(string script) => Web.CoreWebView2 is null ? Task.CompletedTask : Web.ExecuteScriptAsync(script);
    public void ShowFind() { FindBar.Visibility = Visibility.Visible; FindBox.Focus(); }
    public Task DownloadAsync(string url, string filename) =>
        Web.CoreWebView2 is null
            ? Task.CompletedTask
            : CookieDownload.SaveAsync(Web.CoreWebView2.CookieManager, url, filename, DesktopState.Current.Settings.DownloadDirectory);
    public void Minimize() => WindowState = WindowState.Minimized;
    public void ToggleMaximize() => WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    public void CloseToTray() { if (DesktopState.Current.Settings.CloseToTray) Hide(); else Close(); }
    public void ToggleFullScreen()
    {
        if (!fullscreen)
        {
            previousStyle = WindowStyle;
            previousState = WindowState;
            WindowStyle = WindowStyle.None;
            WindowState = WindowState.Maximized;
            fullscreen = true;
        }
        else
        {
            WindowStyle = previousStyle;
            WindowState = previousState;
            fullscreen = false;
        }
    }
    public void Flash()
    {
        var handle = new WindowInteropHelper(this).Handle;
        if (handle != IntPtr.Zero) FlashWindow(handle, true);
    }
    public void SetBadge(int count)
    {
        if (!Dispatcher.CheckAccess())
        {
            Dispatcher.Invoke(() => SetBadge(count));
            return;
        }
        Title = count > 0 ? $"({count}) AURA" : "AURA";
        if (TaskbarItemInfo is null) return;
        TaskbarItemInfo.Description = Title;
        TaskbarItemInfo.Overlay = count > 0 ? BadgeImage(Math.Min(count, 99)) : null;
    }

    private static System.Windows.Media.ImageSource BadgeImage(int count)
    {
        const int size = 32;
        var text = count.ToString();
        var visual = new System.Windows.Media.DrawingVisual();
        using (var dc = visual.RenderOpen())
        {
            dc.DrawEllipse(
                new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(0x8B, 0x5C, 0xFF)),
                null,
                new System.Windows.Point(16, 16),
                15,
                15);
            var formatted = new System.Windows.Media.FormattedText(
                text,
                System.Globalization.CultureInfo.CurrentCulture,
                System.Windows.FlowDirection.LeftToRight,
                new System.Windows.Media.Typeface("Segoe UI"),
                text.Length > 1 ? 13 : 16,
                System.Windows.Media.Brushes.White,
                1);
            dc.DrawText(formatted, new System.Windows.Point((size - formatted.Width) / 2, (size - formatted.Height) / 2 - 1));
        }
        var bitmap = new System.Windows.Media.Imaging.RenderTargetBitmap(size, size, 96, 96, System.Windows.Media.PixelFormats.Pbgra32);
        bitmap.Render(visual);
        bitmap.Freeze();
        return bitmap;
    }
    public void SetAlwaysOnTop(bool value) => Topmost = value;
    public void ShowMain()
    {
        Show();
        if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;
        Activate();
    }

    protected override void OnClosing(System.ComponentModel.CancelEventArgs e)
    {
        if (!AllowExit && DesktopState.Current.Settings.CloseToTray)
        {
            e.Cancel = true;
            Hide();
            return;
        }
        hotkeys.Dispose();
        try { Web.Dispose(); } catch { /* окно закрывается без страницы */ }
        DesktopState.Current.SealForQuit();
        base.OnClosing(e);
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == 0x0312 && hotkeys.HandleHotkey(wParam)) handled = true;
        if (msg == 0x0319 && DesktopState.Current.Settings.MediaKeysMute)
        {
            var command = (int)((lParam.ToInt64() >> 16) & 0xFFFF);
            if (command == 14)
            {
                DesktopState.Current.Hotkey("toggle-mute");
                handled = true;
            }
        }
        return IntPtr.Zero;
    }

    private void ShowOffline(string reason)
    {
        var html = Embedded("offline.html")
            .Replace("{{message}}", System.Net.WebUtility.HtmlEncode(reason))
            .Replace("{{server}}", System.Net.WebUtility.HtmlEncode(DesktopState.Current.Settings.ServerUrl));
        Web.CoreWebView2?.NavigateToString(html);
    }

    private string? hotkeyStamp;

    private void ApplyHotkeys()
    {
        var settings = DesktopState.Current.Settings;
        var stamp = $"{settings.GlobalMuteEnabled}|{Stamp(settings.MuteShortcut)}|{settings.GlobalDeafenEnabled}|{Stamp(settings.DeafenShortcut)}|{settings.PushToTalkEnabled}|{Stamp(settings.PushToTalkShortcut)}|{settings.GamepadPushToTalk}";
        if (stamp == hotkeyStamp) return;
        hotkeyStamp = stamp;
        hotkeys.Apply(settings);
    }

    private static string Stamp(Shortcut shortcut) =>
        $"{shortcut.Key}:{shortcut.Command}:{shortcut.Shift}:{shortcut.Option}:{shortcut.Control}";

    private void Remember()
    {
        if (WindowState == WindowState.Minimized || fullscreen) return;
        if (!double.IsFinite(Left) || !double.IsFinite(Top) || !double.IsFinite(Width) || !double.IsFinite(Height)) return;
        if (Width < 200 || Height < 200) return;
        DesktopState.Current.RememberWindow(Left, Top, Width, Height, WindowState == WindowState.Maximized);
    }

    private static string Embedded(string suffix)
    {
        var assembly = typeof(MainWindow).Assembly;
        var names = assembly.GetManifestResourceNames();
        var name = names.FirstOrDefault(item => item.EndsWith(suffix, StringComparison.OrdinalIgnoreCase));
        if (name is null)
        {
            Log.Error("Нет ресурса " + suffix + ": " + string.Join(", ", names));
            return "";
        }
        using var stream = assembly.GetManifestResourceStream(name)!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

    private void MuteClick(object sender, RoutedEventArgs e) => DesktopState.Current.Hotkey("toggle-mute");
    private void DeafenClick(object sender, RoutedEventArgs e) => DesktopState.Current.Hotkey("toggle-deafen");
    private void ScreenClick(object sender, RoutedEventArgs e) => DesktopState.Current.Hotkey("toggle-screen");
    private void FindClick(object sender, RoutedEventArgs e) => ShowFind();
    private void ReloadClick(object sender, RoutedEventArgs e) => Reload();
    private void ZoomInClick(object sender, RoutedEventArgs e) => DesktopState.Current.Update(settings => settings.Zoom += 0.1);
    private void ZoomOutClick(object sender, RoutedEventArgs e) => DesktopState.Current.Update(settings => settings.Zoom -= 0.1);
    private void ZoomResetClick(object sender, RoutedEventArgs e) => DesktopState.Current.Update(settings => settings.Zoom = 1);
    private void BackClick(object sender, RoutedEventArgs e) => GoBack();
    private void ForwardClick(object sender, RoutedEventArgs e) => GoForward();
    private void SettingsClick(object sender, RoutedEventArgs e) => SettingsWindow.ShowOnce();
    private void DevToolsClick(object sender, RoutedEventArgs e) => Web.CoreWebView2?.OpenDevToolsWindow();
    private void LogClick(object sender, RoutedEventArgs e) => System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Log.DirectoryPath) { UseShellExecute = true });
    private void FindNextClick(object sender, RoutedEventArgs e) => DesktopState.Current.Find(FindBox.Text, true);
    private void FindPrevClick(object sender, RoutedEventArgs e) => DesktopState.Current.Find(FindBox.Text, false);
    private void FindCloseClick(object sender, RoutedEventArgs e) => FindBar.Visibility = Visibility.Collapsed;
    private void FindBoxKey(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter) DesktopState.Current.Find(FindBox.Text, true);
        if (e.Key == Key.Escape) FindBar.Visibility = Visibility.Collapsed;
    }

    [DllImport("user32.dll")]
    private static extern bool FlashWindow(IntPtr hwnd, bool invert);
}

public sealed class PopupWindow : Window
{
    private readonly WebView2 web = new();
    private readonly TaskCompletionSource<CoreWebView2> ready = new();
    public Task<CoreWebView2> Ready => ready.Task;
    public CoreWebView2 Core => web.CoreWebView2;

    public PopupWindow(CoreWebView2Environment environment)
    {
        Title = "AURA";
        Width = 520;
        Height = 760;
        Background = new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(7, 6, 14));
        Content = web;
        Loaded += async (_, _) =>
        {
            await web.EnsureCoreWebView2Async(environment);
            web.CoreWebView2.NavigationStarting += (_, args) =>
            {
                if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out var uri)) return;
                if (!uri.AbsolutePath.Contains("/auth/callback")) return;
                if (DeepLink.Resolve(uri, DesktopState.Current.Settings.ServerUri) is null) return;
                DesktopState.Current.Shell?.Load(uri.AbsoluteUri);
                args.Cancel = true;
                Dispatcher.BeginInvoke(new Action(Close));
            };
            web.CoreWebView2.WindowCloseRequested += (_, _) => Close();
            ready.TrySetResult(web.CoreWebView2);
        };
    }
}
