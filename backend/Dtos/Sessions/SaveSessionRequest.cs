using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Sessions;

// Creates a session, or replaces an existing one's details. Blank text means "not set".
public class SaveSessionRequest
{
    private string? _title;

    [Required]
    public DateOnly? Date { get; set; }

    [StringLength(ValidationRules.SessionTitleMaxLength)]
    public string? Title
    {
        get => _title;
        set => _title = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    // One of the user's own locations. Null means "no location".
    public int? LocationId { get; set; }
}
