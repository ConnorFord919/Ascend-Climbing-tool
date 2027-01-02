namespace Ascend.Api.Exceptions;

public class BetaMapConflictException : Exception
{
    public BetaMapConflictException()
        : base("This beta map was changed somewhere else since you opened it.")
    {
    }
}
