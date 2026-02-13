import { describe, it, expect, vi, beforeEach } from "vitest";

const mockReturning = vi.fn();
const mockWhere = vi.fn();
const mockSet = vi.fn();
const mockValues = vi.fn();
const mockFrom = vi.fn();
const mockOrderBy = vi.fn();
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

const mockDb = {
  select: mockSelect,
  insert: mockInsert,
  update: mockUpdate,
  delete: mockDelete,
};

function setupChain() {
  mockSelect.mockReturnValue({ from: mockFrom });
  mockFrom.mockReturnValue({ where: mockWhere, orderBy: mockOrderBy });
  mockWhere.mockReturnValue({ orderBy: mockOrderBy });
  mockOrderBy.mockResolvedValue([]);
  mockInsert.mockReturnValue({ values: mockValues });
  mockValues.mockReturnValue({ returning: mockReturning });
  mockReturning.mockResolvedValue([]);
  mockUpdate.mockReturnValue({ set: mockSet });
  mockSet.mockReturnValue({ where: mockWhere });
  mockWhere.mockReturnValue({ returning: mockReturning });
  mockDelete.mockReturnValue({ where: mockWhere });
}

vi.mock("../db", () => ({ db: mockDb }));
vi.mock("../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

let DatabaseStorage: any;

beforeEach(async () => {
  vi.clearAllMocks();
  setupChain();
  const mod = await import("../storage");
  DatabaseStorage = mod.DatabaseStorage;
});

describe("DatabaseStorage - Prompt Templates", () => {
  describe("getPromptTemplates", () => {
    it("returns all templates when no category specified", async () => {
      const rows = [
        {
          id: "t1", name: "Dashboard", description: "A dashboard", category: "dashboard",
          prompt: "Build a dashboard", tags: ["react"], difficulty: "beginner",
          designHints: { palette: "blue" }, icon: "layout", usageCount: 5, createdAt: 1000,
        },
      ];
      mockFrom.mockReturnValue({ where: mockWhere });
      mockSelect.mockReturnValue({ from: mockFrom });
      mockFrom.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getPromptTemplates();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("t1");
      expect(result[0].tags).toEqual(["react"]);
      expect(result[0].usageCount).toBe(5);
    });

    it("filters by category when specified", async () => {
      const rows = [
        {
          id: "t2", name: "Shop", description: "An ecommerce app", category: "ecommerce",
          prompt: "Build a shop", tags: [], difficulty: "intermediate",
          designHints: null, icon: "shopping-cart", usageCount: null, createdAt: 2000,
        },
      ];
      mockWhere.mockResolvedValue(rows);
      mockFrom.mockReturnValue({ where: mockWhere });

      const storage = new DatabaseStorage();
      const result = await storage.getPromptTemplates("ecommerce");

      expect(result).toHaveLength(1);
      expect(result[0].category).toBe("ecommerce");
      expect(result[0].usageCount).toBe(0);
    });

    it("returns empty array when no templates exist", async () => {
      mockFrom.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getPromptTemplates();

      expect(result).toEqual([]);
    });

    it("handles null tags gracefully", async () => {
      const rows = [
        {
          id: "t3", name: "Test", description: "test", category: "utility",
          prompt: "test", tags: null, difficulty: "beginner",
          designHints: null, icon: "wrench", usageCount: null, createdAt: 3000,
        },
      ];
      mockFrom.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getPromptTemplates();

      expect(result[0].tags).toEqual([]);
    });
  });

  describe("getPromptTemplate", () => {
    it("returns a template by id", async () => {
      const row = {
        id: "t1", name: "Dashboard", description: "A dashboard", category: "dashboard",
        prompt: "Build a dashboard", tags: ["react"], difficulty: "beginner",
        designHints: { palette: "blue" }, icon: "layout", usageCount: 10, createdAt: 1000,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getPromptTemplate("t1");

      expect(result).toBeDefined();
      expect(result!.id).toBe("t1");
      expect(result!.name).toBe("Dashboard");
    });

    it("returns undefined when template not found", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getPromptTemplate("nonexistent");

      expect(result).toBeUndefined();
    });
  });

  describe("incrementTemplateUsage", () => {
    it("increments usage count", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      await storage.incrementTemplateUsage("t1");

      expect(mockUpdate).toHaveBeenCalled();
      expect(mockSet).toHaveBeenCalled();
      expect(mockWhere).toHaveBeenCalled();
    });
  });
});

