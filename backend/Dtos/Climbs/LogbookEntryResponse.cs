namespace Ascend.Api.Dtos.Climbs;

// A climb the user has sent, whether or not it's a project.
public class LogbookEntryResponse
{
    public ClimbResponse Climb { get; set; } = new();

    // The date of the first session it was sent in.
    public DateOnly SentOn { get; set; }

    // Sent on the first attempt ever logged on it.
    public bool Flashed { get; set; }
}
