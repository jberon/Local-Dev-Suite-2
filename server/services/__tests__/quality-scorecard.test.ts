import { describe, it, expect, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { QualityScorecardService } from "../quality-scorecard.service";

describe("QualityScorecardService", () => {
  const service = new QualityScorecardService();

  it("should give a high grade for valid React code with matching keywords", async () => {
    const code = `
import React from 'react';

export default function Dashboard() {
  return (
    <div className="dashboard">
      <h1>User Dashboard</h1>
      <p>Welcome to the dashboard</p>
    </div>
  );
}
`;
    const prompt = "Create a user dashboard component";
    const result = await service.evaluate(code, prompt);

    expect(result.compileCheck.passed).toBe(true);
    expect(result.renderCheck.passed).toBe(true);
    expect(result.promptMatchScore).toBeGreaterThan(50);
    expect(["A", "B"]).toContain(result.overallGrade);
    expect(result.timestamp).toBeTruthy();
  });

  it("should give a low grade for code with syntax errors (unmatched braces)", async () => {
    const code = `
export default function Broken() {
  return (
    <div>
      <p>Missing closing brace
    </div>
  );
`;
    const prompt = "Create a component";
    const result = await service.evaluate(code, prompt);

    expect(result.compileCheck.passed).toBe(false);
    expect(result.compileCheck.errors).toBeDefined();
    expect(result.compileCheck.errors!.length).toBeGreaterThan(0);
    expect(["C", "D", "F"]).toContain(result.overallGrade);
  });

  it("should return grade F for empty code", async () => {
    const result = await service.evaluate("", "Create a button");

    expect(result.compileCheck.passed).toBe(false);
    expect(result.renderCheck.passed).toBe(false);
    expect(result.overallGrade).toBe("F");
    expect(result.promptMatchScore).toBe(0);
  });

  it("should calculate prompt match score correctly", () => {
    const code = "const calculator = new Calculator(); calculator.add(1, 2);";
    const prompt = "Build a calculator that can add numbers";

    const score = service.calculatePromptMatch(code, prompt);
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("should return 100 prompt match when all keywords are stop words", () => {
    const code = "anything";
    const prompt = "I want to create a";

    const score = service.calculatePromptMatch(code, prompt);
    expect(score).toBe(100);
  });

  it("should return 0 prompt match for empty inputs", () => {
    expect(service.calculatePromptMatch("", "some prompt")).toBe(0);
    expect(service.calculatePromptMatch("some code", "")).toBe(0);
  });
});