describe("DatabaseStorage - Design Presets", () => {
  describe("getDesignPresets", () => {
    it("returns all presets when no category specified", async () => {
      const rows = [
        {
          id: "d1", name: "Minimal Light", description: "Clean minimal", category: "minimal",
          palette: { primary: "#000", secondary: "#333", accent: "#666", background: "#fff", foreground: "#000" },
          fontPairing: { heading: "Inter", body: "Inter" }, style: "clean",
          borderRadius: "md", preview: null, createdAt: 1000,
        },
      ];
      mockFrom.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getDesignPresets();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("d1");
      expect(result[0].borderRadius).toBe("md");
      expect(result[0].preview).toBeUndefined();
    });

    it("filters by category when specified", async () => {
      const rows = [
        {
          id: "d2", name: "Bold Theme", description: "Bold colors", category: "bold",
          palette: { primary: "#f00", secondary: "#0f0", accent: "#00f", background: "#000", foreground: "#fff" },
          fontPairing: { heading: "Montserrat", body: "Open Sans" }, style: "dramatic",
          borderRadius: "lg", preview: "https://preview.url", createdAt: 2000,
        },
      ];
      mockWhere.mockResolvedValue(rows);
      mockFrom.mockReturnValue({ where: mockWhere });

      const storage = new DatabaseStorage();
      const result = await storage.getDesignPresets("bold");

      expect(result).toHaveLength(1);
      expect(result[0].category).toBe("bold");
      expect(result[0].preview).toBe("https://preview.url");
    });

    it("returns empty array when no presets exist", async () => {
      mockFrom.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getDesignPresets();

      expect(result).toEqual([]);
    });

    it("handles null borderRadius with default", async () => {
      const rows = [
        {
          id: "d3", name: "Test", description: "test", category: "modern",
          palette: { primary: "#000", secondary: "#111", accent: "#222", background: "#fff", foreground: "#000" },
          fontPairing: { heading: "Arial", body: "Arial" }, style: "flat",
          borderRadius: null, preview: null, createdAt: 3000,
        },
      ];
      mockFrom.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getDesignPresets();

      expect(result[0].borderRadius).toBe("md");
    });
  });

  describe("getDesignPreset", () => {
    it("returns a preset by id", async () => {
      const row = {
        id: "d1", name: "Minimal", description: "clean", category: "minimal",
        palette: { primary: "#000", secondary: "#333", accent: "#666", background: "#fff", foreground: "#000" },
        fontPairing: { heading: "Inter", body: "Inter" }, style: "clean",
        borderRadius: "sm", preview: "preview.png", createdAt: 1000,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getDesignPreset("d1");

      expect(result).toBeDefined();
      expect(result!.id).toBe("d1");
      expect(result!.style).toBe("clean");
    });

    it("returns undefined when preset not found", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getDesignPreset("nonexistent");

      expect(result).toBeUndefined();
    });
  });
});

describe("DatabaseStorage - Component Entries", () => {
  describe("getComponentEntries", () => {
    it("returns all components when no category specified", async () => {
      const rows = [
        {
          id: "c1", name: "Nav Bar", description: "A nav bar", category: "navigation",
          tags: ["responsive"], codeSnippet: "<nav>...</nav>", promptFragment: "Add a nav bar",
          difficulty: "beginner", preview: null, usageCount: 3, createdAt: 1000,
        },
      ];
      mockFrom.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getComponentEntries();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("c1");
      expect(result[0].codeSnippet).toBe("<nav>...</nav>");
    });

    it("filters by category when specified", async () => {
      const rows = [
        {
          id: "c2", name: "Hero Section", description: "A hero", category: "hero",
          tags: ["landing"], codeSnippet: "<section>...</section>", promptFragment: "Add a hero",
          difficulty: "intermediate", preview: "hero.png", usageCount: 10, createdAt: 2000,
        },
      ];
      mockWhere.mockResolvedValue(rows);
      mockFrom.mockReturnValue({ where: mockWhere });

      const storage = new DatabaseStorage();
      const result = await storage.getComponentEntries("hero");

      expect(result).toHaveLength(1);
      expect(result[0].category).toBe("hero");
    });

    it("returns empty array when no components exist", async () => {
      mockFrom.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getComponentEntries();

      expect(result).toEqual([]);
    });

    it("handles null tags and usageCount gracefully", async () => {
      const rows = [
        {
          id: "c3", name: "Footer", description: "A footer", category: "footer",
          tags: null, codeSnippet: "<footer/>", promptFragment: "Add footer",
          difficulty: "beginner", preview: null, usageCount: null, createdAt: 3000,
        },
      ];
      mockFrom.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getComponentEntries();

      expect(result[0].tags).toEqual([]);
      expect(result[0].usageCount).toBe(0);
      expect(result[0].preview).toBeUndefined();
    });
  });

  describe("getComponentEntry", () => {
    it("returns a component by id", async () => {
      const row = {
        id: "c1", name: "Nav Bar", description: "A nav bar", category: "navigation",
        tags: ["responsive"], codeSnippet: "<nav/>", promptFragment: "Add nav",
        difficulty: "beginner", preview: null, usageCount: 5, createdAt: 1000,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getComponentEntry("c1");

      expect(result).toBeDefined();
      expect(result!.name).toBe("Nav Bar");
    });

    it("returns undefined when component not found", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getComponentEntry("nonexistent");

      expect(result).toBeUndefined();
    });
  });

  describe("incrementComponentUsage", () => {
    it("increments usage count", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      await storage.incrementComponentUsage("c1");

      expect(mockUpdate).toHaveBeenCalled();
      expect(mockSet).toHaveBeenCalled();
      expect(mockWhere).toHaveBeenCalled();
    });
  });
});

