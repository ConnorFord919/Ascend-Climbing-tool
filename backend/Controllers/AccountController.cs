using Ascend.Api.Dtos.Account;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The signed-in user's own account. Every route needs one.
[Route("api/account")]
public class AccountController : CurrentUserController
{
    private readonly IAccountService _accountService;
    private readonly IAuthService _authService;

    public AccountController(IAccountService accountService, IAuthService authService)
    {
        _accountService = accountService;
        _authService = authService;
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
        catch (Exception ex) when (ex is UsernameTakenException or EmailTakenException)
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

    // Signs the user out on every device, this one included.
    [HttpPost("logout-everywhere")]
    public Task<ActionResult> LogOutEverywhere() =>
        ForCurrentUserNoContentAsync(_authService.LogOutEverywhereAsync);
}
