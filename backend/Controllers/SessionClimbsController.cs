using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// How a climb went in one session. Climbs are added through SessionsController.
[Route("api/session-climbs/{id:int}")]
public class SessionClimbsController : CurrentUserController
{
    private readonly ISessionService _sessionService;

    public SessionClimbsController(ISessionService sessionService)
    {
        _sessionService = sessionService;
    }

    [HttpPut]
    public Task<ActionResult<SessionClimbResponse>> UpdateSessionClimb(int id, UpdateSessionClimbRequest request) =>
        ForCurrentUserAsync(userId => _sessionService.UpdateSessionClimbAsync(userId, id, request));

    [HttpDelete]
    public Task<ActionResult> DeleteSessionClimb(int id) =>
        ForCurrentUserNoContentAsync(userId => _sessionService.DeleteSessionClimbAsync(userId, id));
}
