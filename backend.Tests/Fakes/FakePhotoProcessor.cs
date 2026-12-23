using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Accepts any file, without decoding it. The hook runs before the photo's row is added.
public class FakePhotoProcessor : IPhotoProcessor
{
    public Func<Task> BeforeProcess { get; set; } = () => Task.CompletedTask;

    public async Task<ProcessedPhoto> ProcessAsync(byte[] file)
    {
        await BeforeProcess();
        return new ProcessedPhoto(file, [1], 200, 100);
    }
}
