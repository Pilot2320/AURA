namespace Aura.Desktop;

public partial class App : System.Windows.Application
{
    protected override void OnStartup(System.Windows.StartupEventArgs e)
    {
        SingleInstance.Start(string.Join("\n", e.Args));
        if (!SingleInstance.IsPrimary)
        {
            Shutdown();
            return;
        }
        ProtocolService.Register();
        StartupService.Sync(DesktopState.Current.Settings.LaunchAtLogin);
        SingleInstance.LaunchRequested += text => Dispatcher.Invoke(() => DesktopState.Current.HandleLaunch(text));
        TrayService.Install();
        DesktopState.Current.OpenVault();
        var window = new MainWindow();
        MainWindow = window;
        DesktopState.Current.HandleLaunch(string.Join("\n", e.Args));
        var minimized = DesktopState.Current.Settings.StartMinimized && !DesktopState.Current.OpenedWithLink;
        window.Show();
        if (minimized) window.Hide();
        _ = DesktopState.Current.CheckUpdatesAsync(interactive: false);
        base.OnStartup(e);
    }

    protected override void OnExit(System.Windows.ExitEventArgs e)
    {
        TrayService.Dispose();
        base.OnExit(e);
    }
}
