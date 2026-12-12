namespace Ascend.Api.Exceptions;

// Thrown when a validly signed token refers to a user that no longer exists.
public class UserNotFoundException : Exception
{
    public UserNotFoundException()
        : base("User not found.")
    {
    }
}
