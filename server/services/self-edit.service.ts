import * as fs from "fs";
import * as path from "path";
import { getActiveLLMClient, LLM_DEFAULTS } from "../llm-client";
import { BaseService } from "../lib/base-service";
import { getErrorMessage } from "../lib/errors";
import type { LLMSettings } from "@shared/schema";

const WORKSPACE_ROOT = process.cwd();

const PROTECTED_PATTERNS: string[] = [
  "server/services/self-edit.service.ts",
  "server/routes/self-edit.ts",
  "server/llm-client.ts",
  "server/lib/base-service.ts",
  "server/lib/service-registry.ts",
  "server/lib/logger.ts",
  "server/lib/circuit-breaker.ts",
  "server/vite.ts",
  "vite.config.ts",
  "drizzle.config.ts",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "node_modules",
  ".git",
];

const EDITABLE_EXTENSIONS = [".ts", ".tsx", ".css", ".html", ".json", ".md"];

const SNAPSHOT_DIR = path.join(WORKSPACE_ROOT, ".self-edit-snapshots");

interface FileChange {
  filePath: string;
  original: string;
  proposed: string;
  diff: string;
}

interface Snapshot {
  id: string;
  timestamp: number;
  description: string;
  files: { filePath: string; content: string }[];
}

interface ProposalResult {
  id: string;
  changes: FileChange[];
  explanation: string;
  timestamp: number;
}

class SelfEditService extends BaseService {
  private pendingProposal: ProposalResult | null = null;
  private snapshots: Snapshot[] = [];

  constructor() {
    super("SelfEditService");
    this.ensureSnapshotDir();
    this.loadSnapshots();
  }

  destroy(): void {
    this.pendingProposal = null;
  }

  private ensureSnapshotDir(): void {
    if (!fs.existsSync(SNAPSHOT_DIR)) {
      fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
    }
  }

  private loadSnapshots(): void {
    try {
      const indexPath = path.join(SNAPSHOT_DIR, "index.json");
      if (fs.existsSync(indexPath)) {
        this.snapshots = JSON.parse(fs.readFileSync(indexPath, "utf-8"));
      }
    } catch {
      this.snapshots = [];
    }
  }

  private saveSnapshotIndex(): void {
    const indexPath = path.join(SNAPSHOT_DIR, "index.json");
    fs.writeFileSync(indexPath, JSON.stringify(this.snapshots, null, 2));
  }

  isProtected(filePath: string): boolean {
    const normalized = filePath.replace(/^\/+/, "").replace(/\\/g, "/");
    return PROTECTED_PATTERNS.some((pattern) => {
      if (normalized === pattern) return true;
      if (normalized.startsWith(pattern + "/")) return true;
      return false;
    });
  }

  listEditableFiles(directory?: string): string[] {
    const dir = directory
      ? path.resolve(WORKSPACE_ROOT, directory)
      : WORKSPACE_ROOT;

    if (!dir.startsWith(WORKSPACE_ROOT)) return [];

    const results: string[] = [];
    this.walkDir(dir, results);
    return results
      .map((f) => path.relative(WORKSPACE_ROOT, f))
      .filter((f) => !this.isProtected(f))
      .sort();
  }

