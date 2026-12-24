using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ascend.Api.Json;

// Postgres can't store the character U+0000 in text. Refusing it while the request is
// being read makes it a 400 instead of a database error.
public class NoNullCharactersConverter : JsonConverter<string>
{
    public override string? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType != JsonTokenType.String)
        {
            throw new JsonException();
        }

        var value = reader.GetString();
        return value?.Contains('\0') == true
            ? throw new JsonException("Text can't contain null characters.")
            : value;
    }

    public override void Write(Utf8JsonWriter writer, string value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value);
}
