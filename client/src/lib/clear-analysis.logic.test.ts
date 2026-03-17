import { describe, it, expect } from "vitest";
import { analyzeClear } from "./clear-analysis";

describe("analyzeClear", () => {
  it("returns empty dimensions for empty prompt", () => {
    const result = analyzeClear("");
    expect(result.overallScore).toBe(0);
    expect(result.maxScore).toBe(5);
    expect(result.dimensions).toHaveLength(5);
    result.dimensions.forEach((d) => {
      expect(d.score).toBe(0);
    });
  });

  it("scores concise=1 for reasonable-length prompt without vague phrases", () => {
    const result = analyzeClear("Create a dashboard with a sidebar, header, and main content area using a grid layout");
    const concise = result.dimensions.find((d) => d.key === "concise");
    expect(concise?.score).toBe(1);
  });

  it("scores concise=0 for too-short prompt", () => {
    const result = analyzeClear("make app");
    const concise = result.dimensions.find((d) => d.key === "concise");
    expect(concise?.score).toBe(0);
  });

  it("scores concise=0 for vague phrases", () => {
    const result = analyzeClear("make it look good and add something cool to the page with nice styling");
    const concise = result.dimensions.find((d) => d.key === "concise");
    expect(concise?.score).toBe(0);
  });

  it("scores logical=1 when prompt has action verb and structure", () => {
    const result = analyzeClear("Build a login form with email and password fields, using validation for required inputs");
    const logical = result.dimensions.find((d) => d.key === "logical");
    expect(logical?.score).toBe(1);
  });

  it("scores logical=0 when prompt lacks action verb", () => {
    const result = analyzeClear("a nice landing page for my product");
    const logical = result.dimensions.find((d) => d.key === "logical");
    expect(logical?.score).toBe(0);
  });

  it("scores explicit=1 when prompt has specific component names and details", () => {
    const result = analyzeClear("Create a card grid with 3 columns, blue header, search input at the top, and pagination at the bottom");
    const explicit = result.dimensions.find((d) => d.key === "explicit");
    expect(explicit?.score).toBe(1);
  });

  it("scores explicit=0 when prompt has no specifics", () => {
    const result = analyzeClear("build something that looks professional and works well for users");
    const explicit = result.dimensions.find((d) => d.key === "explicit");
    expect(explicit?.score).toBe(0);
  });

  it("scores adaptive=1 for fresh project without context", () => {
    const result = analyzeClear("Create a todo app with add and delete functionality", {
      hasCode: false,
      hasDataModel: false,
      hasFiles: false,
      fileCount: 0,
    });
    const adaptive = result.dimensions.find((d) => d.key === "adaptive");
    expect(adaptive?.score).toBe(1);
  });

  it("scores adaptive=0 when project has code but prompt ignores it", () => {
    const result = analyzeClear("Create a new landing page with hero section", {
      hasCode: true,
      hasDataModel: false,
      hasFiles: true,
      fileCount: 5,
    });
    const adaptive = result.dimensions.find((d) => d.key === "adaptive");
    expect(adaptive?.score).toBe(0);
  });

  it("scores adaptive=1 when referencing existing code", () => {
    const result = analyzeClear("Update the existing sidebar to include a settings link and fix the navigation", {
      hasCode: true,
      hasDataModel: false,
      hasFiles: true,
      fileCount: 5,
    });
    const adaptive = result.dimensions.find((d) => d.key === "adaptive");
    expect(adaptive?.score).toBe(1);
  });

  it("scores adaptive=1 when building continuity with recent messages", () => {
    const result = analyzeClear("Now also add a footer with copyright info", {
      hasCode: true,
      hasDataModel: false,
      hasFiles: true,
      fileCount: 3,
      recentMessages: ["Create a header with navigation links"],
    });
    const adaptive = result.dimensions.find((d) => d.key === "adaptive");
    expect(adaptive?.score).toBe(1);
  });

  it("provides conversation-aware tip when project has messages but prompt lacks context", () => {
    const result = analyzeClear("Create a brand new component with buttons", {
      hasCode: true,
      hasDataModel: false,
      hasFiles: true,
      fileCount: 3,
      recentMessages: ["Build me a dashboard"],
    });
    const adaptive = result.dimensions.find((d) => d.key === "adaptive");
    expect(adaptive?.score).toBe(0);
    expect(adaptive?.tip).toContain("conversation");
  });

  it("scores reflective=1 when prompt mentions edge cases", () => {
    const result = analyzeClear("Build a form with validation, show loading state while submitting, error message on failure, and responsive layout for mobile");
    const reflective = result.dimensions.find((d) => d.key === "reflective");
    expect(reflective?.score).toBe(1);
  });

  it("scores reflective=0 when no edge cases mentioned", () => {
    const result = analyzeClear("Create a simple contact form with name and email fields");
    const reflective = result.dimensions.find((d) => d.key === "reflective");
    expect(reflective?.score).toBe(0);
  });

  it("returns high overall score for well-crafted prompt", () => {
    const result = analyzeClear(
      "Update the existing dashboard to add a user profile card with avatar, name, and email. Include loading skeleton state, error fallback, and make it responsive for mobile viewports",
      {
        hasCode: true,
        hasDataModel: true,
        hasFiles: true,
        fileCount: 10,
        projectName: "MyApp",
      }
    );
    expect(result.overallScore).toBeGreaterThanOrEqual(4);
  });

  it("returns low overall score for vague prompt", () => {
    const result = analyzeClear("make it nice");
    expect(result.overallScore).toBeLessThanOrEqual(1);
  });
});
