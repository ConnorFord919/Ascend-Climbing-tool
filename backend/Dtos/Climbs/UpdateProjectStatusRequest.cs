using System.ComponentModel.DataAnnotations;
using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Climbs;

public class UpdateProjectStatusRequest
{
    [Required]
    [EnumDataType(typeof(ProjectStatus))]
    // Only a send in a session completes a project; SessionService does that itself.
    [DeniedValues(Models.ProjectStatus.Sent, ErrorMessage = "Tick Sent in a session to complete a project.")]
    public ProjectStatus? ProjectStatus { get; set; }
}
