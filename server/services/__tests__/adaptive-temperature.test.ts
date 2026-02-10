import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { adaptiveTemperatureService } from "../adaptive-temperature.service";

describe("AdaptiveTemperatureService", () => {
  beforeEach(() => {
    adaptiveTemperatureService.destroy();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(adaptiveTemperatureService).toBeDefined();
    });
  });

  describe("getRecommendedTemperature", () => {
    it("should return default temperature when no data exists", () => {
      const rec = adaptiveTemperatureService.getRecommendedTemperature("test-model", "code-generation");
      expect(rec.temperature).toBe(0.2);
      expect(rec.fallback).toBe(true);
      expect(rec.basedOnSamples).toBe(0);
      expect(rec.confidence).toBe(0);
    });

    it("should return default temperature for each task type", () => {
      const defaults: Record<string, number> = {
        "code-generation": 0.2,
        "planning": 0.5,
        "refactoring": 0.15,
        "bug-fix": 0.1,
        "documentation": 0.5,
        "design": 0.7,
        "discussion": 0.6,
        "question-answering": 0.3,
      };
      for (const [task, expected] of Object.entries(defaults)) {
        const rec = adaptiveTemperatureService.getRecommendedTemperature("model", task as any);
        expect(rec.temperature).toBe(expected);
      }
    });

    it("should return blended temperature with few samples", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.4,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      const rec = adaptiveTemperatureService.getRecommendedTemperature("m1", "code-generation");
      expect(rec.fallback).toBe(true);
      expect(rec.basedOnSamples).toBe(1);
      expect(rec.temperature).toBeGreaterThan(0);
    });

    it("should return learned temperature after enough samples", () => {
      for (let i = 0; i < 6; i++) {
        adaptiveTemperatureService.recordOutcome({
          taskType: "code-generation", model: "m2", temperature: 0.3,
          success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
        });
      }
      const rec = adaptiveTemperatureService.getRecommendedTemperature("m2", "code-generation");
      expect(rec.fallback).toBe(false);
      expect(rec.basedOnSamples).toBeGreaterThanOrEqual(5);
      expect(rec.confidence).toBeGreaterThan(0);
    });
  });

  describe("recordOutcome", () => {
    it("should create a new profile for first signal", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "planning", model: "m1", temperature: 0.5,
        success: true, syntaxErrors: 0, outputLength: 200, timestamp: Date.now(), retryCount: 0,
      });
      const stats = adaptiveTemperatureService.getStats();
      expect(stats.totalSignals).toBe(1);
      expect(stats.profileCount).toBe(1);
    });

    it("should update existing profile on subsequent signals", () => {
      for (let i = 0; i < 3; i++) {
        adaptiveTemperatureService.recordOutcome({
          taskType: "bug-fix", model: "m1", temperature: 0.1,
          success: i % 2 === 0, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
        });
      }
      const stats = adaptiveTemperatureService.getStats();
      expect(stats.totalSignals).toBe(3);
      expect(stats.profileCount).toBe(1);
    });

    it("should create separate profiles for different models", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.2,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m2", temperature: 0.3,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      const stats = adaptiveTemperatureService.getStats();
      expect(stats.profileCount).toBe(2);
      expect(stats.uniqueModels).toBe(2);
    });

    it("should create separate profiles for different task types", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.2,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.recordOutcome({
        taskType: "planning", model: "m1", temperature: 0.5,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      const stats = adaptiveTemperatureService.getStats();
      expect(stats.profileCount).toBe(2);
    });
  });

  describe("getModelStats", () => {
    it("should return null profiles when no data exists", () => {
      const stats = adaptiveTemperatureService.getModelStats("nonexistent");
      expect(stats.overallSuccessRate).toBe(0);
      for (const profile of Object.values(stats.taskProfiles)) {
        expect(profile).toBeNull();
      }
    });

    it("should return profiles for recorded tasks", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.2,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      const stats = adaptiveTemperatureService.getModelStats("m1");
      expect(stats.taskProfiles["code-generation"]).not.toBeNull();
      expect(stats.overallSuccessRate).toBeGreaterThan(0);
    });
  });

  describe("getProfiles", () => {
    it("should return empty array when no profiles exist", () => {
      const profiles = adaptiveTemperatureService.getProfiles();
      expect(profiles).toHaveLength(0);
    });

    it("should return recorded profiles", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "design", model: "m1", temperature: 0.7,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      const profiles = adaptiveTemperatureService.getProfiles();
      expect(profiles.length).toBe(1);
    });
  });

  describe("resetModel", () => {
    it("should remove all profiles for a model", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.2,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.recordOutcome({
        taskType: "planning", model: "m1", temperature: 0.5,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.resetModel("m1");
      const stats = adaptiveTemperatureService.getModelStats("m1");
      expect(stats.overallSuccessRate).toBe(0);
    });

    it("should not affect other models", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.2,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m2", temperature: 0.3,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.resetModel("m1");
      const stats = adaptiveTemperatureService.getModelStats("m2");
      expect(stats.taskProfiles["code-generation"]).not.toBeNull();
    });
  });

  describe("getStats", () => {
    it("should return zeroed stats initially", () => {
      const stats = adaptiveTemperatureService.getStats();
      expect(stats.totalSignals).toBe(0);
      expect(stats.uniqueModels).toBe(0);
      expect(stats.profileCount).toBe(0);
      expect(stats.averageConfidence).toBe(0);
    });
  });

  describe("destroy", () => {
    it("should reset all state", () => {
      adaptiveTemperatureService.recordOutcome({
        taskType: "code-generation", model: "m1", temperature: 0.2,
        success: true, syntaxErrors: 0, outputLength: 100, timestamp: Date.now(), retryCount: 0,
      });
      adaptiveTemperatureService.destroy();
      const stats = adaptiveTemperatureService.getStats();
      expect(stats.totalSignals).toBe(0);
      expect(stats.profileCount).toBe(0);
    });
  });
});
