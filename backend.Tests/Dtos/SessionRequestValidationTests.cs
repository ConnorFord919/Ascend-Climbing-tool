using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Validation;

namespace Ascend.Api.Tests.Dtos;

public class SessionRequestValidationTests
{
    private static bool IsValid(object request) =>
        Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

    [Fact]
    public void Session_OnlyTheDateIsRequired()
    {
        Assert.True(IsValid(new SaveSessionRequest { Date = new DateOnly(2026, 12, 23) }));
        Assert.False(IsValid(new SaveSessionRequest { Title = "Castle Hill" }));
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData(ValidationRules.SessionRatingMin, true)]
    [InlineData(ValidationRules.SessionRatingMax, true)]
    [InlineData(0, false)]
    [InlineData(ValidationRules.SessionRatingMax + 1, false)]
    public void Session_RatingIsOptionalButLimited(int? rating, bool expected) =>
        Assert.Equal(expected, IsValid(new SaveSessionRequest { Date = new DateOnly(2026, 12, 23), Rating = rating }));

    [Theory]
    [InlineData(ValidationRules.SessionDurationMinMinutes, false, true)]
    [InlineData(ValidationRules.SessionDurationMaxMinutes, true, true)]
    [InlineData(0, false, false)]
    [InlineData(ValidationRules.SessionDurationMaxMinutes + 1, false, false)]
    [InlineData(null, true, false)]
    public void Session_LengthIsLimitedAndAStartNeedsOne(int? durationMinutes, bool hasStart, bool expected) =>
        Assert.Equal(expected, IsValid(new SaveSessionRequest
        {
            Date = new DateOnly(2026, 12, 23),
            DurationMinutes = durationMinutes,
            StartTime = hasStart ? new TimeOnly(0, 0) : null,
        }));

    [Fact]
    public void AddClimb_NeedsExactlyOneOfExistingOrNew()
    {
        Assert.True(IsValid(new AddSessionClimbRequest { ClimbId = 1 }));
        Assert.True(IsValid(new AddSessionClimbRequest { NewClimb = new CreateClimbRequest() }));
        Assert.False(IsValid(new AddSessionClimbRequest()));
        Assert.False(IsValid(new AddSessionClimbRequest { ClimbId = 1, NewClimb = new CreateClimbRequest() }));
    }

    [Fact]
    public void Block_TextMayBeEmptyButNotOmittedOrTooLong()
    {
        Assert.True(IsValid(new SaveBlockRequest { Text = "" }));
        Assert.False(IsValid(new SaveBlockRequest()));
        Assert.False(IsValid(new SaveBlockRequest { Text = new string('a', ValidationRules.BlockTextMaxLength + 1) }));
    }

    [Theory]
    [InlineData(0, true, true)]
    [InlineData(-1, true, false)]
    [InlineData(ValidationRules.SessionClimbMaxAttempts + 1, true, false)]
    [InlineData(null, true, false)]
    [InlineData(1, null, false)]
    public void SessionClimb_NeedsValidAttemptsAndSent(int? attempts, bool? sent, bool expected) =>
        Assert.Equal(expected, IsValid(new UpdateSessionClimbRequest { Attempts = attempts, Sent = sent }));
}
