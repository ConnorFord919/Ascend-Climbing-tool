namespace Ascend.Api.Models;

// How warm it was during a session. Stored by name in the database, so members must not be renamed.
public enum Temperature
{
    Cold,
    Cool,
    Moderate,
    Warm,
    Hot,
}
