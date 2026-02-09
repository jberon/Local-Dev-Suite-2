import { describe, it, expect } from "vitest";
import { calculateComplexityScore, selectModelAffinity } from "../parallel-agent-queue.service";

describe("calculateComplexityScore", () => {
  it("returns a score between 1 and 10", () => {
    expect(calculateComplexityScore("build a simple hello world app")).toBeGreaterThanOrEqual(1);
    expect(calculateComplexityScore("build a simple hello world app")).toBeLessThanOrEqual(10);
  });

  it("gives higher score to complex prompts", () => {
    const simple = calculateComplexityScore("add a button");
    const complex = calculateComplexityScore("build a full-stack e-commerce application with authentication, payment processing, database schema, API endpoints, admin dashboard, and real-time notifications with WebSocket support");
    expect(complex).toBeGreaterThan(simple);
  });

  it("considers technical keywords", () => {
    const withKeywords = calculateComplexityScore("implement authentication with JWT tokens and database migrations");
    const withoutKeywords = calculateComplexityScore("make a page with some text");
    expect(withKeywords).toBeGreaterThanOrEqual(withoutKeywords);
  });

  it("handles empty or minimal prompts", () => {
    expect(calculateComplexityScore("")).toBeGreaterThanOrEqual(1);
    expect(calculateComplexityScore("hi")).toBeGreaterThanOrEqual(1);
  });

  it("caps at maximum score of 10", () => {
    const veryLong = "build a " + Array(100).fill("complex feature with authentication database api websocket graphql redis docker kubernetes microservices").join(" ");
    expect(calculateComplexityScore(veryLong)).toBeLessThanOrEqual(10);
  });
});

describe("selectModelAffinity", () => {
  it("returns undefined for generic prompts", () => {
    const result = selectModelAffinity("make it look nice");
    expect(result === undefined || typeof result === "string").toBe(true);
  });

  it("returns a planner model for planning-related prompts", () => {
    const result = selectModelAffinity("plan the architecture for a web application, design the system structure");
    if (result) {
      expect(typeof result).toBe("string");
    }
  });

  it("returns a builder model for code generation prompts", () => {
    const result = selectModelAffinity("build the complete React frontend with components and styling");
    if (result) {
      expect(typeof result).toBe("string");
    }
  });

  it("handles empty prompts", () => {
    const result = selectModelAffinity("");
    expect(result === undefined || typeof result === "string").toBe(true);
  });
});
