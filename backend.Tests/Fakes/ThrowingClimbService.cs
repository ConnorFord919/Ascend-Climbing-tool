using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Makes every IClimbService call throw the given exception, so controller tests
// can check how each exception is mapped to an HTTP status.
public class ThrowingClimbService : IClimbService
{
    private readonly Exception _exception;

    public ThrowingClimbService(Exception exception)
    {
        _exception = exception;
    }

    public Task<IReadOnlyList<ClimbResponse>> GetClimbsAsync(int userId, bool? isProject, bool? isSent) => throw _exception;

    public Task<IReadOnlyList<LogbookEntryResponse>> GetLogbookAsync(int userId) => throw _exception;

    public Task<ClimbTimelineResponse> GetTimelineAsync(int userId, int climbId) => throw _exception;

    public Task<ClimbResponse> CreateClimbAsync(int userId, CreateClimbRequest request) => throw _exception;

    public Task<ClimbResponse> UpdateProjectStatusAsync(int userId, int climbId, UpdateProjectStatusRequest request) => throw _exception;

    public Task<ClimbResponse> MakeProjectAsync(int userId, int climbId) => throw _exception;

    public Task DeleteClimbAsync(int userId, int climbId) => throw _exception;

    public Task DeleteProjectAsync(int userId, int climbId) => throw _exception;

    public Task<PhotoResponse> AddPhotoAsync(int userId, int climbId, UploadPhotoRequest request) => throw _exception;

    public Task DeletePhotoAsync(int userId, int climbId, int photoId) => throw _exception;
}
