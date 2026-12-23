using Ascend.Api.Services;
using Microsoft.AspNetCore.WebUtilities;

namespace Ascend.Api.Tests.Services;

public sealed class LocalMediaStorageTests : IDisposable
{
    private const string Key = "users/1/photo.webp";
    private static readonly DateTimeOffset WindowStart = new(2026, 12, 23, 12, 0, 0, TimeSpan.Zero);

    private readonly string _folder = Path.Combine(Path.GetTempPath(), $"ascend-tests-{Guid.NewGuid():N}");

    public void Dispose()
    {
        if (Directory.Exists(_folder))
        {
            Directory.Delete(_folder, recursive: true);
        }
    }

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    // A new instance each time, as after a restart.
    private LocalMediaStorage At(double hoursIntoWindow, string secret = "secret") =>
        new(_folder, secret, new FixedTime(WindowStart.AddHours(hoursIntoWindow)));

    private static (string Key, long Expires, string Signature) Parse(string url)
    {
        var parts = url.Split('?');
        var query = QueryHelpers.ParseQuery(parts[1]);
        return (parts[0]["/api/media-files/".Length..], long.Parse(query["expires"]!), query["signature"]!);
    }

    [Fact]
    public void GetUrl_IsTheSameWithinAWindowAndChangesInTheNext()
    {
        Assert.Equal(At(0).GetUrl(Key), At(11.9).GetUrl(Key));
        Assert.NotEqual(At(0).GetUrl(Key), At(12).GetUrl(Key));
    }

    [Fact]
    public async Task Link_FindsTheFileUntilItExpires()
    {
        await At(0).SaveAsync(Key, [1, 2, 3]);
        var link = Parse(At(11.9).GetUrl(Key));

        var path = At(23.9).FindFile(link.Key, link.Expires, link.Signature);

        Assert.Equal([1, 2, 3], await File.ReadAllBytesAsync(path!));
        Assert.Single(Directory.GetFiles(_folder, "*", SearchOption.AllDirectories)); // no temporary file left
        Assert.Null(At(24).FindFile(link.Key, link.Expires, link.Signature));
    }

    [Fact]
    public async Task Link_WithAnythingChanged_IsRefused()
    {
        await At(0).SaveAsync(Key, [1]);
        await At(0).SaveAsync("users/2/photo.webp", [2]);
        var link = Parse(At(0).GetUrl(Key));

        Assert.Null(At(0).FindFile("users/2/photo.webp", link.Expires, link.Signature));
        Assert.Null(At(0).FindFile(link.Key, link.Expires + 1, link.Signature));
        Assert.Null(At(0).FindFile(link.Key, link.Expires, ""));
        Assert.Null(At(0, "another secret").FindFile(link.Key, link.Expires, link.Signature));
    }

    [Fact]
    public async Task DeletedOrMissingFile_IsNotFoundAndCanBeDeletedAgain()
    {
        await At(0).DeleteAsync(Key); // not even its folder exists
        await At(0).SaveAsync(Key, [1]);
        await At(0).DeleteAsync(Key);
        await At(0).DeleteAsync(Key);

        var link = Parse(At(0).GetUrl(Key));
        Assert.Null(At(0).FindFile(link.Key, link.Expires, link.Signature));
    }
}
