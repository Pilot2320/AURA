namespace Aura.Desktop;

public partial class App : System.Windows.Application
{
    protected override void OnStartup(System.Windows.StartupEventArgs e)
    {
        var launchText = string.Join("\n", e.Args);
        var instance = SingleInstance.Start(launchText, text => Dispatcher.BeginInvoke(() =>
        {
            DesktopState.Current.Shell?.ShowMain();
            DesktopState.Current.HandleLaunch(text);
        }));
        if (instance != SingleInstanceResult.Primary)
        {
            if (instance == SingleInstanceResult.Unavailable)
                MessageBox.Show("Открытая AURA пока не отвечает. Подождите несколько секунд и запустите её снова.", "AURA");
            Shutdown();
            return;
        }
        ProtocolService.Register();
        TrayService.Install();
        DesktopState.Current.OpenVault();
        var window = new MainWindow();
        MainWindow = window;
        DesktopState.Current.HandleLaunch(launchText);
        var minimized = e.Args.Contains("--startup", StringComparer.OrdinalIgnoreCase) &&
            DesktopState.Current.Settings.StartMinimized && !DesktopState.Current.OpenedWithLink;
        window.Show();
        if (minimized) window.Hide();
        base.OnStartup(e);
    }

    protected override void OnExit(System.Windows.ExitEventArgs e)
    {
        TrayService.Dispose();
        SingleInstance.Stop();
        base.OnExit(e);
    }
}
