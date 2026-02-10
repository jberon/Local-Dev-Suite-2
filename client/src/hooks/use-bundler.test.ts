import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/bundler", () => ({
  bundleProject: vi.fn(),
  generatePreviewHtml: vi.fn().mockReturnValue("<html>preview</html>"),
  generateErrorHtml: vi.fn().mockReturnValue("<html>error</html>"),
}));

vi.mock("@/lib/errors", () => ({
  getErrorMessage: vi.fn((e: unknown) => e instanceof Error ? e.message : String(e)),
}));

import { useBundler } from "./use-bundler";

describe("useBundler", () => {
  it("is exported as a function", () => {
    expect(typeof useBundler).toBe("function");
  });
});
