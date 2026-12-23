using Ascend.Api.Dtos.Photos;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Makes every ISessionService call throw the given exception, so controller tests
// can check how each exception is mapped to an HTTP status.
public class ThrowingSessionService : ISessionService
{
    private readonly Exception _exception;

    public ThrowingSessionService(Exception exception)
    {
        _exception = exception;
    }

    public Task<IReadOnlyList<SessionSummaryResponse>> GetSessionsAsync(int userId) => throw _exception;

    public Task<SessionResponse> GetSessionAsync(int userId, int sessionId) => throw _exception;

    public Task<SessionResponse> CreateSessionAsync(int userId, SaveSessionRequest request) => throw _exception;

    public Task<SessionResponse> UpdateSessionAsync(int userId, int sessionId, SaveSessionRequest request) => throw _exception;

    public Task DeleteSessionAsync(int userId, int sessionId) => throw _exception;

    public Task<SessionClimbResponse> AddClimbAsync(int userId, int sessionId, AddSessionClimbRequest request) => throw _exception;

    public Task<SessionClimbResponse> UpdateSessionClimbAsync(int userId, int sessionClimbId, UpdateSessionClimbRequest request) => throw _exception;

    public Task DeleteSessionClimbAsync(int userId, int sessionClimbId) => throw _exception;

    public Task<BlockResponse> CreateBlockAsync(int userId, int sessionId, SaveBlockRequest request) => throw _exception;

    public Task<BlockResponse> UpdateBlockAsync(int userId, int blockId, SaveBlockRequest request) => throw _exception;

    public Task DeleteBlockAsync(int userId, int blockId) => throw _exception;

    public Task<BlockResponse> AddPhotoAsync(int userId, int sessionId, UploadSessionPhotoRequest request) => throw _exception;
}
