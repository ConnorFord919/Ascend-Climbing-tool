using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Ascend.Api.Auth;
using Ascend.Api.Data;
using Ascend.Api.Json;
using Ascend.Api.Services;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

// Enums travel as camelCase names ("vScale"), never as numbers.
builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.Converters.Add(
        new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
    options.JsonSerializerOptions.Converters.Add(new NoNullCharactersConverter());
    options.JsonSerializerOptions.Converters.Add(new MinuteTimeConverter());
});

// The connection string holds a password, so it is NOT in appsettings.json.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection is missing. Set it with: " +
        "dotnet user-secrets set \"ConnectionStrings:DefaultConnection\" " +
        "\"Host=...;Database=...;Username=...;Password=...;SSL Mode=VerifyFull\" --project backend");
}

try
{
    _ = new NpgsqlConnectionStringBuilder(connectionString);
}
catch (Exception ex) when (ex is ArgumentException or FormatException)
{
    // The original error isn't passed on, because its message can contain the password.
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection is not in the form Host=...;Database=...;Username=...;Password=... " +
        "(a postgresql:// address must be converted first).");
}

builder.Services.AddDbContext<AppDbContext>(options => options.UseAppPostgres(connectionString));
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IAccountService, AccountService>();
builder.Services.AddScoped<ILocationService, LocationService>();
builder.Services.AddScoped<IClimbService, ClimbService>();
builder.Services.AddScoped<ISessionService, SessionService>();
builder.Services.AddScoped<IBetaMapService, BetaMapService>();
builder.Services.AddScoped<IHighPointService, HighPointService>();

builder.Services.AddAppIdentity(builder.Environment);
builder.Services.AddAuthRateLimits();

// Photo files: in Cloudflare R2, or in a git-ignored folder next to the code.
var mediaProvider = builder.Configuration["Media:Provider"];
switch (mediaProvider)
{
    case "R2":
        var r2Options = builder.Configuration.GetSection("Media:R2").Get<R2Options>() ?? new R2Options();
        r2Options.EnsureComplete();
        builder.Services.AddSingleton(r2Options);
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddHttpClient<IMediaStorage, R2MediaStorage>(client =>
            client.Timeout = TimeSpan.FromSeconds(30));
        break;
    case "Local":
        // A secret of its own, needed only here because R2 signs links with its own keys.
        var signingKey = builder.Configuration["Media:Local:SigningKey"];
        if (string.IsNullOrEmpty(signingKey) || Encoding.UTF8.GetByteCount(signingKey) < 32)
        {
            throw new InvalidOperationException(
                "Media:Local:SigningKey is missing or shorter than 32 bytes. Set it with: " +
                "dotnet user-secrets set \"Media:Local:SigningKey\" \"<random 64+ char string>\" --project backend");
        }

        builder.Services.AddSingleton<IMediaStorage>(new LocalMediaStorage(
            Path.Combine(builder.Environment.ContentRootPath, "media"), signingKey, TimeProvider.System));
        break;
    default:
        throw new InvalidOperationException($"Media:Provider must be R2 or Local, not \"{mediaProvider}\".");
}

builder.Services.AddSingleton<IPhotoProcessor, PhotoProcessor>();
builder.Services.AddScoped<IMediaService, MediaService>();
builder.Services.AddHostedService<MediaCleanupService>();

// The React dev server runs on a different origin, so the browser needs CORS
// permission to call this API and send the login cookie. Only these exact origins get
// it (AllowCredentials refuses to work with "*"). They come from config, not code.
const string FrontendCorsPolicy = "Frontend";
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
    options.AddPolicy(FrontendCorsPolicy, policy =>
        policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseCors(FrontendCorsPolicy);

// After CORS, or the browser would hide the 429 from the frontend.
app.UseRateLimiter();

// Authentication (who are you?) must run before authorization (are you allowed?).
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
