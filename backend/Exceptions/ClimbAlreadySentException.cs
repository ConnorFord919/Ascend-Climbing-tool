namespace Ascend.Api.Exceptions;

public class ClimbAlreadySentException : Exception
{
    public ClimbAlreadySentException()
        : base("This climb has already been sent, so it can't become a project.")
    {
    }
}
