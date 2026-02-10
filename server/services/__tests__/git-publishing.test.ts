import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: Function) => fn(),
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

import { GitPublishingService } from "../git-publishing.service";

describe("GitPublishingService", () => {
  let service: GitPublishingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new GitPublishingService();
  });

  describe("config management", () => {
    it("sets and gets config", () => {
      service.setConfig("proj-1", { provider: "github", token: "tok" });
      expect(service.getConfig("proj-1")).toEqual({ provider: "github", token: "tok" });
    });

    it("returns undefined for missing config", () => {
      expect(service.getConfig("unknown")).toBeUndefined();
    });

    it("removes config", () => {
      service.setConfig("proj-1", { provider: "github", token: "tok" });
      service.removeConfig("proj-1");
      expect(service.getConfig("proj-1")).toBeUndefined();
    });
  });

  describe("validateToken", () => {
    it("validates GitHub token successfully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ login: "user1", name: "User", avatar_url: "https://img" }),
      });
      const result = await service.validateToken("github", "ghp_test");
      expect(result.valid).toBe(true);
      expect(result.user?.login).toBe("user1");
    });

    it("returns invalid for failed GitHub token", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false });
      const result = await service.validateToken("github", "bad-token");
      expect(result.valid).toBe(false);
      expect(result.error).toBe("Invalid GitHub token");
    });

    it("validates GitLab token successfully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ username: "user1", name: "User", avatar_url: "https://img" }),
      });
      const result = await service.validateToken("gitlab", "glpat-test");
      expect(result.valid).toBe(true);
      expect(result.user?.login).toBe("user1");
    });

    it("validates Bitbucket token successfully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          username: "user1",
          display_name: "User",
          links: { avatar: { href: "https://img" } },
        }),
      });
      const result = await service.validateToken("bitbucket", "bb-tok");
      expect(result.valid).toBe(true);
    });

    it("returns error for unknown provider", async () => {
      const result = await service.validateToken("unknown" as any, "tok");
      expect(result.valid).toBe(false);
      expect(result.error).toBe("Unknown provider");
    });

    it("handles fetch errors gracefully", async () => {
      mockFetch.mockRejectedValueOnce(new Error("network error"));
      const result = await service.validateToken("github", "tok");
      expect(result.valid).toBe(false);
      expect(result.error).toBe("network error");
    });
  });

  describe("listRepos", () => {
    it("lists GitHub repos", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { id: 1, name: "repo1", full_name: "user/repo1", html_url: "https://gh", private: false, default_branch: "main" },
        ],
      });
      const repos = await service.listRepos("github", "tok");
      expect(repos.length).toBe(1);
      expect(repos[0].name).toBe("repo1");
    });

    it("returns empty array for failed request", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false });
      const repos = await service.listRepos("github", "bad");
      expect(repos).toEqual([]);
    });

    it("returns empty array for unknown provider", async () => {
      const repos = await service.listRepos("unknown" as any, "tok");
      expect(repos).toEqual([]);
    });
  });

  describe("createRepo", () => {
    it("creates GitHub repo", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 123, name: "new-repo", full_name: "user/new-repo",
          html_url: "https://gh", private: true, default_branch: "main",
        }),
      });
      const repo = await service.createRepo("github", "tok", "new-repo", true);
      expect(repo).not.toBeNull();
      expect(repo!.name).toBe("new-repo");
    });

    it("returns null on failure", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, text: async () => "error" });
      const repo = await service.createRepo("github", "tok", "new-repo", true);
      expect(repo).toBeNull();
    });

    it("returns null for unknown provider", async () => {
      const repo = await service.createRepo("unknown" as any, "tok", "repo", true);
      expect(repo).toBeNull();
    });
  });

  describe("pushFiles", () => {
    it("returns error for unknown provider", async () => {
      const result = await service.pushFiles("unknown" as any, "tok", "owner", "repo", [], "msg");
      expect(result.success).toBe(false);
      expect(result.error).toBe("Unknown provider");
    });

    it("pushes to GitHub successfully", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ object: { sha: "abc123" } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ tree: { sha: "tree123" } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ sha: "treeSha" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ sha: "newCommitSha123456" }),
        })
        .mockResolvedValueOnce({ ok: true });

      const result = await service.pushFiles(
        "github", "tok", "owner", "repo",
        [{ path: "file.ts", content: "code" }],
        "commit msg"
      );
      expect(result.success).toBe(true);
      expect(result.commitSha).toBe("newCommitSha123456");
    });

    it("handles GitHub push failure on tree creation", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ object: { sha: "abc" } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ tree: { sha: "tree" } }),
        })
        .mockResolvedValueOnce({ ok: false, text: async () => "tree error" });

      const result = await service.pushFiles("github", "tok", "owner", "repo", [{ path: "f.ts", content: "c" }], "msg");
      expect(result.success).toBe(false);
      expect(result.error).toContain("tree");
    });
  });

  describe("destroy", () => {
    it("clears configs", () => {
      service.setConfig("proj-1", { provider: "github", token: "tok" });
      service.destroy();
      expect(service.getConfig("proj-1")).toBeUndefined();
    });
  });
});
