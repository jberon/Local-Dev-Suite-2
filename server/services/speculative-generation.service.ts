import { BaseService } from "../lib/base-service";

interface SpeculativeConfig {
  enabled: boolean;
  candidateCount: number;
  qualityThreshold: number;
  diversityMode: "temperature" | "model" | "prompt";
  temperatureRange: [number, number];
  timeoutMs: number;
  autoSelectBest: boolean;
}

interface Candidate {
  id: string;
  generatedCode: string;
  qualityScore: number;
  tokensUsed: number;
  durationMs: number;
  temperature: number;
  selected: boolean;
}

interface GenerationSession {
  id: string;
  prompt: string;
  candidates: Candidate[];
  selectedCandidate: Candidate | null;
  totalDurationMs: number;
  diversityScore: number;
  createdAt: number;
}

class SpeculativeGenerationService extends BaseService {
  private static instance: SpeculativeGenerationService;
  private config: SpeculativeConfig = {
    enabled: false,
    candidateCount: 3,
    qualityThreshold: 50,
    diversityMode: "temperature",
    temperatureRange: [0.3, 0.9],
    timeoutMs: 120000,
    autoSelectBest: true,
  };
  private sessions: GenerationSession[] = [];

  private constructor() {
    super("SpeculativeGenerationService");
  }

  static getInstance(): SpeculativeGenerationService {
    if (!SpeculativeGenerationService.instance) {
      SpeculativeGenerationService.instance = new SpeculativeGenerationService();
    }
    return SpeculativeGenerationService.instance;
  }

  destroy(): void {
    this.log("Shutting down SpeculativeGenerationService");
    this.sessions = [];
  }

  configure(partial: Partial<SpeculativeConfig>): void {
    this.config = { ...this.config, ...partial };
    this.config.candidateCount = Math.max(2, Math.min(5, this.config.candidateCount));
    this.config.qualityThreshold = Math.max(0, Math.min(100, this.config.qualityThreshold));
  }

  getConfig(): SpeculativeConfig {
    return { ...this.config };
  }

  private generateId(): string {
    return `sg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private scoreCode(code: string): number {
    if (!code || code.trim().length === 0) return 0;
    let score = 20;
    if (code.length > 10) score += 10;
    if (code.includes("function") || code.includes("const") || code.includes("class")) score += 15;
    if (code.includes("export")) score += 10;
    if (code.includes("\n")) score += 5;
    const lines = code.split("\n").length;
    score += Math.min(lines * 2, 20);
    return Math.min(score, 100);
  }

  private computeDiversityScore(candidates: Candidate[]): number {
    if (candidates.length <= 1) return 0;
    const codes = candidates.map((c) => c.generatedCode);
    let totalDiff = 0;
    let pairs = 0;
    for (let i = 0; i < codes.length; i++) {
      for (let j = i + 1; j < codes.length; j++) {
        const maxLen = Math.max(codes[i].length, codes[j].length);
        if (maxLen === 0) continue;
        let same = 0;
        const minLen = Math.min(codes[i].length, codes[j].length);
        for (let k = 0; k < minLen; k++) {
          if (codes[i][k] === codes[j][k]) same++;
        }
        totalDiff += 1 - same / maxLen;
        pairs++;
      }
    }
    return pairs > 0 ? totalDiff / pairs : 0;
  }

  async generate(prompt: string, context?: string): Promise<GenerationSession> {
    const start = Date.now();
    const sessionId = this.generateId();
    const [minTemp, maxTemp] = this.config.temperatureRange;
    const count = this.config.candidateCount;

    const candidates: Candidate[] = [];

    for (let i = 0; i < count; i++) {
      const temperature = count > 1 ? minTemp + (maxTemp - minTemp) * (i / (count - 1)) : minTemp;
      const candidateStart = Date.now();
      let generatedCode = "";
      let tokensUsed = 0;

      try {
        const body: any = {
          messages: [
            { role: "system", content: "You are a code generator." },
          ],
          temperature,
        };
        if (context) {
          body.messages.push({ role: "user", content: `Context:\n${context}\n\n${prompt}` });
        } else {
          body.messages.push({ role: "user", content: prompt });
        }

        const response = await fetch("http://localhost:1234/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (response.ok) {
          const data = await response.json();
          generatedCode = data.choices?.[0]?.message?.content || "";
          tokensUsed = data.usage?.total_tokens || 0;
        }
      } catch {
        generatedCode = "";
      }

      candidates.push({
        id: this.generateId(),
        generatedCode,
        qualityScore: this.scoreCode(generatedCode),
        tokensUsed,
        durationMs: Date.now() - candidateStart,
        temperature,
        selected: false,
      });
    }

    const diversityScore = this.computeDiversityScore(candidates);

    let selectedCandidate: Candidate | null = null;
    if (this.config.autoSelectBest && candidates.length > 0) {
      const sorted = [...candidates].sort((a, b) => b.qualityScore - a.qualityScore);
      if (sorted[0].qualityScore >= this.config.qualityThreshold) {
        sorted[0].selected = true;
        selectedCandidate = sorted[0];
      }
    }

    const session: GenerationSession = {
      id: sessionId,
      prompt,
      candidates,
      selectedCandidate,
      totalDurationMs: Date.now() - start,
      diversityScore,
      createdAt: Date.now(),
    };

    this.sessions.push(session);
    if (this.sessions.length > 50) {
      this.sessions = this.sessions.slice(-50);
    }

    return session;
  }

  selectCandidate(sessionId: string, candidateId: string): Candidate | null {
    const session = this.sessions.find((s) => s.id === sessionId);
    if (!session) return null;
    const candidate = session.candidates.find((c) => c.id === candidateId);
    if (!candidate) return null;
    session.candidates.forEach((c) => (c.selected = false));
    candidate.selected = true;
    session.selectedCandidate = candidate;
    return candidate;
  }

  getSession(sessionId: string): GenerationSession | null {
    return this.sessions.find((s) => s.id === sessionId) || null;
  }

  getRecentSessions(limit: number = 10): GenerationSession[] {
    return this.sessions.slice(-limit);
  }

  getStats(): { totalSessions: number; avgCandidateCount: number; avgQualityImprovement: number } {
    const totalSessions = this.sessions.length;
    const avgCandidateCount =
      totalSessions > 0
        ? this.sessions.reduce((s, sess) => s + sess.candidates.length, 0) / totalSessions
        : 0;
    return { totalSessions, avgCandidateCount, avgQualityImprovement: 0 };
  }
}

export const speculativeGenerationService = SpeculativeGenerationService.getInstance();
