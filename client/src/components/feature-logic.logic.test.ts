import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { isValidUrl, formatExpiry, EXPIRY_OPTIONS } from "../lib/share-utils";

describe("URL validation logic (isValidUrl)", () => {
  it("accepts a valid https URL", () => {
    expect(isValidUrl("https://example.com")).toBe(true);
  });

  it("accepts a valid http URL", () => {
    expect(isValidUrl("http://example.com")).toBe(true);
  });

  it("accepts URLs with paths", () => {
    expect(isValidUrl("https://example.com/path/to/page")).toBe(true);
  });

  it("accepts URLs with query params", () => {
    expect(isValidUrl("https://example.com?foo=bar&baz=1")).toBe(true);
  });

  it("accepts URLs with ports", () => {
    expect(isValidUrl("http://localhost:3000")).toBe(true);
  });

  it("rejects plain text", () => {
    expect(isValidUrl("not a url")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidUrl("")).toBe(false);
  });

  it("rejects partial URL without protocol", () => {
    expect(isValidUrl("example.com")).toBe(false);
  });

  it("rejects just a protocol", () => {
    expect(isValidUrl("https://")).toBe(false);
  });
});

describe("Share token expiry formatting (formatExpiry)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-13T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 'Never' for null expiry", () => {
    expect(formatExpiry(null)).toBe("Never");
  });

  it("returns 'Expired' for past timestamps", () => {
    const pastTime = Date.now() - 1000;
    expect(formatExpiry(pastTime)).toBe("Expired");
  });

  it("returns minutes remaining for < 1 hour", () => {
    const thirtyMinsFromNow = Date.now() + 30 * 60000;
    expect(formatExpiry(thirtyMinsFromNow)).toBe("30m left");
  });

  it("returns hours remaining for < 1 day", () => {
    const fiveHoursFromNow = Date.now() + 5 * 3600000;
    expect(formatExpiry(fiveHoursFromNow)).toBe("5h left");
  });

  it("returns days remaining for >= 1 day", () => {
    const threeDaysFromNow = Date.now() + 3 * 86400000;
    expect(formatExpiry(threeDaysFromNow)).toBe("3d left");
  });

  it("returns 0m left for expiry just barely in the future", () => {
    const almostNow = Date.now() + 500;
    expect(formatExpiry(almostNow)).toBe("0m left");
  });

  it("returns 23h left for just under 24 hours", () => {
    const justUnder24h = Date.now() + 23.9 * 3600000;
    expect(formatExpiry(justUnder24h)).toBe("23h left");
  });

  it("returns 7d left for 7 days out", () => {
    const sevenDays = Date.now() + 7 * 86400000;
    expect(formatExpiry(sevenDays)).toBe("7d left");
  });
});

describe("Share expiry option mappings (EXPIRY_OPTIONS)", () => {
  it("1h maps to 3600000ms", () => {
    expect(EXPIRY_OPTIONS["1h"]).toBe(3600000);
  });

  it("24h maps to 86400000ms", () => {
    expect(EXPIRY_OPTIONS["24h"]).toBe(86400000);
  });

  it("7d maps to 604800000ms", () => {
    expect(EXPIRY_OPTIONS["7d"]).toBe(604800000);
  });

  it("30d maps to 2592000000ms", () => {
    expect(EXPIRY_OPTIONS["30d"]).toBe(2592000000);
  });

  it("never maps to undefined", () => {
    expect(EXPIRY_OPTIONS["never"]).toBeUndefined();
  });

  it("all durations are in ascending order", () => {
    const values = [EXPIRY_OPTIONS["1h"]!, EXPIRY_OPTIONS["24h"]!, EXPIRY_OPTIONS["7d"]!, EXPIRY_OPTIONS["30d"]!];
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThan(values[i - 1]);
    }
  });
});
