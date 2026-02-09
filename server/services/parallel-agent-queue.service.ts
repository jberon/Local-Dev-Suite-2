import { EventEmitter } from "events";
import logger from "../lib/logger";
import { generationTracker, GenerationStatus } from "./generation-tracker.service";
import { modelPoolManager } from "./model-pool-manager.service";
import { knowledgeSharing } from "./knowledge-sharing.service";
import { db } from "../db";
import { agentJobs as agentJobsTable } from "@shared/schema";
import { eq, inArray } from "drizzle-orm";
import * as os from "os";
import { getActiveLLMClient, LLM_DEFAULTS } from "../llm-client";
import type OpenAI from "openai";

export type { AgentJob, AgentEvent, ResourceInfo, QueueStats } from "@shared/agent-types";
import type { AgentJob, AgentEvent, ResourceInfo, QueueStats } from "@shared/agent-types";

class RingBuffer<T> {
  private buffer: (T | undefined)[];
  private head = 0;
  private count = 0;

  constructor(private capacity: number) {
    this.buffer = new Array(capacity);
  }

  push(item: T): void {
    this.buffer[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  toArray(): T[] {
    if (this.count === 0) return [];
    const result: T[] = [];
    const start = this.count < this.capacity ? 0 : this.head;
    for (let i = 0; i < this.count; i++) {
      const idx = (start + i) % this.capacity;
      result.push(this.buffer[idx] as T);
    }
    return result;
  }

  get length(): number {
    return this.count;
  }

  clear(): void {
    this.buffer = new Array(this.capacity);
    this.head = 0;
    this.count = 0;
  }

  slice(start?: number, end?: number): T[] {
    return this.toArray().slice(start, end);
  }
}

type AgentQueueEvents = {
  "job:update": [AgentJob];
  "stats:update": [QueueStats];
  "resource:update": [ResourceInfo];
  "event:new": [AgentEvent];
};

class TypedAgentEmitter {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  on<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.on(event, listener as any);
  }

  off<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.off(event, listener as any);
  }

  emit<K extends keyof AgentQueueEvents>(event: K, ...args: AgentQueueEvents[K]): void {
    this.emitter.emit(event, ...args);
  }
}

export function calculateComplexityScore(prompt: string): number {
  const lowerPrompt = prompt.toLowerCase();
  const words = prompt.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;

  const wordScore = Math.min(3, wordCount / 50);

  const technicalKeywords = [
    "database", "auth", "api", "real-time", "websocket",
    "deploy", "test", "integration", "multi-page", "full-stack"
  ];
  let keywordScore = 0;
  for (const keyword of technicalKeywords) {
    if (lowerPrompt.includes(keyword)) {
      keywordScore++;
    }
  }
  keywordScore = Math.min(4, keywordScore);

  const commaCount = (prompt.match(/,/g) || []).length;
  const andCount = (lowerPrompt.match(/\band\b/g) || []).length;
  const numberedListCount = (prompt.match(/\d+[\.\)]/g) || []).length;
  const featureCount = commaCount + andCount + numberedListCount;
  const featureScore = Math.min(3, featureCount / 3);

  const rawScore = wordScore + keywordScore + featureScore;
  return Math.max(1, Math.min(10, Math.round(rawScore)));
}

export function selectModelAffinity(prompt: string): string | undefined {
  const lowerPrompt = prompt.toLowerCase();
  if (lowerPrompt.includes("plan") || lowerPrompt.includes("architect") || lowerPrompt.includes("design")) {
    return "planner";
  }
  if (lowerPrompt.includes("test") || lowerPrompt.includes("validate") || lowerPrompt.includes("review")) {
    return "reviewer";
  }
  return undefined;
}

