using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using KeyEventArgs = System.Windows.Input.KeyEventArgs;
using System.Windows.Interop;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using Aura.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Aura.Desktop;

public partial class MainWindow : Window, IShell
{
    public static bool AllowExit { get; set; }
    private readonly HotkeyService hotkeys = new();
    private WebView2 Web = new();
    private Uri? webOrigin;
    private bool splashFinished;
    private readonly SemaphoreSlim permissionGate = new(1);
    private readonly HashSet<CoreWebView2PermissionKind> sessionPermissions = new();
    private bool coreReady;
    private bool webStarted;
    private bool pageReady;
    private Task? preparingExit;
    private string? queuedUrl;
    private bool fullscreen;
    private WindowStyle previousStyle;
    private WindowState previousState;

    public MainWindow()
    {
        InitializeComponent();
        WebHost.Children.Add(Web);
        Web.Visibility = Visibility.Hidden;
        var settings = DesktopState.Current.Settings;
        if (settings.WindowWidth is double width && settings.WindowHeight is double height && width >= MinWidth && height >= MinHeight)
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
        SourceInitialized += (_, _) =>
        {
            ApplyWindowChrome();
            var source = (HwndSource)PresentationSource.FromVisual(this)!;
            source.AddHook(WndProc);
            hotkeys.Attach(source.Handle);
            ApplyHotkeys();
        };
        Loaded += OnLoaded;
        LocationChanged += (_, _) => Remember();
        SizeChanged += (_, _) => Remember();
        StateChanged += (_, _) => Remember();
        PreviewKeyDown += OnDesktopKey;
        RefreshCommands();
    }

    public CoreWebView2CookieManager? Cookies => Web.CoreWebView2?.CookieManager;

