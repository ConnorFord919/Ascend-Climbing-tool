using Ascend.Api.Models;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Lets AuthService tests check that the token is passed through, without real signing.
public class FakeTokenService : ITokenService
{
    public string CreateToken(User user) => $"fake-token-for-{user.Id}";
}
