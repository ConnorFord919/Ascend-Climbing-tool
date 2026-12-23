namespace Ascend.Api.Exceptions;

public class UploadIdReusedException : Exception
{
    public UploadIdReusedException()
        : base("This photo has already been added somewhere else.")
    {
    }
}
