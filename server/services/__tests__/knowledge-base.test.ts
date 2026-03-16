import { describe, it, expect } from "vitest";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, val] of a) {
    normA += val * val;
    const bVal = b.get(term);
    if (bVal) dotProduct += val * bVal;
  }
  for (const val of b.values()) {
    normB += val * val;
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

interface Entry {
  id: string;
  content: string;
}

function buildTFIDFIndex(entries: Entry[]) {
  const vocabulary = new Set<string>();
  const docs = new Map<string, string[]>();

  for (const entry of entries) {
    const tokens = tokenize(entry.content);
    docs.set(entry.id, tokens);
    for (const t of tokens) vocabulary.add(t);
  }

  const idf = new Map<string, number>();
  const totalDocs = entries.length;
  for (const term of vocabulary) {
    let df = 0;
    for (const tokens of docs.values()) {
      if (tokens.includes(term)) df++;
    }
    idf.set(term, Math.log((totalDocs + 1) / (df + 1)) + 1);
  }

  const entryVectors = new Map<string, Map<string, number>>();
  for (const [id, tokens] of docs) {
    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    const vector = new Map<string, number>();
    for (const [term, count] of tf) {
      const idfVal = idf.get(term) || 0;
      vector.set(term, (count / tokens.length) * idfVal);
    }
    entryVectors.set(id, vector);
  }

  return { vocabulary, idf, entryVectors };
}

describe("KnowledgeBaseService logic", () => {
  describe("tokenize", () => {
    it("lowercases and splits text", () => {
      const tokens = tokenize("React State Management");
      expect(tokens).toEqual(["react", "state", "management"]);
    });

    it("removes short tokens", () => {
      const tokens = tokenize("a b cd React");
      expect(tokens).not.toContain("a");
      expect(tokens).not.toContain("b");
      expect(tokens).not.toContain("cd");
      expect(tokens).toContain("react");
    });

    it("strips special characters", () => {
      const tokens = tokenize("React.js & TypeScript! #awesome");
      expect(tokens).toContain("react");
      expect(tokens).toContain("typescript");
      expect(tokens).toContain("awesome");
    });

    it("returns empty for empty input", () => {
      expect(tokenize("")).toEqual([]);
      expect(tokenize("a b")).toEqual([]);
    });
  });

  describe("cosineSimilarity", () => {
    it("returns 1 for identical vectors", () => {
      const a = new Map([["react", 1], ["hooks", 1]]);
      const b = new Map([["react", 1], ["hooks", 1]]);
      expect(cosineSimilarity(a, b)).toBeCloseTo(1.0);
    });

    it("returns 0 for orthogonal vectors", () => {
      const a = new Map([["react", 1]]);
      const b = new Map([["python", 1]]);
      expect(cosineSimilarity(a, b)).toBe(0);
    });

    it("returns 0 for empty vectors", () => {
      const empty = new Map<string, number>();
      const a = new Map([["react", 1]]);
      expect(cosineSimilarity(empty, a)).toBe(0);
      expect(cosineSimilarity(a, empty)).toBe(0);
      expect(cosineSimilarity(empty, empty)).toBe(0);
    });

    it("returns partial similarity for overlapping vectors", () => {
      const a = new Map([["react", 1], ["hooks", 1]]);
      const b = new Map([["react", 1], ["state", 1]]);
      const sim = cosineSimilarity(a, b);
      expect(sim).toBeGreaterThan(0);
      expect(sim).toBeLessThan(1);
    });

    it("handles different magnitudes", () => {
      const a = new Map([["react", 2]]);
      const b = new Map([["react", 5]]);
      expect(cosineSimilarity(a, b)).toBeCloseTo(1.0);
    });
  });

  describe("buildTFIDFIndex", () => {
    const entries: Entry[] = [
      { id: "1", content: "React hooks tutorial for state management" },
      { id: "2", content: "Python machine learning tutorial with pandas" },
      { id: "3", content: "React state management with Redux toolkit" },
    ];

    it("builds vocabulary from all entries", () => {
      const index = buildTFIDFIndex(entries);
      expect(index.vocabulary.has("react")).toBe(true);
      expect(index.vocabulary.has("python")).toBe(true);
      expect(index.vocabulary.has("tutorial")).toBe(true);
    });

    it("creates entry vectors for each document", () => {
      const index = buildTFIDFIndex(entries);
      expect(index.entryVectors.size).toBe(3);
      expect(index.entryVectors.has("1")).toBe(true);
      expect(index.entryVectors.has("2")).toBe(true);
      expect(index.entryVectors.has("3")).toBe(true);
    });

    it("assigns higher IDF to rare terms", () => {
      const index = buildTFIDFIndex(entries);
      const tutorialIdf = index.idf.get("tutorial") || 0;
      const pythonIdf = index.idf.get("python") || 0;
      expect(pythonIdf).toBeGreaterThan(tutorialIdf);
    });

    it("produces vectors that make similar docs rank higher", () => {
      const index = buildTFIDFIndex(entries);

      const queryTokens = tokenize("React state management hooks");
      const queryTF = new Map<string, number>();
      for (const t of queryTokens) {
        queryTF.set(t, (queryTF.get(t) || 0) + 1);
      }
      const queryVector = new Map<string, number>();
      for (const [term, count] of queryTF) {
        const idfVal = index.idf.get(term) || 0;
        queryVector.set(term, (count / queryTokens.length) * idfVal);
      }

      const score1 = cosineSimilarity(queryVector, index.entryVectors.get("1")!);
      const score2 = cosineSimilarity(queryVector, index.entryVectors.get("2")!);
      const score3 = cosineSimilarity(queryVector, index.entryVectors.get("3")!);

      expect(score1).toBeGreaterThan(score2);
      expect(score3).toBeGreaterThan(score2);
    });

    it("handles single document", () => {
      const index = buildTFIDFIndex([{ id: "only", content: "Just one document" }]);
      expect(index.entryVectors.size).toBe(1);
    });

    it("handles empty entries", () => {
      const index = buildTFIDFIndex([]);
      expect(index.vocabulary.size).toBe(0);
      expect(index.entryVectors.size).toBe(0);
    });
  });
});
