using System.Net.Http.Headers;

namespace Ascend.Api.Services;

// Keeps files in a private Cloudflare R2 bucket. Browsers fetch them straight from R2.
public class R2MediaStorage : IMediaStorage
{
    private const long RequestLifetimeSeconds = 5 * 60;

    private readonly HttpClient _http;
    private readonly S3UrlSigner _signer;
    private readonly string _bucket;
    private readonly TimeProvider _time;

    public R2MediaStorage(HttpClient http, R2Options options, TimeProvider time)
    {
        _http = http;
        _signer = new S3UrlSigner(
            $"{options.AccountId}.r2.cloudflarestorage.com", "auto", options.AccessKeyId, options.SecretAccessKey);
        _bucket = options.Bucket;
        _time = time;
    }

    public async Task SaveAsync(string key, byte[] content)
    {
        using var request = CreateRequest(HttpMethod.Put, key);
        request.Content = new ByteArrayContent(content);
        request.Content.Headers.ContentType = new MediaTypeHeaderValue("image/webp");
        // Stored with the file and sent whenever it's fetched. A file never changes, so the
        // browser needn't ask again while the link is the same.
        request.Headers.TryAddWithoutValidation("Cache-Control", "private, max-age=31536000, immutable");
        await SendAsync(request);
    }

    // R2 also reports success when there is no such file.
    public async Task DeleteAsync(string key)
    {
        using var request = CreateRequest(HttpMethod.Delete, key);
        await SendAsync(request);
    }

    public string GetUrl(string key) =>
        _signer.Sign("GET", PathOf(key), MediaLinkWindow.StartOf(_time.GetUtcNow()), MediaLinkWindow.LifetimeSeconds);

    private HttpRequestMessage CreateRequest(HttpMethod method, string key) =>
        new(method, _signer.Sign(method.Method, PathOf(key), _time.GetUtcNow(), RequestLifetimeSeconds));

    private async Task SendAsync(HttpRequestMessage request)
    {
        using var response = await _http.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            // R2 explains itself in a short XML body, such as a wrong key or bucket name.
            var reason = await response.Content.ReadAsStringAsync();
            throw new HttpRequestException(
                $"R2 refused a {request.Method} request ({(int)response.StatusCode}): {reason}", null, response.StatusCode);
        }
    }

    private string PathOf(string key) => $"/{_bucket}/{key}";
}
