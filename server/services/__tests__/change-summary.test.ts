import { describe, it, expect } from "vitest";
import { changeSummaryService } from "../agent-queue/change-summary";

describe("ChangeSummaryService", () => {
  it("should generate summary for a set of files", () => {
    const files = [
      { path: "src/App.tsx", content: "import React from 'react';\nexport default function App() { return <div>Hello</div>; }" },
      { path: "src/utils.ts", content: "export function add(a: number, b: number) { return a + b; }" },
      { path: "src/styles.css", content: "body { margin: 0; }" },
    ];
    const summary = changeSummaryService.generateSummary("job1", files, "Build a simple app");
    expect(summary.jobId).toBe("job1");
    expect(summary.totalFiles).toBe(3);
    expect(summary.totalLines).toBeGreaterThan(0);
    expect(summary.fileBreakdown).toHaveLength(3);
  });

  it("should classify file types correctly", () => {
    const files = [
      { path: "component.tsx", content: "export default () => <div/>" },
      { path: "logic.ts", content: "export const x = 1;" },
      { path: "style.css", content: "body {}" },
      { path: "config.json", content: '{}' },
    ];
    const summary = changeSummaryService.generateSummary("j1", files, "test");
    const types = summary.fileBreakdown.map(f => f.type);
    expect(types).toContain("component");
    expect(types).toContain("logic");
    expect(types).toContain("style");
    expect(types).toContain("config");
  });

  it("should detect tech stack", () => {
    const files = [
      { path: "App.tsx", content: "import React from 'react';\nimport { drizzle } from 'drizzle-orm';\n" },
    ];
    const summary = changeSummaryService.generateSummary("j1", files, "test");
    expect(summary.techStack).toContain("React");
  });

  it("should generate feature summary", () => {
    const files = [
      { path: "Button.tsx", content: "export default function Button() { return <button/>; }" },
      { path: "utils.ts", content: "export const x = 1;" },
    ];
    const summary = changeSummaryService.generateSummary("j1", files, "Build a button component");
    expect(summary.featuresSummary).toContain("UI component");
    expect(summary.featuresSummary).toContain("logic file");
  });
});
