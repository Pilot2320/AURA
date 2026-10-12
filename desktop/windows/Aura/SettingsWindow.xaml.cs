using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Threading;
using Aura.Core;
using Button = System.Windows.Controls.Button;
using ComboBox = System.Windows.Controls.ComboBox;
using KeyEventArgs = System.Windows.Input.KeyEventArgs;

namespace Aura.Desktop;

public partial class SettingsWindow : Window
{
    private static SettingsWindow? instance;
    private bool filling;
    private string? captureTarget;
    private readonly DispatcherTimer meter = new() { Interval = TimeSpan.FromMilliseconds(80) };

    public static void ShowOnce()
    {
        if (instance is null)
        {
            instance = new SettingsWindow();
            instance.Closed += (_, _) => instance = null;
        }
        instance.Show();
        instance.Activate();
    }

    public SettingsWindow()
    {
        InitializeComponent();
        meter.Tick += (_, _) =>
        {
            if (Tabs.SelectedIndex != 1) return;
            var level = PeakMeter.Read() ?? 0;
            LevelFill.Width = Math.Max(0, LevelTrack.ActualWidth * Math.Clamp(level, 0, 1));
        };
        Loaded += (_, _) =>
        {
            Fill();
            if (Tabs.SelectedIndex == 1) meter.Start();
            _ = DesktopState.Current.RefreshDevicesAsync();
        };
        Tabs.SelectionChanged += (_, _) =>
        {
            if (Tabs.SelectedIndex == 1) meter.Start();
            else meter.Stop();
        };
        Closed += (_, _) =>
        {
            meter.Stop();
            if (HotkeyService.Current is not null) HotkeyService.Current.Capturing = false;
        };
        DesktopState.Current.Changed += () => Dispatcher.Invoke(Fill);
        PreviewKeyDown += OnPreviewKeyDown;
        SourceInitialized += (_, _) =>
        {
            var hwnd = new System.Windows.Interop.WindowInteropHelper(this).Handle;
            int dark = 1, caption = 0x000E0607, text = 0x00FAF3F4, border = 0x00FF5C8B, corner = 2;
            DwmSet(hwnd, 20, ref dark);
            DwmSet(hwnd, 35, ref caption);
            DwmSet(hwnd, 36, ref text);
            DwmSet(hwnd, 34, ref border);
            DwmSet(hwnd, 33, ref corner);
        };
        ServerBox.LostFocus += (_, _) => Wire();
        ManifestBox.LostFocus += (_, _) => Wire();
        LaunchBox.Click += WireClick;
        TrayBox.Click += WireClick;
        MinimizedBox.Click += WireClick;
        TopBox.Click += WireClick;
        SpellBox.Click += WireClick;
        GpuBox.Click += WireClick;
        GraphicsBox.SelectionChanged += WireChanged;
        EchoBox.Click += WireClick;
        NoiseBox.Click += WireClick;
        GainBox.Click += WireClick;
        SurfaceBox.SelectionChanged += WireChanged;
        DevToolsBox.Click += WireClick;
        MicBox.SelectionChanged += WireChanged;
        SpeakerBox.SelectionChanged += WireChanged;
        CameraBox.SelectionChanged += WireChanged;
        ModeBox.SelectionChanged += WireChanged;
        GamepadBox.Click += WireClick;
        MediaBox.Click += WireClick;
        NotifyBox.Click += WireClick;
        SoundBox.Click += WireClick;
        HiddenBox.Click += WireClick;
        DndBox.Click += WireClick;
        GlobalMuteBox.Click += WireClick;
        GlobalDeafenBox.Click += WireClick;
        PttBox.Click += WireClick;
        CaptureBox.Click += WireClick;
        ClipboardBox.Click += WireClick;
    }

    private Settings Settings => DesktopState.Current.Settings;

