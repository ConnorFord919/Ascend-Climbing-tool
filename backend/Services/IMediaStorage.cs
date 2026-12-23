namespace Ascend.Api.Services;

// Where photo files live. Files are private and never change once saved; the only way to
// see one is a link from GetUrl. A key looks like "users/1/<guid>.webp".
public interface IMediaStorage
{
    /// <summary>Saves a WebP file. Saving a key again is harmless.</summary>
    Task SaveAsync(string key, byte[] content);

    /// <summary>Deletes a file. Succeeds if there is no such file.</summary>
    Task DeleteAsync(string key);

    /// <summary>
    /// A link that works without signing in, for 12 to 24 hours. It stays the same for
    /// hours at a time, so browsers can cache the file.
    /// </summary>
    string GetUrl(string key);
}
