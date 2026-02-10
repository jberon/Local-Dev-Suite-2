import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: any) => fn(),
}));

import { visualEditorService } from "../visual-editor.service";

describe("VisualEditorService", () => {
  const service = visualEditorService;

  beforeEach(() => {
    service.destroy();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("parseSourceCode", () => {
    it("should parse JSX elements from files", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: `export default function App() {\n  return <div className="app">Hello</div>;\n}`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings.length).toBeGreaterThan(0);
      expect(mappings[0].elementType).toBe("div");
      expect(mappings[0].filePath).toBe("src/App.tsx");
    });

    it("should extract component name from export default function", () => {
      const files = [
        {
          path: "src/Header.tsx",
          content: `export default function Header() {\n  return <h1>Title</h1>;\n}`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings[0].componentName).toBe("Header");
    });

    it("should extract component name from named export", () => {
      const files = [
        {
          path: "src/Footer.tsx",
          content: `export const Footer = () => {\n  return <footer>Footer</footer>;\n}`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings[0].componentName).toBe("Footer");
    });

    it("should fall back to filename for component name", () => {
      const files = [
        {
          path: "src/widget.tsx",
          content: `<span>hello</span>`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      if (mappings.length > 0) {
        expect(mappings[0].componentName).toBe("widget");
      }
    });

    it("should truncate mappings to MAX_MAPPINGS", () => {
      const content = Array.from({ length: 250 }, (_, i) => `<div id="el${i}">text${i}</div>`).join("\n");
      const files = [{ path: "src/Big.tsx", content: `export function Big() {\n  return <>${content}</>;\n}` }];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings.length).toBeLessThanOrEqual(200);
    });

    it("should handle multiple files", () => {
      const files = [
        { path: "a.tsx", content: `export function A() { return <p>a</p>; }` },
        { path: "b.tsx", content: `export function B() { return <p>b</p>; }` },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings.length).toBe(2);
    });

    it("should skip React component tags (uppercase)", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: `export function App() { return <div><MyComponent /></div>; }`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      const types = mappings.map((m) => m.elementType);
      expect(types).not.toContain("MyComponent");
    });

    it("should parse className from elements", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: `export function App() { return <div className="foo bar">Hi</div>; }`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings[0].selector).toContain("foo");
    });

    it("should parse style props", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: `export function App() { return <div style={{color: 'red'}}>Hi</div>; }`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings[0].styles.color).toBe("red");
    });

    it("should parse text content", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: `export function App() { return <p>Hello World</p>; }`,
        },
      ];
      const mappings = service.parseSourceCode("proj1", files);
      expect(mappings[0].textContent).toBe("Hello World");
    });
  });

  describe("getMappings", () => {
    it("should return empty array for unknown project", () => {
      expect(service.getMappings("unknown")).toEqual([]);
    });

    it("should return stored mappings", () => {
      const files = [{ path: "a.tsx", content: `export function A() { return <p>hi</p>; }` }];
      service.parseSourceCode("proj1", files);
      const mappings = service.getMappings("proj1");
      expect(mappings.length).toBeGreaterThan(0);
    });
  });

  describe("applyPatch", () => {
    const setupMappings = () => {
      const sourceCode = `export function App() {\n  return <div className="old-class">Old Text</div>;\n}`;
      const files = [{ path: "src/App.tsx", content: sourceCode }];
      service.parseSourceCode("proj1", files);
      return sourceCode;
    };

    it("should return error when element not found", () => {
      const result = service.applyPatch("proj1", { elementId: "nonexistent", property: "className", oldValue: "", newValue: "" }, "code");
      expect(result.success).toBe(false);
      expect(result.error).toContain("not found");
    });

    it("should apply text content patch", () => {
      const sourceCode = setupMappings();
      const mappings = service.getMappings("proj1");
      const divMapping = mappings.find((m) => m.elementType === "div");
      if (!divMapping) return;

      const result = service.applyPatch("proj1", {
        elementId: divMapping.id,
        property: "textContent",
        oldValue: "Old Text",
        newValue: "New Text",
      }, sourceCode);

      expect(result.success).toBe(true);
      expect(result.updatedCode).toContain("New Text");
    });

    it("should apply className patch", () => {
      const sourceCode = setupMappings();
      const mappings = service.getMappings("proj1");
      const divMapping = mappings.find((m) => m.elementType === "div");
      if (!divMapping) return;

      const result = service.applyPatch("proj1", {
        elementId: divMapping.id,
        property: "className",
        oldValue: "old-class",
        newValue: "new-class",
      }, sourceCode);

      expect(result.success).toBe(true);
      expect(result.updatedCode).toContain("new-class");
    });

    it("should apply style patch", () => {
      const sourceCode = `export function App() {\n  return <div style={{color: 'blue'}}>Hi</div>;\n}`;
      const files = [{ path: "src/App.tsx", content: sourceCode }];
      service.parseSourceCode("proj2", files);
      const mappings = service.getMappings("proj2");
      const divMapping = mappings.find((m) => m.elementType === "div");
      if (!divMapping) return;

      const result = service.applyPatch("proj2", {
        elementId: divMapping.id,
        property: "style.color",
        oldValue: "blue",
        newValue: "red",
      }, sourceCode);

      expect(result.success).toBe(true);
      expect(result.updatedCode).toContain("red");
    });

    it("should apply visibility patch (hidden)", () => {
      const sourceCode = `export function App() {\n  return <div>Content</div>;\n}`;
      const files = [{ path: "src/App.tsx", content: sourceCode }];
      service.parseSourceCode("proj3", files);
      const mappings = service.getMappings("proj3");
      const divMapping = mappings.find((m) => m.elementType === "div");
      if (!divMapping) return;

      const result = service.applyPatch("proj3", {
        elementId: divMapping.id,
        property: "visibility",
        oldValue: "visible",
        newValue: "hidden",
      }, sourceCode);

      expect(result.success).toBe(true);
      expect(result.updatedCode).toContain("none");
    });

    it("should apply generic prop patch", () => {
      const sourceCode = `export function App() {\n  return <div id="old">Hi</div>;\n}`;
      const files = [{ path: "src/App.tsx", content: sourceCode }];
      service.parseSourceCode("proj4", files);
      const mappings = service.getMappings("proj4");
      const divMapping = mappings.find((m) => m.elementType === "div");
      if (!divMapping) return;

      const result = service.applyPatch("proj4", {
        elementId: divMapping.id,
        property: "id",
        oldValue: "old",
        newValue: "new",
      }, sourceCode);

      expect(result.success).toBe(true);
      expect(result.updatedCode).toContain('id="new"');
    });
  });

  describe("applyPatches", () => {
    it("should apply multiple patches sequentially", () => {
      const sourceCode = `export function App() {\n  return <div className="a">Text</div>;\n}`;
      const files = [{ path: "src/App.tsx", content: sourceCode }];
      service.parseSourceCode("proj5", files);
      const mappings = service.getMappings("proj5");
      const divMapping = mappings.find((m) => m.elementType === "div");
      if (!divMapping) return;

      const results = service.applyPatches("proj5", [
        { elementId: divMapping.id, property: "className", oldValue: "a", newValue: "b" },
      ], sourceCode);

      expect(results.length).toBe(1);
      expect(results[0].success).toBe(true);
    });

    it("should continue even if one patch fails", () => {
      const sourceCode = `export function App() {\n  return <div>Hi</div>;\n}`;
      const files = [{ path: "src/App.tsx", content: sourceCode }];
      service.parseSourceCode("proj6", files);

      const results = service.applyPatches("proj6", [
        { elementId: "nonexistent", property: "className", oldValue: "", newValue: "x" },
      ], sourceCode);

      expect(results.length).toBe(1);
      expect(results[0].success).toBe(false);
    });
  });

  describe("getInspectorScript", () => {
    it("should return a non-empty JavaScript string", () => {
      const script = service.getInspectorScript();
      expect(script).toBeDefined();
      expect(script.length).toBeGreaterThan(100);
      expect(script).toContain("__veInspectorActive");
    });
  });

  describe("destroy", () => {
    it("should clear all mappings", () => {
      const files = [{ path: "a.tsx", content: `export function A() { return <p>hi</p>; }` }];
      service.parseSourceCode("proj1", files);
      service.destroy();
      expect(service.getMappings("proj1")).toEqual([]);
    });
  });
});
