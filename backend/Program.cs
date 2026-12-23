using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Ascend.Api.Data;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

// Enums travel as camelCase names ("vScale"), never as numbers.
builder.Services.AddControllers().AddJsonOptions(options =>
    options.JsonSerializerOptions.Converters.Add(
        new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false)));
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IAccountService, AccountService>();
builder.Services.AddScoped<ILocationService, LocationService>();
builder.Services.AddScoped<IClimbService, ClimbService>();
builder.Services.AddScoped<ISessionService, SessionService>();

// JWT validation. The signing key is a secret, so it is NOT in appsettings.json:
// in development it comes from user-secrets (see CLAUDE.md). Fail at startup,
// not on the first login, if it's missing or too short for HMAC-SHA256.
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrEmpty(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException(
        "Jwt:Key is missing or shorter than 32 bytes. Set it with: " +
        "dotnet user-secrets set \"Jwt:Key\" \"<random 64+ char string>\" --project backend");
}

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        // Keep short claim names (sub, unique_name) instead of remapping them to
        // long legacy URIs, so FindFirstValue(JwtRegisteredClaimNames.Sub) works.
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateIssuerSigningKey = true,
            // Same key, built the same way, as TokenService uses to sign.
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            // Only accept the algorithm we sign with (blocks algorithm-swap tricks).
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            ValidateLifetime = true,
            // Default tolerance is 5 minutes past expiry; keep it small.
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = JwtRegisteredClaimNames.UniqueName,
        };
    });

// Photo files: in Cloudflare R2, or in a git-ignored folder next to the code. The local
// storage is always registered, because MediaFilesController needs it.
builder.Services.AddSingleton(new LocalMediaStorage(
    Path.Combine(builder.Environment.ContentRootPath, "media"), jwtKey, TimeProvider.System));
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
        builder.Services.AddSingleton<IMediaStorage>(services => services.GetRequiredService<LocalMediaStorage>());
        break;
    default:
        throw new InvalidOperationException($"Media:Provider must be R2 or Local, not \"{mediaProvider}\".");
}

builder.Services.AddSingleton<IPhotoProcessor, PhotoProcessor>();
builder.Services.AddScoped<IMediaService, MediaService>();
builder.Services.AddHostedService<MediaCleanupService>();

// The React dev server runs on a different origin, so the browser needs CORS
// permission to call this API. Origins come from config, not code.
const string FrontendCorsPolicy = "Frontend";
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
    options.AddPolicy(FrontendCorsPolicy, policy =>
        policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()));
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

// Authentication (who are you?) must run before authorization (are you allowed?).
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