class ParallelAgentQueueService {
  private emitter = new TypedAgentEmitter();
  private jobs = new Map<string, AgentJob>();
  private events = new RingBuffer<AgentEvent>(500);
  private completionTimes: number[] = [];
  private maxConcurrentOverride: number | null = null;
  private lastCpuUsage: { idle: number; total: number } | null = null;
  private activeAbortControllers = new Map<string, AbortController>();

  on<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.on(event, listener);
  }

  off<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.off(event, listener);
  }

  private emit<K extends keyof AgentQueueEvents>(event: K, ...args: AgentQueueEvents[K]): void {
    this.emitter.emit(event, ...args);
  }

  getMaxConcurrentAgents(): number {
    if (this.maxConcurrentOverride !== null) {
      return this.maxConcurrentOverride;
    }
    const totalMemGB = os.totalmem() / (1024 * 1024 * 1024);
    const cpuCores = os.cpus().length;
    if (totalMemGB >= 128) return Math.min(8, cpuCores);
    if (totalMemGB >= 64) return Math.min(6, cpuCores);
    if (totalMemGB >= 48) return Math.min(4, cpuCores);
    if (totalMemGB >= 32) return Math.min(3, cpuCores);
    if (totalMemGB >= 16) return 2;
    return 1;
  }

  setMaxConcurrent(max: number): void {
    this.maxConcurrentOverride = Math.max(1, Math.min(max, 10));
    logger.info(`Max concurrent agents set to ${this.maxConcurrentOverride}`);
  }

  enqueue(projectId: string, projectName: string, prompt: string, priority: number = 5): AgentJob {
    const existing = this.getRunningJob(projectId);
    if (existing) {
      throw new Error(`Project ${projectId} already has an active job`);
    }

    const complexityScore = calculateComplexityScore(prompt);

    if (priority === 5) {
      priority = Math.max(1, Math.min(10, 10 - complexityScore + 1));
    }

    const preferredModel = selectModelAffinity(prompt) || null;

    const queuePosition = this.getQueuedJobs().length;

    const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const job: AgentJob = {
      id,
      projectId,
      projectName,
      prompt,
      status: "queued",
      priority,
      queuedAt: Date.now(),
      startedAt: null,
      completedAt: null,
      slotId: null,
      model: null,
      error: null,
      tokensUsed: 0,
      streamChunks: [],
      phase: "Queued",
      estimatedTimeMs: this.estimateWaitTime(complexityScore, queuePosition),
      progress: 0,
      complexityScore,
      preferredModel,
      retryCount: 0,
      maxRetries: 3,
    };

    this.jobs.set(id, job);
    this.addEvent(projectId, projectName, "queued", `Project "${projectName}" added to build queue`);

    logger.info(`Agent job enqueued`, { jobId: id, projectId, projectName, priority });

    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());

    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));

    this.processQueue();
    return job;
  }

  enqueueBatch(items: Array<{ projectId: string; projectName: string; prompt: string }>): {
    jobs: AgentJob[];
    skipped: Array<{ projectId: string; projectName: string; reason: string }>;
  } {
    const jobs: AgentJob[] = [];
    const skipped: Array<{ projectId: string; projectName: string; reason: string }> = [];
    for (let i = 0; i < items.length; i++) {
      try {
        const job = this.enqueue(items[i].projectId, items[i].projectName, items[i].prompt, 5 - i * 0.1);
        jobs.push(job);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        skipped.push({ projectId: items[i].projectId, projectName: items[i].projectName, reason });
        logger.warn(`Batch enqueue skipped project ${items[i].projectId}: ${reason}`);
      }
    }
    return { jobs, skipped };
  }

  cancel(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;
    if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") return false;

    const controller = this.activeAbortControllers.get(jobId);
    if (controller) {
      controller.abort();
      this.activeAbortControllers.delete(jobId);
    }

    job.status = "cancelled";
    job.completedAt = Date.now();
    job.phase = "Cancelled";
    this.addEvent(job.projectId, job.projectName, "cancelled", `Build cancelled for "${job.projectName}"`);
    generationTracker.fail(job.projectId, "Cancelled by user");

    if (job.slotId) {
      modelPoolManager.releaseSlot(job.slotId, job.tokensUsed, `cancelled:${job.projectName}`);
      job.slotId = null;
    }

    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());

    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));

    this.processQueue();
    return true;
  }

  cancelByProject(projectId: string): boolean {
    const job = this.getActiveJob(projectId);
    if (!job) return false;
    return this.cancel(job.id);
  }

  updateJobProgress(jobId: string, phase: string, progress: number, chunk?: string): void {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "running") return;

    job.phase = phase;
    job.progress = Math.min(100, Math.max(0, progress));
    if (chunk) {
      job.streamChunks.push(chunk);
      if (job.streamChunks.length > 200) {
        job.streamChunks = job.streamChunks.slice(-100);
      }
    }
    generationTracker.updatePhase(job.projectId, phase);

    this.emit("job:update", job);
  }

  completeJob(jobId: string, tokensUsed: number = 0): void {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "running") return;

    const duration = Date.now() - (job.startedAt || Date.now());

    job.status = "completed";
    job.completedAt = Date.now();
    job.tokensUsed = tokensUsed;
    job.progress = 100;
    job.phase = "Completed";
    this.completionTimes.push(duration);
    if (this.completionTimes.length > 50) this.completionTimes = this.completionTimes.slice(-50);

    this.addEvent(job.projectId, job.projectName, "completed",
      `"${job.projectName}" build completed in ${Math.round(duration / 1000)}s`,
      { tokensUsed, durationMs: duration }
    );

    knowledgeSharing.recordFromCompletion(job.projectId, job.projectName, job.prompt);

    generationTracker.complete(job.projectId);

    if (job.slotId) {
      modelPoolManager.releaseSlot(job.slotId, tokensUsed, job.projectName);
      job.slotId = null;
    }

    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());

    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));

    this.processQueue();
  }

  failJob(jobId: string, error: string): void {
    const job = this.jobs.get(jobId);
    if (!job || (job.status !== "running" && job.status !== "queued")) return;

    job.status = "failed";
    job.completedAt = Date.now();
    job.error = error;
    job.phase = "Failed";

    this.addEvent(job.projectId, job.projectName, "failed",
      `"${job.projectName}" build failed: ${error.slice(0, 100)}`
    );

    generationTracker.fail(job.projectId, error);

    if (job.slotId) {
      modelPoolManager.releaseSlot(job.slotId, job.tokensUsed, `failed:${job.projectName}`);
      job.slotId = null;
    }

    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());

    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));

    this.processQueue();
  }

  markJobRunning(jobId: string, slotId: string, model: string): void {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "queued") return;

    job.status = "running";
    job.startedAt = Date.now();
    job.slotId = slotId;
    job.model = model;
    job.phase = "Starting generation...";
    job.progress = 5;

    this.addEvent(job.projectId, job.projectName, "started",
      `"${job.projectName}" started building with ${model}`,
      { slotId, model }
    );

    generationTracker.updatePhase(job.projectId, "Building...");

    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());
    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));
  }

  private processQueue(): void {
    const maxConcurrent = this.getMaxConcurrentAgents();
    const running = this.getRunningJobs();

    if (running.length >= maxConcurrent) return;

    const queued = this.getQueuedJobs();
    if (queued.length === 0) return;

    queued.sort((a, b) => b.priority - a.priority || a.queuedAt - b.queuedAt);

    const slotsAvailable = maxConcurrent - running.length;
    for (let i = 0; i < Math.min(slotsAvailable, queued.length); i++) {
      const job = queued[i];
      this.tryStartJob(job);
    }
  }

  private async tryStartJob(job: AgentJob): Promise<void> {
    try {
      const role: "planner" | "builder" | "reviewer" | "any" = job.preferredModel === "planner" ? "planner" : job.preferredModel === "reviewer" ? "reviewer" : "builder";
      const checkout = await modelPoolManager.checkout(role, undefined, 60000);
      if (!checkout) {
        logger.warn(`No model slot available for job ${job.id}, will retry`);
        return;
      }

      this.markJobRunning(job.id, checkout.slotId, checkout.model);

      const summary = knowledgeSharing.getSummaryForPrompt(job.prompt);
      if (summary) {
        this.addEvent(job.projectId, job.projectName, "knowledge_shared", summary);
      }

      generationTracker.start(job.projectId, job.prompt);
      generationTracker.updatePhase(job.projectId, "Building...");

      const controller = new AbortController();
      this.activeAbortControllers.set(job.id, controller);

      try {
        await this.executeGeneration(job, controller.signal);
      } finally {
        this.activeAbortControllers.delete(job.id);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (errMsg === "Generation cancelled" || (err instanceof Error && err.name === "AbortError")) {
        logger.info(`Job ${job.id} was cancelled during generation`);
      } else {
        logger.error(`Failed to start job ${job.id}: ${errMsg}`);
        this.failJob(job.id, `Generation failed: ${errMsg}`);
      }
    }
  }

  private getOpenAIClient(): { client: OpenAI; model: string } | null {
    try {
      const { client, isCloud, provider } = getActiveLLMClient();
      const defaultModel = isCloud ? "gpt-4o-mini" : "local-model";
      logger.info(`Agent queue using LLM provider: ${provider} (cloud: ${isCloud})`);
      return { client, model: defaultModel };
    } catch (err) {
      logger.warn(`Failed to get LLM client: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  private async executeGeneration(job: AgentJob, signal: AbortSignal): Promise<void> {
    const llm = this.getOpenAIClient();

    if (!llm) {
      logger.warn(`No LLM client available for job ${job.id}, falling back to simulation`);
      await this.simulateFallbackGeneration(job, signal);
      return;
    }

    this.updateJobProgress(job.id, "Connecting to LLM...", 10, "[Connecting to LLM...]\n");

    try {
      const systemPrompt = `You are an expert full-stack developer. Generate clean, production-ready code for the following request. Output complete file contents with clear file path markers like "// FILE: path/to/file.tsx".`;

      const modelToUse = job.model || llm.model;

      const response = await llm.client.chat.completions.create({
        model: modelToUse,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: job.prompt }
        ],
        stream: true,
        max_tokens: LLM_DEFAULTS.maxTokens.fullStack,
      }, { signal });

      let fullOutput = "";
      let chunkCount = 0;

      this.updateJobProgress(job.id, "Generating code...", 15, "[Generating code...]\n");

      for await (const chunk of response) {
        if (signal.aborted) break;

        const content = chunk.choices[0]?.delta?.content || "";
        if (!content) continue;

        fullOutput += content;
        chunkCount++;

        const progress = Math.min(90, 15 + Math.floor((chunkCount / 2) * 0.75));

        if (chunkCount % 5 === 0) {
          job.streamChunks.push(content);
          this.updateJobProgress(job.id, "Generating code...", progress);
          job.tokensUsed = chunkCount * 4;
        }
      }

      if (signal.aborted) {
        throw new Error("Generation cancelled");
      }

      if (job.status !== "running") return;

      this.updateJobProgress(job.id, "Parsing output...", 92, "[Parsing output...]\n");

      const generatedFiles = this.parseGeneratedFiles(fullOutput);
      const tokensUsed = Math.ceil(fullOutput.length / 4);

      job.generatedFiles = generatedFiles;
      job.outputSummary = fullOutput.slice(0, 500);

      this.completeJob(job.id, tokensUsed);

    } catch (err: any) {
      if (err.name === "AbortError" || signal.aborted) {
        throw new Error("Generation cancelled");
      }
      throw err;
    }
  }

  private parseGeneratedFiles(output: string): Array<{ path: string; content: string }> {
    const files: Array<{ path: string; content: string }> = [];
    const fileMarkerRegex = /\/\/\s*FILE:\s*(.+?)[\n\r]/g;
    const parts = output.split(fileMarkerRegex);

    for (let i = 1; i < parts.length; i += 2) {
      const path = parts[i].trim();
      const content = (parts[i + 1] || "").trim();
      if (path && content) {
        files.push({ path, content });
      }
    }

    if (files.length === 0 && output.trim()) {
      files.push({ path: "generated-output.tsx", content: output.trim() });
    }

    return files;
  }

  private async simulateFallbackGeneration(job: AgentJob, signal: AbortSignal): Promise<void> {
    const phases = [
      { name: "Analyzing prompt (simulation)...", progress: 10, duration: 800 },
      { name: "Planning architecture (simulation)...", progress: 25, duration: 1200 },
      { name: "Generating code (simulation)...", progress: 50, duration: 2000 },
      { name: "Building components (simulation)...", progress: 70, duration: 1500 },
      { name: "Running quality checks (simulation)...", progress: 85, duration: 1000 },
      { name: "Finalizing output (simulation)...", progress: 95, duration: 600 },
    ];

    try {
      for (const phase of phases) {
        if (job.status !== "running" || signal.aborted) return;
        this.updateJobProgress(job.id, phase.name, phase.progress, `[${phase.name}]\n`);
        await new Promise((resolve, reject) => {
          const timer = setTimeout(resolve, phase.duration);
          signal.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new Error("Generation cancelled"));
          }, { once: true });
        });
      }

      if (signal.aborted) {
        throw new Error("Generation cancelled");
      }

      if (job.status === "running") {
        const tokensUsed = Math.floor(Math.random() * 5000) + 1000;
        this.completeJob(job.id, tokensUsed);
      }
    } catch (err) {
      if (signal.aborted || (err instanceof Error && err.message === "Generation cancelled")) {
        throw new Error("Generation cancelled");
      }
      this.failJob(job.id, err instanceof Error ? err.message : String(err));
    }
  }

  private estimateTime(): number | null {
    if (this.completionTimes.length === 0) return null;
    const avg = this.completionTimes.reduce((a, b) => a + b, 0) / this.completionTimes.length;
    return Math.round(avg);
  }

  estimateWaitTime(complexityScore: number, queuePosition: number): number | null {
    if (this.completionTimes.length === 0) return null;
    const avg = this.completionTimes.reduce((a, b) => a + b, 0) / this.completionTimes.length;
    const maxConcurrent = this.getMaxConcurrentAgents();
    const complexityFactor = avg * (complexityScore / 5);
    const queueFactor = (queuePosition * avg) / maxConcurrent;
    return Math.round(complexityFactor + queueFactor);
  }

  private calculateComplexityScore(prompt: string): number {
    return calculateComplexityScore(prompt);
  }

  private selectModelAffinity(prompt: string): string | undefined {
    return selectModelAffinity(prompt);
  }

  private addEvent(projectId: string, projectName: string, type: AgentEvent["type"], message: string, metadata?: Record<string, unknown>): void {
    const event: AgentEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      projectId,
      projectName,
      type,
      message,
      metadata,
    };
    this.events.push(event);

    this.emit("event:new", event);
  }

  addKnowledgeEvent(projectId: string, projectName: string, message: string): void {
    this.addEvent(projectId, projectName, "knowledge_shared", message);
  }

  getJob(jobId: string): AgentJob | undefined {
    return this.jobs.get(jobId);
  }

  getActiveJob(projectId: string): AgentJob | undefined {
    return Array.from(this.jobs.values()).find(
      j => j.projectId === projectId && (j.status === "queued" || j.status === "running")
    );
  }

  // Alias for getActiveJob — same logic, kept for backward compatibility
  getRunningJob(projectId: string): AgentJob | undefined {
    return this.getActiveJob(projectId);
  }

  getRunningJobs(): AgentJob[] {
    return Array.from(this.jobs.values()).filter(j => j.status === "running");
  }

  getQueuedJobs(): AgentJob[] {
    return Array.from(this.jobs.values()).filter(j => j.status === "queued");
  }

  getAllJobs(): AgentJob[] {
    return Array.from(this.jobs.values())
      .sort((a, b) => b.queuedAt - a.queuedAt);
  }

  getRecentJobs(limit: number = 20): AgentJob[] {
    return this.getAllJobs().slice(0, limit);
  }

  getEvents(sinceTimestamp?: number, projectId?: string, limit: number = 100): AgentEvent[] {
    let filtered = this.events.toArray();
    if (sinceTimestamp) {
      filtered = filtered.filter(e => e.timestamp > sinceTimestamp);
    }
    if (projectId) {
      filtered = filtered.filter(e => e.projectId === projectId);
    }
    return filtered.slice(-limit);
  }

  getResourceInfo(): ResourceInfo {
    const poolStats = modelPoolManager.getStats();
    const cpuUsage = this.getCpuUsage();

    return {
      totalMemoryGB: Math.round(os.totalmem() / (1024 * 1024 * 1024) * 10) / 10,
      freeMemoryGB: Math.round(os.freemem() / (1024 * 1024 * 1024) * 10) / 10,
      cpuCores: os.cpus().length,
      cpuUsagePercent: cpuUsage,
      maxConcurrentAgents: this.getMaxConcurrentAgents(),
      currentConcurrentAgents: this.getRunningJobs().length,
      queuedAgents: this.getQueuedJobs().length,
      modelSlots: {
        total: poolStats.totalSlots,
        busy: poolStats.busySlots,
        available: poolStats.availableSlots,
      },
      platform: os.platform(),
      arch: os.arch(),
    };
  }

  getQueueStats(): QueueStats {
    const all = Array.from(this.jobs.values());
    const completed = all.filter(j => j.status === "completed");
    const avgTime = this.completionTimes.length > 0
      ? Math.round(this.completionTimes.reduce((a, b) => a + b, 0) / this.completionTimes.length)
      : 0;

    const oneHourAgo = Date.now() - 3600000;
    const recentCompleted = completed.filter(j => j.completedAt && j.completedAt > oneHourAgo);

    return {
      totalJobs: all.length,
      runningJobs: all.filter(j => j.status === "running").length,
      queuedJobs: all.filter(j => j.status === "queued").length,
      completedJobs: completed.length,
      failedJobs: all.filter(j => j.status === "failed").length,
      avgCompletionTimeMs: avgTime,
      throughputPerHour: recentCompleted.length,
    };
  }

  private getCpuUsage(): number {
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;
    for (const cpu of cpus) {
      totalIdle += cpu.times.idle;
      totalTick += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq;
    }

    if (this.lastCpuUsage) {
      const idleDiff = totalIdle - this.lastCpuUsage.idle;
      const totalDiff = totalTick - this.lastCpuUsage.total;
      this.lastCpuUsage = { idle: totalIdle, total: totalTick };
      if (totalDiff > 0) {
        return Math.round((1 - idleDiff / totalDiff) * 100);
      }
    }

    this.lastCpuUsage = { idle: totalIdle, total: totalTick };
    return 0;
  }

  pauseJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "running") return false;
    job.status = "paused";
    job.phase = "Paused";

    if (job.slotId) {
      modelPoolManager.releaseSlot(job.slotId, job.tokensUsed, `paused:${job.projectName}`);
      job.slotId = null;
    }

    this.addEvent(job.projectId, job.projectName, "progress", `"${job.projectName}" paused`);
    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());
    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));
    return true;
  }

  resumeJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "paused") return false;
    job.status = "queued";
    job.phase = "Resuming...";
    job.startedAt = null;
    job.model = null;

    this.addEvent(job.projectId, job.projectName, "progress", `"${job.projectName}" resumed - re-queued`);
    this.emit("job:update", job);
    this.emit("stats:update", this.getQueueStats());
    this.emit("resource:update", this.getResourceInfo());
    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));

    this.processQueue();
    return true;
  }

  updatePriority(jobId: string, newPriority: number): boolean {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "queued") return false;
    job.priority = newPriority;
    this.emit("job:update", job);
    logger.info("Job priority updated", { jobId, newPriority });
    return true;
  }

  retryJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "failed") return false;
    if (job.retryCount >= job.maxRetries) return false;

    job.retryCount++;
    job.status = "queued";
    job.error = null;
    job.progress = 0;
    job.phase = `Retry ${job.retryCount}/${job.maxRetries}`;
    job.startedAt = null;
    job.completedAt = null;
    job.slotId = null;
    job.model = null;

    const backoffMs = Math.min(30000, 1000 * Math.pow(2, job.retryCount - 1));
    this.addEvent(job.projectId, job.projectName, "queued",
      `"${job.projectName}" retry ${job.retryCount}/${job.maxRetries} (backoff: ${backoffMs}ms)`);
    this.emit("job:update", job);
    this.persistJobToDb(job).catch(err => logger.warn("Job persist failed", { jobId: job.id, error: err instanceof Error ? err.message : String(err) }));

    setTimeout(() => {
      if (job.status === "queued") {
        this.processQueue();
      }
    }, backoffMs);

    return true;
  }

  clearCompleted(): number {
    let count = 0;
    for (const [id, job] of Array.from(this.jobs.entries())) {
      if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") {
        this.jobs.delete(id);
        count++;
      }
    }

    if (count > 0) {
      this.emit("stats:update", this.getQueueStats());
      this.emit("resource:update", this.getResourceInfo());
    }

    return count;
  }

  async persistJobToDb(job: AgentJob): Promise<void> {
    try {
      await db.insert(agentJobsTable).values({
        id: job.id,
        projectId: job.projectId,
        projectName: job.projectName,
        prompt: job.prompt,
        status: job.status,
        priority: job.priority,
        queuedAt: job.queuedAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        slotId: job.slotId,
        model: job.model,
        error: job.error,
        tokensUsed: job.tokensUsed,
        phase: job.phase,
        progress: job.progress,
        complexityScore: job.complexityScore,
        retryCount: job.retryCount,
        maxRetries: job.maxRetries,
        preferredModel: job.preferredModel,
      }).onConflictDoUpdate({
        target: agentJobsTable.id,
        set: {
          status: job.status,
          priority: job.priority,
          startedAt: job.startedAt,
          completedAt: job.completedAt,
          slotId: job.slotId,
          model: job.model,
          error: job.error,
          tokensUsed: job.tokensUsed,
          phase: job.phase,
          progress: job.progress,
          retryCount: job.retryCount,
        },
      });
    } catch (err) {
      logger.error(`Failed to persist job ${job.id}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async restoreJobsFromDb(): Promise<number> {
    try {
      const rows = await db.select().from(agentJobsTable)
        .where(inArray(agentJobsTable.status, ["queued", "running", "paused"]));

      let restored = 0;
      for (const row of rows) {
        if (this.jobs.has(row.id)) continue;

        const job: AgentJob = {
          id: row.id,
          projectId: row.projectId,
          projectName: row.projectName,
          prompt: row.prompt,
          status: row.status === "running" ? "queued" : row.status as AgentJob["status"],
          priority: row.priority,
          queuedAt: row.queuedAt,
          startedAt: null,
          completedAt: null,
          slotId: null,
          model: null,
          error: null,
          tokensUsed: 0,
          streamChunks: [],
          phase: "Restored from save",
          estimatedTimeMs: null,
          progress: 0,
          complexityScore: row.complexityScore,
          preferredModel: row.preferredModel,
          retryCount: row.retryCount,
          maxRetries: row.maxRetries,
        };

        this.jobs.set(job.id, job);
        this.addEvent(job.projectId, job.projectName, "queued",
          `"${job.projectName}" restored from previous session`);
        restored++;
      }

      if (restored > 0) {
        logger.info(`Restored ${restored} jobs from database`);
        this.emit("stats:update", this.getQueueStats());
        this.emit("resource:update", this.getResourceInfo());
        this.processQueue();
      }

      return restored;
    } catch (err) {
      logger.error(`Failed to restore jobs from database: ${err instanceof Error ? err.message : String(err)}`);
      return 0;
    }
  }

  async saveAllJobsToDb(): Promise<number> {
    let saved = 0;
    for (const job of Array.from(this.jobs.values())) {
      await this.persistJobToDb(job);
      saved++;
    }
    logger.info(`Saved ${saved} jobs to database`);
    return saved;
  }

  async gracefulShutdown(): Promise<void> {
    logger.info("Graceful shutdown initiated - saving agent state");

    for (const job of Array.from(this.jobs.values())) {
      if (job.status === "running") {
        job.status = "queued";
        job.phase = "Interrupted - will resume";
        job.startedAt = null;
        job.slotId = null;
        job.model = null;
        job.progress = 0;
      }
    }

    await this.saveAllJobsToDb();
    logger.info("Graceful shutdown complete - all jobs saved");
  }
}

type CircuitBreakerStateValue = "closed" | "open" | "halfOpen";

interface CircuitBreakerState {
  failures: number;
  lastFailure: number;
  state: CircuitBreakerStateValue;
}

export class CircuitBreakerService {
  private breakers = new Map<string, CircuitBreakerState>();
  private failureThreshold = 5;
  private resetTimeoutMs = 60000;

  isOpen(modelId: string): boolean {
    const state = this.breakers.get(modelId);
    if (!state) return false;

    if (state.state === "closed") return false;

    if (state.state === "open") {
      if (Date.now() - state.lastFailure > this.resetTimeoutMs) {
        state.state = "halfOpen";
        logger.info(`Circuit breaker HALF-OPEN for model ${modelId}, allowing one test request`);
        return false;
      }
      return true;
    }

    return false;
  }

  recordSuccess(modelId: string): void {
    const state = this.breakers.get(modelId);
    if (state) {
      if (state.state === "halfOpen") {
        logger.info(`Circuit breaker CLOSED for model ${modelId} after successful half-open test`);
      }
      state.failures = 0;
      state.state = "closed";
    }
  }

  recordFailure(modelId: string): void {
    let state = this.breakers.get(modelId);
    if (!state) {
      state = { failures: 0, lastFailure: 0, state: "closed" };
      this.breakers.set(modelId, state);
    }

    state.failures++;
    state.lastFailure = Date.now();

    if (state.state === "halfOpen") {
      state.state = "open";
      logger.warn(`Circuit breaker re-OPENED for model ${modelId} after half-open test failure`);
      return;
    }

    if (state.failures >= this.failureThreshold) {
      state.state = "open";
      logger.warn(`Circuit breaker OPEN for model ${modelId} after ${state.failures} failures`);
    }
  }

  getStatus(): Array<{ modelId: string; failures: number; isOpen: boolean; state: CircuitBreakerStateValue }> {
    return Array.from(this.breakers.entries()).map(([modelId, state]) => ({
      modelId,
      failures: state.failures,
      isOpen: state.state !== "closed",
      state: state.state,
    }));
  }

  reset(modelId: string): void {
    this.breakers.delete(modelId);
    logger.info(`Circuit breaker reset for model ${modelId}`);
  }
}

export const parallelAgentQueue = new ParallelAgentQueueService();
export const circuitBreaker = new CircuitBreakerService();
