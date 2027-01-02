using Ascend.Api.Data;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

namespace Ascend.Api.Tests.Fakes;

// The photo side of the app over fakes, and the services that need it.
public class TestMedia
{
    public FakeMediaStorage Storage { get; } = new();

    public FakePhotoProcessor Processor { get; } = new();

    public MediaService CreateMediaService(AppDbContext db) =>
        new(db, Processor, Storage, NullLogger<MediaService>.Instance);

    public SessionService CreateSessionService(AppDbContext db) =>
        new(db, CreateMediaService(db), Storage, CreateBetaMapService(db), CreateHighPointService(db));

    public BetaMapService CreateBetaMapService(AppDbContext db) => new(db, CreateMediaService(db), Storage);

    public HighPointService CreateHighPointService(AppDbContext db) =>
        new(db, CreateMediaService(db), Storage, CreateBetaMapService(db));

    public ClimbService CreateClimbService(AppDbContext db) =>
        new(db, CreateMediaService(db), Storage, CreateBetaMapService(db));

    public static IFormFile File(int length = 3) =>
        new FormFile(new MemoryStream(new byte[length]), 0, length, "file", "../../evil.jpg");

    public static UploadSessionPhotoRequest Upload(int? sessionClimbId = null, Guid? uploadId = null) => new()
    {
        File = File(),
        UploadId = uploadId ?? Guid.NewGuid(),
        SessionClimbId = sessionClimbId,
    };
}