    private void ApplyWindowChrome()
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        if (hwnd == IntPtr.Zero) return;
        int dark = DarkCaption(captionBackground);
        DwmSetWindowAttribute(hwnd, 20, ref dark, 4);
        int caption = ColorRef(captionBackground);
        int text = ColorRef(captionText);
        int border = ColorRef(captionBorder);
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
        RefreshCommands();
        UnlockButton.IsEnabled = DesktopState.Current.NeedsPasscode;
        SplashProgress.IsIndeterminate = !locked && !splashFinished;
        if (locked)
        {
            FindBar.Visibility = Visibility.Collapsed;
            SettingsWindow.CloseIfOpen();
        }
        LockCaption.Text = DesktopState.Current.NeedsPasscode
            ? "Сессия и профиль зашифрованы. Введите код-пароль."
            : "Открываем защищённое хранилище";
        LockBox.Visibility = DesktopState.Current.NeedsPasscode ? Visibility.Visible : Visibility.Collapsed;
        LockErrorText.Text = DesktopState.Current.LockError;
        if (Web.CoreWebView2 is not null)
            Web.CoreWebView2.Settings.AreDevToolsEnabled = DesktopState.Current.Settings.DeveloperTools;
        var state = DesktopState.Current;
        UpdateAction.IsEnabled = UpdateLater.IsEnabled = !state.UpdateBusy;
        if (state.UpdateProgress is UpdateTransfer progress)
        {
            UpdateBar.Visibility = Visibility.Visible;
            UpdateText.Text = progress.Text;
            UpdateTransferBar.Visibility = Visibility.Visible;
            UpdateTransferBar.IsIndeterminate = progress.Percent is null;
            UpdateTransferBar.Value = progress.Percent ?? 0;
        }
        else if (state.AvailableUpdate is UpdateOffer offer)
        {
            UpdateTransferBar.Visibility = Visibility.Collapsed;
            UpdateBar.Visibility = Visibility.Visible;
            UpdateText.Text = string.IsNullOrWhiteSpace(offer.Notes)
                ? $"Доступна версия {offer.Version}"
                : $"{offer.Version} · {offer.Notes}";
        }
        else
        {
            UpdateBar.Visibility = Visibility.Collapsed;
            UpdateTransferBar.Visibility = Visibility.Collapsed;
        }
        if (DesktopState.Current.Unlocked && !webStarted && preparingExit is null) await StartWebAsync();
    }

    private void UnlockClick(object sender, RoutedEventArgs e) => Unlock();

    private void Unlock()
    {
        var passcode = LockBox.Password;
        LockBox.Clear();
        DesktopState.Current.SubmitPasscode(passcode);
    }
    private async void InstallUpdateClick(object sender, RoutedEventArgs e) => await DesktopState.Current.InstallUpdateAsync();
    private void DismissUpdateClick(object sender, RoutedEventArgs e) => DesktopState.Current.DismissUpdate();

    private void LockBoxKey(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter) Unlock();
    }

    private async Task StartWebAsync()
    {
        if (webStarted) return;
        webStarted = true;
        var web = Web;
        try
        {
            var settings = DesktopState.Current.Settings;
            webOrigin = settings.ServerUri;
            var options = new CoreWebView2EnvironmentOptions();
            if (!settings.HardwareAcceleration)
                options.AdditionalBrowserArguments = "--disable-gpu";
            var environment = await CoreWebView2Environment.CreateAsync(null, WindowsVault.WebRoot, options);
            if (web != Web) return;
            await web.EnsureCoreWebView2Async(environment);
            if (web != Web) return;

            var core = web.CoreWebView2;
            core.Settings.AreDevToolsEnabled = settings.DeveloperTools;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.UserAgent += " AURADesktop/" + AppVersion.Current;
            web.DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, captionBackground.R, captionBackground.G, captionBackground.B);
            web.ZoomFactor = settings.Zoom;

            var authority = webOrigin.GetLeftPart(UriPartial.Authority);
            foreach (var device in new[] { CoreWebView2PermissionKind.Microphone, CoreWebView2PermissionKind.Camera })
                await core.Profile.SetPermissionStateAsync(device, authority, CoreWebView2PermissionState.Default);
            if (web != Web) return;
            var origin = JsonSerializer.Serialize(authority);
            var boot = JsonSerializer.Serialize(new { platform = "windows", version = AppVersion.Current, graphics = settings.Graphics });
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                $"if (window.top === window && location.origin === {origin}) {{\n" +
                $"window.__AURA_DESKTOP_BOOT={boot};\nwindow.__AURA_STREAMING_BOOT={StreamingTools.Configuration(settings)};\n" +
                $"window.__AURA_STREAMING_IMAGE={JsonSerializer.Serialize(settings.StreamingImage)};\n" +
                $"window.__AURA_STUDIO_HAS_IMAGE={(settings.StreamingImage.Length > 0 ? "true" : "false")};\n" +
                $"window.__AURA_STUDIO_MARKUP={JsonSerializer.Serialize(Embedded("Streaming.studio.html"))};\n" +
                string.Join("\n", new[] { "assets.effects.js", "diagnostics.js", "camera.js", "voice-studio.js", "streaming-tools.js", "studio.js", "theme-sync.js", "aura-bridge.js" }.Select(name => Embedded(name == "aura-bridge.js" ? name : "Streaming." + name))) + "\n}");
            if (web != Web) return;

            StreamingTools.ServeAssets(core, environment, webOrigin);
            core.WebMessageReceived += OnWebMessage;
            core.NavigationStarting += OnNavigationStarting;
            core.HistoryChanged += (_, _) => RefreshCommands();
            core.NavigationCompleted += (_, args) =>
            {
                Loading.Visibility = Visibility.Collapsed;
                if (args.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
                pageReady = args.IsSuccess && IsTrusted(web.Source?.AbsoluteUri);
                if (!args.IsSuccess) ShowOffline(args.WebErrorStatus.ToString());
                else
                {
                    OfflinePanel.Visibility = Visibility.Collapsed;
                    DesktopState.Current.EmitSettings();
                    var current = DesktopState.Current.Settings;
                    _ = EvaluateAsync($"window.__AURA_STREAMING?.setBackgroundImage({JsonSerializer.Serialize(current.StreamingImage)}); " +
                        $"window.__AURA_STREAMING?.configure({StreamingTools.Configuration(current)}); " +
                        $"window.__AURA_STUDIO?.setImageAvailable({(current.StreamingImage.Length > 0 ? "true" : "false")})");
                }
                RefreshCommands();
                FinishSplash();
            };
            core.PermissionRequested += OnPermissionRequested;
            core.ScreenCaptureStarting += (_, args) =>
            {
                args.Cancel = !DesktopState.Current.Unlocked || !IsTrusted(args.OriginalSourceFrameInfo?.Source);
            };
            core.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                if (!args.IsUserInitiated || !DesktopState.Current.Unlocked || !IsTrusted(args.OriginalSourceFrameInfo?.Source)) return;
                if (IsTrusted(args.Uri)) Load(args.Uri);
                else OpenExternal(args.Uri);
            };
            core.DownloadStarting += (_, args) =>
            {
                if (!DesktopState.Current.Unlocked || !IsTrusted(core.Source)) args.Cancel = true;
            };
            coreReady = true;
            var start = queuedUrl ?? DesktopState.Current.InitialUrl();
            queuedUrl = null;
            core.Navigate(start);
        }
        catch (Exception error)
        {
            if (web != Web) return;
            Log.Error("Инициализация WebView2: " + error.GetType().Name);
            FinishSplash();
            MessageBox.Show("Не удалось запустить WebView2. Проверьте, что установлен актуальный Microsoft Edge WebView2 Runtime.", "AURA");
        }
    }

    private bool IsTrusted(string? url) =>
        webOrigin is not null && Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
        uri.Scheme == Uri.UriSchemeHttps && string.IsNullOrEmpty(uri.UserInfo) &&
        uri.IdnHost == webOrigin.IdnHost && uri.Port == webOrigin.Port;

    private async void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (!DesktopState.Current.Unlocked || !IsTrusted(args.Source) || !IsTrusted(Web.Source?.AbsoluteUri)) return;
        try
        {
            var json = args.WebMessageAsJson;
            if (json.Length > 48 * 1024) return;
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 12 });
            var message = document.RootElement;
            if (!message.TryGetProperty("method", out var method) || method.ValueKind != JsonValueKind.String) return;
            var payload = message.TryGetProperty("params", out var data) ? data : default;
            switch (method.GetString())
            {
                case "desktopPalette" when payload.ValueKind == JsonValueKind.Object:
                    ApplyPalette(payload);
                    return;
                case "studioOpen" when payload.ValueKind == JsonValueKind.Object:
                    SetStudioActive(payload.TryGetProperty("open", out var active) && active.ValueKind == JsonValueKind.True);
                    return;
                case "studioSave":
                    SaveStudio(payload);
                    return;
                case "studioBackground":
                    await System.Windows.Threading.Dispatcher.Yield();
                    await ChooseBackgroundAsync();
                    return;
                case "desktopActivity":
                    DesktopState.Current.NoteActivity();
                    return;
            }
            await DesktopState.Current.HandleAsync(message);
        }
        catch (Exception error)
        {
            Log.Error("Сообщение WebView2: " + error.GetType().Name);
        }
    }

    private async void OnPermissionRequested(object? sender, CoreWebView2PermissionRequestedEventArgs args)
    {
        args.SavesInProfile = false;
        args.State = CoreWebView2PermissionState.Deny;
        if (!DesktopState.Current.Unlocked || !IsTrusted(args.Uri) || !IsTrusted(Web.Source?.AbsoluteUri)) return;
        if (args.PermissionKind is not (CoreWebView2PermissionKind.Microphone or CoreWebView2PermissionKind.Camera)) return;

        var currentWeb = Web;
        using var deferral = args.GetDeferral();
        await System.Windows.Threading.Dispatcher.Yield();
        await permissionGate.WaitAsync();
        try
        {
            if (currentWeb != Web || !DesktopState.Current.Unlocked || !IsTrusted(Web.Source?.AbsoluteUri)) return;
            if (sessionPermissions.Contains(args.PermissionKind))
            {
                args.State = CoreWebView2PermissionState.Allow;
                return;
            }
            if (!IsVisible || !IsActive) return;
            var device = args.PermissionKind == CoreWebView2PermissionKind.Camera ? "камеру" : "микрофон";
            if (MessageBox.Show(this, $"Разрешить {webOrigin!.IdnHost} использовать {device} в этом сеансе?", "Доступ к устройству",
                    MessageBoxButton.YesNo, MessageBoxImage.Question, MessageBoxResult.No) == MessageBoxResult.Yes &&
                currentWeb == Web && DesktopState.Current.Unlocked && IsTrusted(Web.Source?.AbsoluteUri))
            {
                sessionPermissions.Add(args.PermissionKind);
                args.State = CoreWebView2PermissionState.Allow;
            }
        }
        catch (Exception error) when (error is InvalidOperationException or COMException) { }
        finally
        {
            permissionGate.Release();
        }
    }
    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs args)
    {
        if (args.Uri == "about:blank") return;
        if (!DesktopState.Current.Unlocked || !IsTrusted(args.Uri))
        {
            args.Cancel = true;
            if (args.IsUserInitiated && DesktopState.Current.Unlocked && IsTrusted(Web.Source?.AbsoluteUri))
                OpenExternal(args.Uri);
            return;
        }
        pageReady = false;
        RefreshCommands();
        Loading.Visibility = Visibility.Visible;
        SetStudioActive(false);
    }

    private static void OpenExternal(string url)
    {
        if (Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https" &&
            string.IsNullOrEmpty(uri.UserInfo))
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
    }

    private void FinishSplash()
    {
        if (splashFinished) { RevealWeb(); return; }
        splashFinished = true;
        SplashProgress.IsIndeterminate = false;
        if (SystemParameters.ClientAreaAnimation)
        {
            var fade = new DoubleAnimation(0, TimeSpan.FromMilliseconds(210));
            fade.Completed += (_, _) => RevealWeb();
            Splash.BeginAnimation(OpacityProperty, fade);
        }
        else RevealWeb();
    }

    private void RevealWeb()
    {
        Splash.Visibility = Visibility.Collapsed;
        if (DesktopState.Current.Unlocked && OfflinePanel.Visibility != Visibility.Visible) Web.Visibility = Visibility.Visible;
    }

    private async void ToggleTools(object sender, RoutedEventArgs e) => await OpenStudioAsync();

    internal bool StudioAvailable => ToolsButton.IsEnabled;
    internal async Task OpenStudioAsync()
    {
        if (!ToolsButton.IsEnabled) return;
        ShowMain();
        Web.Focus();
        await EvaluateAsync("window.__AURA_STUDIO?.toggle()");
    }

    private void RefreshCommands()
    {
        var unlocked = DesktopState.Current.Unlocked;
        var ready = unlocked && pageReady;
        ToolsButton.IsEnabled = FindButton.IsEnabled = ready;
        SettingsButton.IsEnabled = unlocked;
        BackButton.IsEnabled = ready && Web.CanGoBack;
        ForwardButton.IsEnabled = ready && Web.CanGoForward;
        SettingsWindow.SetStudioAvailable(ready);
    }

    private async void OnDesktopKey(object sender, KeyEventArgs e)
    {
        if (Keyboard.Modifiers == (ModifierKeys.Control | ModifierKeys.Shift) && e.Key == Key.S)
        {
            e.Handled = true;
            await OpenStudioAsync();
        }
        else if (Keyboard.Modifiers == ModifierKeys.Control)
        {
            switch (e.Key)
            {
                case Key.F: ShowFind(); break;
                case Key.R: Reload(); break;
                case Key.OemComma: SettingsWindow.ShowOnce(); break;
                default: return;
            }
            e.Handled = true;
        }
    }

    private async Task ChooseBackgroundAsync()
    {
        var currentWeb = Web;
        if (choosingBackground || !ToolsButton.IsEnabled) return;
        choosingBackground = true;
        try
        {
            var file = new Microsoft.Win32.OpenFileDialog
            {
                Title = "Фон камеры AURA",
                Filter = "Изображения PNG и JPEG|*.png;*.jpg;*.jpeg",
            };
            if (file.ShowDialog(this) != true) return;
            var image = await Task.Run(() => ReadBackground(file.FileName));
            if (currentWeb != Web || !DesktopState.Current.Unlocked) return;
            DesktopState.Current.Update(settings =>
            {
                settings.StreamingImage = image;
                settings.StreamingBackground = "image";
            });
            await EvaluateAsync($"window.__AURA_STUDIO?.background({JsonSerializer.Serialize(image)})");
        }
        catch (Exception error) when (error is IOException or InvalidDataException or FormatException or NotSupportedException or ArgumentException or UnauthorizedAccessException or COMException)
        {
            await EvaluateAsync("window.__AURA_STUDIO?.imageError()");
        }
        finally
        {
            choosingBackground = false;
        }
    }

    private bool choosingBackground;
    private static string ReadBackground(string path)
    {
        using var input = File.OpenRead(path);
        if (input.Length is <= 0 or > 12 * 1024 * 1024) throw new InvalidDataException();
        var source = BitmapDecoder.Create(input, BitmapCreateOptions.DelayCreation, BitmapCacheOption.None).Frames[0];
        if (source.PixelWidth is <= 0 or > 8192 || source.PixelHeight is <= 0 or > 8192) throw new InvalidDataException();
        var scale = Math.Min(1, 960.0 / Math.Max(source.PixelWidth, source.PixelHeight));
        var reduced = new TransformedBitmap(source, new System.Windows.Media.ScaleTransform(scale, scale));
        var encoder = new JpegBitmapEncoder { QualityLevel = 79 };
        encoder.Frames.Add(BitmapFrame.Create(reduced));
        using var bytes = new MemoryStream();
        encoder.Save(bytes);
        return "data:image/jpeg;base64," + Convert.ToBase64String(bytes.ToArray());
    }

    public async Task StopWebAsync()
    {
        SetStudioActive(false);
        sessionPermissions.Clear();
        var old = Web;
        var core = old.CoreWebView2;
        Web = new WebView2 { Visibility = Visibility.Hidden };
        webStarted = coreReady = pageReady = false;
        RefreshCommands();
        WebHost.Children.Clear();
        WebHost.Children.Add(Web);
        if (core is null)
        {
            old.Dispose();
            return;
        }
        var environment = core.Environment;
        var exited = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        void BrowserExited(object? sender, CoreWebView2BrowserProcessExitedEventArgs args) => exited.TrySetResult();
        environment.BrowserProcessExited += BrowserExited;
        try
        {
            old.Dispose();
            await exited.Task.WaitAsync(TimeSpan.FromSeconds(8));
        }
        catch (TimeoutException)
        {
            Log.Error("WebView2 не освободил профиль вовремя");
        }
        finally
        {
            environment.BrowserProcessExited -= BrowserExited;
        }
    }

    public void Load(string url)
    {
        if (!DesktopState.Current.Unlocked || !coreReady || Web.CoreWebView2 is null)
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

    public void Reload()
    {
        if (IsTrusted(Web.Source?.AbsoluteUri)) Web.Reload();
        else Load(DesktopState.Current.Settings.ServerUrl);
    }
    public async Task ReloadServerAsync()
    {
        if (!DesktopState.Current.Unlocked) return;
        var configured = DesktopState.Current.Settings.ServerUri;
        if (IsTrusted(configured.AbsoluteUri))
        {
            Load(configured.AbsoluteUri);
            return;
        }
        await StopWebAsync();
        if (DesktopState.Current.Unlocked) await StartWebAsync();
    }

    public void GoBack() { if (Web.CanGoBack) Web.GoBack(); }
    public void GoForward() { if (Web.CanGoForward) Web.GoForward(); }
    public void SetZoom(double zoom) { if (Web.CoreWebView2 is not null) Web.ZoomFactor = zoom; }
    public async Task EvaluateAsync(string script)
    {
        if (!DesktopState.Current.Unlocked || Web.CoreWebView2 is null || !IsTrusted(Web.Source?.AbsoluteUri)) return;
        try { await Web.ExecuteScriptAsync(script); }
        catch (Exception error) when (error is InvalidOperationException or COMException) { }
    }
    public void ShowFind() { if (!FindButton.IsEnabled) return; FindBar.Visibility = Visibility.Visible; FindBox.Focus(); FindBox.SelectAll(); }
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
        Title = count > 0 ? $"({count}) AURA Desktop" : "AURA Desktop";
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
        if (!AllowExit)
        {
            e.Cancel = true;
            Dispatcher.BeginInvoke(new Action(async () => await ExitAsync()));
            return;
        }
        hotkeys.Dispose();
        try { Web.Dispose(); } catch { /* окно закрывается без страницы */ }
        base.OnClosing(e);
    }

    internal Task PrepareForExitAsync() => preparingExit ??= StopWebAsync();

    internal void CancelPreparedExit() => preparingExit = null;

    internal async Task ExitAsync()
    {
        if (preparingExit is not null) return;
        try { await PrepareForExitAsync(); }
        catch (Exception error) { Log.Error("Закрытие WebView2: " + error.GetType().Name); }
        FinishExit();
    }

    internal static void FinishExit()
    {
        DesktopState.Current.SealForQuit();
        AllowExit = true;
        System.Windows.Application.Current.Shutdown();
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
        pageReady = false;
        OfflineReason.Text = reason;
        OfflinePanel.Visibility = Visibility.Visible;
        Web.Visibility = Visibility.Hidden;
        RefreshCommands();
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

    private void FindClick(object sender, RoutedEventArgs e) => ShowFind();
    private void ReloadClick(object sender, RoutedEventArgs e) => Reload();
    private void BackClick(object sender, RoutedEventArgs e) => GoBack();
    private void ForwardClick(object sender, RoutedEventArgs e) => GoForward();
    private void SettingsClick(object sender, RoutedEventArgs e) => SettingsWindow.ShowOnce();
    private void FindNextClick(object sender, RoutedEventArgs e) => DesktopState.Current.Find(FindBox.Text, true);
    private void FindPrevClick(object sender, RoutedEventArgs e) => DesktopState.Current.Find(FindBox.Text, false);
    private void FindCloseClick(object sender, RoutedEventArgs e) { FindBar.Visibility = Visibility.Collapsed; Web.Focus(); }
    private void FindBoxKey(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter) DesktopState.Current.Find(FindBox.Text, Keyboard.Modifiers != ModifierKeys.Shift);
        if (e.Key == Key.Escape) FindBar.Visibility = Visibility.Collapsed;
    }

    [DllImport("user32.dll")]
    private static extern bool FlashWindow(IntPtr hwnd, bool invert);
}
