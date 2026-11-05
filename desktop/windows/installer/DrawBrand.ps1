param([Parameter(Mandatory)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies @([System.Drawing.Bitmap].Assembly.Location, [System.Drawing.Color].Assembly.Location, [System.Drawing.Point].Assembly.Location, (Join-Path $PSHOME "System.Private.Windows.GdiPlus.dll"), (Join-Path $PSHOME "System.Private.Windows.Core.dll")) -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;

public static class AuraInstallerArt
{
    public static void Write(string folder, string brandPath)
    {
        using (var brand = Image.FromFile(brandPath))
        using (var image = new Bitmap(492, 942))
        using (var g = Graphics.FromImage(image))
        using (var background = new LinearGradientBrush(new Point(0, 0), new Point(492, 942),
            Color.FromArgb(16, 13, 25), Color.FromArgb(35, 27, 61)))
        using (var rule = new Pen(Color.FromArgb(72, 146, 177, 178), 1))
        using (var accent = new SolidBrush(Color.FromArgb(189, 167, 255)))
        using (var white = new SolidBrush(Color.FromArgb(235, 240, 245)))
        using (var label = new Font("Segoe UI", 47, FontStyle.Bold, GraphicsUnit.Pixel))
        using (var meta = new Font("Segoe UI", 20, FontStyle.Regular, GraphicsUnit.Pixel))
        using (var centered = new StringFormat { Alignment = StringAlignment.Center })
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.FillRectangle(background, 0, 0, image.Width, image.Height);
            for (int x = 50; x <= 450; x += 49) g.DrawLine(rule, x, 185, x, 467);
            for (int y = 185; y <= 467; y += 47) g.DrawLine(rule, 50, y, 442, y);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.DrawImage(brand, new Rectangle(118, 197, 256, 256));
            g.DrawString("AURA", label, white, 246, 530, centered);
            g.DrawString("D E S K T O P", meta, accent, 246, 596, centered);
            g.DrawLine(rule, 50, 802, 442, 802);
            g.DrawString("W I N D O W S   /   2 . 0", meta, white, 246, 838, centered);
            image.Save(Path.Combine(folder, "aura-wizard.png"), ImageFormat.Png);
        }
    }
}
"@
[AuraInstallerArt]::Write($OutputDirectory, (Join-Path $PSScriptRoot "../Aura/Assets/aura-brand.png"))
