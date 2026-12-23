using System.Security.Claims;
using Ascend.Api.Controllers;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Ascend.Api.Tests.Controllers;

public class ClimbsControllerTests
{
    private static ClimbsController CreateController(Exception serviceException, params Claim[] claims) =>
        new(new ThrowingClimbService(serviceException))
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims)) },
            },
        };

    [Fact]
    public async Task CreateClimb_TokenWithoutSubClaim_Returns401()
    {
        var controller = CreateController(new InvalidOperationException("service should not be called"));

        var result = await controller.CreateClimb(new CreateClimbRequest());

        Assert.IsType<UnauthorizedResult>(result.Result);
    }

    [Fact]
    public async Task GetClimbs_DeletedUser_Returns401()
    {
        var controller = CreateController(
            new UserNotFoundException(), new Claim(JwtRegisteredClaimNames.Sub, "1"));

        var result = await controller.GetClimbs(project: true);

        Assert.Equal(StatusCodes.Status401Unauthorized, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task GetTimeline_MissingClimb_Returns404()
    {
        var controller = CreateController(
            new NotFoundException("Climb"), new Claim(JwtRegisteredClaimNames.Sub, "1"));

        var result = await controller.GetTimeline(1);

        Assert.Equal(StatusCodes.Status404NotFound, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task ProjectActions_NotAProject_Return409()
    {
        var controller = CreateController(
            new NotAProjectException(), new Claim(JwtRegisteredClaimNames.Sub, "1"));

        var result = await controller.UpdateProjectStatus(1, new UpdateProjectStatusRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(result.Result).StatusCode);

        var deleted = await controller.DeleteProject(1);
        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(deleted).StatusCode);
    }

    [Fact]
    public async Task AddPhoto_UnusableFile_Returns400()
    {
        var controller = CreateController(
            new InvalidPhotoException("Too big."), new Claim(JwtRegisteredClaimNames.Sub, "1"));

        var result = await controller.AddPhoto(1, new UploadPhotoRequest());

        Assert.Equal(StatusCodes.Status400BadRequest, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task AddPhoto_UploadUsedElsewhere_Returns409()
    {
        var controller = CreateController(
            new UploadIdReusedException(), new Claim(JwtRegisteredClaimNames.Sub, "1"));

        var result = await controller.AddPhoto(1, new UploadPhotoRequest());

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }
}
