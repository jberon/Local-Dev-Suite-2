import { describe, it, expect, beforeAll, afterAll } from "vitest";

const BASE = "http://localhost:5000";

async function fetchJSON(path: string, options?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  return {
    status: res.status,
    headers: res.headers,
    data: await res.json().catch(() => null),
  };
}

let testProjectId: string | null = null;

beforeAll(async () => {
  const { status, data } = await fetchJSON("/api/projects", {
    method: "POST",
    body: JSON.stringify({
      name: "Integration Test Project",
      description: "Created by api-endpoints integration tests",
      messages: [],
    }),
  });
  if (status === 200 && data?.id) {
    testProjectId = data.id;
  }
});

afterAll(async () => {
  if (testProjectId) {
    await fetch(`${BASE}/api/projects/${testProjectId}`, { method: "DELETE" });
  }
});

describe("API Endpoints Integration Tests", () => {
  describe("Budget Controls", () => {
    it("GET /api/projects/:id/budget returns budget status", async () => {
      expect(testProjectId).toBeTruthy();
      const { status, data } = await fetchJSON(`/api/projects/${testProjectId}/budget`);
      expect(status).toBe(200);
      expect(data).toBeDefined();
      expect(data).toHaveProperty("withinBudget");
    });

    it("PUT /api/projects/:id/budget sets limits", async () => {
      expect(testProjectId).toBeTruthy();
      const { status, data } = await fetchJSON(`/api/projects/${testProjectId}/budget`, {
        method: "PUT",
        body: JSON.stringify({
          tokenLimit: 100000,
          costLimit: 5.0,
        }),
      });
      expect(status).toBe(200);
      expect(data).toBeDefined();
      expect(data).toHaveProperty("withinBudget");
    });

    it("PUT /api/projects/:id/budget sets null limits", async () => {
      expect(testProjectId).toBeTruthy();
      const { status, data } = await fetchJSON(`/api/projects/${testProjectId}/budget`, {
        method: "PUT",
        body: JSON.stringify({
          tokenLimit: null,
          costLimit: null,
        }),
      });
      expect(status).toBe(200);
      expect(data).toBeDefined();
    });

    it("PUT /api/projects/:id/budget rejects invalid data", async () => {
      expect(testProjectId).toBeTruthy();
      const { status, data } = await fetchJSON(`/api/projects/${testProjectId}/budget`, {
        method: "PUT",
        body: JSON.stringify({
          tokenLimit: "not-a-number",
          costLimit: -5,
        }),
      });
      expect(status).toBe(400);
      expect(data).toHaveProperty("error");
    });

    it("GET /api/projects/nonexistent-id-999/budget returns budget for unknown project without error", async () => {
      const { status } = await fetchJSON("/api/projects/nonexistent-id-999/budget");
      expect([200, 404]).toContain(status);
    });
  });

  describe("Quality Scorecard", () => {
    it("GET /api/projects/:id/quality-score returns quality score for project without code", async () => {
      expect(testProjectId).toBeTruthy();
      const { status, data } = await fetchJSON(`/api/projects/${testProjectId}/quality-score`);
      expect(status).toBe(200);
      expect(data).toBeDefined();
      expect(data).toHaveProperty("overallGrade");
      expect(data.overallGrade).toBe("F");
      expect(data).toHaveProperty("compileCheck");
      expect(data).toHaveProperty("renderCheck");
      expect(data).toHaveProperty("promptMatchScore");
    });

    it("GET /api/projects/:id/quality-score returns 404 for non-existent project", async () => {
      const { status, data } = await fetchJSON("/api/projects/nonexistent-id-999/quality-score");
      expect(status).toBe(404);
      expect(data).toHaveProperty("error");
    });
  });

  describe("Feedback Weights", () => {
    it("GET /api/v1/agent-queue/feedback-weights returns weights", async () => {
      const { status, data } = await fetchJSON("/api/v1/agent-queue/feedback-weights");
      expect(status).toBe(200);
      expect(data).toBeDefined();
      expect(data).toHaveProperty("weights");
    });

    it("GET /api/v1/agent-queue/feedback-weights contains detail fields", async () => {
      const { status, data } = await fetchJSON("/api/v1/agent-queue/feedback-weights");
      expect(status).toBe(200);
      expect(data).toHaveProperty("details");
      expect(data).toHaveProperty("modelDetails");
    });
  });

  describe("API Versioning", () => {
    it("GET /api/v1/agent-queue/stats works (versioned path)", async () => {
      const { status, data, headers } = await fetchJSON("/api/v1/agent-queue/stats");
      expect(status).toBe(200);
      expect(data).toHaveProperty("queuedJobs");
      expect(data).toHaveProperty("runningJobs");
      expect(data).toHaveProperty("totalJobs");
      expect(headers.get("X-API-Deprecation")).toBeNull();
    });

    it("GET /api/agent-queue/stats works (deprecated path)", async () => {
      const { status, data, headers } = await fetchJSON("/api/agent-queue/stats");
      expect(status).toBe(200);
      expect(data).toHaveProperty("queuedJobs");
      expect(data).toHaveProperty("runningJobs");
      expect(data).toHaveProperty("totalJobs");
      const deprecationHeader = headers.get("X-API-Deprecation");
      expect(deprecationHeader).toBeTruthy();
      expect(deprecationHeader).toContain("/api/v1/agent-queue");
    });

    it("Both versioned and deprecated paths return same data shape", async () => {
      const [v1, legacy] = await Promise.all([
        fetchJSON("/api/v1/agent-queue/stats"),
        fetchJSON("/api/agent-queue/stats"),
      ]);
      expect(v1.status).toBe(200);
      expect(legacy.status).toBe(200);
      expect(Object.keys(v1.data).sort()).toEqual(Object.keys(legacy.data).sort());
    });

    it("GET /api/agent-queue/jobs includes deprecation header", async () => {
      const { status, headers } = await fetchJSON("/api/agent-queue/jobs");
      expect(status).toBe(200);
      expect(headers.get("X-API-Deprecation")).toBeTruthy();
    });

    it("GET /api/v1/agent-queue/jobs does NOT include deprecation header", async () => {
      const { status, headers } = await fetchJSON("/api/v1/agent-queue/jobs");
      expect(status).toBe(200);
      expect(headers.get("X-API-Deprecation")).toBeNull();
    });
  });

  describe("Download", () => {
    it("GET /api/projects/:id/download returns 404 for non-existent project", async () => {
      const { status, data } = await fetchJSON("/api/projects/nonexistent-id-999/download");
      expect(status).toBe(404);
      expect(data).toHaveProperty("error");
    });

    it("GET /api/projects/:id/download returns 400 for project with no files", async () => {
      expect(testProjectId).toBeTruthy();
      const { status, data } = await fetchJSON(`/api/projects/${testProjectId}/download`);
      expect(status).toBe(400);
      expect(data).toHaveProperty("error");
      expect(data.error).toContain("No files");
    });
  });
});
