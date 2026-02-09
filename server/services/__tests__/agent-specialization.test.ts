import { describe, it, expect } from "vitest";
import { getSpecialization, detectRole, AGENT_SPECIALIZATIONS } from "../agent-queue/agent-specialization";

describe("Agent Specialization", () => {
  it("should return all 4 specializations", () => {
    expect(Object.keys(AGENT_SPECIALIZATIONS)).toHaveLength(4);
    expect(AGENT_SPECIALIZATIONS.builder).toBeDefined();
    expect(AGENT_SPECIALIZATIONS.tester).toBeDefined();
    expect(AGENT_SPECIALIZATIONS.refactorer).toBeDefined();
    expect(AGENT_SPECIALIZATIONS.reviewer).toBeDefined();
  });

  it("should get specialization by role", () => {
    const spec = getSpecialization("builder");
    expect(spec.role).toBe("builder");
    expect(spec.name).toBe("Code Builder");
    expect(spec.systemPrompt).toBeTruthy();
    expect(spec.evaluationCriteria.length).toBeGreaterThan(0);
  });

  it("should detect tester role from prompt", () => {
    expect(detectRole("write tests for the auth module")).toBe("tester");
    expect(detectRole("generate test coverage")).toBe("tester");
  });

  it("should detect refactorer role from prompt", () => {
    expect(detectRole("refactor the user service")).toBe("refactorer");
    expect(detectRole("cleanup and optimize the code")).toBe("refactorer");
  });

  it("should detect reviewer role from prompt", () => {
    expect(detectRole("review this code for security issues")).toBe("reviewer");
    expect(detectRole("audit the authentication flow")).toBe("reviewer");
  });

  it("should default to builder role", () => {
    expect(detectRole("build a new landing page")).toBe("builder");
    expect(detectRole("create a dashboard with charts")).toBe("builder");
  });
});
