namespace Ascend.Api.Exceptions;

public class HighPointConflictException : Exception
{
    public HighPointConflictException()
        : base("This highpoint was changed somewhere else since you opened it.")
    {
    }
}
