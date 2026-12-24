using Ascend.Api.Auth;
using Ascend.Api.Dtos.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ascend.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    [EnableRateLimiting(AuthRateLimits.Register)]
    public async Task<ActionResult<RegisterResponse>> Register(RegisterRequest request)
    {
        try
        {
            var response = await _authService.RegisterAsync(request);
            // 201 without a Location header: there's no GET-user-by-id endpoint.
            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (Exception ex) when (ex is UsernameTakenException or EmailTakenException)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpPost("login")]
    [EnableRateLimiting(AuthRateLimits.Login)]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request)
    {
        try
        {
            var response = await _authService.LoginAsync(request);
            return Ok(response);
        }
        catch (InvalidCredentialsException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
        }
    }

    // No [Authorize]: logging out when already signed out is harmless.
    [HttpPost("logout")]
    public async Task<ActionResult> Logout()
    {
        await _authService.LogoutAsync();
        return NoContent();
    }
}
