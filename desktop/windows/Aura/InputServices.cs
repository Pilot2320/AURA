using System.Runtime.InteropServices;
using Aura.Core;

namespace Aura.Desktop;

public sealed class HotkeyService : IDisposable
{
    public static HotkeyService? Current { get; private set; }
    private bool capturing;
    public bool Capturing
    {
        get => capturing;
        set
        {
            if (capturing == value) return;
            capturing = value;
            if (window != IntPtr.Zero) Apply(DesktopState.Current.Settings);
        }
    }
    private IntPtr window;
    private IntPtr hook;
    private HookProc? hookProc;
    private bool pttDown;
    private bool gamepadDown;
    private readonly System.Windows.Threading.DispatcherTimer gamepads = new()
    {
        Interval = TimeSpan.FromMilliseconds(40),
    };

    public void Attach(IntPtr hwnd)
    {
        Current = this;
        window = hwnd;
        gamepads.Tick += (_, _) => PollGamepads();
        Apply(DesktopState.Current.Settings);
    }

    public void Apply(Settings settings)
    {
        if (window == IntPtr.Zero) return;
        UnregisterHotKey(window, 1);
        UnregisterHotKey(window, 2);
        if (!Capturing)
        {
            if (settings.GlobalMuteEnabled) Register(1, settings.MuteShortcut);
            if (settings.GlobalDeafenEnabled) Register(2, settings.DeafenShortcut);
        }
        if (settings.PushToTalkEnabled) InstallHook();
        else RemoveHook();
        if (settings.GamepadPushToTalk) gamepads.Start();
        else
        {
            gamepads.Stop();
            if (gamepadDown)
            {
                gamepadDown = false;
                System.Windows.Application.Current?.Dispatcher.BeginInvoke(() => DesktopState.Current.Hotkey("ptt-up"));
            }
        }
    }

    private void InstallHook()
    {
        if (hook != IntPtr.Zero) return;
        hookProc = LowLevel;
        hook = SetWindowsHookEx(13, hookProc, GetModuleHandle(null), 0);
    }

    private void RemoveHook()
    {
        if (hook == IntPtr.Zero) return;
        UnhookWindowsHookEx(hook);
        hook = IntPtr.Zero;
        hookProc = null;
        if (pttDown)
        {
            pttDown = false;
            System.Windows.Application.Current?.Dispatcher.BeginInvoke(() => DesktopState.Current.Hotkey("ptt-up"));
        }
    }

    public bool HandleHotkey(IntPtr wParam)
    {
        if (Capturing) return true;
        var id = wParam.ToInt32();
        if (id == 1) DesktopState.Current.Hotkey("toggle-mute");
        else if (id == 2) DesktopState.Current.Hotkey("toggle-deafen");
        else return false;
        return true;
    }

    public void Dispose()
    {
        gamepads.Stop();
        if (window != IntPtr.Zero)
        {
            UnregisterHotKey(window, 1);
            UnregisterHotKey(window, 2);
        }
        if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook);
    }

    private void Register(int id, Shortcut shortcut)
    {
        if (!KeyCodes.TryGet(shortcut.Key, out var key) || KeyCodes.IsModifier(shortcut.Key)) return;
        uint mods = 0x4000;
        if (shortcut.Command || shortcut.Control) mods |= 0x0002;
        if (shortcut.Shift) mods |= 0x0004;
        if (shortcut.Option) mods |= 0x0001;
        if (!RegisterHotKey(window, id, mods, (uint)key))
            Log.Error($"Не удалось занять сочетание {shortcut.WindowsLabel}");
    }

    private IntPtr LowLevel(int code, IntPtr wParam, IntPtr lParam)
    {
        if (code >= 0 && !Capturing && DesktopState.Current.Settings.PushToTalkEnabled)
        {
            var data = Marshal.PtrToStructure<Kbd>(lParam);
            var shortcut = DesktopState.Current.Settings.PushToTalkShortcut;
            if (KeyCodes.Matches(shortcut.Key, data.vkCode))
            {
                var message = wParam.ToInt32();
                var isDown = message is 0x0100 or 0x0104;
                var isUp = message is 0x0101 or 0x0105;
                if (isUp && pttDown)
                {
                    pttDown = false;
                    System.Windows.Application.Current?.Dispatcher.BeginInvoke(() => DesktopState.Current.Hotkey("ptt-up"));
                    if (!KeyCodes.IsModifier(shortcut.Key)) return (IntPtr)1;
                }
                else if (isDown && (KeyCodes.IsModifier(shortcut.Key) || ModifiersMatch(shortcut)))
                {
                    if (!pttDown)
                    {
                        pttDown = true;
                        System.Windows.Application.Current?.Dispatcher.BeginInvoke(() => DesktopState.Current.Hotkey("ptt-down"));
                    }
                    if (!KeyCodes.IsModifier(shortcut.Key)) return (IntPtr)1;
                }
            }
        }
        return CallNextHookEx(hook, code, wParam, lParam);
    }

    private static bool ModifiersMatch(Shortcut shortcut)
    {
        bool Has(int vk) => (GetAsyncKeyState(vk) & 0x8000) != 0;
        var command = shortcut.Command || shortcut.Control;
        return Has(0x11) == command && Has(0x10) == shortcut.Shift && Has(0x12) == shortcut.Option;
    }

    private void PollGamepads()
    {
        if (!DesktopState.Current.Settings.GamepadPushToTalk)
        {
            if (gamepadDown)
            {
                gamepadDown = false;
                DesktopState.Current.Hotkey("ptt-up");
            }
            return;
        }
        try
        {
            var down = false;
            foreach (var pad in Windows.Gaming.Input.Gamepad.Gamepads)
            {
                var reading = pad.GetCurrentReading();
                if (reading.Buttons.HasFlag(Windows.Gaming.Input.GamepadButtons.A) || reading.RightTrigger > 0.55)
                    down = true;
            }
            if (down == gamepadDown) return;
            gamepadDown = down;
            DesktopState.Current.Hotkey(down ? "ptt-down" : "ptt-up");
        }
        catch (Exception error)
        {
            Log.Error("Геймпад: " + error.Message);
        }
    }

    private delegate IntPtr HookProc(int code, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct Kbd
    {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public IntPtr extra;
    }

    [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint modifiers, uint key);
    [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    [DllImport("user32.dll")] private static extern IntPtr SetWindowsHookEx(int id, HookProc proc, IntPtr module, uint thread);
    [DllImport("user32.dll")] private static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("user32.dll")] private static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] private static extern short GetAsyncKeyState(int key);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr GetModuleHandle(string? name);
}

