using System.Collections.Concurrent;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Keeps files in memory. The hooks let a test fail a call, or run something in the middle of one.
public class FakeMediaStorage : IMediaStorage
{
    public ConcurrentDictionary<string, byte[]> Files { get; } = new();

    public Func<string, Task> BeforeSave { get; set; } = _ => Task.CompletedTask;

    public Action<string> BeforeDelete { get; set; } = _ => { };

    public async Task SaveAsync(string key, byte[] content)
    {
        await BeforeSave(key);
        Files[key] = content;
    }

    public Task DeleteAsync(string key)
    {
        BeforeDelete(key);
        Files.TryRemove(key, out _);
        return Task.CompletedTask;
    }

    public string GetUrl(string key) => $"/files/{key}";
}
