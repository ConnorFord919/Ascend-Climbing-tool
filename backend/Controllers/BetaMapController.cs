using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Ascend.Api.Validation;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The beta map of one of the signed-in user's own projects.
[Route("api/climbs/{climbId:int}/beta-map")]
public class BetaMapController : CurrentUserController
{
    private readonly IBetaMapService _betaMapService;

    public BetaMapController(IBetaMapService betaMapService)
    {
        _betaMapService = betaMapService;
    }

    // All of these take ?sessionId= for the map of that session. Without it, they use the current map.
    [HttpGet]
    public Task<ActionResult<BetaMapResponse>> GetBetaMap(int climbId, [FromQuery] int? sessionId) =>
        RunAsync(userId => _betaMapService.GetBetaMapAsync(userId, climbId, sessionId));

    [HttpPut]
    public Task<ActionResult<BetaMapResponse>> SaveBetaMap(
        int climbId, [FromQuery] int? sessionId, SaveBetaMapRequest request) =>
        RunAsync(userId => _betaMapService.SaveBetaMapAsync(userId, climbId, sessionId, request));

    [HttpPut("nodes/{nodeId:guid}")]
    public Task<ActionResult<BetaMapResponse>> SaveNodeText(
        int climbId, Guid nodeId, [FromQuery] int? sessionId, SaveBetaMapNodeTextRequest request) =>
        RunAsync(userId => _betaMapService.SaveNodeTextAsync(userId, climbId, sessionId, nodeId, request));

    // Photos in a node's notes. Both return the whole map, like the other changes.
    [HttpPost("nodes/{nodeId:guid}/photos")]
    [RequestSizeLimit(ValidationRules.PhotoRequestMaxBytes)]
    public Task<ActionResult<BetaMapResponse>> AddNodePhoto(
        int climbId, Guid nodeId, [FromQuery] int? sessionId, [FromForm] UploadPhotoRequest request) =>
        RunAsync(
            userId => _betaMapService.AddNodePhotoAsync(userId, climbId, sessionId, nodeId, request),
            StatusCodes.Status201Created);

    [HttpDelete("nodes/{nodeId:guid}/photos/{photoId:int}")]
    public Task<ActionResult<BetaMapResponse>> DeleteNodePhoto(
        int climbId, Guid nodeId, int photoId, [FromQuery] int? sessionId) =>
        RunAsync(userId => _betaMapService.DeleteNodePhotoAsync(userId, climbId, sessionId, nodeId, photoId));

    private async Task<ActionResult<BetaMapResponse>> RunAsync(
        Func<int, Task<BetaMapResponse>> action, int successStatusCode = StatusCodes.Status200OK)
    {
        try
        {
            return await ForCurrentUserAsync(action, successStatusCode);
        }
        catch (Exception ex) when (ex is BetaMapConflictException or BetaMapNodePhotoLimitException
            or NotAProjectException)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }
}
