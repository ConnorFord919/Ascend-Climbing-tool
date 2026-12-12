import axios from "axios";

// Shape of ASP.NET Core's ProblemDetails / ValidationProblemDetails bodies.
interface ProblemDetails {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

// Turns any failed API call into an Error whose .message is safe to show in the UI.
export function toError(error: unknown, fallback: string): Error {
  if (!axios.isAxiosError<ProblemDetails>(error)) {
    return new Error(fallback);
  }

  if (!error.response) {
    return new Error("Could not reach the server. Is the API running?");
  }

  const data = error.response.data;

  // 400 from [ApiController] validation: { errors: { Field: ["msg", ...] } }
  if (data?.errors) {
    const messages = [...new Set(Object.values(data.errors).flat())];
    if (messages.length > 0) {
      return new Error(messages.join(" "));
    }
  }

  // 401 / 409 from the controllers: { detail: "..." }
  if (data?.detail) {
    return new Error(data.detail);
  }

  return new Error(data?.title ?? fallback);
}
