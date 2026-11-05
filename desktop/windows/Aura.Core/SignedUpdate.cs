using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;

namespace Aura.Core;

public static class SignedUpdate
{
    public const long MaxInstallerBytes = 320L * 1024 * 1024;
    public const string InstallerName = "setup.exe";
    public const string SignatureName = "setup.sig";

    public static byte[] SignedMessage(string version, string platform, ReadOnlySpan<byte> digest) =>
        Encoding.UTF8.GetBytes($"AURA-WINDOWS-UPDATE-V2\n{version}\n{platform}\n{Convert.ToHexString(digest)}\n");

    public static async Task ExtractVerifiedAsync(
        Stream archive, Stream installer, string version, string platform, string publicKey, CancellationToken token)
    {
        using var zip = new ZipArchive(archive, ZipArchiveMode.Read, leaveOpen: true);
        var setup = zip.GetEntry(InstallerName);
        var signature = zip.GetEntry(SignatureName);
        if (zip.Entries.Count != 2 || setup is null || setup.Length is <= 0 or > MaxInstallerBytes ||
            signature is null || signature.Length != 64)
            throw new InvalidDataException("Пакет обновления AURA имеет неверный формат.");

        var bytes = new byte[64];
        using (var stream = signature.Open())
            await stream.ReadExactlyAsync(bytes, token);

        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        using var source = setup.Open();
        var buffer = new byte[128 * 1024];
        long size = 0;
        int read;
        while ((read = await source.ReadAsync(buffer, token)) > 0)
        {
            size += read;
            if (size > setup.Length) throw new InvalidDataException("Размер установщика не совпадает.");
            hash.AppendData(buffer, 0, read);
            await installer.WriteAsync(buffer.AsMemory(0, read), token);
        }
        if (size != setup.Length) throw new InvalidDataException("Размер установщика не совпадает.");

        using var key = ECDsa.Create();
        key.ImportFromPem(publicKey);
        if (key.KeySize != 256 || !key.VerifyData(SignedMessage(version, platform, hash.GetHashAndReset()), bytes,
            HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation))
            throw new CryptographicException("Подпись обновления AURA не прошла проверку.");
    }
}
