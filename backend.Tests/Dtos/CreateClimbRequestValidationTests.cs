using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Models;
using Ascend.Api.Validation;

namespace Ascend.Api.Tests.Dtos;

public class CreateClimbRequestValidationTests
{
    private static CreateClimbRequest ValidRequest() => new()
    {
        Name = "The Slab",
        Discipline = Discipline.Boulder,
        GradeSystem = GradeSystem.VScale,
        GradeRaw = "V3",
        IsProject = true,
    };

    private static bool IsValid(CreateClimbRequest request) =>
        Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

    [Fact]
    public void LocationIsOptional_EverythingElseIsRequired()
    {
        Assert.True(IsValid(ValidRequest()));

        var changes = new Action<CreateClimbRequest>[]
        {
            r => r.Name = "   ",
            r => r.Discipline = null,
            r => r.GradeSystem = null,
            r => r.GradeRaw = "",
            r => r.IsProject = null,
        };
        foreach (var change in changes)
        {
            var request = ValidRequest();
            change(request);
            Assert.False(IsValid(request));
        }
    }

    [Fact]
    public void RejectsTooLongName()
    {
        var longName = ValidRequest();
        longName.Name = new string('a', ValidationRules.ClimbNameMaxLength + 1);
        Assert.False(IsValid(longName));
    }

    [Theory]
    [InlineData(Discipline.Boulder, GradeSystem.VScale, "V17", true)]
    [InlineData(Discipline.Boulder, GradeSystem.Font, "6A+", true)]
    [InlineData(Discipline.Route, GradeSystem.French, "6a+", true)]
    [InlineData(Discipline.Route, GradeSystem.Yds, "5.10a", true)]
    [InlineData(Discipline.Route, GradeSystem.Ewbank, "24", true)]
    [InlineData(Discipline.Route, GradeSystem.VScale, "V3", false)] // boulder scale on a route
    [InlineData(Discipline.Boulder, GradeSystem.French, "6a", false)] // route scale on a boulder
    [InlineData(Discipline.Boulder, GradeSystem.VScale, "6A", false)] // grade from another scale
    public void GradeMustFitItsSystemAndDiscipline(
        Discipline discipline, GradeSystem system, string grade, bool expected)
    {
        var request = ValidRequest();
        request.Discipline = discipline;
        request.GradeSystem = system;
        request.GradeRaw = grade;

        Assert.Equal(expected, IsValid(request));
    }
}
