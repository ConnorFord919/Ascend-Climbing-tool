namespace Ascend.Api.Exceptions;

// Thrown when a record doesn't exist OR belongs to another user. Both are a 404 with
// the same message, so nobody can find out which ids exist.
public class NotFoundException : Exception
{
    public NotFoundException(string what)
        : base($"{what} not found.")
    {
    }
}
