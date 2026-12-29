namespace Ascend.Api.Exceptions;

public class ClimbInSessionException : Exception
{
    public ClimbInSessionException()
        : base("This climb is in a session. Remove it from its sessions before deleting it.")
    {
    }
}