public static class KeyCodes
{
    private static readonly Dictionary<string, int> Map = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Space"] = 0x20, ["Return"] = 0x0D, ["Tab"] = 0x09, ["Escape"] = 0x1B,
        ["Left"] = 0x25, ["Up"] = 0x26, ["Right"] = 0x27, ["Down"] = 0x28,
        ["Shift"] = 0x10, ["RightShift"] = 0xA1, ["Control"] = 0x11, ["RightControl"] = 0xA3,
        ["Option"] = 0x12, ["RightOption"] = 0xA5, ["Command"] = 0x5B, ["RightCommand"] = 0x5C,
    };

    static KeyCodes()
    {
        for (var letter = 'A'; letter <= 'Z'; letter++) Map[letter.ToString()] = letter;
        for (var digit = 0; digit <= 9; digit++) Map[digit.ToString()] = 0x30 + digit;
        for (var fn = 1; fn <= 12; fn++) Map["F" + fn] = 0x70 + fn - 1;
    }

    public static bool TryGet(string name, out int code) => Map.TryGetValue(name, out code);

    public static bool IsModifier(string name) =>
        name is "Shift" or "RightShift" or "Control" or "RightControl" or "Option" or "RightOption" or "Command" or "RightCommand";

    /// Левый Ctrl в хуке приходит как 0xA2, а в таблице сочетание записано как VK_CONTROL (0x11).
    public static bool Matches(string name, uint vk)
    {
        if (TryGet(name, out var code) && vk == (uint)code) return true;
        return name switch
        {
            "Shift" => vk is 0x10 or 0xA0,
            "RightShift" => vk == 0xA1,
            "Control" => vk is 0x11 or 0xA2,
            "RightControl" => vk == 0xA3,
            "Option" => vk is 0x12 or 0xA4,
            "RightOption" => vk == 0xA5,
            "Command" => vk == 0x5B,
            "RightCommand" => vk == 0x5C,
            _ => false,
        };
    }

    public static string? FromCode(int code) => Map.FirstOrDefault(pair => pair.Value == code).Key;
}

public static class PeakMeter
{
    public static float? Read()
    {
        try
        {
            var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumerator();
            enumerator.GetDefaultAudioEndpoint(1, 1, out var device);
            var iid = typeof(IAudioMeterInformation).GUID;
            device.Activate(ref iid, 23, IntPtr.Zero, out var instance);
            ((IAudioMeterInformation)instance).GetPeakValue(out var peak);
            return peak;
        }
        catch
        {
            return null;
        }
    }
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
internal class MMDeviceEnumerator { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IMMDeviceEnumerator
{
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
    int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
    int RegisterEndpointNotificationCallback(IntPtr client);
    int UnregisterEndpointNotificationCallback(IntPtr client);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IMMDevice
{
    int Activate(ref Guid iid, uint clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    int OpenPropertyStore(int access, out IntPtr store);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
}

[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IAudioMeterInformation
{
    int GetPeakValue(out float peak);
    int GetMeteringChannelCount(out int count);
    int GetChannelsPeakValues(int count, IntPtr peaks);
    int QueryHardwareSupport(out int response);
}
