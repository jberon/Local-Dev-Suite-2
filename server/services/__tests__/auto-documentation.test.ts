import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { autoDocumentationService } from "../auto-documentation.service";

describe("AutoDocumentationService", () => {
  const service = autoDocumentationService;

  it("should generate documentation for files", async () => {
    const files = [
      {
        path: "src/App.tsx",
        content: `import React from 'react';
import express from 'express';
export function App() { return <div>Hello</div>; }`,
      },
      {
        path: "server/routes.ts",
        content: `import express from 'express';
import { db } from './db';
export function getUsers() { return []; }`,
      },
    ];

    const result = await service.generateDocumentation(files, "TestProject");
    expect(result).toHaveProperty("readme");
    expect(result).toHaveProperty("jsdocSuggestions");
    expect(result).toHaveProperty("projectSummary");
    expect(result.projectSummary.name).toBe("TestProject");
  });

  it("should detect React in tech stack", async () => {
    const files = [
      { path: "src/App.tsx", content: "export function App() {}" },
    ];
    const result = await service.generateDocumentation(files);
    expect(result.projectSummary.techStack).toContain("React");
    expect(result.projectSummary.techStack).toContain("TypeScript");
  });

  it("should detect Express in tech stack", async () => {
    const files = [
      { path: "server/index.ts", content: "import express from 'express';" },
    ];
    const result = await service.generateDocumentation(files);
    expect(result.projectSummary.techStack).toContain("Express.js");
  });

  it("should detect features from content", async () => {
    const files = [
      {
        path: "src/Login.tsx",
        content: `import { useAuth } from './auth';
import { useQuery, useMutation } from '@tanstack/react-query';
export function LoginForm() { return <form>Login</form>; }`,
      },
    ];
    const result = await service.generateDocumentation(files);
    expect(result.projectSummary.mainFeatures).toContain("Authentication");
    expect(result.projectSummary.mainFeatures).toContain("Data Fetching");
    expect(result.projectSummary.mainFeatures).toContain("Form Handling");
  });

  it("should generate jsdoc suggestions for undocumented functions", async () => {
    const files = [
      {
        path: "src/utils.ts",
        content: `export function calculateTotal(items: any[], taxRate: number): number {
  return items.reduce((sum, item) => sum + item.price, 0) * (1 + taxRate);
}

export async function fetchData(url: string) {
  return fetch(url);
}`,
      },
    ];
    const result = await service.generateDocumentation(files);
    expect(result.jsdocSuggestions.length).toBeGreaterThan(0);
    expect(result.jsdocSuggestions[0]).toHaveProperty("filePath");
    expect(result.jsdocSuggestions[0]).toHaveProperty("functionName");
    expect(result.jsdocSuggestions[0]).toHaveProperty("suggestedDoc");
  });

  it("should skip jsdoc for already documented functions", async () => {
    const files = [
      {
        path: "src/utils.ts",
        content: `/**
 * Adds two numbers
 */
export function add(a: number, b: number): number {
  return a + b;
}`,
      },
    ];
    const result = await service.generateDocumentation(files);
    const addSuggestion = result.jsdocSuggestions.find(s => s.functionName === "add");
    expect(addSuggestion).toBeUndefined();
  });

  it("should generate readme with project info", async () => {
    const files = [
      { path: "src/App.tsx", content: "export function App() { return <div />; }" },
    ];
    const result = await service.generateDocumentation(files, "MyApp");
    expect(result.readme).toContain("# MyApp");
    expect(result.readme).toContain("Getting Started");
  });

  it("should generate quick readme", () => {
    const readme = service.generateQuickReadme("MyApp", "A cool app", ["Feature1", "Feature2"]);
    expect(readme).toContain("# MyApp");
    expect(readme).toContain("A cool app");
    expect(readme).toContain("- Feature1");
    expect(readme).toContain("- Feature2");
  });

  it("should skip non-code files for jsdoc suggestions", async () => {
    const files = [
      { path: "README.md", content: "# Readme\n## Content" },
      { path: "data.json", content: '{"key": "value"}' },
    ];
    const result = await service.generateDocumentation(files);
    expect(result.jsdocSuggestions.length).toBe(0);
  });

  it("should not crash on empty files array", async () => {
    const result = await service.generateDocumentation([], "Empty");
    expect(result.projectSummary.fileCount).toBe(0);
    expect(result.jsdocSuggestions.length).toBe(0);
  });

  it("should call destroy without error", () => {
    expect(() => service.destroy()).not.toThrow();
  });
});
