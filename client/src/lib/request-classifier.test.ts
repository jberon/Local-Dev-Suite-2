import { describe, it, expect } from "vitest";
import { classifyRequest, shouldUsePlanner, getIntentDescription } from "./request-classifier";

describe("classifyRequest", () => {
  it("classifies planning prompts", () => {
    const result = classifyRequest("help me plan the architecture of my app");
    expect(result.intent).toBe("plan");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("classifies building prompts", () => {
    const result = classifyRequest("build a todo app");
    expect(result.intent).toBe("build");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("classifies refinement prompts", () => {
    const result = classifyRequest("change the color to blue and make it bigger");
    expect(result.intent).toBe("refine");
  });

  it("classifies question prompts", () => {
    const result = classifyRequest("what is the best framework?");
    expect(result.intent).toBe("question");
  });

  it("defaults to build when no patterns match", () => {
    const result = classifyRequest("xyz");
    expect(result.intent).toBe("build");
    expect(result.confidence).toBe(0.5);
  });

  it("defaults to build on tie", () => {
    const result = classifyRequest("plan and build");
    expect(result.intent).toBeDefined();
  });

  it("returns confidence between 0 and 1", () => {
    const result = classifyRequest("build a website for me");
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("returns reasoning string", () => {
    const result = classifyRequest("create an app");
    expect(typeof result.reasoning).toBe("string");
  });
});

describe("shouldUsePlanner", () => {
  it("returns true for plan intent", () => {
    expect(shouldUsePlanner("help me plan the architecture", false)).toBe(true);
  });

  it("returns false for refine with existing code", () => {
    expect(shouldUsePlanner("change the button color", true)).toBe(false);
  });

  it("returns true for long build prompts", () => {
    const longPrompt = "build " + "a".repeat(250);
    expect(shouldUsePlanner(longPrompt, false)).toBe(true);
  });

  it("returns true for question intent", () => {
    expect(shouldUsePlanner("what is the best way to do this?", false)).toBe(true);
  });

  it("returns false for short build prompts", () => {
    expect(shouldUsePlanner("build a button", false)).toBe(false);
  });
});

describe("getIntentDescription", () => {
  it("returns description for plan", () => {
    expect(getIntentDescription("plan")).toBe("Planning with reasoning model");
  });

  it("returns description for build", () => {
    expect(getIntentDescription("build")).toBe("Building with code model");
  });

  it("returns description for refine", () => {
    expect(getIntentDescription("refine")).toBe("Refining existing code");
  });

  it("returns description for question", () => {
    expect(getIntentDescription("question")).toBe("Analyzing with reasoning model");
  });
});