  private walkDir(dir: string, results: string[], depth = 0): void {
    if (depth > 8) return;
    const skipDirs = ["node_modules", ".git", "dist", ".self-edit-snapshots", ".replit"];

    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          if (skipDirs.includes(entry.name)) continue;
          this.walkDir(path.join(dir, entry.name), results, depth + 1);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (EDITABLE_EXTENSIONS.includes(ext)) {
            results.push(path.join(dir, entry.name));
          }
        }
      }
    } catch {
      // skip unreadable directories
    }
  }

  readFile(filePath: string): string | null {
    if (this.isProtected(filePath)) return null;
    const fullPath = path.resolve(WORKSPACE_ROOT, filePath);
    if (!fullPath.startsWith(WORKSPACE_ROOT)) return null;
    try {
      return fs.readFileSync(fullPath, "utf-8");
    } catch {
      return null;
    }
  }

  createSnapshot(description: string, filePaths: string[]): Snapshot {
    const id = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const files: { filePath: string; content: string }[] = [];

    for (const fp of filePaths) {
      const content = this.readFile(fp);
      if (content !== null) {
        files.push({ filePath: fp, content });
      }
    }

    const snapshot: Snapshot = {
      id,
      timestamp: Date.now(),
      description,
      files,
    };

    const snapshotPath = path.join(SNAPSHOT_DIR, `${id}.json`);
    fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));

    this.snapshots.push({ ...snapshot, files: [] });
    if (this.snapshots.length > 20) {
      const oldest = this.snapshots.shift();
      if (oldest) {
        const oldPath = path.join(SNAPSHOT_DIR, `${oldest.id}.json`);
        try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
      }
    }
    this.saveSnapshotIndex();

    this.log("Snapshot created", { id, fileCount: files.length });
    return snapshot;
  }

  getSnapshots(): Omit<Snapshot, "files">[] {
    return this.snapshots.map(({ id, timestamp, description }) => ({
      id,
      timestamp,
      description,
      files: [],
    }));
  }

  restoreSnapshot(snapshotId: string): { restored: number; errors: string[] } {
    const snapshotPath = path.join(SNAPSHOT_DIR, `${snapshotId}.json`);
    if (!fs.existsSync(snapshotPath)) {
      return { restored: 0, errors: ["Snapshot not found"] };
    }

    const snapshot: Snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf-8"));
    let restored = 0;
    const errors: string[] = [];

    for (const file of snapshot.files) {
      try {
        if (this.isProtected(file.filePath)) {
          errors.push(`${file.filePath}: protected file, skipped`);
          continue;
        }
        const fullPath = path.resolve(WORKSPACE_ROOT, file.filePath);
        if (!fullPath.startsWith(WORKSPACE_ROOT)) {
          errors.push(`${file.filePath}: path outside workspace`);
          continue;
        }
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(fullPath, file.content);
        restored++;
      } catch (e) {
        errors.push(`${file.filePath}: ${getErrorMessage(e)}`);
      }
    }

    this.log("Snapshot restored", { snapshotId, restored, errors: errors.length });
    return { restored, errors };
  }

  async proposeChanges(
    prompt: string,
    settings: LLMSettings,
    targetFiles?: string[]
  ): Promise<ProposalResult> {
    const filesToAnalyze = targetFiles?.length
      ? targetFiles.filter((f) => !this.isProtected(f))
      : this.inferRelevantFiles(prompt);

    if (filesToAnalyze.length === 0) {
      throw new Error("No editable files found for the requested change");
    }

    const fileContents: { path: string; content: string }[] = [];
    for (const fp of filesToAnalyze) {
      const content = this.readFile(fp);
      if (content !== null) {
        fileContents.push({ path: fp, content });
      }
    }

    const fileContext = fileContents
      .map((f) => `// FILE: ${f.path}\n${f.content}\n// END FILE: ${f.path}`)
      .join("\n\n");

    const systemPrompt = `You are a code editor for the LocalForge platform. You modify existing source files based on user requests.

RULES:
1. Only modify files that need changes. Do not rewrite files that don't need changes.
2. Return your changes in this exact format for EACH modified file:

// CHANGE: <file_path>
\`\`\`
<complete new file content>
\`\`\`
// END CHANGE: <file_path>

3. Include the COMPLETE file content for each changed file (not just the diff).
4. Preserve existing code style, imports, and patterns.
5. Do not modify protected system files.
6. After all changes, add a brief explanation starting with "EXPLANATION:" on its own line.

PROTECTED FILES (do not modify):
${PROTECTED_PATTERNS.join("\n")}`;

    const userMessage = `Here are the current source files:

${fileContext}

USER REQUEST: ${prompt}

Provide the modified files using the CHANGE/END CHANGE format. Only include files that need changes.`;

    const { client, isCloud, provider } = getActiveLLMClient({
      endpoint: settings.endpoint,
      model: settings.builderModel || settings.model,
      temperature: settings.temperature,
    });

    const model = settings.builderModel || settings.model || (isCloud ? "gpt-4o-mini" : "");

    this.log("Proposing changes", { prompt: prompt.slice(0, 100), fileCount: filesToAnalyze.length, provider });

    const response = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      max_tokens: LLM_DEFAULTS.maxTokens.fullStack,
      temperature: settings.temperature ?? 0.3,
    });

    const output = response.choices[0]?.message?.content || "";

    const changes = this.parseProposedChanges(output, fileContents);
    const explanation = this.extractExplanation(output);

    const proposalId = `prop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const proposal: ProposalResult = {
      id: proposalId,
      changes,
      explanation,
      timestamp: Date.now(),
    };

    this.pendingProposal = proposal;
    return proposal;
  }

  private parseProposedChanges(
    output: string,
    originals: { path: string; content: string }[]
  ): FileChange[] {
    const changes: FileChange[] = [];
    const changeRegex = /\/\/\s*CHANGE:\s*(.+?)\n```(?:\w*)\n([\s\S]*?)```\n\/\/\s*END CHANGE/g;
    let match;

    while ((match = changeRegex.exec(output)) !== null) {
      const filePath = match[1].trim();
      const proposed = match[2].trim();

      if (this.isProtected(filePath)) continue;

      const original = originals.find((f) => f.path === filePath)?.content || "";
      const diff = this.computeSimpleDiff(original, proposed);

      changes.push({ filePath, original, proposed, diff });
    }

    return changes;
  }

  private extractExplanation(output: string): string {
    const match = output.match(/EXPLANATION:\s*([\s\S]+?)$/);
    return match ? match[1].trim() : "Changes proposed by the AI.";
  }

  private computeSimpleDiff(original: string, proposed: string): string {
    const origLines = original.split("\n");
    const propLines = proposed.split("\n");
    const diff: string[] = [];

    const maxLen = Math.max(origLines.length, propLines.length);
    for (let i = 0; i < maxLen; i++) {
      const origLine = origLines[i];
      const propLine = propLines[i];

      if (origLine === undefined && propLine !== undefined) {
        diff.push(`+ ${propLine}`);
      } else if (origLine !== undefined && propLine === undefined) {
        diff.push(`- ${origLine}`);
      } else if (origLine !== propLine) {
        diff.push(`- ${origLine}`);
        diff.push(`+ ${propLine}`);
      }
    }

    return diff.join("\n");
  }

  getPendingProposal(): ProposalResult | null {
    return this.pendingProposal;
  }

  applyProposal(proposalId: string): { applied: number; errors: string[]; snapshotId: string } {
    if (!this.pendingProposal || this.pendingProposal.id !== proposalId) {
      return { applied: 0, errors: ["No matching pending proposal"], snapshotId: "" };
    }

    const proposal = this.pendingProposal;
    const affectedFiles = proposal.changes.map((c) => c.filePath);

    const snapshot = this.createSnapshot(
      `Before self-edit: ${proposal.explanation.slice(0, 80)}`,
      affectedFiles
    );

    let applied = 0;
    const errors: string[] = [];

    for (const change of proposal.changes) {
      if (this.isProtected(change.filePath)) {
        errors.push(`${change.filePath}: protected file`);
        continue;
      }

      try {
        const fullPath = path.resolve(WORKSPACE_ROOT, change.filePath);
        if (!fullPath.startsWith(WORKSPACE_ROOT)) {
          errors.push(`${change.filePath}: path outside workspace`);
          continue;
        }
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(fullPath, change.proposed);
        applied++;
      } catch (e) {
        errors.push(`${change.filePath}: ${getErrorMessage(e)}`);
      }
    }

    this.pendingProposal = null;
    this.log("Proposal applied", { proposalId, applied, errors: errors.length, snapshotId: snapshot.id });

    return { applied, errors, snapshotId: snapshot.id };
  }

  async applyWithBootTest(proposalId: string): Promise<{
    applied: number;
    errors: string[];
    snapshotId: string;
    bootTestPassed: boolean;
    rolledBack: boolean;
    bootError?: string;
  }> {
    const result = this.applyProposal(proposalId);
    if (result.applied === 0) {
      return { ...result, bootTestPassed: false, rolledBack: false };
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));

    const bootResult = await this.runBootTest();
    if (bootResult.ok) {
      return { ...result, bootTestPassed: true, rolledBack: false };
    }

    this.logWarn("Boot test failed, auto-rolling back", { snapshotId: result.snapshotId, error: bootResult.error });
    const restoreResult = this.restoreSnapshot(result.snapshotId);
    return {
      ...result,
      bootTestPassed: false,
      rolledBack: restoreResult.restored > 0,
      bootError: bootResult.error || "Health check failed",
    };
  }

  private async runBootTest(): Promise<{ ok: boolean; error?: string }> {
    const http = await import("http");
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve({ ok: false, error: "Health check timed out after 5s" });
      }, 5000);

      const request = http.request(
        { hostname: "127.0.0.1", port: 5000, path: "/api/health", method: "GET", timeout: 4000 },
        (response) => {
          clearTimeout(timeout);
          resolve({ ok: response.statusCode === 200 });
        }
      );

      request.on("error", (err) => {
        clearTimeout(timeout);
        resolve({ ok: false, error: err.message });
      });

      request.end();
    });
  }

  discardProposal(): void {
    this.pendingProposal = null;
  }

  getProtectedFiles(): string[] {
    return [...PROTECTED_PATTERNS];
  }

  private inferRelevantFiles(prompt: string): string[] {
    const allFiles = this.listEditableFiles();
    const lower = prompt.toLowerCase();

    const keywords: Record<string, string[]> = {
      "settings": ["client/src/pages/settings.tsx", "client/src/components/settings"],
      "home": ["client/src/pages/home.tsx", "client/src/components/home"],
      "chat": ["client/src/components/chat", "client/src/pages/home.tsx"],
      "preview": ["client/src/pages/preview.tsx", "client/src/components/preview"],
      "analytics": ["client/src/pages/analytics.tsx"],
      "agents": ["client/src/pages/agents.tsx"],
      "theme": ["client/src/hooks/use-theme.ts", "client/src/index.css"],
      "style": ["client/src/index.css"],
      "generation": ["server/services/chat-generation.service.ts"],
      "routing": ["server/services/smart-model-routing.service.ts"],
      "header": ["client/src/components/home-header.tsx"],
      "sidebar": ["client/src/components/app-sidebar.tsx"],
      "schema": ["shared/schema"],
      "api": ["server/routes"],
    };

    const relevant = new Set<string>();

    for (const [keyword, paths] of Object.entries(keywords)) {
      if (lower.includes(keyword)) {
        for (const p of paths) {
          for (const f of allFiles) {
            if (f.startsWith(p)) {
              relevant.add(f);
            }
          }
        }
      }
    }

    if (relevant.size === 0) {
      return allFiles.slice(0, 10);
    }

    return Array.from(relevant).slice(0, 15);
  }
}

export const selfEditService = new SelfEditService();
