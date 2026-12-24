using Ascend.Api.Controllers;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Tests.Controllers;

public class MediaFilesControllerTests
{
    [Fact]
    public void GetFile_PhotosKeptElsewhere_Returns404()
    {
        var controller = new MediaFilesController(new FakeMediaStorage());

        Assert.IsType<NotFoundResult>(controller.GetFile("users/1/photo.webp", long.MaxValue, "signature"));
    }
}
