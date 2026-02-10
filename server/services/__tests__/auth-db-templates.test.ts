import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { authDbTemplatesService } from "../auth-db-templates.service";

describe("AuthDbTemplatesService", () => {
  const service = authDbTemplatesService;

  it("should return all auth templates", () => {
    const templates = service.getAuthTemplates();
    expect(templates.length).toBeGreaterThan(0);
    for (const t of templates) {
      expect(t).toHaveProperty("id");
      expect(t).toHaveProperty("name");
      expect(t).toHaveProperty("type");
      expect(t).toHaveProperty("files");
      expect(t).toHaveProperty("dependencies");
    }
  });

  it("should return a specific auth template by type", () => {
    const template = service.getAuthTemplate("email-password");
    expect(template).not.toBeNull();
    expect(template!.type).toBe("email-password");
  });

  it("should return null for unknown auth template type", () => {
    const template = service.getAuthTemplate("nonexistent" as any);
    expect(template).toBeNull();
  });

  it("should return all database templates", () => {
    const templates = service.getDatabaseTemplates();
    expect(templates.length).toBeGreaterThan(0);
    for (const t of templates) {
      expect(t).toHaveProperty("id");
      expect(t).toHaveProperty("type");
      expect(t).toHaveProperty("schemaExample");
    }
  });

  it("should return a specific database template by type", () => {
    const template = service.getDatabaseTemplate("postgres");
    expect(template).not.toBeNull();
    expect(template!.type).toBe("postgres");
  });

  it("should return null for unknown database template type", () => {
    const result = service.getDatabaseTemplate("nonexistent" as any);
    expect(result).toBeNull();
  });

  it("should detect auth intent", () => {
    expect(service.detectAuthIntent("I need authentication")).toBe(true);
    expect(service.detectAuthIntent("add login page")).toBe(true);
    expect(service.detectAuthIntent("signup flow")).toBe(true);
    expect(service.detectAuthIntent("build a calculator")).toBe(false);
  });

  it("should detect database intent", () => {
    expect(service.detectDatabaseIntent("I need a database")).toBe(true);
    expect(service.detectDatabaseIntent("add postgres support")).toBe(true);
    expect(service.detectDatabaseIntent("setup mongodb")).toBe(true);
    expect(service.detectDatabaseIntent("change the color")).toBe(false);
  });

  it("should generate auth code for valid type", () => {
    const files = service.generateAuthCode("email-password");
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(f).toHaveProperty("path");
      expect(f).toHaveProperty("content");
    }
  });

  it("should return empty array for invalid auth type", () => {
    const files = service.generateAuthCode("unknown" as any);
    expect(files).toEqual([]);
  });

  it("should generate database code for valid type", () => {
    const files = service.generateDatabaseCode("postgres");
    expect(files.length).toBeGreaterThan(0);
  });

  it("should return empty array for invalid database type", () => {
    const files = service.generateDatabaseCode("unknown" as any);
    expect(files).toEqual([]);
  });

  it("should return stats", () => {
    const stats = service.getStats();
    expect(stats).toHaveProperty("authTemplateCount");
    expect(stats).toHaveProperty("databaseTemplateCount");
    expect(stats).toHaveProperty("authLookups");
    expect(stats).toHaveProperty("dbLookups");
    expect(stats).toHaveProperty("codeGenerations");
    expect(stats.authTemplateCount).toBeGreaterThan(0);
    expect(stats.databaseTemplateCount).toBeGreaterThan(0);
  });

  it("should increment usage stats on lookups", () => {
    const before = service.getStats();
    service.getAuthTemplates();
    service.getDatabaseTemplates();
    const after = service.getStats();
    expect(after.authLookups).toBeGreaterThan(before.authLookups);
    expect(after.dbLookups).toBeGreaterThan(before.dbLookups);
  });
});
