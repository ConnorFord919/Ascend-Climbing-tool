import axios from "axios";

// Shape of ASP.NET Core's ProblemDetails / ValidationProblemDetails bodies.
interface ProblemDetails {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

// A failed API call. Its .message is safe to show in the UI.
export class ApiError extends Error {
  // The HTTP status, or undefined if there was no answer.
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export function toError(error: unknown, fallback: string): ApiError {
  if (!axios.isAxiosError<ProblemDetails>(error)) {
    return new ApiError(fallback);
  }

  if (!error.response) {
    return new ApiError("Could not reach the server. Is the API running?");
  }

  const { data, status } = error.response;

  // 400 from [ApiController] validation: { errors: { Field: ["msg", ...] } }
  if (data?.errors) {
    const messages = [...new Set(Object.values(data.errors).flat())];
    if (messages.length > 0) {
      return new ApiError(messages.join(" "), status);
    }
  }

  // 401 / 409 from the controllers, 429 from the rate limits: { detail: "..." }
  if (data?.detail) {
    return new ApiError(data.detail, status);
  }

  return new ApiError(data?.title ?? fallback, status);
}
