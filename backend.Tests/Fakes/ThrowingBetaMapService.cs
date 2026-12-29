using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Makes every IBetaMapService call throw the given exception, so controller tests
// can check how each exception is mapped to an HTTP status.
public class ThrowingBetaMapService : IBetaMapService
{
    private readonly Exception _exception;

    public ThrowingBetaMapService(Exception exception)
    {
        _exception = exception;
    }

    public Task<BetaMapResponse> GetBetaMapAsync(int userId, int climbId, int? sessionId) => throw _exception;

    public Task<BetaMapResponse> SaveBetaMapAsync(int userId, int climbId, SaveBetaMapRequest request) => throw _exception;

    public Task<BetaMapResponse> SaveNodeTextAsync(
        int userId, int climbId, Guid nodeId, SaveBetaMapNodeTextRequest request) => throw _exception;

    public Task ReleaseVersionsAsync(IReadOnlyCollection<int> sessionClimbIds) => throw _exception;
}
