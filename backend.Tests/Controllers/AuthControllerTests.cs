using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Tests.Controllers;

// Checks only the controller's job: turning service exceptions into HTTP status codes.
public class AuthControllerTests
{
    private static AuthController CreateController(Exception serviceException) =>
        new(new ThrowingAuthService(serviceException))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() },
        };

    [Fact]
    public async Task Register_UsernameTaken_Returns409()
    {
        var controller = CreateController(new UsernameTakenException());

        var result = await controller.Register(new RegisterRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task Login_InvalidCredentials_Returns401()
    {
        var controller = CreateController(new InvalidCredentialsException());

        var result = await controller.Login(new LoginRequest());

        Assert.Equal(StatusCodes.Status401Unauthorized, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task Me_TokenWithoutSubClaim_Returns401()
    {
        var controller = CreateController(new InvalidOperationException("service should not be called"));
        controller.ControllerContext.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity());

        var result = await controller.Me();

        Assert.IsType<UnauthorizedResult>(result.Result);
    }
}
