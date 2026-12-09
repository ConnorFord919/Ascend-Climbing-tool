namespace Ascend.Api.Exceptions;

// Thrown for BOTH "user not found" and "wrong password". The message is fixed
// here (no constructor overloads) so the two cases can never diverge and leak
// which usernames exist.
public class InvalidCredentialsException : Exception
{
    public InvalidCredentialsException()
        : base("Invalid username or password.")
    {
    }
}
