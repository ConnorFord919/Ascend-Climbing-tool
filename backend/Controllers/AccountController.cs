using Ascend.Api.Dtos.Account;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The signed-in user's own account. Every route acts on the user in the token.
[Route("api/account")]
public class AccountController : CurrentUserController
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
}
