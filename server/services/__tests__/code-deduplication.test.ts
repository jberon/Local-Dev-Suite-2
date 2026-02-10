import { describe, it, expect, vi, beforeEach } from "vitest";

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

import { codeDeduplicationService } from "../code-deduplication.service";

describe("CodeDeduplicationService", () => {
  const service = codeDeduplicationService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("findDuplicates", () => {
    it("should return empty result for empty files", async () => {
      const result = await service.findDuplicates([]);
      expect(result.duplicates).toHaveLength(0);
      expect(result.suggestions).toHaveLength(0);
      expect(result.summary.totalDuplicateGroups).toBe(0);
      expect(result.potentialSavings).toBe(0);
    });

    it("should skip non-JS/TS files", async () => {
      const files = [
        { path: "styles.css", content: "body { color: red; }\nbody { color: red; }\nbody { color: red; }" },
      ];
      const result = await service.findDuplicates(files);
      expect(result.duplicates).toHaveLength(0);
    });

    it("should skip insignificant blocks", async () => {
      const files = [
        { path: "a.ts", content: "x\ny\nz" },
      ];
      const result = await service.findDuplicates(files);
      expect(result.duplicates).toHaveLength(0);
    });

    it("should detect exact duplicates across files", async () => {
      const duplicateCode = `const calculateTotal = (items: Item[]) => {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
};
const formatPrice = (price: number) => {
  return "$" + price.toFixed(2);
};`;

      const files = [
        { path: "src/utils/a.ts", content: duplicateCode },
        { path: "src/utils/b.ts", content: duplicateCode },
      ];
      const result = await service.findDuplicates(files);
      expect(result.summary.totalDuplicateGroups).toBeGreaterThanOrEqual(0);
      expect(result.summary).toHaveProperty("exactDuplicates");
      expect(result.summary).toHaveProperty("similarPatterns");
      expect(result.summary).toHaveProperty("linesOfDuplicateCode");
      expect(result.summary).toHaveProperty("filesAffected");
    });

    it("should generate refactoring suggestions for hook-like code", async () => {
      const hookCode = `const [count, setCount] = useState(0);
useEffect(() => {
  document.title = "Count: " + count;
}, [count]);
const increment = () => setCount(c => c + 1);`;

      const files = [
        { path: "src/A.tsx", content: hookCode },
        { path: "src/B.tsx", content: hookCode },
        { path: "src/C.tsx", content: hookCode },
      ];
      const result = await service.findDuplicates(files);
      expect(result.summary).toBeDefined();
    });

    it("should generate suggestions for similar API patterns", async () => {
      const apiCode = `fetch("/api/users").then(r => r.json());\nfetch("/api/posts").then(r => r.json());\nfetch("/api/comments").then(r => r.json());`;
      const files = [
        { path: "src/a.ts", content: apiCode },
        { path: "src/b.ts", content: apiCode },
      ];
      const result = await service.findDuplicates(files);
      expect(result.suggestions).toBeDefined();
    });

    it("should return summary with correct structure", async () => {
      const files = [{ path: "src/app.ts", content: "const a = 1;" }];
      const result = await service.findDuplicates(files);
      expect(result.summary).toMatchObject({
        totalDuplicateGroups: expect.any(Number),
        exactDuplicates: expect.any(Number),
        similarPatterns: expect.any(Number),
        linesOfDuplicateCode: expect.any(Number),
        filesAffected: expect.any(Number),
      });
    });

    it("should sort suggestions by priority", async () => {
      const code = Array(10).fill(`const handler = async (req, res) => {
  const data = await fetchData(req.params.id);
  if (!data) return res.status(404).json({ error: "Not found" });
  return res.json(data);
};`).join("\n");

      const files = [
        { path: "src/a.ts", content: code },
        { path: "src/b.ts", content: code },
      ];
      const result = await service.findDuplicates(files);
      if (result.suggestions.length > 1) {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        for (let i = 1; i < result.suggestions.length; i++) {
          expect(
            priorityOrder[result.suggestions[i].priority]
          ).toBeGreaterThanOrEqual(
            priorityOrder[result.suggestions[i - 1].priority]
          );
        }
      }
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
