import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => unknown) => fn(),
}));

import { deploymentService } from "../deployment.service";
import type { ProjectDeploymentInfo, DeploymentPlatform } from "../deployment.service";

const makeProjectInfo = (overrides?: Partial<ProjectDeploymentInfo>): ProjectDeploymentInfo => ({
  name: "test-app",
  framework: "vite",
  hasBackend: false,
  hasDatabase: false,
  entryPoint: "src/main.tsx",
  buildCommand: "npm run build",
  outputDir: "dist",
  envVars: [],
  ...overrides,
});

describe("DeploymentService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getPlatforms", () => {
    it("returns all platform configs", () => {
      const platforms = deploymentService.getPlatforms();
      expect(platforms.length).toBe(5);
      const ids = platforms.map((p) => p.id);
      expect(ids).toContain("vercel");
      expect(ids).toContain("netlify");
      expect(ids).toContain("railway");
      expect(ids).toContain("render");
      expect(ids).toContain("replit");
    });
  });

  describe("getPlatform", () => {
    it("returns platform config by id", () => {
      const platform = deploymentService.getPlatform("vercel");
      expect(platform).toBeTruthy();
      expect(platform?.name).toBe("Vercel");
    });

    it("returns null for unknown platform", () => {
      expect(deploymentService.getPlatform("unknown" as DeploymentPlatform)).toBeNull();
    });
  });

  describe("getRecommendedPlatform", () => {
    it("recommends railway for database projects", () => {
      const result = deploymentService.getRecommendedPlatform(
        makeProjectInfo({ hasDatabase: true })
      );
      expect(result).toBe("railway");
    });

    it("recommends render for backend projects", () => {
      const result = deploymentService.getRecommendedPlatform(
        makeProjectInfo({ hasBackend: true })
      );
      expect(result).toBe("render");
    });

    it("recommends vercel for next.js projects", () => {
      const result = deploymentService.getRecommendedPlatform(
        makeProjectInfo({ framework: "next" })
      );
      expect(result).toBe("vercel");
    });

    it("recommends netlify for static projects", () => {
      const result = deploymentService.getRecommendedPlatform(makeProjectInfo());
      expect(result).toBe("netlify");
    });
  });

  describe("generatePackage", () => {
    it("generates vercel config", () => {
      const pkg = deploymentService.generatePackage(1, "vercel", makeProjectInfo());
      expect(pkg.id).toMatch(/^pkg_/);
      expect(pkg.platform).toBe("vercel");
      expect(pkg.configFiles["vercel.json"]).toBeDefined();
      expect(pkg.envTemplate).toBeDefined();
      expect(pkg.readme).toContain("Vercel");
    });

    it("generates netlify config", () => {
      const pkg = deploymentService.generatePackage(1, "netlify", makeProjectInfo());
      expect(pkg.configFiles["netlify.toml"]).toBeDefined();
    });

    it("generates railway config", () => {
      const pkg = deploymentService.generatePackage(1, "railway", makeProjectInfo());
      expect(pkg.configFiles["railway.json"]).toBeDefined();
    });

    it("generates render config", () => {
      const pkg = deploymentService.generatePackage(1, "render", makeProjectInfo());
      expect(pkg.configFiles["render.yaml"]).toBeDefined();
    });

    it("generates replit config", () => {
      const pkg = deploymentService.generatePackage(1, "replit", makeProjectInfo());
      expect(pkg.configFiles[".replit"]).toBeDefined();
    });

    it("includes Dockerfile for docker-supporting platforms with backend", () => {
      const pkg = deploymentService.generatePackage(
        1,
        "railway",
        makeProjectInfo({ hasBackend: true })
      );
      expect(pkg.dockerfile).toBeDefined();
      expect(pkg.configFiles["Dockerfile"]).toBeDefined();
    });

    it("generates env template in json format for railway", () => {
      const pkg = deploymentService.generatePackage(1, "railway", makeProjectInfo());
      expect(() => JSON.parse(pkg.envTemplate)).not.toThrow();
    });

    it("generates env template in yaml format for render", () => {
      const pkg = deploymentService.generatePackage(1, "render", makeProjectInfo());
      expect(pkg.envTemplate).toContain("NODE_ENV");
    });

    it("includes database URL in env template when project has database", () => {
      const pkg = deploymentService.generatePackage(
        1,
        "vercel",
        makeProjectInfo({ hasDatabase: true })
      );
      expect(pkg.envTemplate).toContain("DATABASE_URL");
    });

    it("includes env vars in template", () => {
      const pkg = deploymentService.generatePackage(
        1,
        "vercel",
        makeProjectInfo({ envVars: ["API_KEY", "SECRET"] })
      );
      expect(pkg.envTemplate).toContain("API_KEY");
      expect(pkg.envTemplate).toContain("SECRET");
    });
  });

  describe("startDeployment", () => {
    it("starts a deployment with valid package", () => {
      const pkg = deploymentService.generatePackage(1, "vercel", makeProjectInfo());
      const deployment = deploymentService.startDeployment(1, "vercel", pkg.id);
      expect(deployment.id).toMatch(/^dep_/);
      expect(deployment.platform).toBe("vercel");
      expect(deployment.status).toBe("pending");
      expect(deployment.buildLogs.length).toBeGreaterThan(0);
    });

    it("throws when packageId is empty", () => {
      expect(() => deploymentService.startDeployment(1, "vercel", "")).toThrow(
        "Package ID is required"
      );
    });

    it("throws when package not found", () => {
      expect(() => deploymentService.startDeployment(1, "vercel", "nonexistent")).toThrow(
        "Package not found"
      );
    });

    it("throws when platform mismatches", () => {
      const pkg = deploymentService.generatePackage(1, "netlify", makeProjectInfo());
      expect(() => deploymentService.startDeployment(1, "vercel", pkg.id)).toThrow(
        "platform mismatch"
      );
    });
  });

  describe("getDeployment", () => {
    it("returns null for non-existent deployment", () => {
      expect(deploymentService.getDeployment("nonexistent")).toBeNull();
    });

    it("returns existing deployment", () => {
      const pkg = deploymentService.generatePackage(1, "vercel", makeProjectInfo());
      const dep = deploymentService.startDeployment(1, "vercel", pkg.id);
      expect(deploymentService.getDeployment(dep.id)).toBeTruthy();
    });
  });

  describe("getProjectDeployments", () => {
    it("returns deployments for a project", () => {
      const pkg = deploymentService.generatePackage(99, "vercel", makeProjectInfo());
      deploymentService.startDeployment(99, "vercel", pkg.id);
      const deployments = deploymentService.getProjectDeployments(99);
      expect(deployments.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("getPackage", () => {
    it("returns null for non-existent package", () => {
      expect(deploymentService.getPackage("nonexistent")).toBeNull();
    });
  });

  describe("getProjectPackages", () => {
    it("returns packages for a project", () => {
      deploymentService.generatePackage(88, "vercel", makeProjectInfo());
      const packages = deploymentService.getProjectPackages(88);
      expect(packages.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("getStats", () => {
    it("returns stats object", () => {
      const stats = deploymentService.getStats();
      expect(stats).toHaveProperty("totalDeployments");
      expect(stats).toHaveProperty("successfulDeployments");
      expect(stats).toHaveProperty("platformBreakdown");
      expect(stats).toHaveProperty("packagesGenerated");
    });
  });

  describe("destroy", () => {
    it("does not throw", () => {
      expect(() => deploymentService.destroy()).not.toThrow();
    });
  });
});
