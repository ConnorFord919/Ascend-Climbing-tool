using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// Serves files kept by LocalMediaStorage. No [Authorize]: photos are requested by <img>, from the
// frontend's origin, so the link's own signature is the permission.
[ApiController]
[Route("api/media-files")]
public class MediaFilesController : ControllerBase
{
    private readonly IMediaStorage _storage;

    public MediaFilesController(IMediaStorage storage)
    {
        _storage = storage;
    }

    // {**key} because keys contain slashes.
    [HttpGet("{**key}")]
    public ActionResult GetFile(string key, [FromQuery] long expires, [FromQuery] string signature)
    {
        // Nothing to serve when photos are kept elsewhere.
        var path = (_storage as LocalMediaStorage)?.FindFile(key, expires, signature);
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
