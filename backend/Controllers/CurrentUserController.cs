using System.Security.Claims;
using Ascend.Api.Exceptions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// Base for controllers whose every route acts on the signed-in user.
[ApiController]
[Authorize]
public abstract class CurrentUserController : ControllerBase
{
    // Runs a service call for the signed-in user and returns its result.
    protected async Task<ActionResult<T>> ForCurrentUserAsync<T>(
        Func<int, Task<T>> action, int successStatusCode = StatusCodes.Status200OK) =>
        await RunAsync(async userId => StatusCode(successStatusCode, await action(userId)));

    // The same for service calls that return nothing: 204 on success.
    protected Task<ActionResult> ForCurrentUserNoContentAsync(Func<int, Task> action) =>
        RunAsync(async userId =>
        {
            await action(userId);
            return NoContent();
        });

    // Handles the 401 and 404 cases every route shares, and the two that every photo upload does.
    private async Task<ActionResult> RunAsync(Func<int, Task<ActionResult>> action)
    {
        // The id comes only from the claims, never from the cookie or the request, so another
        // way of signing in (such as tokens for a mobile app) can be added without changes here.
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        try
        {
            return await action(userId);
        }
        catch (UserNotFoundException ex)
        {
            // Valid login for a user that no longer exists: treat as signed out.
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
        }
        catch (NotFoundException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status404NotFound);
        }
        catch (InvalidPhotoException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
        }
        catch (UploadIdReusedException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }
}
