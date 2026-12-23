namespace Ascend.Api.Exceptions;

public class NotAProjectException : Exception
{
    public NotAProjectException()
        : base("This climb isn't a project.")
    {
    }
}
