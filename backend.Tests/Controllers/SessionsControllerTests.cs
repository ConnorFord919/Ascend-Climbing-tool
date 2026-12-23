using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Ascend.Api.Tests.Controllers;

public class SessionsControllerTests
{
    private static readonly Claim Sub = new(JwtRegisteredClaimNames.Sub, "1");

    private static SessionsController CreateController(Exception serviceException, params Claim[] claims) =>
        new(new ThrowingSessionService(serviceException))
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims)) },
            },
        };

    private static int? StatusOf(ActionResult? result) => Assert.IsType<ObjectResult>(result).StatusCode;

    [Fact]
    public async Task DeleteSession_TokenWithoutSubClaim_Returns401()
    {
        var controller = CreateController(new InvalidOperationException("service should not be called"));

        Assert.IsType<UnauthorizedResult>(await controller.DeleteSession(1));
    }

    [Fact]
    public async Task MissingRecord_Returns404()
    {
        var controller = CreateController(new NotFoundException("Session"), Sub);

        Assert.Equal(StatusCodes.Status404NotFound, StatusOf((await controller.GetSession(1)).Result));
        Assert.Equal(StatusCodes.Status404NotFound, StatusOf(await controller.DeleteSession(1)));
    }

    [Fact]
    public async Task AddClimb_AlreadyInSession_Returns409()
    {
        var controller = CreateController(new ClimbAlreadyInSessionException(), Sub);

        var result = await controller.AddClimb(1, new AddSessionClimbRequest { ClimbId = 1 });

        Assert.Equal(StatusCodes.Status409Conflict, StatusOf(result.Result));
    }
}
