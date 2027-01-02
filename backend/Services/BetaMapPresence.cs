namespace Ascend.Api.Services;

// Where a climb has a beta map with any nodes: now, and as it was in each of its sessions.
public record BetaMapPresence(bool HasCurrent, IReadOnlySet<int> SessionClimbIds);
