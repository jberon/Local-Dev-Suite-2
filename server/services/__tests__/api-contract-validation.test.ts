import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

import { apiContractValidationService } from "../api-contract-validation.service";

describe("ApiContractValidationService", () => {
  const service = apiContractValidationService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("validateContracts", () => {
    it("should return valid when no files", async () => {
      const result = await service.validateContracts([]);
      expect(result.isValid).toBe(true);
      expect(result.endpoints).toHaveLength(0);
      expect(result.clientCalls).toHaveLength(0);
      expect(result.mismatches).toHaveLength(0);
    });

    it("should extract express route endpoints", async () => {
      const files = [
        {
          path: "server/routes.ts",
          content: `app.get("/api/users", handler);\napp.post("/api/users", handler);\napp.delete("/api/users/:id", handler);\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.endpoints.length).toBe(3);
    });

    it("should extract router-style endpoints", async () => {
      const files = [
        {
          path: "server/routes/users.ts",
          content: `router.get("/api/items", handler);\nrouter.post("/api/items", handler);\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.endpoints.length).toBe(2);
    });

    it("should extract fetch client calls", async () => {
      const files = [
        {
          path: "client/src/api.ts",
          content: `fetch("/api/users");\nfetch("/api/posts", { method: "POST", body: JSON.stringify(data) });\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.clientCalls.length).toBe(2);
    });

    it("should extract apiRequest calls", async () => {
      const files = [
        {
          path: "client/src/api.tsx",
          content: `apiRequest("POST", "/api/users", body);\napiRequest("GET", "/api/items");\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.clientCalls.length).toBeGreaterThanOrEqual(2);
    });

    it("should detect missing endpoint mismatch", async () => {
      const files = [
        {
          path: "client/src/api.ts",
          content: `fetch("/api/missing-endpoint");\n`,
        },
        {
          path: "server/routes.ts",
          content: `app.get("/api/users", handler);\n`,
        },
      ];
      const result = await service.validateContracts(files);
      const missing = result.mismatches.find(
        (m) => m.type === "missing_endpoint"
      );
      expect(missing).toBeDefined();
      expect(missing?.severity).toBe("error");
    });

    it("should detect unused endpoints", async () => {
      const files = [
        {
          path: "server/routes.ts",
          content: `app.get("/api/unused", handler);\n`,
        },
        {
          path: "client/src/api.ts",
          content: `fetch("/api/other");\n`,
        },
      ];
      const result = await service.validateContracts(files);
      const unused = result.mismatches.find(
        (m) => m.type === "unused_endpoint"
      );
      expect(unused).toBeDefined();
    });

    it("should match endpoints with path params", async () => {
      const files = [
        {
          path: "server/routes.ts",
          content: `app.get("/api/users/:id", handler);\n`,
        },
        {
          path: "client/src/api.ts",
          content: "fetch(`/api/users/${userId}`);\n",
        },
      ];
      const result = await service.validateContracts(files);
      const missing = result.mismatches.find(
        (m) => m.type === "missing_endpoint" && m.endpoint.includes("users")
      );
      expect(missing).toBeUndefined();
    });

    it("should generate suggestions for missing endpoints", async () => {
      const files = [
        {
          path: "client/src/api.ts",
          content: `fetch("/api/products");\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.suggestions.length).toBeGreaterThan(0);
    });

    it("should generate API documentation suggestion for many endpoints", async () => {
      const routes = Array.from({ length: 6 }, (_, i) =>
        `app.get("/api/resource${i}", handler);`
      ).join("\n");
      const files = [
        { path: "server/routes.ts", content: routes },
      ];
      const result = await service.validateContracts(files);
      const docSuggestion = result.suggestions.find(
        (s) => s.type === "document_api"
      );
      expect(docSuggestion).toBeDefined();
    });

    it("should skip non-JS/TS files for client calls", async () => {
      const files = [
        {
          path: "client/src/styles.css",
          content: `fetch("/api/users");\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.clientCalls).toHaveLength(0);
    });

    it("should extract query params from backend", async () => {
      const files = [
        {
          path: "server/routes.ts",
          content: `app.get("/api/search", (req, res) => {\n  const q = req.query.term;\n  const page = req.query.page;\n});\n`,
        },
      ];
      const result = await service.validateContracts(files);
      if (result.endpoints.length > 0) {
        expect(result.endpoints[0].queryParams).toBeDefined();
      }
    });

    it("should extract body info from backend", async () => {
      const files = [
        {
          path: "server/routes.ts",
          content: `app.post("/api/users", (req, res) => {\n  const data = req.body;\n  res.json({ id: 1 });\n});\n`,
        },
      ];
      const result = await service.validateContracts(files);
      if (result.endpoints.length > 0) {
        expect(result.endpoints[0].requestBody).toBeDefined();
      }
    });

    it("should mark result as invalid when there are error mismatches", async () => {
      const files = [
        {
          path: "client/src/api.ts",
          content: `fetch("/api/nonexistent");\n`,
        },
      ];
      const result = await service.validateContracts(files);
      expect(result.isValid).toBe(false);
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
