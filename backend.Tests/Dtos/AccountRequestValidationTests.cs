using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.Json.Serialization;
using Ascend.Api.Dtos.Account;
using Ascend.Api.Models;

namespace Ascend.Api.Tests.Dtos;

public class AccountRequestValidationTests
{
    private static bool IsValid(object request) =>
        Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

    [Theory]
    [InlineData("alice", "a@example.com", true)]
    [InlineData("alice", "  ", false)] // email missing
    [InlineData("alice", "not-an-email", false)]
    [InlineData("al", "a@example.com", false)] // username too short
    [InlineData("al@ice", "a@example.com", false)] // could be mistaken for an email
    public void Identity_AppliesUsernameAndEmailRules(string username, string email, bool expected) =>
        Assert.Equal(expected, IsValid(new UpdateIdentityRequest { Username = username, Email = email }));

    [Fact]
    public void Profile_EverythingIsOptional() => Assert.True(IsValid(new UpdateProfileRequest()));

    [Fact]
    public void Profile_RejectsOutOfRangeValuesAndNonCanonicalGrades()
    {
        Assert.False(IsValid(new UpdateProfileRequest { HeightCm = 49 }));
        Assert.False(IsValid(new UpdateProfileRequest { WingspanCm = 301 }));
        Assert.False(IsValid(new UpdateProfileRequest { HardestSportSend = "7a" })); // French
        Assert.False(IsValid(new UpdateProfileRequest { HardestBoulderSend = "V5" })); // V-scale
        Assert.False(IsValid(new UpdateProfileRequest { ClimbingSinceYear = 1899 }));
        Assert.False(IsValid(new UpdateProfileRequest { ClimbingSinceYear = DateTime.UtcNow.Year + 2 }));
        Assert.True(IsValid(new UpdateProfileRequest { ClimbingSinceYear = DateTime.UtcNow.Year }));
    }

    [Fact]
    public void Preferences_OmittedToggleIsRejected()
    {
        var request = new UpdatePreferencesRequest
        {
            IsProfilePublic = true,
            SportGradeSystem = SportGradeSystem.Yds,
            BoulderGradeSystem = BoulderGradeSystem.Font,
            ProjectsPrivateByDefault = false,
            UnitSystem = UnitSystem.Metric,
        };
        Assert.True(IsValid(request));

        request.IsProfilePublic = null;
        Assert.False(IsValid(request));
    }

    // Same converter as Program.cs. "yds, ewbank" would combine to an undefined value.
    [Fact]
    public void Preferences_UndefinedEnumCombinationIsRejected()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false) },
        };
        const string json = """
            {"isProfilePublic":true,"sportGradeSystem":"yds, ewbank","boulderGradeSystem":"font",
             "projectsPrivateByDefault":false,"unitSystem":"metric"}
            """;

        var request = JsonSerializer.Deserialize<UpdatePreferencesRequest>(json, options)!;

        Assert.False(IsValid(request));
    }
}
