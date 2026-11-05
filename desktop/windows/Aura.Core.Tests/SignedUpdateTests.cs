using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using Aura.Core;
using Xunit;

namespace Aura.Core.Tests;

public class SignedUpdateTests
{
    [Fact]
    public async Task AcceptsPackageSignedForItsVersionAndPlatform()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var installer = Encoding.UTF8.GetBytes("test installer");
        using var zip = Package(installer, installer, key);
        using var output = new MemoryStream();
        await SignedUpdate.ExtractVerifiedAsync(zip, output, "2.1.0", "windows-x64",
            key.ExportSubjectPublicKeyInfoPem(), CancellationToken.None);
        Assert.Equal(installer, output.ToArray());
    }

    [Theory]
    [InlineData("2.1.1", "windows-x64", false)]
    [InlineData("2.1.0", "windows-arm64", false)]
    [InlineData("2.1.0", "windows-x64", true)]
    public async Task RejectsModifiedPayloadOrReleaseMetadata(string version, string platform, bool tamper)
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var installer = Encoding.UTF8.GetBytes("test installer");
        var packaged = tamper ? Encoding.UTF8.GetBytes("changed installer") : installer;
        using var zip = Package(installer, packaged, key);
        using var output = new MemoryStream();
        await Assert.ThrowsAsync<CryptographicException>(() => SignedUpdate.ExtractVerifiedAsync(zip, output,
            version, platform, key.ExportSubjectPublicKeyInfoPem(), CancellationToken.None));
    }

    [Fact]
    public async Task RejectsAnUnexpectedArchiveEntry()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var installer = Encoding.UTF8.GetBytes("test installer");
        using var zip = Package(installer, installer, key, extra: true);
        using var output = new MemoryStream();
        await Assert.ThrowsAsync<InvalidDataException>(() => SignedUpdate.ExtractVerifiedAsync(zip, output,
            "2.1.0", "windows-x64", key.ExportSubjectPublicKeyInfoPem(), CancellationToken.None));
        Assert.Equal(0, output.Length);
    }

    private static MemoryStream Package(byte[] signed, byte[] packaged, ECDsa key, bool extra = false)
    {
        var signature = key.SignData(SignedUpdate.SignedMessage("2.1.0", "windows-x64", SHA256.HashData(signed)),
            HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
        var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            using (var setup = zip.CreateEntry(SignedUpdate.InstallerName).Open()) setup.Write(packaged);
            using (var entry = zip.CreateEntry(SignedUpdate.SignatureName).Open()) entry.Write(signature);
            if (extra) zip.CreateEntry("../unexpected.exe");
        }
        buffer.Position = 0;
        return buffer;
    }
}
