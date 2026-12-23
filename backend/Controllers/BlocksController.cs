using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// Existing notes in a session. New ones are added through SessionsController.
[Route("api/blocks/{id:int}")]
public class BlocksController : CurrentUserController
{
    private readonly ISessionService _sessionService;

    public BlocksController(ISessionService sessionService)
    {
        _sessionService = sessionService;
    }

    [HttpPut]
    public Task<ActionResult<BlockResponse>> UpdateBlock(int id, SaveBlockRequest request) =>
        ForCurrentUserAsync(userId => _sessionService.UpdateBlockAsync(userId, id, request));

    [HttpDelete]
    public Task<ActionResult> DeleteBlock(int id) =>
        ForCurrentUserNoContentAsync(userId => _sessionService.DeleteBlockAsync(userId, id));
}
