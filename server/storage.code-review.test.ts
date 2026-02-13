import { describe, it, expect, beforeEach } from "vitest";
import { MemoryStorage } from "./storage";
import type { CodeReview } from "@shared/schema";

describe("MemoryStorage — Code Review CRUD", () => {
  let store: MemoryStorage;

  beforeEach(() => {
    store = new MemoryStorage();
  });

  describe("createCodeReview", () => {
    it("creates a review with correct defaults", async () => {
      const review = await store.createCodeReview("proj-1", "replit", "gpt-4o-mini");

      expect(review.id).toBeDefined();
      expect(review.id.length).toBeGreaterThan(0);
      expect(review.projectId).toBe("proj-1");
      expect(review.provider).toBe("replit");
      expect(review.model).toBe("gpt-4o-mini");
      expect(review.status).toBe("pending");
      expect(review.findings).toEqual([]);
      expect(review.summary).toBeNull();
      expect(review.score).toBeNull();
      expect(review.codeSnippetReviewed).toBeNull();
      expect(review.createdAt).toBeGreaterThan(0);
      expect(review.completedAt).toBeNull();
      expect(review.errorMessage).toBeNull();
    });

    it("generates unique IDs for each review", async () => {
      const r1 = await store.createCodeReview("p1", "replit", "gpt-4o-mini");
      const r2 = await store.createCodeReview("p1", "replit", "gpt-4o-mini");

      expect(r1.id).not.toBe(r2.id);
    });
  });

  describe("getCodeReview", () => {
    it("returns the review by id", async () => {
      const created = await store.createCodeReview("p1", "openai", "gpt-4");
      const fetched = await store.getCodeReview(created.id);

      expect(fetched).toBeDefined();
      expect(fetched!.id).toBe(created.id);
      expect(fetched!.projectId).toBe("p1");
    });

    it("returns undefined for non-existent id", async () => {
      const result = await store.getCodeReview("does-not-exist");
      expect(result).toBeUndefined();
    });
  });

  describe("getCodeReviewsForProject", () => {
    it("returns reviews filtered by projectId", async () => {
      await store.createCodeReview("p1", "replit", "model-a");
      await store.createCodeReview("p2", "replit", "model-a");
      await store.createCodeReview("p1", "openai", "model-b");

      const p1Reviews = await store.getCodeReviewsForProject("p1");
      const p2Reviews = await store.getCodeReviewsForProject("p2");

      expect(p1Reviews).toHaveLength(2);
      expect(p2Reviews).toHaveLength(1);
      expect(p1Reviews.every(r => r.projectId === "p1")).toBe(true);
      expect(p2Reviews[0].projectId).toBe("p2");
    });

    it("returns reviews sorted by createdAt descending (newest first)", async () => {
      const r1 = await store.createCodeReview("p1", "replit", "m1");
      await store.updateCodeReview(r1.id, { createdAt: 1000 });
      const r2 = await store.createCodeReview("p1", "replit", "m2");
      await store.updateCodeReview(r2.id, { createdAt: 2000 });
      const r3 = await store.createCodeReview("p1", "replit", "m3");
      await store.updateCodeReview(r3.id, { createdAt: 3000 });

      const reviews = await store.getCodeReviewsForProject("p1");

      expect(reviews[0].id).toBe(r3.id);
      expect(reviews[1].id).toBe(r2.id);
      expect(reviews[2].id).toBe(r1.id);
    });

    it("returns empty array for project with no reviews", async () => {
      const reviews = await store.getCodeReviewsForProject("no-reviews");
      expect(reviews).toEqual([]);
    });
  });

  describe("updateCodeReview", () => {
    it("updates status field", async () => {
      const review = await store.createCodeReview("p1", "replit", "model");
      const updated = await store.updateCodeReview(review.id, { status: "running" });

      expect(updated).toBeDefined();
      expect(updated!.status).toBe("running");
      expect(updated!.id).toBe(review.id);
    });

    it("updates multiple fields at once", async () => {
      const review = await store.createCodeReview("p1", "replit", "model");
      const findings = [
        { id: "f1", severity: "warning" as const, category: "bug" as const, title: "Test", description: "desc", autoFixAvailable: false },
      ];

      const updated = await store.updateCodeReview(review.id, {
        status: "completed",
        findings,
        summary: "Good code",
        score: 85,
        completedAt: 1234567890,
        codeSnippetReviewed: "const x = 1;",
      });

      expect(updated!.status).toBe("completed");
      expect(updated!.findings).toEqual(findings);
      expect(updated!.summary).toBe("Good code");
      expect(updated!.score).toBe(85);
      expect(updated!.completedAt).toBe(1234567890);
      expect(updated!.codeSnippetReviewed).toBe("const x = 1;");
    });

    it("preserves fields not included in the update", async () => {
      const review = await store.createCodeReview("p1", "replit", "model");
      await store.updateCodeReview(review.id, { status: "running" });
      const updated = await store.updateCodeReview(review.id, { score: 90 });

      expect(updated!.status).toBe("running");
      expect(updated!.score).toBe(90);
      expect(updated!.provider).toBe("replit");
      expect(updated!.projectId).toBe("p1");
    });

    it("returns undefined for non-existent review", async () => {
      const result = await store.updateCodeReview("nonexistent", { status: "failed" });
      expect(result).toBeUndefined();
    });

    it("persists updates visible via getCodeReview", async () => {
      const review = await store.createCodeReview("p1", "replit", "model");
      await store.updateCodeReview(review.id, {
        status: "failed",
        errorMessage: "Something broke",
        completedAt: Date.now(),
      });

      const fetched = await store.getCodeReview(review.id);
      expect(fetched!.status).toBe("failed");
      expect(fetched!.errorMessage).toBe("Something broke");
    });
  });
});
