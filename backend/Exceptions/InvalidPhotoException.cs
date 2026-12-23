namespace Ascend.Api.Exceptions;

// The uploaded file can't be used. The message says why and is shown to the user.
public class InvalidPhotoException : Exception
{
    public InvalidPhotoException(string message)
        : base(message)
    {
    }
}
