import { BaseService } from "../../lib/base-service";
import { lazyService } from "../../lib/lazy-service";
import { storage } from "../../storage";
import { getActiveLLMClient, LLM_DEFAULTS } from "../../llm-client";
import { searchWeb, formatSearchResultsForContext } from "../web-search.service";
import { getPhaseExecutives, getExecutivePersona, getAllExecutives, type ExecutivePersona } from "./executive-personas";
import type { BusinessHub, HubActivity, HubDeliverable, ExecutiveId, BusinessHubPhase, Strategy } from "@shared/schema";
import { logger } from "../../lib/logger";

interface HubSession {
  hubId: string;
  projectId: string;
  abortController: AbortController;
  sseWriters: Set<SSEWriter>;
  phase: BusinessHubPhase;
}

interface SSEWriter {
  write(event: string, data: unknown): void;
}

const PHASE_ORDER: BusinessHubPhase[] = ["research", "strategy", "marketing", "growth", "finance", "review"];

const PACE_DELAYS: Record<string, number> = {
  careful: 5000,
  balanced: 2000,
  fast: 500,
};

class BusinessHubService extends BaseService {
  private static instance: BusinessHubService | undefined;
  private sessions = new Map<string, HubSession>();
  private serperApiKey: string = "";

  private constructor() {
    super("BusinessHubService");
  }

  static getInstance(): BusinessHubService {
    if (!BusinessHubService.instance) {
      BusinessHubService.instance = new BusinessHubService();
    }
    return BusinessHubService.instance;
  }

  destroy(): void {
    for (const session of this.sessions.values()) {
      session.abortController.abort();
    }
    this.sessions.clear();
  }

  protected async doInitialize(): Promise<void> {}
  protected async doShutdown(): Promise<void> {
    this.destroy();
  }

  setSerperApiKey(key: string): void {
    this.serperApiKey = key;
  }

  getSession(projectId: string): HubSession | undefined {
    return this.sessions.get(projectId);
  }

  addSSEWriter(projectId: string, writer: SSEWriter): void {
    const session = this.sessions.get(projectId);
    if (session) {
      session.sseWriters.add(writer);
    }
  }

  removeSSEWriter(projectId: string, writer: SSEWriter): void {
    const session = this.sessions.get(projectId);
    if (session) {
      session.sseWriters.delete(writer);
    }
  }

  private broadcast(session: HubSession, event: string, data: unknown): void {
    for (const writer of session.sseWriters) {
      try {
        writer.write(event, data);
      } catch {
        session.sseWriters.delete(writer);
      }
    }
  }

  async startSession(projectId: string, budget: number, config?: Record<string, unknown>): Promise<BusinessHub> {
    if (this.sessions.has(projectId)) {
      throw new Error("Business hub session already running for this project");
    }

    let hub = await storage.getBusinessHub(projectId);
    if (!hub) {
      hub = await storage.createBusinessHub({
        projectId,
        budget,
        budgetSpent: 0,
        status: "running",
        strategy: {},
        config: config || {},
        iteration: 0,
      });
    } else {
      hub = await storage.updateBusinessHub(hub.id, {
        status: "running",
        budget,
        config: config || hub.config,
      }) || hub;
    }

    const abortController = new AbortController();
    const session: HubSession = {
      hubId: hub.id,
      projectId,
      abortController,
      sseWriters: new Set(),
      phase: "research",
    };

    this.sessions.set(projectId, session);

    this.runLoop(session).catch(err => {
      if (!abortController.signal.aborted) {
        logger.error("Business hub loop error", { projectId, error: String(err) });
      }
    });

    return hub;
  }

  async stopSession(projectId: string): Promise<void> {
    const session = this.sessions.get(projectId);
    if (!session) return;

    session.abortController.abort();
    this.sessions.delete(projectId);

    const hub = await storage.getBusinessHub(projectId);
    if (hub) {
      await storage.updateBusinessHub(hub.id, { status: "paused" });
    }

    this.broadcast(session, "stopped", { projectId });
  }

