namespace Ascend.Api.Services;

// The Media:R2 section of the configuration. All but the bucket name are kept in
// user-secrets (see CLAUDE.md).
public class R2Options
{
    public string AccountId { get; set; } = string.Empty;

    public string Bucket { get; set; } = string.Empty;

    public string AccessKeyId { get; set; } = string.Empty;

    public string SecretAccessKey { get; set; } = string.Empty;

    /// <exception cref="InvalidOperationException">A setting is missing. The message names it.</exception>
    public void EnsureComplete()
    {
        var settings = new[]
        {
            (nameof(AccountId), AccountId),
            (nameof(Bucket), Bucket),
            (nameof(AccessKeyId), AccessKeyId),
            (nameof(SecretAccessKey), SecretAccessKey),
        };
        foreach (var (name, value) in settings)
        {
            if (string.IsNullOrWhiteSpace(value))
            {
                throw new InvalidOperationException(
                    $"Media:R2:{name} is missing. Set it with: dotnet user-secrets set \"Media:R2:{name}\" " +
                    "\"<value>\" --project backend, or set Media:Provider to Local to keep photos on this machine.");
            }
        }
    }
}
