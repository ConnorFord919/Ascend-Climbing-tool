using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Tests.Controllers;

public class BetaMapControllerTests
{
    [Fact]
    public async Task Saving_ChangedElsewhere_Returns409()
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "1")]));
        var controller = new BetaMapController(new ThrowingBetaMapService(new BetaMapConflictException()))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = user } },
        };

        var drawing = await controller.SaveBetaMap(1, new SaveBetaMapRequest());
        var text = await controller.SaveNodeText(1, Guid.NewGuid(), new SaveBetaMapNodeTextRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(drawing.Result).StatusCode);
        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(text.Result).StatusCode);
    }
}
