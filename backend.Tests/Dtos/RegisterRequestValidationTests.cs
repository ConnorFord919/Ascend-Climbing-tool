using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Auth;

namespace Ascend.Api.Tests.Dtos;

public class RegisterRequestValidationTests
{
    private const string Email = "alice@example.com";
    private const string Password = "password123";

    [Theory]
    [InlineData("alice", Email, Password, true)]
    [InlineData("A.l_i+c-e9", " alice@example.com ", Password, true)] // spaces around the email are dropped
    [InlineData("al", Email, Password, false)] // username too short
    [InlineData("al@ice", Email, Password, false)] // could be mistaken for an email
    [InlineData("al ice", Email, Password, false)]
    [InlineData("аlice", Email, Password, false)] // starts with a Cyrillic letter
    [InlineData("alice", "not-an-email", Password, false)]
    [InlineData("alice", "", Password, false)] // email missing
    [InlineData("alice", Email, "short", false)] // password too short
    [InlineData("", "", "", false)] // all missing
    public void Validate_AppliesUsernameEmailAndPasswordRules(
        string username, string email, string password, bool expectedValid)
    {
        var request = new RegisterRequest { Username = username, Email = email, Password = password };

        var isValid = Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

        Assert.Equal(expectedValid, isValid);
    }
}
