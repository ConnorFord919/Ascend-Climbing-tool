namespace Ascend.Api.Exceptions;

public class ClimbAlreadyInSessionException : Exception
{
    public ClimbAlreadyInSessionException()
        : base("This climb is already in the session.")
    {
    }
}