describe("DatabaseStorage - Share Tokens", () => {
  describe("createShareToken", () => {
    it("creates a share token without expiration", async () => {
      const row = {
        id: "st1", projectId: "proj-1", token: "abc123hex",
        accessLevel: "read", expiresAt: null, createdAt: 1000, revokedAt: null,
      };
      mockReturning.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.createShareToken("proj-1");

      expect(result.id).toBe("st1");
      expect(result.projectId).toBe("proj-1");
      expect(result.accessLevel).toBe("read");
      expect(result.expiresAt).toBeNull();
      expect(result.revokedAt).toBeNull();
      expect(mockInsert).toHaveBeenCalled();
    });

    it("creates a share token with expiration", async () => {
      const now = Date.now();
      const expiresAt = now + 3600000;
      const row = {
        id: "st2", projectId: "proj-1", token: "def456hex",
        accessLevel: "read", expiresAt, createdAt: now, revokedAt: null,
      };
      mockReturning.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.createShareToken("proj-1", 3600000);

      expect(result.expiresAt).toBe(expiresAt);
    });
  });

  describe("getShareTokenByToken", () => {
    it("returns token when found and not revoked", async () => {
      const row = {
        id: "st1", projectId: "proj-1", token: "abc123hex",
        accessLevel: "read", expiresAt: null, createdAt: 1000, revokedAt: null,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getShareTokenByToken("abc123hex");

      expect(result).toBeDefined();
      expect(result!.token).toBe("abc123hex");
    });

    it("returns undefined when token not found", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getShareTokenByToken("nonexistent");

      expect(result).toBeUndefined();
    });

    it("returns undefined when token is expired", async () => {
      const row = {
        id: "st1", projectId: "proj-1", token: "expired-token",
        accessLevel: "read", expiresAt: 1000, createdAt: 500, revokedAt: null,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getShareTokenByToken("expired-token");

      expect(result).toBeUndefined();
    });

    it("returns token when not yet expired", async () => {
      const futureExpiry = Date.now() + 999999999;
      const row = {
        id: "st1", projectId: "proj-1", token: "valid-token",
        accessLevel: "read", expiresAt: futureExpiry, createdAt: 1000, revokedAt: null,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getShareTokenByToken("valid-token");

      expect(result).toBeDefined();
      expect(result!.token).toBe("valid-token");
    });
  });

  describe("getShareTokensForProject", () => {
    it("returns all non-revoked tokens for a project", async () => {
      const rows = [
        {
          id: "st1", projectId: "proj-1", token: "tok1",
          accessLevel: "read", expiresAt: null, createdAt: 1000, revokedAt: null,
        },
        {
          id: "st2", projectId: "proj-1", token: "tok2",
          accessLevel: "read", expiresAt: null, createdAt: 2000, revokedAt: null,
        },
      ];
      mockWhere.mockResolvedValue(rows);

      const storage = new DatabaseStorage();
      const result = await storage.getShareTokensForProject("proj-1");

      expect(result).toHaveLength(2);
      expect(result[0].projectId).toBe("proj-1");
      expect(result[1].projectId).toBe("proj-1");
    });

    it("returns empty array when no tokens exist", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getShareTokensForProject("proj-1");

      expect(result).toEqual([]);
    });
  });

  describe("revokeShareToken", () => {
    it("returns true when token is revoked successfully", async () => {
      const row = {
        id: "st1", projectId: "proj-1", token: "tok1",
        accessLevel: "read", expiresAt: null, createdAt: 1000, revokedAt: Date.now(),
      };
      mockReturning.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.revokeShareToken("st1");

      expect(result).toBe(true);
      expect(mockUpdate).toHaveBeenCalled();
      expect(mockSet).toHaveBeenCalled();
    });

    it("returns false when token not found", async () => {
      mockReturning.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.revokeShareToken("nonexistent");

      expect(result).toBe(false);
    });
  });
});

describe("DatabaseStorage - Fork Project", () => {
  describe("forkProject", () => {
    it("forks a project successfully", async () => {
      const sourceRow = {
        id: "src-1", name: "Original", description: "Original project",
        messages: [{ id: "m1", role: "user", content: "hello", timestamp: 1000 }],
        generatedCode: "code", generatedFiles: [], dataModel: null,
        lastPrompt: null, validation: null, plan: null,
        createdAt: 1000, updatedAt: 2000,
      };
      const forkedRow = {
        id: "fork-1", name: "Forked Project", description: "Original project",
        messages: sourceRow.messages, generatedCode: "code", generatedFiles: [],
        dataModel: null, lastPrompt: null, validation: null, plan: null,
        createdAt: 3000, updatedAt: 3000,
      };

      mockWhere.mockResolvedValueOnce([sourceRow]);
      mockReturning.mockResolvedValue([forkedRow]);

      const storage = new DatabaseStorage();
      const result = await storage.forkProject("src-1", "Forked Project");

      expect(result).toBeDefined();
      expect(result!.name).toBe("Forked Project");
      expect(mockInsert).toHaveBeenCalled();
    });

    it("returns undefined when source project not found", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.forkProject("nonexistent", "Fork");

      expect(result).toBeUndefined();
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });
});

describe("DatabaseStorage - Import Jobs", () => {
  describe("createImportJob", () => {
    it("creates an import job with pending status", async () => {
      const row = {
        id: "job-1", sourceUrl: "https://example.com",
        status: "pending", extractedData: null, generatedPrompt: null,
        errorMessage: null, createdAt: 1000, completedAt: null,
      };
      mockReturning.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.createImportJob("https://example.com");

      expect(result.id).toBe("job-1");
      expect(result.sourceUrl).toBe("https://example.com");
      expect(result.status).toBe("pending");
      expect(result.extractedData).toBeNull();
      expect(result.generatedPrompt).toBeNull();
      expect(result.errorMessage).toBeNull();
      expect(result.completedAt).toBeNull();
      expect(mockInsert).toHaveBeenCalled();
    });
  });

  describe("getImportJob", () => {
    it("returns an import job by id", async () => {
      const row = {
        id: "job-1", sourceUrl: "https://example.com",
        status: "completed", extractedData: { title: "Test" },
        generatedPrompt: "Build a test app", errorMessage: null,
        createdAt: 1000, completedAt: 2000,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getImportJob("job-1");

      expect(result).toBeDefined();
      expect(result!.status).toBe("completed");
      expect(result!.extractedData).toEqual({ title: "Test" });
      expect(result!.generatedPrompt).toBe("Build a test app");
      expect(result!.completedAt).toBe(2000);
    });

    it("returns undefined when job not found", async () => {
      mockWhere.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.getImportJob("nonexistent");

      expect(result).toBeUndefined();
    });

    it("handles null fields gracefully", async () => {
      const row = {
        id: "job-2", sourceUrl: "https://test.com",
        status: "pending", extractedData: null, generatedPrompt: null,
        errorMessage: null, createdAt: 1000, completedAt: null,
      };
      mockWhere.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.getImportJob("job-2");

      expect(result!.extractedData).toBeNull();
      expect(result!.generatedPrompt).toBeNull();
      expect(result!.errorMessage).toBeNull();
      expect(result!.completedAt).toBeNull();
    });
  });

  describe("updateImportJob", () => {
    it("updates an import job", async () => {
      const row = {
        id: "job-1", sourceUrl: "https://example.com",
        status: "completed", extractedData: { title: "Updated" },
        generatedPrompt: "Updated prompt", errorMessage: null,
        createdAt: 1000, completedAt: 2000,
      };
      mockReturning.mockResolvedValue([row]);

      const storage = new DatabaseStorage();
      const result = await storage.updateImportJob("job-1", {
        status: "completed",
        extractedData: { title: "Updated" },
        completedAt: 2000,
      });

      expect(result).toBeDefined();
      expect(result!.status).toBe("completed");
      expect(mockUpdate).toHaveBeenCalled();
    });

    it("returns undefined when job not found", async () => {
      mockReturning.mockResolvedValue([]);

      const storage = new DatabaseStorage();
      const result = await storage.updateImportJob("nonexistent", { status: "failed" });

      expect(result).toBeUndefined();
    });
  });
});
