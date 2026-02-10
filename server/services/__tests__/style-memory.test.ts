import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { styleMemoryService } from "../style-memory.service";

describe("StyleMemoryService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return a valid instance", () => {
    expect(styleMemoryService).toBeDefined();
  });

  describe("analyzeAndRemember", () => {
    it("should analyze files and return style analysis", () => {
      const analysis = styleMemoryService.analyzeAndRemember("proj-1", [
        {
          path: "src/App.tsx",
          content: `import { useState } from 'react';\nfunction App() {\n  const [count, setCount] = useState(0);\n  return <div>{count}</div>;\n}\n`,
        },
      ]);

      expect(analysis.detectedConventions).toBeDefined();
      expect(analysis.detectedLibraries).toBeDefined();
      expect(analysis.detectedPatterns).toBeDefined();
      expect(analysis.confidence).toBeGreaterThan(0);
    });

    it("should detect tabs vs spaces", () => {
      const tabAnalysis = styleMemoryService.analyzeAndRemember("proj-tabs", [
        { path: "a.ts", content: "\tconst a = 1;\n\tconst b = 2;\n\tconst c = 3;\n" },
      ]);
      expect(tabAnalysis.detectedConventions.indentation?.type).toBe("tabs");

      const spaceAnalysis = styleMemoryService.analyzeAndRemember("proj-spaces", [
        { path: "b.ts", content: "  const a = 1;\n  const b = 2;\n  const c = 3;\n" },
      ]);
      expect(spaceAnalysis.detectedConventions.indentation?.type).toBe("spaces");
    });

    it("should detect semicolons vs no semicolons", () => {
      const analysis = styleMemoryService.analyzeAndRemember("proj-semi", [
        { path: "a.ts", content: "const a = 1;\nconst b = 2;\nconst c = 3;\n" },
      ]);
      expect(analysis.detectedConventions.semicolons).toBe(true);
    });

    it("should detect quote style", () => {
      const singleAnalysis = styleMemoryService.analyzeAndRemember("proj-single", [
        { path: "a.ts", content: "const a = 'hello';\nconst b = 'world';\nconst c = 'test';\n" },
      ]);
      expect(singleAnalysis.detectedConventions.quotes).toBe("single");
    });

    it("should detect libraries from imports", () => {
      const analysis = styleMemoryService.analyzeAndRemember("proj-libs", [
        {
          path: "a.ts",
          content: `import React from 'react';\nimport { useQuery } from '@tanstack/react-query';\nimport axios from 'axios';\n`,
        },
      ]);
      expect(analysis.detectedLibraries).toContain("react");
      expect(analysis.detectedLibraries).toContain("axios");
    });

    it("should detect React patterns", () => {
      const analysis = styleMemoryService.analyzeAndRemember("proj-patterns", [
        {
          path: "comp.tsx",
          content: `import { useState, useEffect } from 'react';\nfunction Comp() {\n  const [val, setVal] = useState(0);\n  useEffect(() => {}, []);\n  return <div />;\n}\n`,
        },
      ]);
      expect(analysis.detectedPatterns).toContain("hooks-state-management");
      expect(analysis.detectedPatterns).toContain("hooks-side-effects");
    });

    it("should detect useQuery/useMutation patterns", () => {
      const analysis = styleMemoryService.analyzeAndRemember("proj-rq", [
        { path: "hook.ts", content: "const { data } = useQuery(['items']);\n" },
      ]);
      expect(analysis.detectedPatterns).toContain("react-query-data-fetching");
    });

    it("should store profile for retrieval", () => {
      styleMemoryService.analyzeAndRemember("proj-store", [
        { path: "a.ts", content: "const a = 1;\n" },
      ]);
      const profile = styleMemoryService.getProfile("proj-store");
      expect(profile).not.toBeNull();
      expect(profile!.projectId).toBe("proj-store");
    });

    it("should scale confidence with file count", () => {
      const files = Array.from({ length: 15 }, (_, i) => ({
        path: `file${i}.ts`,
        content: `const x${i} = ${i};\n`,
      }));
      const analysis = styleMemoryService.analyzeAndRemember("proj-confidence", files);
      expect(analysis.confidence).toBe(1);
    });
  });

  describe("getProfile", () => {
    it("should return null for unknown project", () => {
      expect(styleMemoryService.getProfile("unknown")).toBeNull();
    });
  });

  describe("getStyleGuide", () => {
    it("should return default message for unknown project", () => {
      const guide = styleMemoryService.getStyleGuide("unknown-proj");
      expect(guide).toContain("No style profile found");
    });

    it("should return formatted style guide for known project", () => {
      styleMemoryService.analyzeAndRemember("proj-guide", [
        {
          path: "a.tsx",
          content: `import React from 'react';\nconst x = 1;\n`,
        },
      ]);
      const guide = styleMemoryService.getStyleGuide("proj-guide");
      expect(guide).toContain("Code Style Guidelines");
      expect(guide).toContain("Formatting");
      expect(guide).toContain("Preferred Libraries");
    });
  });

  describe("updateLibraryPreference", () => {
    it("should update existing library preference", () => {
      styleMemoryService.analyzeAndRemember("proj-lib", [
        { path: "a.ts", content: `import lodash from 'lodash';\n` },
      ]);
      styleMemoryService.updateLibraryPreference("proj-lib", "lodash", "avoided", "too heavy");

      const profile = styleMemoryService.getProfile("proj-lib");
      const lodashPref = profile?.libraryPreferences.find(l => l.library === "lodash");
      expect(lodashPref?.usage).toBe("avoided");
      expect(lodashPref?.reason).toBe("too heavy");
    });

    it("should add new library preference", () => {
      styleMemoryService.analyzeAndRemember("proj-lib2", [
        { path: "a.ts", content: "const x = 1;\n" },
      ]);
      styleMemoryService.updateLibraryPreference("proj-lib2", "dayjs", "preferred");

      const profile = styleMemoryService.getProfile("proj-lib2");
      const dayjsPref = profile?.libraryPreferences.find(l => l.library === "dayjs");
      expect(dayjsPref).toBeDefined();
      expect(dayjsPref?.usage).toBe("preferred");
    });

    it("should do nothing for unknown project", () => {
      styleMemoryService.updateLibraryPreference("nonexistent", "react", "required");
    });
  });

  describe("clearProfile", () => {
    it("should remove the profile", () => {
      styleMemoryService.analyzeAndRemember("proj-clear", [
        { path: "a.ts", content: "const x = 1;\n" },
      ]);
      expect(styleMemoryService.getProfile("proj-clear")).not.toBeNull();
      styleMemoryService.clearProfile("proj-clear");
      expect(styleMemoryService.getProfile("proj-clear")).toBeNull();
    });
  });

  describe("destroy", () => {
    it("should clear all profiles", () => {
      styleMemoryService.analyzeAndRemember("proj-destroy", [
        { path: "a.ts", content: "const x = 1;\n" },
      ]);
      styleMemoryService.destroy();
      expect(styleMemoryService.getProfile("proj-destroy")).toBeNull();
    });
  });
});
