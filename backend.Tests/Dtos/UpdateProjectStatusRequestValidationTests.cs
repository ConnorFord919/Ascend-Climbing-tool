using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Models;

namespace Ascend.Api.Tests.Dtos;

public class UpdateProjectStatusRequestValidationTests
{
    [Theory]
    [InlineData(ProjectStatus.Active, true)]
    [InlineData(ProjectStatus.Shelved, true)]
    [InlineData(ProjectStatus.Sent, false)] // only a session completes a project
    [InlineData(null, false)]
    public void OnlyActiveAndShelvedCanBeSet(ProjectStatus? status, bool expected)
    {
        var request = new UpdateProjectStatusRequest { ProjectStatus = status };

        Assert.Equal(expected, Validator.TryValidateObject(
            request, new ValidationContext(request), null, validateAllProperties: true));
    }
}
