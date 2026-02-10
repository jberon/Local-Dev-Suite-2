import { describe, it, expect, vi } from "vitest";
import { generatePreviewHtml, generateErrorHtml } from "./bundler";

vi.mock("esbuild-wasm", () => ({
  initialize: vi.fn(),
  build: vi.fn(),
}));

describe("generatePreviewHtml", () => {
  it("returns valid HTML string", () => {
    const html = generatePreviewHtml("console.log('hi')", "test-nonce");
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<html");
    expect(html).toContain("console.log('hi')");
  });

  it("includes the nonce in console interceptor", () => {
    const html = generatePreviewHtml("code", "my-nonce-123");
    expect(html).toContain("my-nonce-123");
  });

  it("includes React and ReactDOM CDN scripts", () => {
    const html = generatePreviewHtml("code", "n");
    expect(html).toContain("unpkg.com/react@18");
    expect(html).toContain("unpkg.com/react-dom@18");
  });

  it("includes root div", () => {
    const html = generatePreviewHtml("code", "n");
    expect(html).toContain('<div id="root"></div>');
  });

  it("includes tailwindcss CDN", () => {
    const html = generatePreviewHtml("code", "n");
    expect(html).toContain("cdn.tailwindcss.com");
  });
});

describe("generateErrorHtml", () => {
  it("returns valid HTML with errors listed", () => {
    const html = generateErrorHtml(["Error 1", "Error 2"], "nonce");
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Error 1");
    expect(html).toContain("Error 2");
  });

  it("escapes HTML entities in error messages", () => {
    const html = generateErrorHtml(["<script>alert('xss')</script>"], "n");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
  });

  it("includes Build Errors heading", () => {
    const html = generateErrorHtml(["err"], "n");
    expect(html).toContain("Build Errors");
  });

  it("includes tip section", () => {
    const html = generateErrorHtml(["err"], "n");
    expect(html).toContain("Tip:");
  });
});
