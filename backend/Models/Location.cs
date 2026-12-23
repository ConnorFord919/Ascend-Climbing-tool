namespace Ascend.Api.Models;

// A crag or gym in a user's own list, picked for their climbs and sessions.
public class Location
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string Name { get; set; } = string.Empty;
}
