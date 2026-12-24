using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Auth;

public class RegisterRequest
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

    // Upper bound keeps a huge password from turning hashing into a cheap DoS.
    [Required]
    [StringLength(ValidationRules.PasswordMaxLength, MinimumLength = ValidationRules.PasswordMinLength)]
    public string Password { get; set; } = string.Empty;
}
