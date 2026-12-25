using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ascend.Api.Json;

// Times of day are "HH:mm" both ways, exactly what a browser's time input uses. The default
// would add seconds to responses, so a time wouldn't come back as it was sent.
public class MinuteTimeConverter : JsonConverter<TimeOnly>
{
    private const string Format = "HH:mm";

    public override TimeOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.String
        && TimeOnly.TryParseExact(
            reader.GetString(), Format, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time)
            ? time
            : throw new JsonException($"A time must be in the form {Format}.");

    public override void Write(Utf8JsonWriter writer, TimeOnly value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.ToString(Format, CultureInfo.InvariantCulture));
}
