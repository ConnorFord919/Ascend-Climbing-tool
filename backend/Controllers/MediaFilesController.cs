using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// Serves files kept by LocalMediaStorage. No [Authorize]: an <img> can't send the token,
// so the link's own signature is the permission.
[ApiController]
[Route("api/media-files")]
public class MediaFilesController : ControllerBase
{
    private readonly LocalMediaStorage _storage;

    public MediaFilesController(LocalMediaStorage storage)
    {
        _storage = storage;
    }

    // {**key} because keys contain slashes.
    [HttpGet("{**key}")]
    public ActionResult GetFile(string key, [FromQuery] long expires, [FromQuery] string signature)
    {
        var path = _storage.FindFile(key, expires, signature);
        if (path is null)
        {
            return NotFound();
        }

        // A file never changes, so the browser needn't ask again while the link is the same.
        Response.Headers.CacheControl = "private, max-age=31536000, immutable";
        Response.Headers.XContentTypeOptions = "nosniff";
        return PhysicalFile(path, "image/webp");
    }
}
