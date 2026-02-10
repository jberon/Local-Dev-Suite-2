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

import { initializerService } from "../initializer.service";

describe("InitializerService", () => {
  beforeEach(() => {
    initializerService.destroy();
  });

  describe("generateManifest", () => {
    it("generates a manifest with layout feature", () => {
      const manifest = initializerService.generateManifest("proj-1", "Build a page with a header");
      expect(manifest.projectId).toBe("proj-1");
      expect(manifest.features.length).toBeGreaterThan(0);
      expect(manifest.features[0].id).toBe("layout");
      expect(manifest.completionPercentage).toBe(0);
    });

    it("extracts header feature from prompt", () => {
      const manifest = initializerService.generateManifest("proj-1", "Build an app with a header and navigation");
      const headerFeature = manifest.features.find(f => f.name === "Header & Navigation");
      expect(headerFeature).toBeDefined();
      expect(headerFeature!.dependencies).toContain("layout");
    });

    it("extracts form feature from prompt", () => {
      const manifest = initializerService.generateManifest("proj-1", "Build a form with input fields and a submit button");
      const formFeature = manifest.features.find(f => f.name === "Form & Input Handling");
      expect(formFeature).toBeDefined();
    });

    it("extracts auth feature from prompt", () => {
      const manifest = initializerService.generateManifest("proj-1", "Build an app with login and signup");
      expect(manifest.features.some(f => f.name === "Authentication")).toBe(true);
    });

    it("extracts dashboard feature", () => {
      const manifest = initializerService.generateManifest("proj-1", "Build a dashboard with charts");
      expect(manifest.features.some(f => f.name === "Dashboard")).toBe(true);
    });

    it("stores manifest for retrieval", () => {
      initializerService.generateManifest("proj-1", "Build a page");
      const manifest = initializerService.getManifest("proj-1");
      expect(manifest).toBeDefined();
      expect(manifest!.projectId).toBe("proj-1");
    });
  });

  describe("getManifest", () => {
    it("returns undefined for unknown project", () => {
      expect(initializerService.getManifest("unknown")).toBeUndefined();
    });
  });

  describe("markFeaturePassed", () => {
    it("marks a feature as passed", () => {
      initializerService.generateManifest("proj-1", "Build a page");
      const result = initializerService.markFeaturePassed("proj-1", "layout");
      expect(result).toBe(true);
      const manifest = initializerService.getManifest("proj-1");
      expect(manifest!.features.find(f => f.id === "layout")!.passes).toBe(true);
      expect(manifest!.completionPercentage).toBeGreaterThan(0);
    });

    it("returns false for unknown project", () => {
      expect(initializerService.markFeaturePassed("unknown", "layout")).toBe(false);
    });

    it("returns false for unknown feature", () => {
      initializerService.generateManifest("proj-1", "Build a page");
      expect(initializerService.markFeaturePassed("proj-1", "nonexistent")).toBe(false);
    });
  });

  describe("markFeaturesByCode", () => {
    it("marks features based on code content", () => {
      initializerService.generateManifest("proj-1", "Build an app with a header");
      const manifest = initializerService.markFeaturesByCode("proj-1", "function Header() { return <header>Nav</header>; }");
      expect(manifest).toBeDefined();
    });

    it("returns undefined for unknown project", () => {
      expect(initializerService.markFeaturesByCode("unknown", "code")).toBeUndefined();
    });
  });

  describe("getNextFeatureToBuild", () => {
    it("returns layout first when nothing is built", () => {
      initializerService.generateManifest("proj-1", "Build an app with a header and sidebar");
      const next = initializerService.getNextFeatureToBuild("proj-1");
      expect(next).not.toBeNull();
      expect(next!.id).toBe("layout");
    });

    it("returns dependent features after dependencies are met", () => {
      initializerService.generateManifest("proj-1", "Build an app with a header");
      initializerService.markFeaturePassed("proj-1", "layout");
      const next = initializerService.getNextFeatureToBuild("proj-1");
      expect(next).toBeDefined();
      expect(next!.id).not.toBe("layout");
    });

    it("returns null for unknown project", () => {
      expect(initializerService.getNextFeatureToBuild("unknown")).toBeNull();
    });

    it("returns null when all features are done", () => {
      initializerService.generateManifest("proj-1", "Build a page");
      const manifest = initializerService.getManifest("proj-1")!;
      for (const f of manifest.features) {
        initializerService.markFeaturePassed("proj-1", f.id);
      }
      expect(initializerService.getNextFeatureToBuild("proj-1")).toBeNull();
    });
  });

  describe("getManifestContext", () => {
    it("returns formatted context string", () => {
      initializerService.generateManifest("proj-1", "Build a page with header");
      const ctx = initializerService.getManifestContext("proj-1");
      expect(ctx).toContain("Feature Manifest");
      expect(ctx).toContain("TODO");
    });

    it("shows DONE for passed features", () => {
      initializerService.generateManifest("proj-1", "Build a page");
      initializerService.markFeaturePassed("proj-1", "layout");
      const ctx = initializerService.getManifestContext("proj-1");
      expect(ctx).toContain("DONE");
    });

    it("returns empty string for unknown project", () => {
      expect(initializerService.getManifestContext("unknown")).toBe("");
    });
  });

  describe("destroy", () => {
    it("clears manifests", () => {
      initializerService.generateManifest("proj-1", "Build a page");
      initializerService.destroy();
      expect(initializerService.getManifest("proj-1")).toBeUndefined();
    });
  });
});
