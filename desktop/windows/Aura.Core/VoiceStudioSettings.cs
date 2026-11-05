namespace Aura.Core;

public sealed class VoiceStudioSettings
{
    public bool Enabled { get; set; }
    public bool Compressor { get; set; } = true;
    public int HighPass { get; set; } = 80;
    public int Bass { get; set; }
    public int Mid { get; set; }
    public int MidFrequency { get; set; } = 1500;
    public int Treble { get; set; }
    public int Threshold { get; set; } = -22;
    public int Ratio { get; set; } = 3;
    public int Attack { get; set; } = 12;
    public int Release { get; set; } = 180;
    public int Gain { get; set; }
    public int InputGain { get; set; }
    public int Gate { get; set; } = -60;
    public int NoiseReduction { get; set; }
    public int NoiseFocus { get; set; }

    public void Normalize()
    {
        HighPass = Math.Clamp(HighPass, 0, 220);
        Bass = Math.Clamp(Bass, -12, 12);
        Mid = Math.Clamp(Mid, -12, 12);
        MidFrequency = Math.Clamp(MidFrequency, 200, 4500);
        Treble = Math.Clamp(Treble, -12, 12);
        Threshold = Math.Clamp(Threshold, -48, 0);
        Ratio = Math.Clamp(Ratio, 1, 12);
        Attack = Math.Clamp(Attack, 1, 100);
        Release = Math.Clamp(Release, 30, 750);
        Gain = Math.Clamp(Gain, -18, 12);
        InputGain = Math.Clamp(InputGain, -18, 12);
        Gate = Math.Clamp(Gate, -60, -25);
        NoiseReduction = Math.Clamp(NoiseReduction, 0, 100);
        NoiseFocus = Math.Clamp(NoiseFocus, -100, 100);
    }
}
