using System.Security.Claims;
using Ascend.Api.Dtos.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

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
    public async Task<ActionResult<RegisterResponse>> Register(RegisterRequest request)
    {
        try
        {
            var response = await _authService.RegisterAsync(request);
            // 201 without a Location header: there's no GET-user endpoint yet.
            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (UsernameTakenException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpPost("login")]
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

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<CurrentUserResponse>> Me()
    {
        // [Authorize] has already validated the token; read the user id from its
        // "sub" claim (short name works because MapInboundClaims = false).
        if (!int.TryParse(User.FindFirstValue(JwtRegisteredClaimNames.Sub), out var userId))
        {
            return Unauthorized();
        }

        try
        {
            return Ok(await _authService.GetCurrentUserAsync(userId));
        }
        catch (UserNotFoundException ex)
        {
            // Valid token for a user that no longer exists: treat as signed out.
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
        }
    }
}
