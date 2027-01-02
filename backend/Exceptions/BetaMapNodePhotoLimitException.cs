namespace Ascend.Api.Exceptions;

public class BetaMapNodePhotoLimitException : Exception
{
    public BetaMapNodePhotoLimitException()
        : base("This move has no room for another photo. Delete one first.")
    {
    }
}
