using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Ascend.Api.Services;

// Signs URLs for S3-compatible storage (AWS Signature Version 4, in the query string). Done
// here rather than with the AWS SDK, which always signs with the current time and so can't
// make a link that stays the same.
public class S3UrlSigner
{
    private const string Algorithm = "AWS4-HMAC-SHA256";

    private readonly string _host;
    private readonly string _region;
    private readonly string _accessKeyId;
    private readonly string _secretAccessKey;

    public S3UrlSigner(string host, string region, string accessKeyId, string secretAccessKey)
    {
        _host = host;
        _region = region;
        _accessKeyId = accessKeyId;
        _secretAccessKey = secretAccessKey;
    }

    /// <summary>A URL that allows one kind of request to one path, until its lifetime after signedAt is over.</summary>
    /// <param name="method">The HTTP method, in capitals.</param>
    /// <param name="path">Starts with a slash. Each part may only use letters, digits and - . _ ~</param>
    /// <param name="signedAt">When the lifetime starts.</param>
    /// <param name="lifetimeSeconds">At most 7 days.</param>
    public string Sign(string method, string path, DateTimeOffset signedAt, long lifetimeSeconds)
    {
        var time = signedAt.UtcDateTime.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture);
        var date = time[..8];
        var scope = $"{date}/{_region}/s3/aws4_request";

        // Already in the alphabetical order the signature requires.
        var query = $"X-Amz-Algorithm={Algorithm}" +
            $"&X-Amz-Credential={Uri.EscapeDataString($"{_accessKeyId}/{scope}")}" +
            $"&X-Amz-Date={time}" +
            $"&X-Amz-Expires={lifetimeSeconds}" +
            "&X-Amz-SignedHeaders=host";
        var request = $"{method}\n{path}\n{query}\nhost:{_host}\n\nhost\nUNSIGNED-PAYLOAD";
        var requestHash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(request)));

        var key = Encoding.UTF8.GetBytes($"AWS4{_secretAccessKey}");
        foreach (var part in new[] { date, _region, "s3", "aws4_request" })
        {
            key = Hmac(key, part);
        }

        var signature = Convert.ToHexStringLower(Hmac(key, $"{Algorithm}\n{time}\n{scope}\n{requestHash}"));
        return $"https://{_host}{path}?{query}&X-Amz-Signature={signature}";
    }

    private static byte[] Hmac(byte[] key, string text) => HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(text));
}
