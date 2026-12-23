using Ascend.Api.Dtos.Locations;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Ascend.Api.Controllers;

// The signed-in user's own locations.
[Route("api/locations")]
public class LocationsController : CurrentUserController
{
    private readonly ILocationService _locationService;

    public LocationsController(ILocationService locationService)
    {
        _locationService = locationService;
    }

    [HttpGet]
    public Task<ActionResult<IReadOnlyList<LocationResponse>>> GetLocations() =>
        ForCurrentUserAsync(_locationService.GetLocationsAsync);

    // 200 rather than 201: the location may already have existed.
    [HttpPost]
    public Task<ActionResult<LocationResponse>> AddLocation(SaveLocationRequest request) =>
        ForCurrentUserAsync(userId => _locationService.AddLocationAsync(userId, request));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<LocationResponse>> RenameLocation(int id, SaveLocationRequest request)
    {
        try
        {
            return await ForCurrentUserAsync(userId => _locationService.RenameLocationAsync(userId, id, request));
        }
        catch (LocationNameTakenException ex)
        {
            return Problem(detail: ex.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }
}
