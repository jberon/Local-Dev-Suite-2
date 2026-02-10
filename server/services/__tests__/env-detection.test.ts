import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { envDetectionService } from "../env-detection.service";

describe("EnvDetectionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("detectEnvVars", () => {
    it("detects process.env variables", () => {
      const result = envDetectionService.detectEnvVars("const url = process.env.MY_API_URL;");
      expect(result.variables.some((v) => v.name === "MY_API_URL")).toBe(true);
    });

    it("detects import.meta.env variables", () => {
      const result = envDetectionService.detectEnvVars(
        "const key = import.meta.env.VITE_APP_KEY;"
      );
      expect(result.variables.some((v) => v.name === "VITE_APP_KEY")).toBe(true);
    });

    it("detects OPENAI_API_KEY", () => {
      const result = envDetectionService.detectEnvVars("const key = process.env.OPENAI_API_KEY;");
      const openai = result.variables.find((v) => v.name === "OPENAI_API_KEY");
      expect(openai).toBeDefined();
      expect(openai?.category).toBe("api_key");
      if (openai?.setupUrl) {
        expect(openai.setupUrl).toContain("openai");
      }
    });

    it("detects STRIPE_SECRET_KEY", () => {
      const result = envDetectionService.detectEnvVars("const sk = STRIPE_SECRET_KEY;");
      expect(result.variables.some((v) => v.name === "STRIPE_SECRET_KEY")).toBe(true);
    });

    it("detects DATABASE_URL", () => {
      const result = envDetectionService.detectEnvVars(
        'const dbUrl = process.env.DATABASE_URL || "fallback";'
      );
      expect(result.variables.some((v) => v.name === "DATABASE_URL")).toBe(true);
    });

    it("detects JWT_SECRET", () => {
      const result = envDetectionService.detectEnvVars("const secret = JWT_SECRET;");
      const jwtVar = result.variables.find((v) => v.name === "JWT_SECRET");
      expect(jwtVar).toBeDefined();
      expect(jwtVar?.category).toBe("secret");
    });

    it("skips NODE_ENV", () => {
      const result = envDetectionService.detectEnvVars("const env = process.env.NODE_ENV;");
      expect(result.variables.some((v) => v.name === "NODE_ENV")).toBe(false);
    });

    it("returns hasSecrets true when secrets detected", () => {
      const result = envDetectionService.detectEnvVars("const key = OPENAI_API_KEY;");
      expect(result.hasSecrets).toBe(true);
    });

    it("returns empty for code with no env vars", () => {
      const result = envDetectionService.detectEnvVars("const x = 42;");
      expect(result.variables.length).toBe(0);
      expect(result.hasSecrets).toBe(false);
    });

    it("deduplicates variables", () => {
      const result = envDetectionService.detectEnvVars(
        "process.env.MY_VAR;\nprocess.env.MY_VAR;"
      );
      const myVars = result.variables.filter((v) => v.name === "MY_VAR");
      expect(myVars.length).toBe(1);
    });

    it("sorts by category priority", () => {
      const result = envDetectionService.detectEnvVars(
        "process.env.MY_CONFIG;\nOPENAI_API_KEY;\nJWT_SECRET;"
      );
      if (result.variables.length >= 2) {
        const apiKeyIdx = result.variables.findIndex((v) => v.category === "api_key");
        const configIdx = result.variables.findIndex((v) => v.category === "config");
        if (apiKeyIdx >= 0 && configIdx >= 0) {
          expect(apiKeyIdx).toBeLessThan(configIdx);
        }
      }
    });

    it("generates setup instructions", () => {
      const result = envDetectionService.detectEnvVars("OPENAI_API_KEY;");
      expect(result.setupInstructions).toContain("Environment Setup Required");
    });
  });

  describe("buildEnvTemplate", () => {
    it("returns empty string for empty variables", () => {
      expect(envDetectionService.buildEnvTemplate([])).toBe("");
    });

    it("builds template with grouped variables", () => {
      const variables = [
        {
          name: "OPENAI_API_KEY",
          category: "api_key" as const,
          description: "OpenAI key",
          required: true,
          example: "sk-...",
        },
        {
          name: "DB_URL",
          category: "database" as const,
          description: "DB URL",
          required: true,
          example: "postgres://...",
        },
      ];
      const template = envDetectionService.buildEnvTemplate(variables);
      expect(template).toContain("OPENAI_API_KEY=sk-...");
      expect(template).toContain("DB_URL=postgres://...");
      expect(template).toContain("# API_KEY");
      expect(template).toContain("# DATABASE");
    });
  });

  describe("destroy", () => {
    it("does not throw", () => {
      expect(() => envDetectionService.destroy()).not.toThrow();
    });
  });
});