  private async runLoop(session: HubSession): Promise<void> {
    const signal = session.abortController.signal;
    const hub = await storage.getBusinessHub(session.projectId);
    if (!hub) return;

    const project = await storage.getProject(session.projectId);
    if (!project) return;

    const config = (hub.config || {}) as Record<string, unknown>;
    const pace = (config.pace as string) || "balanced";
    const maxIterations = (config.maxIterations as number) || 10;

    let iteration = hub.iteration || 0;

    while (!signal.aborted && iteration < maxIterations) {
      if (hub.budgetSpent >= hub.budget) {
        logger.info("Business hub budget exhausted", { projectId: session.projectId, spent: hub.budgetSpent, budget: hub.budget });
        break;
      }

      iteration++;
      this.broadcast(session, "iteration_start", { iteration });

      await storage.updateBusinessHub(hub.id, { iteration, status: "running" });

      for (const phase of PHASE_ORDER) {
        if (signal.aborted) break;
        if (hub.budgetSpent >= hub.budget) break;

        session.phase = phase;
        this.broadcast(session, "phase_change", { phase, iteration });

        try {
          await this.runPhase(session, hub, project, phase, iteration);
        } catch (err) {
          if (signal.aborted) break;
          logger.error("Business hub phase error", { phase, projectId: session.projectId, error: String(err) });
          this.broadcast(session, "phase_error", { phase, error: String(err) });
        }

        const delay = PACE_DELAYS[pace] || 2000;
        await this.sleep(delay, signal);
      }

      this.broadcast(session, "iteration_complete", { iteration });
    }

    const budgetExhausted = hub.budgetSpent >= hub.budget;

    if (!signal.aborted) {
      if (budgetExhausted) {
        await storage.updateBusinessHub(hub.id, { status: "paused", iteration });
        this.broadcast(session, "budget_exhausted", { spent: hub.budgetSpent, budget: hub.budget, totalIterations: iteration });
      } else {
        await storage.updateBusinessHub(hub.id, { status: "idle", iteration });
        this.broadcast(session, "complete", { totalIterations: iteration });
      }
      this.sessions.delete(session.projectId);
    }
  }

