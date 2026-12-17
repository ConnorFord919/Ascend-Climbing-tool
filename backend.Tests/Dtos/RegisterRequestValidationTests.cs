using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Auth;

namespace Ascend.Api.Tests.Dtos;

public class RegisterRequestValidationTests
{
    [Theory]
    [InlineData("alice", "password123", true)]
    [InlineData("al", "password123", false)] // username too short
    [InlineData("alice", "short", false)] // password too short
    [InlineData("", "", false)] // both missing
    public void Validate_AppliesRequiredAndLengthRules(string username, string password, bool expectedValid)
    {
        var request = new RegisterRequest { Username = username, Password = password };

        var isValid = Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

        Assert.Equal(expectedValid, isValid);
    }
}
