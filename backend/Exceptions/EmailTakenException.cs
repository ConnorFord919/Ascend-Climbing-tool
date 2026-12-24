namespace Ascend.Api.Exceptions;

public class EmailTakenException : Exception
{
    public EmailTakenException()
        : base("Email is already in use.")
    {
    }
}
