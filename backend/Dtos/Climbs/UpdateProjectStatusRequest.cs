using System.ComponentModel.DataAnnotations;
using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Climbs;

public class UpdateProjectStatusRequest
{
    [Required]
    [EnumDataType(typeof(ProjectStatus))]
    public ProjectStatus? ProjectStatus { get; set; }
}
