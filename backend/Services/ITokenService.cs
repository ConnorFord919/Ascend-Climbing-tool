using Ascend.Api.Models;

namespace Ascend.Api.Services;

public interface ITokenService
{
    // Synchronous on purpose: signing a token is pure CPU work with no I/O,
    // so there is nothing that will ever need awaiting here.
    string CreateToken(User user);
}
