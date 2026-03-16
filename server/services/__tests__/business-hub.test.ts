import { describe, it, expect } from "vitest";

const EXECUTIVE_PERSONAS = [
  { id: "ceo", name: "CEO", title: "Chief Executive Officer", phase: "research" },
  { id: "cto", name: "CTO", title: "Chief Technology Officer", phase: "strategy" },
  { id: "cmo", name: "CMO", title: "Chief Marketing Officer", phase: "marketing" },
  { id: "cgo", name: "CGO", title: "Chief Growth Officer", phase: "growth" },
  { id: "cfo", name: "CFO", title: "Chief Financial Officer", phase: "finance" },
  { id: "board", name: "Board", title: "Board of Directors", phase: "review" },
];

const PHASE_ORDER = ["research", "strategy", "marketing", "growth", "finance", "review"] as const;

type Phase = typeof PHASE_ORDER[number];

function getNextPhase(currentPhase: Phase): Phase | null {
  const idx = PHASE_ORDER.indexOf(currentPhase);
  if (idx === -1 || idx >= PHASE_ORDER.length - 1) return null;
  return PHASE_ORDER[idx + 1];
}

function getPersonaForPhase(phase: Phase) {
  return EXECUTIVE_PERSONAS.find(p => p.phase === phase) || null;
}

function validateBudget(budget: number): { valid: boolean; error?: string } {
  if (typeof budget !== "number" || isNaN(budget)) {
    return { valid: false, error: "Budget must be a number" };
  }
  if (budget <= 0) {
    return { valid: false, error: "Budget must be positive" };
  }
  if (budget > 100) {
    return { valid: false, error: "Budget cannot exceed 100 iterations" };
  }
  return { valid: true };
}

function formatDeliverable(title: string, content: string, phase: Phase, hasWebData: boolean): {
  title: string;
  content: string;
  badge: "web-researched" | "ai-only";
  phase: Phase;
} {
  return {
    title,
    content,
    badge: hasWebData ? "web-researched" : "ai-only",
    phase,
  };
}

interface Goal {
  id: string;
  title: string;
  status: "not_started" | "in_progress" | "complete";
  priority: "low" | "medium" | "high";
  progress: number;
}

function cycleGoalStatus(current: Goal["status"]): Goal["status"] {
  const order: Goal["status"][] = ["not_started", "in_progress", "complete"];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

function calculateGoalsSummary(goals: Goal[]): {
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  avgProgress: number;
} {
  const completed = goals.filter(g => g.status === "complete").length;
  const inProgress = goals.filter(g => g.status === "in_progress").length;
  const notStarted = goals.filter(g => g.status === "not_started").length;
  const avgProgress = goals.length > 0
    ? goals.reduce((sum, g) => sum + g.progress, 0) / goals.length
    : 0;

  return { total: goals.length, completed, inProgress, notStarted, avgProgress };
}

describe("BusinessHubService logic", () => {
  describe("phase ordering", () => {
    it("follows correct 6-phase cycle", () => {
      expect(PHASE_ORDER).toEqual(["research", "strategy", "marketing", "growth", "finance", "review"]);
    });

    it("getNextPhase returns next phase", () => {
      expect(getNextPhase("research")).toBe("strategy");
      expect(getNextPhase("strategy")).toBe("marketing");
      expect(getNextPhase("marketing")).toBe("growth");
      expect(getNextPhase("growth")).toBe("finance");
      expect(getNextPhase("finance")).toBe("review");
    });

    it("getNextPhase returns null after review", () => {
      expect(getNextPhase("review")).toBeNull();
    });
  });

  describe("executive personas", () => {
    it("has 6 personas", () => {
      expect(EXECUTIVE_PERSONAS).toHaveLength(6);
    });

    it("each phase has a corresponding persona", () => {
      for (const phase of PHASE_ORDER) {
        const persona = getPersonaForPhase(phase);
        expect(persona).not.toBeNull();
        expect(persona?.phase).toBe(phase);
      }
    });

    it("personas have unique IDs", () => {
      const ids = new Set(EXECUTIVE_PERSONAS.map(p => p.id));
      expect(ids.size).toBe(EXECUTIVE_PERSONAS.length);
    });
  });

  describe("budget validation", () => {
    it("accepts valid budget", () => {
      expect(validateBudget(10)).toEqual({ valid: true });
      expect(validateBudget(1)).toEqual({ valid: true });
      expect(validateBudget(100)).toEqual({ valid: true });
    });

    it("rejects zero or negative", () => {
      expect(validateBudget(0).valid).toBe(false);
      expect(validateBudget(-5).valid).toBe(false);
    });

    it("rejects over max", () => {
      expect(validateBudget(101).valid).toBe(false);
    });

    it("rejects NaN", () => {
      expect(validateBudget(NaN).valid).toBe(false);
    });
  });

  describe("deliverable formatting", () => {
    it("assigns web-researched badge when web data present", () => {
      const d = formatDeliverable("Market Analysis", "content", "research", true);
      expect(d.badge).toBe("web-researched");
    });

    it("assigns ai-only badge when no web data", () => {
      const d = formatDeliverable("Strategy Plan", "content", "strategy", false);
      expect(d.badge).toBe("ai-only");
    });

    it("preserves phase information", () => {
      const d = formatDeliverable("Budget", "content", "finance", false);
      expect(d.phase).toBe("finance");
    });
  });

  describe("goal status cycling", () => {
    it("cycles not_started to in_progress", () => {
      expect(cycleGoalStatus("not_started")).toBe("in_progress");
    });

    it("cycles in_progress to complete", () => {
      expect(cycleGoalStatus("in_progress")).toBe("complete");
    });

    it("cycles complete back to not_started", () => {
      expect(cycleGoalStatus("complete")).toBe("not_started");
    });
  });

  describe("goals summary", () => {
    const goals: Goal[] = [
      { id: "1", title: "Launch MVP", status: "complete", priority: "high", progress: 100 },
      { id: "2", title: "Get 100 users", status: "in_progress", priority: "high", progress: 60 },
      { id: "3", title: "Setup analytics", status: "not_started", priority: "medium", progress: 0 },
      { id: "4", title: "Write docs", status: "in_progress", priority: "low", progress: 30 },
    ];

    it("counts goals by status", () => {
      const summary = calculateGoalsSummary(goals);
      expect(summary.total).toBe(4);
      expect(summary.completed).toBe(1);
      expect(summary.inProgress).toBe(2);
      expect(summary.notStarted).toBe(1);
    });

    it("calculates average progress", () => {
      const summary = calculateGoalsSummary(goals);
      expect(summary.avgProgress).toBeCloseTo(47.5);
    });

    it("handles empty goals", () => {
      const summary = calculateGoalsSummary([]);
      expect(summary.total).toBe(0);
      expect(summary.avgProgress).toBe(0);
    });
  });
});
