import { describe, it, expect } from "vitest";

import { APP_VERSION, APP_NAME } from "../version";

describe("version exports", () => {
  it("APP_VERSION is a string", () => {
    expect(typeof APP_VERSION).toBe("string");
  });

  it("APP_VERSION matches semver pattern", () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("APP_NAME is a string", () => {
    expect(typeof APP_NAME).toBe("string");
  });

  it("APP_NAME is LocalForge", () => {
    expect(APP_NAME).toBe("LocalForge");
  });
});
