import { BaseService } from "../../lib/base-service";
import { getActiveLLMClient, LLM_DEFAULTS } from "../../llm-client";
import type OpenAI from "openai";
import type { AgentJob } from "@shared/agent-types";
import { getErrorMessage } from "../../lib/errors";

export interface ExecutionDelegate {
  updateJobProgress(jobId: string, phase: string, progress: number, chunk?: string): void;
  completeJob(jobId: string, tokensUsed: number): void;
  failJob(jobId: string, error: string): void;
}

export class ExecutionEngine extends BaseService {
  private delegate: ExecutionDelegate;

  constructor(delegate: ExecutionDelegate) {
    super("ExecutionEngine");
    this.delegate = delegate;
  }

  destroy(): void { }

  getOpenAIClient(): { client: OpenAI; model: string } | null {
    try {
      const { client, isCloud, provider } = getActiveLLMClient();
      const defaultModel = isCloud ? "gpt-4o-mini" : "local-model";
      this.log(`Agent queue using LLM provider: ${provider} (cloud: ${isCloud})`);
      return { client, model: defaultModel };
    } catch (err) {
      this.logWarn(`Failed to get LLM client: ${err instanceof Error ? getErrorMessage(err) : getErrorMessage(err)}`);
      return null;
    }
  }

  async executeGeneration(job: AgentJob, signal: AbortSignal): Promise<void> {
    const llm = this.getOpenAIClient();

    if (!llm) {
      this.logWarn(`No LLM client available for job ${job.id}, falling back to simulation`);
      await this.simulateFallbackGeneration(job, signal);
      return;
    }

    this.delegate.updateJobProgress(job.id, "Connecting to LLM...", 10, "[Connecting to LLM...]\n");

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

      this.delegate.updateJobProgress(job.id, "Generating code...", 15, "[Generating code...]\n");

      for await (const chunk of response) {
        if (signal.aborted) break;

        const content = chunk.choices[0]?.delta?.content || "";
        if (!content) continue;

        fullOutput += content;
        chunkCount++;

        const progress = Math.min(90, 15 + Math.floor((chunkCount / 2) * 0.75));

        if (chunkCount % 5 === 0) {
          job.streamChunks.push(content);
          this.delegate.updateJobProgress(job.id, "Generating code...", progress);
          job.tokensUsed = chunkCount * 4;
        }
      }

      if (signal.aborted) {
        throw new Error("Generation cancelled");
      }

      if (job.status !== "running") return;

      this.delegate.updateJobProgress(job.id, "Parsing output...", 92, "[Parsing output...]\n");

      const generatedFiles = this.parseGeneratedFiles(fullOutput);
      const tokensUsed = Math.ceil(fullOutput.length / 4);

      job.generatedFiles = generatedFiles;
      job.outputSummary = fullOutput.slice(0, 500);

      this.delegate.completeJob(job.id, tokensUsed);

    } catch (err: unknown) {
      if ((err instanceof Error && err.name === "AbortError") || signal.aborted) {
        throw new Error("Generation cancelled");
      }
      throw err;
    }
  }

  parseGeneratedFiles(output: string): Array<{ path: string; content: string }> {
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

  async simulateFallbackGeneration(job: AgentJob, signal: AbortSignal): Promise<void> {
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
        this.delegate.updateJobProgress(job.id, phase.name, phase.progress, `[${phase.name}]\n`);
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
        this.delegate.completeJob(job.id, tokensUsed);
      }
    } catch (err) {
      if (signal.aborted || (err instanceof Error && getErrorMessage(err) === "Generation cancelled")) {
        throw new Error("Generation cancelled");
      }
      this.delegate.failJob(job.id, err instanceof Error ? getErrorMessage(err) : getErrorMessage(err));
    }
  }
}
