using System.Net;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Services;

public class R2MediaStorageTests
{
    private const string Key = "users/1/photo.webp";
    private static readonly DateTimeOffset WindowStart = new(2026, 12, 23, 12, 0, 0, TimeSpan.Zero);

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    // Stands in for R2: remembers the request and gives a fixed answer.
    private sealed class FakeR2(HttpStatusCode status, string body = "") : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Request = request;
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body) });
        }
    }

    private static R2MediaStorage Create(FakeR2 r2, double hoursIntoWindow = 0)
    {
        var options = new R2Options
        {
            AccountId = "account", Bucket = "bucket", AccessKeyId = "id", SecretAccessKey = "secret",
        };
        return new R2MediaStorage(new HttpClient(r2), options, new FixedTime(WindowStart.AddHours(hoursIntoWindow)));
    }

    // The worked example in Amazon's documentation ("Authenticating Requests: Using Query Parameters").
    [Fact]
    public void Signer_MatchesAmazonsPublishedExample()
    {
        var signer = new S3UrlSigner(
            "examplebucket.s3.amazonaws.com", "us-east-1",
            "AKIAIOSFODNN7EXAMPLE", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY");

        var url = signer.Sign("GET", "/test.txt", new DateTimeOffset(2013, 5, 24, 0, 0, 0, TimeSpan.Zero), 86400);

        Assert.EndsWith("&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404", url);
    }

    [Fact]
    public void GetUrl_IsTheSameWithinAWindowAndChangesInTheNext()
    {
        var r2 = new FakeR2(HttpStatusCode.OK);

        var url = Create(r2).GetUrl(Key);

        Assert.StartsWith("https://account.r2.cloudflarestorage.com/bucket/users/1/photo.webp?", url);
        Assert.Contains("X-Amz-Expires=86400", url);
        Assert.Equal(url, Create(r2, 11.9).GetUrl(Key));
        Assert.NotEqual(url, Create(r2, 12).GetUrl(Key));
    }

    [Fact]
    public async Task Save_SendsACacheableWebP()
    {
        var r2 = new FakeR2(HttpStatusCode.OK);

        await Create(r2).SaveAsync(Key, [1, 2, 3]);

        Assert.Equal(HttpMethod.Put, r2.Request!.Method);
        Assert.Equal("/bucket/users/1/photo.webp", r2.Request.RequestUri!.AbsolutePath);
        Assert.Equal("image/webp", r2.Request.Content!.Headers.ContentType!.MediaType);
        Assert.Contains("immutable", r2.Request.Headers.GetValues("Cache-Control").Single());
    }

    [Fact]
    public async Task RefusedRequest_ThrowsWithR2sReason()
    {
        var storage = Create(new FakeR2(HttpStatusCode.Forbidden, "<Code>AccessDenied</Code>"));

        var saving = await Assert.ThrowsAsync<HttpRequestException>(() => storage.SaveAsync(Key, [1]));
        await Assert.ThrowsAsync<HttpRequestException>(() => storage.DeleteAsync(Key));

        Assert.Contains("AccessDenied", saving.Message);
    }

    [Fact]
    public void MissingSetting_IsNamed()
    {
        var options = new R2Options { AccountId = "account", Bucket = "bucket", AccessKeyId = "id" };

        Assert.Contains(
            "Media:R2:SecretAccessKey", Assert.Throws<InvalidOperationException>(options.EnsureComplete).Message);
    }
}
