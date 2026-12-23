namespace Ascend.Api.Models;

// One climb worked in one session. Sent here means "sent in this session"; whether a
// project is finished is Climb.ProjectStatus, which SessionService updates when Sent changes.
public class SessionClimb
{
    public int Id { get; set; }

    public int SessionId { get; set; }

    public Session Session { get; set; } = null!;

    public int ClimbId { get; set; }

    public Climb Climb { get; set; } = null!;

    // Order within the session.
    public int Position { get; set; }

    public int Attempts { get; set; }

    public bool Sent { get; set; }

    public string? HighPoint { get; set; }

    public List<Block> Blocks { get; set; } = [];
}
