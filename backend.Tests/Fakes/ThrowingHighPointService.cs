using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Makes every IHighPointService call throw the given exception, so controller tests
// can check how each exception is mapped to an HTTP status.
public class ThrowingHighPointService : IHighPointService
{
    private readonly Exception _exception;

    public ThrowingHighPointService(Exception exception)
    {
        _exception = exception;
    }

    public Task<HighPointResponse> MarkAsync(
        int userId, int climbId, int sessionId, MarkHighPointRequest request) => throw _exception;

    public Task<HighPointResponse> SaveNoteAsync(
        int userId, int climbId, int sessionId, SaveHighPointNoteRequest request) => throw _exception;

    public Task<HighPointResponse> AddPhotoAsync(
        int userId, int climbId, int sessionId, UploadPhotoRequest request) => throw _exception;

    public Task<HighPointResponse> DeletePhotoAsync(
        int userId, int climbId, int sessionId, int photoId) => throw _exception;

    public Task ReleaseAsync(IReadOnlyCollection<int> sessionClimbIds) => throw _exception;
}
