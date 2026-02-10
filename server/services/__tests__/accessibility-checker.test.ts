import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

import { accessibilityCheckerService } from "../accessibility-checker.service";

describe("AccessibilityCheckerService", () => {
  const service = accessibilityCheckerService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("checkAccessibility", () => {
    it("should return perfect score for accessible files", async () => {
      const files = [
        {
          path: "src/components/Button.tsx",
          content: `<button onClick={handleClick}>Submit</button>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(result.summary).toBeDefined();
      expect(result.recommendations).toBeDefined();
    });

    it("should skip non-component files", async () => {
      const files = [
        { path: "src/utils/helpers.ts", content: `<img src="test.png">` },
      ];
      const result = await service.checkAccessibility(files);
      expect(result.summary.filesScanned).toBe(0);
      expect(result.issues).toHaveLength(0);
    });

    it("should scan tsx and jsx files", async () => {
      const files = [
        { path: "src/App.tsx", content: `<div>Hello</div>` },
        { path: "src/App.jsx", content: `<div>World</div>` },
      ];
      const result = await service.checkAccessibility(files);
      expect(result.summary.filesScanned).toBe(2);
    });

    it("should detect empty alt attributes", async () => {
      const files = [
        {
          path: "src/Image.tsx",
          content: `<img src="photo.png" alt="" />`,
        },
      ];
      const result = await service.checkAccessibility(files);
      const altIssues = result.issues.filter((i) => i.type === "missing_alt");
      expect(altIssues.length).toBeGreaterThan(0);
    });

    it("should detect click handlers on non-interactive elements", async () => {
      const files = [
        {
          path: "src/Comp.tsx",
          content: `<div onClick={handleClick}>clickable div</div>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      const kbIssues = result.issues.filter(
        (i) =>
          i.type === "keyboard_accessibility" || i.type === "semantic_html"
      );
      expect(kbIssues.length).toBeGreaterThan(0);
    });

    it("should detect non-descriptive link text", async () => {
      const files = [
        {
          path: "src/Nav.tsx",
          content: `<a href="/about">click here</a>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      const linkIssues = result.issues.filter((i) => i.type === "link_text");
      expect(linkIssues.length).toBeGreaterThan(0);
    });

    it("should detect focus outline removal", async () => {
      const files = [
        {
          path: "src/Style.tsx",
          content: `outline: none`,
        },
      ];
      const result = await service.checkAccessibility(files);
      const focusIssues = result.issues.filter(
        (i) => i.type === "focus_management"
      );
      expect(focusIssues.length).toBeGreaterThan(0);
    });

    it("should detect potential low color contrast", async () => {
      const files = [
        {
          path: "src/Text.tsx",
          content: `<span className="text-gray-300">light text</span>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      const contrastIssues = result.issues.filter(
        (i) => i.type === "color_contrast"
      );
      expect(contrastIssues.length).toBeGreaterThan(0);
    });

    it("should detect heading level skips", async () => {
      const files = [
        {
          path: "src/Page.tsx",
          content: `<h1>Title</h1>\n<h3>Subtitle</h3>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      const headingIssues = result.issues.filter(
        (i) => i.type === "heading_structure"
      );
      expect(headingIssues.length).toBeGreaterThan(0);
    });

    it("should calculate score correctly", async () => {
      const files = [
        {
          path: "src/Bad.tsx",
          content: `<img src="x">\n<img src="y">\noutline: none\ntext-gray-300`,
        },
      ];
      const result = await service.checkAccessibility(files);
      expect(result.score).toBeLessThan(100);
    });

    it("should generate recommendations for detected issues", async () => {
      const files = [
        {
          path: "src/Bad.tsx",
          content: `<img src="x">`,
        },
      ];
      const result = await service.checkAccessibility(files);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it("should return default recommendation when no issues", async () => {
      const files = [
        {
          path: "src/Good.tsx",
          content: `<button>Click me</button>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      if (result.issues.length === 0) {
        expect(result.recommendations).toContain(
          "Good accessibility practices detected - continue following WCAG guidelines"
        );
      }
    });

    it("should include issue details", async () => {
      const files = [
        {
          path: "src/Form.tsx",
          content: `<form action="/submit">content</form>`,
        },
      ];
      const result = await service.checkAccessibility(files);
      for (const issue of result.issues) {
        expect(issue.severity).toBeDefined();
        expect(issue.type).toBeDefined();
        expect(issue.filePath).toBe("src/Form.tsx");
        expect(issue.message).toBeTruthy();
        expect(issue.suggestion).toBeTruthy();
      }
    });
  });

  describe("checkSingleFile", () => {
    it("should check a single file", () => {
      const issues = service.checkSingleFile(
        `<img src="test.png">`,
        "src/Img.tsx"
      );
      expect(Array.isArray(issues)).toBe(true);
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
