using System.Windows;
using System.Windows.Input;
using System.Windows.Threading;

namespace Aura.Desktop;

public partial class ToastWindow : Window
{
    private readonly string url;
    private readonly DispatcherTimer timer;

    public ToastWindow(string title, string body, string url)
    {
        InitializeComponent();
        this.url = url;
        TitleText.Text = string.IsNullOrWhiteSpace(title) ? "AURA" : title;
        BodyText.Text = body;
        BodyText.Visibility = string.IsNullOrWhiteSpace(body) ? Visibility.Collapsed : Visibility.Visible;
        timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(6) };
        timer.Tick += (_, _) =>
        {
            timer.Stop();
            if (IsVisible) Close();
        };
        Loaded += (_, _) => timer.Start();
    }

    private void OpenClick(object sender, MouseButtonEventArgs e)
    {
        timer.Stop();
        DesktopState.Current.Shell?.ShowMain();
        DesktopState.Current.OpenNotification(url);
        Close();
    }

    private void CloseClick(object sender, RoutedEventArgs e)
    {
        timer.Stop();
        Close();
    }
}

public static class ToastService
{
    private static readonly List<ToastWindow> Open = new();

    public static void Show(string title, string body, string url, bool sound)
    {
        var app = System.Windows.Application.Current;
        if (app is null) return;
        if (!app.Dispatcher.CheckAccess())
        {
            app.Dispatcher.Invoke(() => Show(title, body, url, sound));
            return;
        }
        var window = new ToastWindow(title, body, url);
        window.Closed += (_, _) =>
        {
            Open.Remove(window);
            Layout();
        };
        Open.Add(window);
        while (Open.Count > 3) Open[0].Close();
        window.Show();
        Layout();
        if (sound) System.Media.SystemSounds.Asterisk.Play();
    }

    private static void Layout()
    {
        var area = SystemParameters.WorkArea;
        var y = area.Bottom - 8;
        foreach (var toast in Enumerable.Reverse(Open).ToList())
        {
            toast.UpdateLayout();
            var height = toast.ActualHeight > 1 ? toast.ActualHeight : toast.DesiredSize.Height;
            if (height < 1) height = 96;
            y -= height;
            toast.Left = area.Right - toast.Width - 8;
            toast.Top = y;
            y -= 8;
        }
    }
}