    private void Fill()
    {
        if (filling) return;
        filling = true;
        if (!ServerBox.IsKeyboardFocused) ServerBox.Text = Settings.ServerUrl;
        LaunchBox.IsChecked = Settings.LaunchAtLogin;
        TrayBox.IsChecked = Settings.CloseToTray;
        MinimizedBox.IsChecked = Settings.StartMinimized;
        TopBox.IsChecked = Settings.AlwaysOnTop;
        SpellBox.IsChecked = Settings.Spellcheck;
        GpuBox.IsChecked = Settings.HardwareAcceleration;
        GraphicsBox.SelectedIndex = Settings.Graphics switch
        {
            "balanced" => 1,
            "primitive" => 2,
            _ => 0,
        };
        DevToolsBox.IsChecked = Settings.DeveloperTools;
        DownloadLabel.Text = string.IsNullOrEmpty(Settings.DownloadDirectory) ? "Спрашивать каждый раз" : Settings.DownloadDirectory;
        FillDevices(MicBox, "microphone", "audioinput", Settings.MicrophoneName);
        FillDevices(SpeakerBox, "speaker", "audiooutput", Settings.SpeakerName);
        FillDevices(CameraBox, "camera", "videoinput", Settings.CameraName);
        FillDevices(ScreenBox, "screen", "screen", Settings.CaptureTargetName);
        EchoBox.IsChecked = Settings.EchoCancellation;
        NoiseBox.IsChecked = Settings.NoiseSuppression;
        GainBox.IsChecked = Settings.AutoGain;
        SurfaceBox.SelectedIndex = Settings.CaptureSurface switch
        {
            "monitor" => 1,
            "window" => 2,
            _ => 0,
        };
        ModeBox.SelectedIndex = Settings.InputMode == InputMode.PushToTalk ? 1 : 0;
        GamepadBox.IsChecked = Settings.GamepadPushToTalk;
        MediaBox.IsChecked = Settings.MediaKeysMute;
        NotifyBox.IsChecked = Settings.NotifyEnabled;
        SoundBox.IsChecked = Settings.NotifySound;
        HiddenBox.IsChecked = Settings.NotifyOnlyWhenHidden;
        DndBox.IsChecked = Settings.DoNotDisturb;
        GlobalMuteBox.IsChecked = Settings.GlobalMuteEnabled;
        GlobalDeafenBox.IsChecked = Settings.GlobalDeafenEnabled;
        PttBox.IsChecked = Settings.PushToTalkEnabled;
        CaptureBox.IsChecked = Settings.HideFromCapture;
        ClipboardBox.IsChecked = Settings.ClearClipboard;
        if (captureTarget is null)
        {
            MuteLabel.Text = "Микрофон: " + Settings.MuteShortcut.WindowsLabel;
            DeafenLabel.Text = "Звук: " + Settings.DeafenShortcut.WindowsLabel;
            PttLabel.Text = "Держать, чтобы говорить: " + Settings.PushToTalkShortcut.WindowsLabel;
        }
        VersionLabel.Text = "Версия " + AppVersion.Current;
        UpdateLabel.Text = DesktopState.Current.UpdateLabel;
        if (!ManifestBox.IsKeyboardFocused) ManifestBox.Text = Settings.UpdateManifestUrl;
        CheckButton.IsEnabled = !DesktopState.Current.UpdateBusy;
        filling = false;
    }

    private void FillDevices(ComboBox box, string kind, string webKind, string selected)
    {
        var current = box.SelectedItem as string;
        if (box.IsDropDownOpen) return;
        box.Items.Clear();
        box.Items.Add("Как в системе");
        foreach (var name in DesktopState.Current.DeviceNames(kind, webKind)) box.Items.Add(name);
        var wanted = string.IsNullOrEmpty(selected) ? "Как в системе" : selected;
        box.SelectedItem = box.Items.Contains(wanted) ? wanted : current ?? "Как в системе";
    }

