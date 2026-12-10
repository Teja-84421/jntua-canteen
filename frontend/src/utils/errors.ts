import axios from "axios";

export interface ParsedError {
  message: string;
  status?: number;
  code?: string;
  /** Field name -> first message, for mapping server validation errors onto form fields. */
  fields: Record<string, string>;
  isNetwork: boolean;
}

function flatten(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (details && typeof details === "object" && !Array.isArray(details)) {
    for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
      if (Array.isArray(value) && value.length) {
        const first = value[0];
        out[key] = typeof first === "string" ? first : JSON.stringify(first);
      } else if (typeof value === "string") {
        out[key] = value;
      }
    }
  }
  return out;
}

/** Turns anything thrown by Axios/our code into one predictable shape. */
export function parseError(err: unknown): ParsedError {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return {
        message: "Cannot reach the server. Check your connection and that the backend is running.",
        fields: {},
        isNetwork: true,
      };
    }
    const { status, data } = err.response;
    const body = data as { error?: { code?: string; message?: string; details?: unknown } } | undefined;
    const fields = flatten(body?.error?.details);
    let message = body?.error?.message ?? "";
    if (status === 400 && message === "Validation failed.") {
      message = Object.values(fields)[0] ?? "Please check the highlighted fields.";
    }
    if (!message) {
      message =
        status === 401 ? "Your session has expired. Please sign in again."
        : status === 403 ? "You do not have permission to do that."
        : status === 404 ? "We could not find what you were looking for."
        : status === 429 ? "Too many attempts. Please wait a moment and try again."
        : status >= 500 ? "Something went wrong on our side. Please try again."
        : "Request failed.";
    }
    return { message, status, code: body?.error?.code, fields, isNetwork: false };
  }
  if (err instanceof Error) return { message: err.message, fields: {}, isNetwork: false };
  return { message: "Something went wrong.", fields: {}, isNetwork: false };
}

export const errorMessage = (err: unknown) => parseError(err).message;
