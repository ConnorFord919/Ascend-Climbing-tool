using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Locations;
using Ascend.Api.Validation;

namespace Ascend.Api.Tests.Dtos;

public class SaveLocationRequestValidationTests
{
    private static bool IsValid(string name)
    {
        var request = new SaveLocationRequest { Name = name };
        return Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);
    }

    [Fact]
    public void NameIsRequiredAndLimited()
    {
        Assert.True(IsValid("Castle Hill"));
        Assert.False(IsValid("   "));
        Assert.False(IsValid(new string('a', ValidationRules.LocationNameMaxLength + 1)));
    }
}
