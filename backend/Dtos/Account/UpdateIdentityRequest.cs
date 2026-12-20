using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Account;

public class UpdateIdentityRequest
{
    private string? _email;

    [Required]
    [StringLength(ValidationRules.UsernameMaxLength, MinimumLength = ValidationRules.UsernameMinLength)]
    public string Username { get; set; } = string.Empty;

    // Blank means "no email". Normalized here, before validation runs, because
    // [EmailAddress] accepts null but rejects an empty string.
    [EmailAddress]
    [StringLength(ValidationRules.EmailMaxLength)]
    public string? Email
    {
        get => _email;
        set => _email = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
