import { describe, it, expect } from "vitest";

const BASE = "http://localhost:5000/api/agent-queue";

async function fetchJSON(path: string, options?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  return { status: res.status, data: await res.json() };
}

describe("Agent Queue API Integration", () => {
  describe("Health", () => {
    it("GET /health returns healthy status", async () => {
      const { status, data } = await fetchJSON("/health");
      expect(status).toBe(200);
      expect(data.status).toBe("healthy");
      expect(data.checks).toBeDefined();
      expect(data.checks.database).toBeDefined();
      expect(data.uptime).toBeGreaterThan(0);
    });
  });

  describe("Queue Operations", () => {
    it("GET /stats returns queue stats", async () => {
      const { status, data } = await fetchJSON("/stats");
      expect(status).toBe(200);
      expect(data).toHaveProperty("queuedJobs");
      expect(data).toHaveProperty("runningJobs");
      expect(data).toHaveProperty("totalJobs");
    });

    it("GET /jobs returns job list", async () => {
      const { status, data } = await fetchJSON("/jobs");
      expect(status).toBe(200);
      expect(Array.isArray(data)).toBe(true);
    });

    it("GET /events returns event list", async () => {
      const { status, data } = await fetchJSON("/events");
      expect(status).toBe(200);
      expect(Array.isArray(data)).toBe(true);
    });

    it("GET /resources returns resource info", async () => {
      const { status, data } = await fetchJSON("/resources");
      expect(status).toBe(200);
      expect(data).toHaveProperty("totalMemoryGB");
      expect(data).toHaveProperty("cpuUsagePercent");
    });
  });

  describe("Job Enqueue", () => {
    it("POST /enqueue rejects invalid body", async () => {
      const { status } = await fetchJSON("/enqueue", {
        method: "POST",
        body: JSON.stringify({}),
      });
      expect(status).toBe(400);
    });

    it("POST /enqueue accepts valid job", async () => {
      const { status, data } = await fetchJSON("/enqueue", {
        method: "POST",
        body: JSON.stringify({
          projectId: "test-project-" + Date.now(),
          projectName: "Integration Test Project",
          prompt: "Build a hello world app",
        }),
      });
      expect(status).toBe(200);
      expect(data).toHaveProperty("id");
      expect(data).toHaveProperty("status");
    });
  });

  describe("Metrics", () => {
    it("GET /metrics returns metrics data", async () => {
      const { status, data } = await fetchJSON("/metrics");
      expect(status).toBe(200);
      expect(data).toHaveProperty("summary");
      expect(data.summary).toHaveProperty("totalJobs");
      expect(data.summary).toHaveProperty("successRate");
    });
  });

  describe("Estimation", () => {
    it("POST /estimate returns estimation", async () => {
      const { status, data } = await fetchJSON("/estimate", {
        method: "POST",
        body: JSON.stringify({
          prompts: ["Build a simple app"],
          projectCount: 1,
        }),
      });
      expect(status).toBe(200);
      expect(data).toHaveProperty("complexity");
      expect(data).toHaveProperty("time");
      expect(data).toHaveProperty("resources");
    });

    it("POST /estimate accepts empty body with defaults", async () => {
      const { status, data } = await fetchJSON("/estimate", {
        method: "POST",
        body: JSON.stringify({}),
      });
      expect(status).toBe(200);
      expect(data).toHaveProperty("complexity");
      expect(data).toHaveProperty("time");
      expect(data).toHaveProperty("resources");
    });
  });

  describe("Feedback", () => {
    it("POST /feedback accepts valid feedback", async () => {
      const { status, data } = await fetchJSON("/feedback", {
        method: "POST",
        body: JSON.stringify({
          jobId: "test-job-1",
          projectId: "test-project-1",
          rating: "positive",
          comment: "Looks great!",
        }),
      });
      expect(status).toBe(200);
      expect(data).toHaveProperty("id");
      expect(data.rating).toBe("positive");
    });

    it("POST /feedback rejects invalid rating", async () => {
      const { status } = await fetchJSON("/feedback", {
        method: "POST",
        body: JSON.stringify({
          jobId: "test-job-1",
          projectId: "test-project-1",
          rating: "invalid",
        }),
      });
      expect(status).toBe(400);
    });
  });

  describe("Costs", () => {
    it("GET /costs returns cost summary", async () => {
      const { status, data } = await fetchJSON("/costs");
      expect(status).toBe(200);
      expect(data).toHaveProperty("totalJobs");
      expect(data).toHaveProperty("totalCostUsd");
      expect(data).toHaveProperty("localJobs");
      expect(data).toHaveProperty("cloudJobs");
    });
  });

  describe("Specializations", () => {
    it("GET /specializations returns all agent roles", async () => {
      const { status, data } = await fetchJSON("/specializations");
      expect(status).toBe(200);
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(4);
      const roles = data.map((s: any) => s.role);
      expect(roles).toContain("builder");
      expect(roles).toContain("tester");
      expect(roles).toContain("refactorer");
      expect(roles).toContain("reviewer");
    });
  });

  describe("Template Suggestions", () => {
    it("POST /suggest-templates returns suggestions for prompt", async () => {
      const { status, data } = await fetchJSON("/suggest-templates", {
        method: "POST",
        body: JSON.stringify({ prompt: "write tests for the auth module" }),
      });
      expect(status).toBe(200);
      expect(data).toHaveProperty("detectedRole");
      expect(data.detectedRole).toBe("tester");
      expect(data).toHaveProperty("templates");
    });
  });

  describe("Knowledge Insights", () => {
    it("GET /knowledge/insights returns knowledge data", async () => {
      const { status, data } = await fetchJSON("/knowledge/insights");
      expect(status).toBe(200);
      expect(data).toHaveProperty("totalEntries");
      expect(data).toHaveProperty("byCategory");
      expect(data).toHaveProperty("recentEntries");
    });
  });

  describe("Privacy Stats", () => {
    it("GET /privacy-stats returns privacy dashboard data", async () => {
      const { status, data } = await fetchJSON("/privacy-stats");
      expect(status).toBe(200);
      expect(data).toHaveProperty("summary");
      expect(data).toHaveProperty("cost");
      expect(data).toHaveProperty("privacy");
    });
  });

  describe("Dead Letter Queue", () => {
    it("GET /dead-letter-queue returns queue data", async () => {
      const { status, data } = await fetchJSON("/dead-letter-queue");
      expect(status).toBe(200);
      expect(data).toHaveProperty("entries");
      expect(data).toHaveProperty("count");
      expect(Array.isArray(data.entries)).toBe(true);
    });
  });

  describe("History Search", () => {
    it("GET /history/search returns search results", async () => {
      const { status, data } = await fetchJSON("/history/search?q=test&limit=10");
      expect(status).toBe(200);
      expect(data).toHaveProperty("results");
      expect(data).toHaveProperty("total");
      expect(Array.isArray(data.results)).toBe(true);
    });
  });
});
