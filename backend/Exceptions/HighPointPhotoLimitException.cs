namespace Ascend.Api.Exceptions;

public class HighPointPhotoLimitException : Exception
{
    public HighPointPhotoLimitException()
        : base("This highpoint has no room for another photo. Delete one first.")
    {
    }
}
