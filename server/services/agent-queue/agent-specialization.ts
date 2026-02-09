export type AgentRole = "builder" | "tester" | "refactorer" | "reviewer";

export interface AgentSpecialization {
  role: AgentRole;
  name: string;
  description: string;
  systemPrompt: string;
  evaluationCriteria: string[];
  outputFormat: string;
}

export const AGENT_SPECIALIZATIONS: Record<AgentRole, AgentSpecialization> = {
  builder: {
    role: "builder",
    name: "Code Builder",
    description: "Generates production-ready application code",
    systemPrompt: `You are an expert full-stack developer. Generate clean, production-ready code for the following request. Output complete file contents with clear file path markers like "// FILE: path/to/file.tsx".`,
    evaluationCriteria: ["Code compiles without errors", "All requested features implemented", "Follows project conventions"],
    outputFormat: "files",
  },
  tester: {
    role: "tester",
    name: "Test Generator",
    description: "Creates comprehensive test suites for existing code",
    systemPrompt: `You are an expert test engineer. Generate comprehensive tests for the described functionality. Include unit tests, integration tests, and edge cases. Use Vitest or Jest syntax. Output test files with clear file path markers like "// FILE: path/to/file.test.ts".`,
    evaluationCriteria: ["Tests cover happy paths", "Edge cases included", "Mocking is appropriate"],
    outputFormat: "files",
  },
  refactorer: {
    role: "refactorer",
    name: "Code Refactorer",
    description: "Improves code quality, structure, and performance",
    systemPrompt: `You are an expert code reviewer and refactoring specialist. Analyze the described code and produce refactored versions that improve readability, performance, and maintainability. Explain each change. Output refactored files with clear file path markers like "// FILE: path/to/file.tsx".`,
    evaluationCriteria: ["No behavior changes", "Improved readability", "Performance optimized"],
    outputFormat: "files",
  },
  reviewer: {
    role: "reviewer",
    name: "Code Reviewer",
    description: "Reviews code for bugs, security issues, and best practices",
    systemPrompt: `You are a senior code reviewer. Review the described code for bugs, security vulnerabilities, performance issues, and adherence to best practices. Provide a structured report with severity levels (critical, warning, info) and specific line-level feedback.`,
    evaluationCriteria: ["Security issues identified", "Performance bottlenecks found", "Best practices evaluated"],
    outputFormat: "report",
  },
};

export function getSpecialization(role: AgentRole): AgentSpecialization {
  return AGENT_SPECIALIZATIONS[role];
}

export function detectRole(prompt: string): AgentRole {
  const lower = prompt.toLowerCase();
  if (lower.includes("test") || lower.includes("spec") || lower.includes("coverage")) return "tester";
  if (lower.includes("refactor") || lower.includes("cleanup") || lower.includes("optimize")) return "refactorer";
  if (lower.includes("review") || lower.includes("audit") || lower.includes("check")) return "reviewer";
  return "builder";
}
