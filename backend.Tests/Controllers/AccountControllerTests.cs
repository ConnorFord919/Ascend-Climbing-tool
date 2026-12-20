using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.Account;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Ascend.Api.Tests.Controllers;

// Checks only the controller's job: reading the user id and mapping exceptions to status codes.
public class AccountControllerTests
{
    private static readonly Claim Sub = new(JwtRegisteredClaimNames.Sub, "1");

    private static AccountController CreateController(Exception serviceException, params Claim[] claims) =>
        new(new ThrowingAccountService(serviceException))
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims)) },
            },
        };

    [Fact]
    public async Task Me_TokenWithoutSubClaim_Returns401()
    {
        var controller = CreateController(new InvalidOperationException("service should not be called"));

        var result = await controller.Me();

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task Me_DeletedUser_Returns401()
    {
        var controller = CreateController(new UserNotFoundException(), Sub);

        var result = await controller.Me();

        Assert.Equal(StatusCodes.Status401Unauthorized, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task UpdateIdentity_UsernameTaken_Returns409()
    {
        var controller = CreateController(new UsernameTakenException(), Sub);

        var result = await controller.UpdateIdentity(new UpdateIdentityRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }
}