    private void Wire()
    {
        if (filling) return;
        DesktopState.Current.Update(settings =>
        {
            settings.ServerUrl = ServerBox.Text.Trim();
            settings.LaunchAtLogin = LaunchBox.IsChecked == true;
            settings.CloseToTray = TrayBox.IsChecked == true;
            settings.StartMinimized = MinimizedBox.IsChecked == true;
            settings.AlwaysOnTop = TopBox.IsChecked == true;
            settings.Spellcheck = SpellBox.IsChecked == true;
            settings.HardwareAcceleration = GpuBox.IsChecked == true;
            settings.Graphics = (GraphicsBox.SelectedItem as ComboBoxItem)?.Tag as string ?? "full";
            settings.DeveloperTools = DevToolsBox.IsChecked == true;
            settings.MicrophoneName = NameOf(MicBox);
            settings.SpeakerName = NameOf(SpeakerBox);
            settings.CameraName = NameOf(CameraBox);
            settings.CaptureTargetName = NameOf(ScreenBox);
            settings.EchoCancellation = EchoBox.IsChecked == true;
            settings.NoiseSuppression = NoiseBox.IsChecked == true;
            settings.AutoGain = GainBox.IsChecked == true;
            settings.CaptureSurface = (SurfaceBox.SelectedItem as System.Windows.Controls.ComboBoxItem)?.Tag as string ?? "";
            settings.InputMode = ModeBox.SelectedIndex == 1 ? InputMode.PushToTalk : InputMode.VoiceActivity;
            settings.GamepadPushToTalk = GamepadBox.IsChecked == true;
            settings.MediaKeysMute = MediaBox.IsChecked == true;
            settings.NotifyEnabled = NotifyBox.IsChecked == true;
            settings.NotifySound = SoundBox.IsChecked == true;
            settings.NotifyOnlyWhenHidden = HiddenBox.IsChecked == true;
            settings.DoNotDisturb = DndBox.IsChecked == true;
            settings.GlobalMuteEnabled = GlobalMuteBox.IsChecked == true;
            settings.GlobalDeafenEnabled = GlobalDeafenBox.IsChecked == true;
            settings.PushToTalkEnabled = PttBox.IsChecked == true;
            settings.HideFromCapture = CaptureBox.IsChecked == true;
            settings.ClearClipboard = ClipboardBox.IsChecked == true;
            settings.UpdateManifestUrl = ManifestBox.Text.Trim();
        });
    }

    private static string NameOf(ComboBox box) =>
        box.SelectedItem is string name && name != "Как в системе" ? name : "";

    private void OpenServer(object sender, RoutedEventArgs e)
    {
        Wire();
        DesktopState.Current.Shell?.Load(DesktopState.Current.Settings.ServerUrl);
    }

    private void ChooseDownloads(object sender, RoutedEventArgs e)
    {
        var dialog = new Microsoft.Win32.OpenFolderDialog { Title = "Папка загрузок" };
        if (dialog.ShowDialog() == true)
            DesktopState.Current.Update(settings => settings.DownloadDirectory = dialog.FolderName);
    }

    private async void RefreshDevices(object sender, RoutedEventArgs e) => await DesktopState.Current.RefreshDevicesAsync();

    private void CaptureMute(object sender, RoutedEventArgs e) => BeginCapture("mute", MuteKeyButton);
    private void CaptureDeafen(object sender, RoutedEventArgs e) => BeginCapture("deafen", DeafenKeyButton);
    private void CapturePtt(object sender, RoutedEventArgs e) => BeginCapture("ptt", PttKeyButton);

    private void BeginCapture(string target, Button button)
    {
        captureTarget = target;
        button.Content = "Нажмите клавишу…";
        if (HotkeyService.Current is not null) HotkeyService.Current.Capturing = true;
    }

