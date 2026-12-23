namespace Ascend.Api.Exceptions;

public class LocationNameTakenException : Exception
{
    public LocationNameTakenException()
        : base("You already have a location with this name.")
    {
    }
}
