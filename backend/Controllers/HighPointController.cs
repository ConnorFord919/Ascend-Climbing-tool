using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Ascend.Api.Validation;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The highpoint of one of the signed-in user's own projects, in any of the climb's
// sessions. It is read as part of the beta map.
[Route("api/climbs/{climbId:int}/sessions/{sessionId:int}/high-point")]
public class HighPointController : CurrentUserController
{
    private readonly IHighPointService _highPointService;

    public HighPointController(IHighPointService highPointService)
    {
        _highPointService = highPointService;
    }

    [HttpPut("node")]
    public Task<ActionResult<HighPointResponse>> Mark(int climbId, int sessionId, MarkHighPointRequest request) =>
        ChangeAsync(userId => _highPointService.MarkAsync(userId, climbId, sessionId, request));

    [HttpPut("note")]
    public Task<ActionResult<HighPointResponse>> SaveNote(
        int climbId, int sessionId, SaveHighPointNoteRequest request) =>
        ChangeAsync(userId => _highPointService.SaveNoteAsync(userId, climbId, sessionId, request));

    [HttpPost("photos")]
    [RequestSizeLimit(ValidationRules.PhotoRequestMaxBytes)]
    public Task<ActionResult<HighPointResponse>> AddPhoto(
        int climbId, int sessionId, [FromForm] UploadPhotoRequest request) =>
        ChangeAsync(
            userId => _highPointService.AddPhotoAsync(userId, climbId, sessionId, request),
            StatusCodes.Status201Created);

    [HttpDelete("photos/{photoId:int}")]
    public Task<ActionResult<HighPointResponse>> DeletePhoto(int climbId, int sessionId, int photoId) =>
        ChangeAsync(userId => _highPointService.DeletePhotoAsync(userId, climbId, sessionId, photoId));

    private async Task<ActionResult<HighPointResponse>> ChangeAsync(
        Func<int, Task<HighPointResponse>> change, int successStatusCode = StatusCodes.Status200OK)
    {
        try
        {
            return await ForCurrentUserAsync(change, successStatusCode);
        }
        catch (Exception ex) when (ex is HighPointConflictException or HighPointPhotoLimitException
            or NotAProjectException)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }
}
