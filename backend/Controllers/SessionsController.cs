using Ascend.Api.Dtos.Photos;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Ascend.Api.Validation;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The signed-in user's own sessions, and adding climbs and notes to them.
[Route("api/sessions")]
public class SessionsController : CurrentUserController
{
    private readonly ISessionService _sessionService;

    public SessionsController(ISessionService sessionService)
    {
        _sessionService = sessionService;
    }

    [HttpGet]
    public Task<ActionResult<IReadOnlyList<SessionSummaryResponse>>> GetSessions() =>
        ForCurrentUserAsync(_sessionService.GetSessionsAsync);

    [HttpGet("{id:int}")]
    public Task<ActionResult<SessionResponse>> GetSession(int id) =>
        ForCurrentUserAsync(userId => _sessionService.GetSessionAsync(userId, id));

    [HttpPost]
    public Task<ActionResult<SessionResponse>> CreateSession(SaveSessionRequest request) =>
        ForCurrentUserAsync(
            userId => _sessionService.CreateSessionAsync(userId, request), StatusCodes.Status201Created);

    [HttpPut("{id:int}")]
    public Task<ActionResult<SessionResponse>> UpdateSession(int id, SaveSessionRequest request) =>
        ForCurrentUserAsync(userId => _sessionService.UpdateSessionAsync(userId, id, request));

    [HttpDelete("{id:int}")]
    public Task<ActionResult> DeleteSession(int id) =>
        ForCurrentUserNoContentAsync(userId => _sessionService.DeleteSessionAsync(userId, id));

    [HttpPost("{id:int}/climbs")]
    public async Task<ActionResult<SessionClimbResponse>> AddClimb(int id, AddSessionClimbRequest request)
    {
        try
        {
            return await ForCurrentUserAsync(
                userId => _sessionService.AddClimbAsync(userId, id, request), StatusCodes.Status201Created);
        }
        catch (ClimbAlreadyInSessionException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpPost("{id:int}/blocks")]
    public Task<ActionResult<BlockResponse>> CreateBlock(int id, SaveBlockRequest request) =>
        ForCurrentUserAsync(
            userId => _sessionService.CreateBlockAsync(userId, id, request), StatusCodes.Status201Created);

    [HttpPost("{id:int}/photos")]
    [RequestSizeLimit(ValidationRules.PhotoRequestMaxBytes)]
    public Task<ActionResult<BlockResponse>> AddPhoto(int id, [FromForm] UploadSessionPhotoRequest request) =>
        ForCurrentUserAsync(
            userId => _sessionService.AddPhotoAsync(userId, id, request), StatusCodes.Status201Created);
}
