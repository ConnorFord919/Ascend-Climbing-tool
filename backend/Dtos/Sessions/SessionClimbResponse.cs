using Ascend.Api.Dtos.Climbs;

namespace Ascend.Api.Dtos.Sessions;

public class SessionClimbResponse
{
    public int Id { get; set; }

    public ClimbResponse Climb { get; set; } = new();

    public int Attempts { get; set; }

    public bool Sent { get; set; }

    public string? HighPoint { get; set; }

    public IReadOnlyList<BlockResponse> Blocks { get; set; } = [];
}
