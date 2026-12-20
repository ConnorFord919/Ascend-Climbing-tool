using System.Security.Claims;
using Ascend.Api.Dtos.Account;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Ascend.Api.Controllers;

// The signed-in user's own account. Every route acts on the user in the token.
[ApiController]
[Authorize]
[Route("api/account")]
public class AccountController : ControllerBase
{
    private readonly IAccountService _accountService;

    public AccountController(IAccountService accountService)
    {
        _accountService = accountService;
    }

    [HttpGet("me")]
    public Task<ActionResult<AccountResponse>> Me() =>
        ForCurrentUserAsync(_accountService.GetAccountAsync);

    [HttpPut("identity")]
    public async Task<ActionResult<IdentityResponse>> UpdateIdentity(UpdateIdentityRequest request)
    {
        try
        {
            return await ForCurrentUserAsync(userId => _accountService.UpdateIdentityAsync(userId, request));
        }
        catch (UsernameTakenException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpPut("profile")]
    public Task<ActionResult<ProfileResponse>> UpdateProfile(UpdateProfileRequest request) =>
        ForCurrentUserAsync(userId => _accountService.UpdateProfileAsync(userId, request));

    [HttpPut("preferences")]
    public Task<ActionResult<PreferencesResponse>> UpdatePreferences(UpdatePreferencesRequest request) =>
        ForCurrentUserAsync(userId => _accountService.UpdatePreferencesAsync(userId, request));

    // Runs a service call for the user the token identifies, handling the 401 cases
    // every route shares.
    private async Task<ActionResult<T>> ForCurrentUserAsync<T>(Func<int, Task<T>> action)
    {
        // [Authorize] has already validated the token; read the user id from its
        // "sub" claim (short name works because MapInboundClaims = false).
        if (!int.TryParse(User.FindFirstValue(JwtRegisteredClaimNames.Sub), out var userId))
        {
            return Unauthorized();
        }

        try
        {
            return Ok(await action(userId));
        }
        catch (UserNotFoundException ex)
        {
            // Valid token for a user that no longer exists: treat as signed out.
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
        }
    }
}
