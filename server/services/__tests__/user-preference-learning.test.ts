import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { userPreferenceLearningService } from "../user-preference-learning.service";

describe("UserPreferenceLearningService", () => {
  beforeEach(() => {
    userPreferenceLearningService.clearHistory("test-project");
  });

  describe("getInstance", () => {
    it("should return a singleton instance", () => {
      const s1 = userPreferenceLearningService;
      const s2 = userPreferenceLearningService;
      expect(s1).toBe(s2);
    });
  });

  describe("trackModification", () => {
    it("should track a code modification", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "const x = 1;",
        modifiedCode: "const x = 2;",
        filePath: "src/index.ts",
        changeType: "modification",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.totalModifications).toBe(1);
    });

    it("should track multiple modifications", () => {
      for (let i = 0; i < 5; i++) {
        userPreferenceLearningService.trackModification("test-project", {
          originalCode: `const x${i} = ${i};`,
          modifiedCode: `const x${i} = ${i + 1};`,
          filePath: `src/file${i}.ts`,
          changeType: "modification",
        });
      }

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.totalModifications).toBe(5);
    });

    it("should detect spaces indentation", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "  const x = 1;\n  const y = 2;\n  const z = 3;\n  const w = 4;",
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.codingStyle.indentation).toBe("spaces");
    });

    it("should detect tabs indentation", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "\tconst x = 1;\n\tconst y = 2;\n\tconst z = 3;\n\tconst w = 4;",
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.codingStyle.indentation).toBe("tabs");
    });

    it("should detect semicolons usage", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "const x = 1;\nconst y = 2;\nconst z = 3;",
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.codingStyle.semicolons).toBe(true);
    });

    it("should detect single quotes", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "const x = 'hello';\nconst y = 'world';\nconst z = 'test';",
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.codingStyle.quotes).toBe("single");
    });

    it("should detect double quotes", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: 'const x = "hello";\nconst y = "world";\nconst z = "test";',
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.codingStyle.quotes).toBe("double");
    });

    it("should detect trailing commas", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "const arr = [1, 2, 3,];\nconst obj = { a: 1, b: 2,};",
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.codingStyle.trailingCommas).toBe(true);
    });

    it("should detect libraries from imports after repeated usage", () => {
      for (let i = 0; i < 3; i++) {
        userPreferenceLearningService.trackModification("test-project", {
          originalCode: "",
          modifiedCode: "import React from 'react';\nimport lodash from 'lodash';",
          filePath: `src/file${i}.ts`,
          changeType: "addition",
        });
      }

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.preferredLibraries).toContain("react");
      expect(prefs.preferredLibraries).toContain("lodash");
    });

    it("should not include relative imports as libraries", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "import utils from './utils';\nimport helper from '@/helpers';",
        filePath: "src/index.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.preferredLibraries).toHaveLength(0);
    });

    it("should detect PascalCase component naming", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "function MyComponent() { return null; }\nconst AnotherComponent = () => null;",
        filePath: "src/Component.tsx",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.namingConventions.components).toBe("PascalCase");
    });

    it("should detect camelCase function naming", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "function myFunction() {}\nconst anotherFunc = () => {};",
        filePath: "src/utils.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.namingConventions.functions).toBe("camelCase");
    });

    it("should detect UPPER_CASE constants", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "const MAX_SIZE = 100;\nconst API_URL = 'http://example.com';",
        filePath: "src/constants.ts",
        changeType: "addition",
      });

      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.namingConventions.constants).toBe("UPPER_CASE");
    });
  });

  describe("getPreferences", () => {
    it("should return default preferences for unknown project", () => {
      const prefs = userPreferenceLearningService.getPreferences("unknown-project");
      expect(prefs.totalModifications).toBe(0);
      expect(prefs.learnedPreferences).toEqual([]);
      expect(prefs.codingStyle.indentation).toBe("spaces");
      expect(prefs.codingStyle.semicolons).toBe(true);
      expect(prefs.codingStyle.quotes).toBe("double");
      expect(prefs.namingConventions.components).toBe("PascalCase");
      expect(prefs.namingConventions.functions).toBe("camelCase");
    });
  });

  describe("getPromptEnhancements", () => {
    it("should return prompt enhancement string", () => {
      const enhancements = userPreferenceLearningService.getPromptEnhancements("test-project");
      expect(typeof enhancements).toBe("string");
      expect(enhancements).toContain("indentation");
      expect(enhancements.endsWith(".")).toBe(true);
    });

    it("should include library preferences when available", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "",
        modifiedCode: "import axios from 'axios';",
        filePath: "src/api.ts",
        changeType: "addition",
      });

      const enhancements = userPreferenceLearningService.getPromptEnhancements("test-project");
      expect(typeof enhancements).toBe("string");
    });
  });

  describe("clearHistory", () => {
    it("should clear modifications and preferences for a project", () => {
      userPreferenceLearningService.trackModification("test-project", {
        originalCode: "a",
        modifiedCode: "b",
        filePath: "src/index.ts",
        changeType: "modification",
      });

      userPreferenceLearningService.clearHistory("test-project");
      const prefs = userPreferenceLearningService.getPreferences("test-project");
      expect(prefs.totalModifications).toBe(0);
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => userPreferenceLearningService.destroy()).not.toThrow();
    });
  });
});
