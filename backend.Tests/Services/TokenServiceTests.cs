using System.Text;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Ascend.Api.Tests.Services;

public class TokenServiceTests
{
    private const string Key = "test-signing-key-that-is-at-least-32-bytes-long!!";
    private const string Issuer = "Ascend.Api";
    private const string Audience = "Ascend.Frontend";

    private static readonly User User = new() { Id = 42, Username = "alice" };

    private static string CreateToken()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = Key,
                ["Jwt:Issuer"] = Issuer,
                ["Jwt:Audience"] = Audience,
                ["Jwt:ExpiryMinutes"] = "60",
            })
            .Build();

        return new TokenService(configuration).CreateToken(User);
    }

    private static TokenValidationParameters ValidationParameters(string key) => new()
    {
        ValidIssuer = Issuer,
        ValidAudience = Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
    };

    [Fact]
    public void CreateToken_ContainsUserClaimsIssuerAudienceAndExpiry()
    {
        var token = new JsonWebToken(CreateToken());

        Assert.Equal("42", token.Subject);
        Assert.Equal("alice", token.GetClaim(JwtRegisteredClaimNames.UniqueName).Value);
        Assert.Equal(Issuer, token.Issuer);
        Assert.Equal(Audience, Assert.Single(token.Audiences));
        Assert.InRange(token.ValidTo, DateTime.UtcNow.AddMinutes(59), DateTime.UtcNow.AddMinutes(61));
    }

    [Fact]
    public async Task CreateToken_ValidatesOnlyWithTheSigningKey()
    {
        var token = CreateToken();
        var handler = new JsonWebTokenHandler();

        var withSameKey = await handler.ValidateTokenAsync(token, ValidationParameters(Key));
        var withOtherKey = await handler.ValidateTokenAsync(token, ValidationParameters("a-completely-different-key-also-32-bytes-long!!"));

        Assert.True(withSameKey.IsValid);
        Assert.False(withOtherKey.IsValid);
    }
}