    private void OnPreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (captureTarget is null) return;
        if (e.Key == Key.Escape)
        {
            captureTarget = null;
            if (HotkeyService.Current is not null) HotkeyService.Current.Capturing = false;
            Fill();
            e.Handled = true;
            return;
        }
        var key = e.Key == Key.System ? e.SystemKey : e.Key;
        var name = CanonicalKey(key);
        if (name is null || !KeyCodes.TryGet(name, out _)) return;
        var keyIsModifier = KeyCodes.IsModifier(name);
        var shortcut = new Shortcut
        {
            Key = name,
            Command = keyIsModifier ? false : Keyboard.Modifiers.HasFlag(ModifierKeys.Control),
            Shift = keyIsModifier ? false : Keyboard.Modifiers.HasFlag(ModifierKeys.Shift),
            Option = keyIsModifier ? false : Keyboard.Modifiers.HasFlag(ModifierKeys.Alt),
        };
        var target = captureTarget;
        captureTarget = null;
        if (HotkeyService.Current is not null) HotkeyService.Current.Capturing = false;
        DesktopState.Current.Update(settings =>
        {
            if (target == "mute") settings.MuteShortcut = shortcut;
            if (target == "deafen") settings.DeafenShortcut = shortcut;
            if (target == "ptt") settings.PushToTalkShortcut = shortcut;
        });
        e.Handled = true;
    }

    private static string? CanonicalKey(Key key)
    {
        switch (key)
        {
            case Key.LeftShift: return "Shift";
            case Key.RightShift: return "RightShift";
            case Key.LeftCtrl: return "Control";
            case Key.RightCtrl: return "RightControl";
            case Key.LeftAlt: return "Option";
            case Key.RightAlt: return "RightOption";
            case Key.LWin: return "Command";
            case Key.RWin: return "RightCommand";
            case Key.Space: return "Space";
            case Key.Return: return "Return";
            case Key.Tab: return "Tab";
            case Key.Escape: return "Escape";
            case Key.Left: return "Left";
            case Key.Up: return "Up";
            case Key.Right: return "Right";
            case Key.Down: return "Down";
        }
        var name = key.ToString();
        if (name.StartsWith('D') && name.Length == 2 && char.IsDigit(name[1])) return name[1].ToString();
        if (name.Length == 1 && char.IsLetter(name[0])) return name.ToUpperInvariant();
        if (name.Length is 2 or 3 && name[0] == 'F' && int.TryParse(name[1..], out var fn) && fn is >= 1 and <= 12) return name;
        return KeyCodes.TryGet(name, out _) ? name : null;
    }

    private void ClearMute(object sender, RoutedEventArgs e) => DesktopState.Current.Update(settings => settings.MuteShortcut = new Shortcut());
    private void ClearDeafen(object sender, RoutedEventArgs e) => DesktopState.Current.Update(settings => settings.DeafenShortcut = new Shortcut());
    private void ClearPtt(object sender, RoutedEventArgs e) => DesktopState.Current.Update(settings => settings.PushToTalkShortcut = new Shortcut());

    private async void CheckUpdates(object sender, RoutedEventArgs e) => await DesktopState.Current.CheckUpdatesAsync(true);
    private async void InstallUpdate(object sender, RoutedEventArgs e) => await DesktopState.Current.InstallUpdateAsync();

    private void OpenLog(object sender, RoutedEventArgs e)
    {
        System.IO.Directory.CreateDirectory(Log.DirectoryPath);
        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Log.DirectoryPath) { UseShellExecute = true });
    }

    private void CopySupport(object sender, RoutedEventArgs e) => Clipboard.SetText(DesktopState.Current.SupportInfo);

    private void WireClick(object sender, RoutedEventArgs e) => Wire();

    private void EnableCode(object sender, RoutedEventArgs e)
    {
        if (NewCode.Password.Length < 4) { PrivacyMessage.Text = "Минимум 4 символа"; return; }
        if (NewCode.Password != NewCodeAgain.Password) { PrivacyMessage.Text = "Коды не совпали"; return; }
        try
        {
            DesktopState.Current.EnablePasscode(NewCode.Password);
            NewCode.Password = "";
            NewCodeAgain.Password = "";
            PrivacyMessage.Text = "Код включён. Ключ снят с DPAPI и открывается только им.";
        }
        catch (Exception error)
        {
            PrivacyMessage.Text = error.Message;
        }
    }

    private void DisableCode(object sender, RoutedEventArgs e)
    {
        try
        {
            DesktopState.Current.DisablePasscode(NewCode.Password);
            NewCode.Password = "";
            PrivacyMessage.Text = "Код выключен. Ключ снова защищён учётной записью Windows.";
        }
        catch
        {
            PrivacyMessage.Text = "Неверный код";
        }
    }

    private void LockNow(object sender, RoutedEventArgs e) => DesktopState.Current.LockNow();

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

    private static void DwmSet(IntPtr hwnd, int attribute, ref int value) =>
        DwmSetWindowAttribute(hwnd, attribute, ref value, 4);
    private void WireChanged(object sender, SelectionChangedEventArgs e) => Wire();
}
