import axios from "axios";
import { describe, expect, it } from "vitest";

import { parseError } from "../utils/errors";
import { formatCurrency, formatDate, formatTime, timeAgo } from "../utils/format";
import { apiError } from "./render";

describe("parseError (API error handling)", () => {
  it("explains network failures", () => {
    const err = Object.assign(new Error("Network Error"), { isAxiosError: true, response: undefined });
    const p = parseError(err);
    expect(p.isNetwork).toBe(true);
    expect(p.message).toMatch(/cannot reach the server/i);
  });

  it("reads the backend error format and field errors", () => {
    const p = parseError(apiError(400, { error: { code: "validation_error", message: "Validation failed.", details: { email: ["A user with this email already exists."] } } }));
    expect(p.fields.email).toBe("A user with this email already exists.");
    expect(p.message).toBe("A user with this email already exists.");
    expect(p.status).toBe(400);
  });

  it("keeps business-rule messages (409 slot full)", () => {
    const p = parseError(apiError(409, { error: { code: "conflict", message: "This pickup slot is full.", details: null } }));
    expect(p.message).toBe("This pickup slot is full.");
    expect(p.code).toBe("conflict");
  });

  it("falls back to friendly text by status", () => {
    expect(parseError(apiError(403, {})).message).toMatch(/permission/i);
    expect(parseError(apiError(500, "oops")).message).toMatch(/our side/i);
    expect(parseError(apiError(429, {})).message).toMatch(/too many/i);
  });

  it("handles plain Errors and unknown values", () => {
    expect(parseError(new Error("boom")).message).toBe("boom");
    expect(parseError(42).message).toBe("Something went wrong.");
    expect(axios.isAxiosError(apiError(400, {}))).toBe(true);
  });
});

describe("formatters", () => {
  it("formats rupees", () => expect(formatCurrency("40")).toContain("40.00"));
  it("formats 24h times to 12h", () => { expect(formatTime("10:30:00")).toMatch(/10:30\s?am/i); expect(formatTime("15:05:00")).toMatch(/3:05\s?pm/i); });
  it("formats a calendar date without shifting the day", () => expect(formatDate("2026-12-05")).toMatch(/5/));
  it("describes elapsed time", () => expect(timeAgo(new Date(Date.now() - 5 * 60000).toISOString())).toBe("5 min ago"));
});
