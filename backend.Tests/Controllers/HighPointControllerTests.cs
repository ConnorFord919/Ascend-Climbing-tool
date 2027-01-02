using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Tests.Controllers;

public class HighPointControllerTests
{
    public static TheoryData<Exception, int> Failures => new()
    {
        { new HighPointConflictException(), StatusCodes.Status409Conflict },
        { new HighPointPhotoLimitException(), StatusCodes.Status409Conflict },
        { new NotAProjectException(), StatusCodes.Status409Conflict },
        { new NotFoundException("Climb"), StatusCodes.Status404NotFound },
    };

    [Theory]
    [MemberData(nameof(Failures), DisableDiscoveryEnumeration = true)]
    public async Task Failures_HaveTheirOwnStatus(Exception exception, int expected)
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "1")]));
        var controller = new HighPointController(new ThrowingHighPointService(exception))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = user } },
        };

        var result = await controller.Mark(1, 5, new MarkHighPointRequest());

        Assert.Equal(expected, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }
}