  private async runPhase(
    session: HubSession,
    hub: BusinessHub,
    project: { name: string; description?: string; generatedCode?: string | null },
    phase: BusinessHubPhase,
    iteration: number
  ): Promise<void> {
    const executiveIds = getPhaseExecutives(phase);
    const strategy = (hub.strategy || {}) as Strategy;
    const budget = hub.budget;
    let budgetSpent = hub.budgetSpent;
    let budgetRemaining = budget - budgetSpent;

    const recentActivities = await storage.getHubActivities(hub.id, 10);
    const existingDeliverables = await storage.getHubDeliverables(hub.id);

    const activityContext = recentActivities.length > 0
      ? `\nRecent team activities:\n${recentActivities.map(a => `- [${a.executiveId}] ${a.action}`).join("\n")}`
      : "";

    const deliverableContext = existingDeliverables.length > 0
      ? `\nExisting deliverables:\n${existingDeliverables.map(d => `- [${d.type}] ${d.title} (${d.status})`).join("\n")}`
      : "";

    const strategyContext = strategy.businessModel
      ? `\nCurrent strategy:\n- Business Model: ${strategy.businessModel}\n- Target Audience: ${strategy.targetAudience || "TBD"}\n- Value Prop: ${strategy.valueProposition || "TBD"}\n- Channels: ${(strategy.keyChannels || []).join(", ") || "TBD"}\n- Pricing: ${strategy.pricingApproach || "TBD"}`
      : "";

    let webContext = "";
    if (phase === "research" && this.serperApiKey) {
      try {
        const queries = this.getResearchQueries(project, phase);
        const results = await Promise.all(
          queries.map(q => searchWeb(q, this.serperApiKey))
        );
        const validResults = results.filter(r => r.success).flatMap(r => r.results);
        if (validResults.length > 0) {
          webContext = `\n\nMarket Research (from web):\n${validResults.map(r => `- ${r.title}: ${r.snippet} (${r.url})`).join("\n")}`;
        }
      } catch (err) {
        logger.warn("Web search failed during business hub research", { error: String(err) });
      }
    }

    for (const execId of executiveIds) {
      if (session.abortController.signal.aborted) break;

      const persona = getExecutivePersona(execId);
      this.broadcast(session, "executive_working", {
        executiveId: execId,
        name: persona.name,
        title: persona.title,
        phase,
      });

      const prompt = this.buildPhasePrompt(
        persona, phase, project, strategy, budget, budgetSpent, budgetRemaining,
        activityContext, deliverableContext, strategyContext, webContext, iteration
      );

      const response = await this.callLLM(prompt, persona.systemPrompt, session.abortController.signal);
      const parsed = this.parseJSON(response);

      if (parsed) {
        if (parsed.action) {
          await storage.createHubActivity({
            hubId: hub.id,
            executiveId: execId,
            phase,
            action: parsed.action || `${persona.title} completed ${phase} analysis`,
            result: parsed,
            budgetAllocated: parsed.budgetAllocated || 0,
            budgetSpent: parsed.budgetSpent || 0,
            category: parsed.category || null,
          });
        }

        if (parsed.deliverable) {
          const deliverable = await storage.createHubDeliverable({
            hubId: hub.id,
            type: parsed.deliverable.type || "competitor-analysis",
            title: parsed.deliverable.title || `${phase} deliverable`,
            content: parsed.deliverable.content || response,
            executiveId: execId,
            status: "draft",
          });
          this.broadcast(session, "deliverable_created", {
            id: deliverable.id,
            type: deliverable.type,
            title: deliverable.title,
            executiveId: execId,
          });
        }

        if (parsed.strategyUpdate && phase === "strategy") {
          const updatedStrategy = {
            ...strategy,
            ...parsed.strategyUpdate,
            iteration,
          };
          await storage.updateBusinessHub(hub.id, { strategy: updatedStrategy as any });
          hub.strategy = updatedStrategy as any;
        }

        if (parsed.budgetSpent && parsed.budgetSpent > 0) {
          const cappedSpend = Math.min(parsed.budgetSpent, budgetRemaining);
          if (cappedSpend <= 0) continue;
          budgetSpent += cappedSpend;
          budgetRemaining = budget - budgetSpent;
          await storage.updateBusinessHub(hub.id, { budgetSpent });
          hub.budgetSpent = budgetSpent;
          this.broadcast(session, "budget_update", {
            spent: budgetSpent,
            remaining: budgetRemaining,
            total: budget,
          });
        }

        this.broadcast(session, "executive_complete", {
          executiveId: execId,
          phase,
          action: parsed.action || "Analysis complete",
          summary: parsed.summary || "",
        });
      }
    }
  }

  private getResearchQueries(
    project: { name: string; description?: string },
    _phase: string
  ): string[] {
    const appDesc = project.description || project.name;
    return [
      `${appDesc} app market size competitors 2025`,
      `marketing strategy small budget indie app ${appDesc}`,
      `app monetization pricing strategy ${appDesc} category`,
    ];
  }

