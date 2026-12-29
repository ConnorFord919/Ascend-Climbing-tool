using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The beta map of one of the signed-in user's own climbs.
[Route("api/climbs/{climbId:int}/beta-map")]
public class BetaMapController : CurrentUserController
{
    private readonly IBetaMapService _betaMapService;

    public BetaMapController(IBetaMapService betaMapService)
    {
        _betaMapService = betaMapService;
    }

    // The current map, or with ?sessionId= the map as it was in that session.
    [HttpGet]
    public Task<ActionResult<BetaMapResponse>> GetBetaMap(int climbId, [FromQuery] int? sessionId) =>
        ForCurrentUserAsync(userId => _betaMapService.GetBetaMapAsync(userId, climbId, sessionId));

    [HttpPut]
    public Task<ActionResult<BetaMapResponse>> SaveBetaMap(int climbId, SaveBetaMapRequest request) =>
        SaveAsync(userId => _betaMapService.SaveBetaMapAsync(userId, climbId, request));

    [HttpPut("nodes/{nodeId:guid}")]
    public Task<ActionResult<BetaMapResponse>> SaveNodeText(
        int climbId, Guid nodeId, SaveBetaMapNodeTextRequest request) =>
        SaveAsync(userId => _betaMapService.SaveNodeTextAsync(userId, climbId, nodeId, request));

    private async Task<ActionResult<BetaMapResponse>> SaveAsync(Func<int, Task<BetaMapResponse>> save)
    {
        try
        {
            return await ForCurrentUserAsync(save);
        }
        catch (BetaMapConflictException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }
}
