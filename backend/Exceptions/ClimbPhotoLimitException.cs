using Ascend.Api.Validation;

namespace Ascend.Api.Exceptions;

public class ClimbPhotoLimitException : Exception
{
    public ClimbPhotoLimitException()
        : base($"A climb can have up to {ValidationRules.ClimbMaxPhotos} photos. Delete one to add another.")
    {
    }
}
