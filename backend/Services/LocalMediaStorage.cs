using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;

namespace Ascend.Api.Services;

// Keeps files in a folder on this machine, served by MediaFilesController.
public class LocalMediaStorage : IMediaStorage
{
    // Links are the same for everyone asking within one window, even after a restart.
    private static readonly long WindowSeconds = (long)TimeSpan.FromHours(12).TotalSeconds;
    private static readonly long LifetimeSeconds = (long)TimeSpan.FromHours(24).TotalSeconds;

    private readonly string _folder;
    private readonly byte[] _signingKey;
    private readonly TimeProvider _time;

    /// <param name="folder">Full path of the folder. Created when the first file is saved.</param>
    /// <param name="secret">The app's secret. Links are signed with a key derived from it, not with it.</param>
    /// <param name="time">The clock that links expire by.</param>
    public LocalMediaStorage(string folder, string secret, TimeProvider time)
    {
        _folder = folder;
        _signingKey = HKDF.DeriveKey(
            HashAlgorithmName.SHA256, Encoding.UTF8.GetBytes(secret), 32, info: "ascend-media-links"u8.ToArray());
        _time = time;
    }

    public async Task SaveAsync(string key, byte[] content)
    {
        var path = PathOf(key);
        if (File.Exists(path))
        {
            return; // complete, because files only get their real name once written
        }

        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporaryPath = $"{path}.{Guid.NewGuid():N}.tmp";
        try
        {
            await File.WriteAllBytesAsync(temporaryPath, content);
            File.Move(temporaryPath, path, overwrite: true);
        }
        finally
        {
            File.Delete(temporaryPath); // still there only if something above failed
        }
    }

    public Task DeleteAsync(string key)
    {
        var path = PathOf(key);
        // File.Delete ignores a missing file, but not a missing folder.
        if (File.Exists(path))
        {
            File.Delete(path);
        }

        return Task.CompletedTask;
    }

    public string GetUrl(string key)
    {
        var now = _time.GetUtcNow().ToUnixTimeSeconds();
        var expires = now - (now % WindowSeconds) + LifetimeSeconds;
        return $"/api/media-files/{key}?expires={expires}&signature={Sign(key, expires)}";
    }

    /// <summary>The path of the file a link from GetUrl points to, or null if the link isn't valid or the file is gone.</summary>
    public string? FindFile(string key, long expires, string signature)
    {
        // The signature first: until it's checked, the key could be any path at all.
        var isSigned = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(Sign(key, expires)), Encoding.UTF8.GetBytes(signature));
        if (!isSigned || expires <= _time.GetUtcNow().ToUnixTimeSeconds())
        {
            return null;
        }

        var path = PathOf(key);
        return File.Exists(path) ? path : null;
    }

    private string PathOf(string key) => Path.Combine(_folder, key.Replace('/', Path.DirectorySeparatorChar));

    private string Sign(string key, long expires) =>
        WebEncoders.Base64UrlEncode(HMACSHA256.HashData(_signingKey, Encoding.UTF8.GetBytes($"{expires}\n{key}")));
}
