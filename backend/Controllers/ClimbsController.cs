using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Ascend.Api.Validation;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The signed-in user's own climbs, including their projects.
[Route("api/climbs")]
public class ClimbsController : CurrentUserController
{
    private readonly IClimbService _climbService;

    public ClimbsController(IClimbService climbService)
    {
        _climbService = climbService;
    }

    // GET api/climbs?project=true lists only projects, and ?sent=false leaves out finished climbs.
    [HttpGet]
    public Task<ActionResult<IReadOnlyList<ClimbResponse>>> GetClimbs(
        [FromQuery] bool? project, [FromQuery] bool? sent) =>
        ForCurrentUserAsync(userId => _climbService.GetClimbsAsync(userId, project, sent));

    // The climbs the user has sent, projects or not.
    [HttpGet("logbook")]
    public Task<ActionResult<IReadOnlyList<LogbookEntryResponse>>> GetLogbook() =>
        ForCurrentUserAsync(_climbService.GetLogbookAsync);

    [HttpGet("{id:int}/timeline")]
    public Task<ActionResult<ClimbTimelineResponse>> GetTimeline(int id) =>
        ForCurrentUserAsync(userId => _climbService.GetTimelineAsync(userId, id));

    // 201 without a Location header: there's no GET-climb-by-id endpoint yet.
    [HttpPost]
    public Task<ActionResult<ClimbResponse>> CreateClimb(CreateClimbRequest request) =>
        ForCurrentUserAsync(
            userId => _climbService.CreateClimbAsync(userId, request), StatusCodes.Status201Created);

    [HttpPut("{id:int}/project-status")]
    public async Task<ActionResult<ClimbResponse>> UpdateProjectStatus(int id, UpdateProjectStatusRequest request)
    {
        try
        {
            return await ForCurrentUserAsync(
                userId => _climbService.UpdateProjectStatusAsync(userId, id, request));
        }
        catch (NotAProjectException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpPut("{id:int}/project")]
    public async Task<ActionResult<ClimbResponse>> MakeProject(int id)
    {
        try
        {
            return await ForCurrentUserAsync(userId => _climbService.MakeProjectAsync(userId, id));
        }
        catch (ClimbAlreadySentException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> DeleteClimb(int id)
    {
        try
        {
            return await ForCurrentUserNoContentAsync(userId => _climbService.DeleteClimbAsync(userId, id));
        }
        catch (ClimbInSessionException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    // Only the project: a climb that is in any session stays as an ordinary climb.
    [HttpDelete("{id:int}/project")]
    public async Task<ActionResult> DeleteProject(int id)
    {
        try
        {
            return await ForCurrentUserNoContentAsync(userId => _climbService.DeleteProjectAsync(userId, id));
        }
        catch (NotAProjectException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpPost("{id:int}/photos")]
    [RequestSizeLimit(ValidationRules.PhotoRequestMaxBytes)]
    public async Task<ActionResult<PhotoResponse>> AddPhoto(int id, [FromForm] UploadPhotoRequest request)
    {
        try
        {
            return await ForCurrentUserAsync(
                userId => _climbService.AddPhotoAsync(userId, id, request), StatusCodes.Status201Created);
        }
        catch (ClimbPhotoLimitException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpDelete("{id:int}/photos/{photoId:int}")]
    public Task<ActionResult> DeletePhoto(int id, int photoId) =>
        ForCurrentUserNoContentAsync(userId => _climbService.DeletePhotoAsync(userId, id, photoId));
}
