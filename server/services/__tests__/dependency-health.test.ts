import { describe, it, expect, beforeEach, vi } from "vitest";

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

import { dependencyHealthService } from "../dependency-health.service";

describe("DependencyHealthService", () => {
  const service = dependencyHealthService;

  beforeEach(() => {
    service.clearCache();
  });

  describe("getInstance", () => {
    it("should return a valid instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("analyzePackageJson", () => {
    it("should handle invalid JSON", async () => {
      const report = await service.analyzePackageJson("not valid json");
      expect(report.healthScore).toBe(0);
      expect(report.recommendations).toContain("Invalid package.json format");
      expect(report.dependencies).toEqual([]);
    });

    it("should analyze a valid package.json", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          react: "^18.2.0",
          express: "^4.18.2",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.dependencies.length).toBe(2);
      expect(report.summary.total).toBe(2);
    });

    it("should detect vulnerabilities for lodash < 4.17.21", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          lodash: "4.17.20",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      const lodashDep = report.dependencies.find(d => d.name === "lodash");
      expect(lodashDep!.hasVulnerabilities).toBe(true);
      expect(lodashDep!.vulnerabilities.length).toBeGreaterThan(0);
      expect(lodashDep!.vulnerabilities[0].severity).toBe("high");
    });

    it("should not flag lodash >= 4.17.21 as vulnerable", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          lodash: "4.17.21",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      const lodashDep = report.dependencies.find(d => d.name === "lodash");
      expect(lodashDep!.hasVulnerabilities).toBe(false);
    });

    it("should detect critical vulnerabilities", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          minimist: "1.2.5",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      const dep = report.dependencies.find(d => d.name === "minimist");
      expect(dep!.hasVulnerabilities).toBe(true);
      const critical = dep!.vulnerabilities.find(v => v.severity === "critical");
      expect(critical).toBeDefined();
    });

    it("should detect outdated packages", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          react: "17.0.0",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      const reactDep = report.dependencies.find(d => d.name === "react");
      expect(reactDep!.isOutdated).toBe(true);
    });

    it("should handle devDependencies", async () => {
      const pkg = JSON.stringify({
        devDependencies: {
          typescript: "5.0.0",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.dependencies.length).toBe(1);
      expect(report.dependencies[0].name).toBe("typescript");
    });

    it("should calculate health score", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          react: "^18.2.0",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.healthScore).toBeGreaterThanOrEqual(0);
      expect(report.healthScore).toBeLessThanOrEqual(100);
    });

    it("should generate recommendations for critical vulns", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          minimist: "1.2.0",
          "shell-quote": "1.7.0",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.recommendations.some(r => r.includes("URGENT"))).toBe(true);
    });

    it("should generate critical actions", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          lodash: "4.17.0",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.criticalActions.length).toBeGreaterThan(0);
      expect(report.criticalActions[0]).toContain("npm install");
    });

    it("should recommend replacing moment with date-fns", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          moment: "2.29.4",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.recommendations.some(r => r.includes("moment") && r.includes("date-fns"))).toBe(true);
    });

    it("should recommend lodash-es over lodash", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          lodash: "4.17.21",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      expect(report.recommendations.some(r => r.includes("lodash-es"))).toBe(true);
    });

    it("should strip version prefixes", async () => {
      const pkg = JSON.stringify({
        dependencies: {
          react: "^18.2.0",
          express: "~4.18.2",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      const reactDep = report.dependencies.find(d => d.name === "react");
      expect(reactDep!.currentVersion).toBe("18.2.0");
    });

    it("should handle empty dependencies", async () => {
      const pkg = JSON.stringify({});
      const report = await service.analyzePackageJson(pkg);
      expect(report.dependencies).toEqual([]);
      expect(report.summary.total).toBe(0);
    });
  });

  describe("addKnownVulnerability", () => {
    it("should add and detect new vulnerabilities", async () => {
      service.addKnownVulnerability({
        package: "custom-pkg",
        affectedVersions: "<2.0.0",
        severity: "high",
        title: "Test Vulnerability",
        fixedIn: "2.0.0",
      });

      const pkg = JSON.stringify({
        dependencies: {
          "custom-pkg": "1.0.0",
        },
      });

      const report = await service.analyzePackageJson(pkg);
      const dep = report.dependencies.find(d => d.name === "custom-pkg");
      expect(dep!.hasVulnerabilities).toBe(true);
    });
  });

  describe("clearCache", () => {
    it("should not throw when clearing cache", () => {
      expect(() => service.clearCache()).not.toThrow();
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
