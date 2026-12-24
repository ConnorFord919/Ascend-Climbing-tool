using Ascend.Api.Auth;

namespace Ascend.Api.Exceptions;

// Thrown for an unknown user, a wrong password AND a locked account. The message is
// fixed here (no constructor overloads) so the cases can never diverge and leak which
// accounts exist. The wait is AuthOptions.LockoutMinutes.
public class InvalidCredentialsException : Exception
{
    public InvalidCredentialsException()
        : base("Incorrect username, email or password. After several failed attempts, " +
            $"wait {AuthOptions.LockoutMinutes} minutes before trying again.")
    {
    }
}
