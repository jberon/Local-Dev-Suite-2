import { describe, it, expect } from "vitest";
import {
  classifyAppType,
  getAppTemplate,
  getClassificationContext,
  validateGeneratedContent,
  APP_TEMPLATES,
} from "../app-classifier.service";

describe("AppClassifierService", () => {
  describe("classifyAppType", () => {
    it("classifies calculator requests", () => {
      expect(classifyAppType("Build a calculator app")).toBe("calculator");
      expect(classifyAppType("arithmetic calculator")).toBe("calculator");
    });

    it("classifies todo requests", () => {
      expect(classifyAppType("Create a todo list")).toBe("todo");
      expect(classifyAppType("task manager app")).toBe("todo");
      expect(classifyAppType("Build a checklist")).toBe("todo");
    });

    it("classifies dashboard requests", () => {
      expect(classifyAppType("Build a dashboard")).toBe("dashboard");
      expect(classifyAppType("analytics dashboard")).toBe("dashboard");
      expect(classifyAppType("KPI reporting tool")).toBe("dashboard");
    });

    it("classifies form requests", () => {
      expect(classifyAppType("Create a contact form")).toBe("form");
      expect(classifyAppType("sign up page")).toBe("form");
      expect(classifyAppType("registration form")).toBe("form");
    });

    it("classifies ecommerce requests", () => {
      expect(classifyAppType("Build an ecommerce store")).toBe("ecommerce");
      expect(classifyAppType("shopping cart application")).toBe("ecommerce");
      expect(classifyAppType("checkout page")).toBe("ecommerce");
    });

    it("classifies blog requests", () => {
      expect(classifyAppType("Build a blog")).toBe("blog");
      expect(classifyAppType("content management system")).toBe("blog");
    });

    it("classifies chat requests", () => {
      expect(classifyAppType("Build a chat application")).toBe("chat");
      expect(classifyAppType("messaging app")).toBe("chat");
    });

    it("classifies portfolio requests", () => {
      expect(classifyAppType("Create a portfolio website")).toBe("portfolio");
      expect(classifyAppType("personal site showcase")).toBe("portfolio");
    });

    it("classifies landing page requests", () => {
      expect(classifyAppType("Build a landing page")).toBe("landing");
      expect(classifyAppType("marketing page for product")).toBe("landing");
    });

    it("classifies game requests", () => {
      expect(classifyAppType("Build a puzzle game")).toBe("game");
      expect(classifyAppType("tic tac toe")).toBe("game");
      expect(classifyAppType("quiz app")).toBe("game");
    });

    it("classifies utility requests", () => {
      expect(classifyAppType("Build a converter tool")).toBe("utility");
      expect(classifyAppType("password generator")).toBe("utility");
      expect(classifyAppType("countdown timer")).toBe("utility");
    });

    it("classifies data display requests", () => {
      expect(classifyAppType("Display table data from API")).toBe("data_display");
      expect(classifyAppType("list items from database")).toBe("data_display");
    });

    it("returns generic for unmatched requests", () => {
      expect(classifyAppType("do something really unique and special")).toBe("generic");
    });
  });

  describe("getAppTemplate", () => {
    it("returns template for each app type", () => {
      const types = Object.keys(APP_TEMPLATES) as Array<keyof typeof APP_TEMPLATES>;
      for (const type of types) {
        const template = getAppTemplate(type);
        expect(template.type).toBe(type);
        expect(template.name).toBeDefined();
        expect(template.suggestedFiles.length).toBeGreaterThan(0);
        expect(template.keyFeatures.length).toBeGreaterThan(0);
      }
    });
  });

  describe("getClassificationContext", () => {
    it("returns app type, template, and guidance prompt", () => {
      const result = getClassificationContext("Build a calculator");
      expect(result.appType).toBe("calculator");
      expect(result.template.type).toBe("calculator");
      expect(result.guidancePrompt).toContain("Calculator App");
      expect(result.guidancePrompt).toContain("KEY FEATURES");
    });

    it("includes UI patterns in guidance", () => {
      const result = getClassificationContext("Create a todo list");
      expect(result.guidancePrompt).toContain("UI PATTERNS");
    });

    it("includes state management in guidance", () => {
      const result = getClassificationContext("Build a dashboard");
      expect(result.guidancePrompt).toContain("STATE MANAGEMENT");
    });
  });

  describe("validateGeneratedContent", () => {
    it("validates calculator content", () => {
      const files = [
        {
          path: "src/Calculator.tsx",
          content: '<button onClick={handleClick}>1</button><div className="display">{result}</div>',
        },
      ];
      const result = validateGeneratedContent("Build a calculator", files);
      expect(result.valid).toBe(true);
      expect(result.issues.length).toBe(0);
    });

    it("reports missing calculator features", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: "<div>Hello world</div>",
        },
      ];
      const result = validateGeneratedContent("Build a calculator", files);
      expect(result.valid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it("validates todo content", () => {
      const files = [
        {
          path: "src/Todo.tsx",
          content: "add new todo complete done check item",
        },
      ];
      const result = validateGeneratedContent("Build a todo app", files);
      expect(result.valid).toBe(true);
    });

    it("reports missing todo features", () => {
      const files = [
        {
          path: "src/App.tsx",
          content: "<div>Generic content</div>",
        },
      ];
      const result = validateGeneratedContent("Build a todo app", files);
      expect(result.valid).toBe(false);
    });

    it("flags generic data-fetching patterns in calculator", () => {
      const files = [
        {
          path: "src/Calculator.tsx",
          content:
            'button onClick fetchdata /api/items display result operator + - * /',
        },
      ];
      const result = validateGeneratedContent("Build a calculator", files);
      expect(result.issues.some((i) => i.includes("generic data-fetching"))).toBe(true);
    });

    it("flags navigation in calculator", () => {
      const files = [
        {
          path: "src/Header.tsx",
          content: "button onClick display result + - * /",
        },
        {
          path: "src/Calculator.tsx",
          content: "navigation button onclick display result operator",
        },
      ];
      const result = validateGeneratedContent("Build a calculator", files);
      expect(result.issues.some((i) => i.includes("navigation"))).toBe(true);
    });

    it("allows generic patterns for data_display type", () => {
      const files = [
        {
          path: "src/DataTable.tsx",
          content: "/api/items fetchdata table data list",
        },
      ];
      const result = validateGeneratedContent("Display table data from API", files);
      expect(result.issues.filter((i) => i.includes("generic data-fetching")).length).toBe(0);
    });
  });
});
