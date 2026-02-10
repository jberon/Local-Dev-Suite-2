import { describe, it, expect, vi, beforeEach } from "vitest";

const mockInsert = vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });
const createChainable = (resolvedValue: unknown) => {
  const handler: ProxyHandler<object> = {
    get(_target, prop) {
      if (prop === "then") {
        return (resolve: (v: unknown) => void) => resolve(resolvedValue);
      }
      return (..._args: unknown[]) => new Proxy({}, handler);
    },
  };
  return new Proxy({}, handler);
};
const mockSelect = vi.fn().mockImplementation(() => createChainable([]));

vi.mock("../../db", () => ({
  db: {
    insert: (...args: unknown[]) => mockInsert(...args),
    select: (...args: unknown[]) => mockSelect(...args),
  },
}));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

const mockStreamCompletion = vi.fn();
vi.mock("../../llm-client", () => ({
  streamCompletion: (...args: unknown[]) => mockStreamCompletion(...args),
}));

import { DreamTeamService, createDreamTeamService } from "../dream-team.service";

const defaultConfig = {
  endpoint: "http://localhost:1234/v1",
  reasoningModel: "test-model",
  temperature: 0.3,
};

describe("DreamTeamService", () => {
  let service: DreamTeamService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = createDreamTeamService(defaultConfig);
  });

  describe("constructor and createDreamTeamService", () => {
    it("creates an instance", () => {
      expect(service).toBeInstanceOf(DreamTeamService);
    });
  });

  describe("getCoreTeam", () => {
    it("returns core team members", () => {
      const team = service.getCoreTeam();
      expect(team.length).toBeGreaterThan(0);
      expect(team.some((m) => m.id === "marty")).toBe(true);
      expect(team.some((m) => m.id === "martin")).toBe(true);
    });
  });

  describe("getMemberById", () => {
    it("returns member by id", () => {
      const member = service.getMemberById("marty");
      expect(member).toBeDefined();
      expect(member?.name).toContain("Cagan");
    });

    it("returns undefined for unknown id", () => {
      expect(service.getMemberById("nonexistent")).toBeUndefined();
    });
  });

  describe("getRequiredMemberById", () => {
    it("returns member for valid id", () => {
      const member = service.getRequiredMemberById("marty");
      expect(member).toBeDefined();
    });

    it("throws for unknown id", () => {
      expect(() => service.getRequiredMemberById("nonexistent")).toThrow(
        /Required team member not found/
      );
    });
  });

  describe("getMemberByRole", () => {
    it("returns member by role", () => {
      const team = service.getCoreTeam();
      if (team.length > 0) {
        const role = team[0].role;
        const found = service.getMemberByRole(role);
        expect(found).toBeDefined();
      }
    });

    it("returns undefined for unknown role", () => {
      expect(service.getMemberByRole("nonexistent-role")).toBeUndefined();
    });
  });

  describe("logActivity", () => {
    it("logs an activity and returns entry", async () => {
      const marty = service.getRequiredMemberById("marty");
      const entry = await service.logActivity("proj1", {
        member: marty,
        action: "thinking",
        content: "Analyzing the problem",
      });
      expect(entry.id).toBeDefined();
      expect(entry.projectId).toBe("proj1");
      expect(entry.teamMemberId).toBe("marty");
      expect(entry.action).toBe("thinking");
      expect(entry.content).toBe("Analyzing the problem");
      expect(entry.timestamp).toBeDefined();
    });
  });

  describe("getActivityLog", () => {
    it("returns empty array when no logs", async () => {
      const logs = await service.getActivityLog("proj1");
      expect(logs).toEqual([]);
    });
  });

  describe("generateBusinessCase", () => {
    it("returns business case on successful LLM response", async () => {
      mockStreamCompletion.mockResolvedValue(
        JSON.stringify({
          appName: "TestApp",
          tagline: "A test app",
          problemStatement: "Testing problem",
          targetAudience: "Developers",
          valueProposition: "Makes testing easy",
          industry: "Tech",
          competitors: ["Jest"],
          differentiators: ["Better DX"],
          coreFeatures: [{ name: "Test", description: "Run tests", priority: "must-have" }],
          futureFeatures: ["Auto fix"],
          techStack: ["React", "TypeScript"],
          monetization: "Freemium",
          pricingModel: "Free tier + Pro",
        })
      );

      const result = await service.generateBusinessCase("proj1", "Build a test runner");
      expect(result).toBeTruthy();
      expect(result?.appName).toBe("TestApp");
      expect(result?.projectId).toBe("proj1");
    });

    it("returns null on LLM failure", async () => {
      mockStreamCompletion.mockRejectedValue(new Error("LLM error"));
      const result = await service.generateBusinessCase("proj1", "Build something");
      expect(result).toBeNull();
    });

    it("returns null when LLM returns invalid JSON", async () => {
      mockStreamCompletion.mockResolvedValue("no json here");
      const result = await service.generateBusinessCase("proj1", "Build something");
      expect(result).toBeNull();
    });
  });

  describe("getBusinessCase", () => {
    it("returns null when no business case found", async () => {
      const result = await service.getBusinessCase("proj1");
      expect(result).toBeNull();
    });
  });

  describe("analyzeAndCreateSpecialists", () => {
    it("returns empty array when no specialists needed", async () => {
      mockStreamCompletion.mockResolvedValue(
        JSON.stringify({
          needsSpecialists: false,
          specialists: [],
          teamStrategy: "Core team is enough",
        })
      );

      const businessCase = {
        id: "bc1",
        projectId: "proj1",
        version: 1,
        appName: "TodoApp",
        problemStatement: "Simple todo",
        targetAudience: "Users",
        valueProposition: "Easy tasks",
        competitors: [],
        differentiators: [],
        coreFeatures: [],
        futureFeatures: [],
        techStack: ["React"],
        integrations: [],
        status: "draft" as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const result = await service.analyzeAndCreateSpecialists("proj1", businessCase);
      expect(result).toEqual([]);
    });

    it("returns empty array on LLM failure", async () => {
      mockStreamCompletion.mockRejectedValue(new Error("fail"));

      const businessCase = {
        id: "bc1",
        projectId: "proj1",
        version: 1,
        appName: "App",
        problemStatement: "Problem",
        targetAudience: "Users",
        valueProposition: "Value",
        competitors: [],
        differentiators: [],
        coreFeatures: [],
        futureFeatures: [],
        techStack: [],
        integrations: [],
        status: "draft" as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const result = await service.analyzeAndCreateSpecialists("proj1", businessCase);
      expect(result).toEqual([]);
    });
  });

  describe("generateReadme", () => {
    it("returns readme on success", async () => {
      mockStreamCompletion.mockResolvedValue("# TestApp\n\nA great app");

      const businessCase = {
        id: "bc1",
        projectId: "proj1",
        version: 1,
        appName: "TestApp",
        problemStatement: "Problem",
        targetAudience: "Users",
        valueProposition: "Great value",
        competitors: [],
        differentiators: [],
        coreFeatures: [{ name: "Feature", description: "Does stuff", priority: "must-have" as const }],
        futureFeatures: [],
        techStack: ["React"],
        integrations: [],
        status: "draft" as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const result = await service.generateReadme("proj1", businessCase);
      expect(result).toBeTruthy();
      expect(result?.content).toContain("TestApp");
    });

    it("returns null on LLM failure", async () => {
      mockStreamCompletion.mockRejectedValue(new Error("fail"));

      const businessCase = {
        id: "bc1",
        projectId: "proj1",
        version: 1,
        appName: "App",
        problemStatement: "Problem",
        targetAudience: "Users",
        valueProposition: "Value",
        competitors: [],
        differentiators: [],
        coreFeatures: [],
        futureFeatures: [],
        techStack: [],
        integrations: [],
        status: "draft" as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const result = await service.generateReadme("proj1", businessCase);
      expect(result).toBeNull();
    });
  });

  describe("getReadme", () => {
    it("returns null when no readme found", async () => {
      const result = await service.getReadme("proj1");
      expect(result).toBeNull();
    });
  });

  describe("getProjectSpecialists", () => {
    it("returns empty array when no specialists", async () => {
      const result = await service.getProjectSpecialists("proj1");
      expect(result).toEqual([]);
    });
  });

  describe("getFullTeam", () => {
    it("returns core and specialists", async () => {
      const result = await service.getFullTeam("proj1");
      expect(result.core.length).toBeGreaterThan(0);
      expect(result.specialists).toEqual([]);
    });
  });
});
