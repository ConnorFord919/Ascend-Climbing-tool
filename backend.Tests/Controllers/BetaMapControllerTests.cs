using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Tests.Controllers;

public class BetaMapControllerTests
{
    private static BetaMapController CreateController(Exception serviceException)
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "1")]));
        return new BetaMapController(new ThrowingBetaMapService(serviceException))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = user } },
        };
    }

    [Fact]
    public async Task GetBetaMap_NotAProject_Returns409()
    {
        var result = await CreateController(new NotAProjectException()).GetBetaMap(1, null);

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task AddNodePhoto_OverTheLimit_Returns409()
    {
        var result = await CreateController(new BetaMapNodePhotoLimitException())
            .AddNodePhoto(1, Guid.NewGuid(), null, new UploadPhotoRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task Saving_ChangedElsewhere_Returns409()
    {
        var controller = CreateController(new BetaMapConflictException());

        var drawing = await controller.SaveBetaMap(1, null, new SaveBetaMapRequest());
        var text = await controller.SaveNodeText(1, Guid.NewGuid(), null, new SaveBetaMapNodeTextRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(drawing.Result).StatusCode);
        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(text.Result).StatusCode);
    }
}