  private buildPhasePrompt(
    persona: ExecutivePersona,
    phase: BusinessHubPhase,
    project: { name: string; description?: string },
    strategy: Strategy,
    budget: number,
    budgetSpent: number,
    budgetRemaining: number,
    activityContext: string,
    deliverableContext: string,
    strategyContext: string,
    webContext: string,
    iteration: number
  ): string {
    const budgetDisplay = `$${(budget / 100).toFixed(2)}`;
    const spentDisplay = `$${(budgetSpent / 100).toFixed(2)}`;
    const remainingDisplay = `$${(budgetRemaining / 100).toFixed(2)}`;

    const phaseInstructions: Record<string, string> = {
      research: `Analyze the app "${project.name}" and its market. ${project.description ? `App description: ${project.description}` : ""}
Research: Who are the competitors? What's the market size? Who is the target audience? What business models work in this space?
${webContext}`,

      strategy: `Based on research, define or refine the business strategy for "${project.name}".
Decide on: business model (freemium/subscription/one-time/marketplace), target audience, value proposition, competitive positioning, and pricing approach.
Output a "strategyUpdate" object with fields: businessModel, targetAudience, valueProposition, competitiveAdvantage, pricingApproach, keyChannels (array).`,

      marketing: `Create actionable marketing plans for "${project.name}".
Budget remaining: ${remainingDisplay} total. Create ACTUAL marketing copy and plans — not just descriptions of what to do.
Produce a deliverable: marketing copy, social media plan, launch plan, or brand guidelines. Include specific copy that's ready to use.`,

      growth: `Design growth experiments and user acquisition strategy for "${project.name}".
Budget remaining: ${remainingDisplay}. Focus on the highest-ROI channels for this budget level.
Create specific experiment proposals with hypothesis, metric, budget, and timeline. Produce a growth roadmap or SEO strategy deliverable.`,

      finance: `Review the budget allocation and financial projections for "${project.name}".
Total budget: ${budgetDisplay}. Spent: ${spentDisplay}. Remaining: ${remainingDisplay}.
Recommend how to allocate the remaining budget. Create a financial projection deliverable if one doesn't exist.
Be specific with dollar amounts and expected returns.`,

      review: `Review the overall progress of the business strategy for "${project.name}".
Iteration: ${iteration}. Budget: ${budgetDisplay} total, ${spentDisplay} spent.
${strategyContext}
${deliverableContext}
${activityContext}
Assess: Is the strategy sound? Are we spending wisely? What should change? Should we continue or pause?
Provide a summary and recommendation.`,
    };

    return `You are acting as ${persona.name}, ${persona.title} for the app "${project.name}".

CURRENT PHASE: ${phase.toUpperCase()} (Iteration ${iteration})
BUDGET: Total ${budgetDisplay} | Spent ${spentDisplay} | Remaining ${remainingDisplay}
${strategyContext}
${activityContext}
${deliverableContext}

TASK:
${phaseInstructions[phase] || "Provide your analysis."}

Respond in JSON with this structure:
{
  "action": "One-line summary of what you did",
  "summary": "2-3 sentence explanation of your analysis and recommendations",
  "category": "market-research|advertising|content|analytics|pricing|partnerships|tools|other",
  "budgetAllocated": 0,
  "budgetSpent": 0,
  "strategyUpdate": null | { "businessModel": "...", "targetAudience": "...", "valueProposition": "...", "competitiveAdvantage": "...", "pricingApproach": "...", "keyChannels": ["..."] },
  "deliverable": null | { "type": "marketing-copy|pricing-strategy|launch-plan|ad-campaign|competitor-analysis|growth-roadmap|brand-guidelines|press-release|social-media-plan|financial-projection|seo-strategy|partnership-proposal", "title": "...", "content": "Full deliverable text here — make it detailed and ready to use" }
}

Important: Only include "deliverable" when you have produced a substantial, ready-to-use artifact. Not every response needs a deliverable. Only include "strategyUpdate" during the strategy phase. Only include non-zero "budgetSpent" if recommending actual spend.`;
  }

  private async callLLM(prompt: string, systemPrompt: string, signal: AbortSignal): Promise<string> {
    if (signal.aborted) throw new Error("Operation cancelled");

    try {
      const { client, isCloud } = getActiveLLMClient();
      const model = isCloud ? "gpt-4o-mini" : "local-model";

      const response = await client.chat.completions.create({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
        temperature: 0.7,
        max_tokens: LLM_DEFAULTS.maxTokens.quickApp,
      });

      return response.choices[0]?.message?.content || "";
    } catch (err) {
      if (signal.aborted) throw new Error("Operation cancelled");
      throw err;
    }
  }

  private parseJSON(text: string): Record<string, any> | null {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return null;
    } catch {
      return null;
    }
  }

  private sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    });
  }
}

export const businessHubService = lazyService(() => BusinessHubService.getInstance());
