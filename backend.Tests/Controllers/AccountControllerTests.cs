using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Tests.Controllers;

// Checks only the controller's job: reading the user id and mapping exceptions to status codes.
public class AccountControllerTests
{
    private static AccountController CreateController(Exception serviceException, params Claim[] claims) =>
        new(new ThrowingAccountService(serviceException), new ThrowingAuthService(serviceException))
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims)) },
            },
        };

    [Fact]
    public async Task Me_LoginWithoutUserId_Returns401()
    {
        var controller = CreateController(new InvalidOperationException("service should not be called"));

        var result = await controller.Me();

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task Me_DeletedUser_Returns401()
    {
        var controller = CreateController(new UserNotFoundException(), new Claim(ClaimTypes.NameIdentifier, "1"));

        var result = await controller.Me();

        Assert.Equal(StatusCodes.Status401Unauthorized, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }
}
