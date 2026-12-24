using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Account;

public class UpdateIdentityRequest
{
    private string _email = string.Empty;

    [Required]
    [StringLength(ValidationRules.UsernameMaxLength, MinimumLength = ValidationRules.UsernameMinLength)]
    [RegularExpression(ValidationRules.UsernamePattern, ErrorMessage = ValidationRules.UsernamePatternMessage)]
    public string Username { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(ValidationRules.EmailMaxLength)]
    public string Email
    {
        get => _email;
        set => _email = value?.Trim() ?? string.Empty;
    }
}
