import { BaseService } from "../lib/base-service";
import { storage } from "../storage";
import { eventBus } from "../lib/event-bus";
import type { GeneratedFile, FileDiff, SnapshotTrigger, ProjectSnapshot } from "@shared/schema";

const SINGLE_FILE_PATH = "App.tsx";

class SnapshotService extends BaseService {
  constructor() {
    super("SnapshotService");
    this.listenForEvents();
  }

  destroy(): void {
    this.log("SnapshotService destroyed");
  }

  private listenForEvents(): void {
    eventBus.on("generation:completed", async (payload) => {
      try {
        await this.captureSnapshot(payload.projectId, "generation", "Code generation completed");
      } catch (err) {
        this.logError("Failed to capture generation snapshot", { error: String(err) });
      }
    });

    eventBus.on("autofix:completed", async (payload) => {
      if (!payload.projectId || !payload.success) return;
      try {
        const label = `Autofix: ${payload.errorsFixed}/${payload.errorsFound} errors fixed`;
        await this.captureSnapshot(payload.projectId, "autofix", label);
      } catch (err) {
        this.logError("Failed to capture autofix snapshot", { error: String(err) });
      }
    });
  }

  private getProjectFiles(project: { generatedFiles?: GeneratedFile[] | null; generatedCode?: string | null }): GeneratedFile[] {
    const files = project.generatedFiles;
    if (files && files.length > 0) return files;

    if (project.generatedCode) {
      return [{ path: SINGLE_FILE_PATH, content: project.generatedCode }];
    }

    return [];
  }

  async captureSnapshot(
    projectId: string,
    trigger: SnapshotTrigger,
    label: string
  ): Promise<ProjectSnapshot | null> {
    try {
      const project = await storage.getProject(projectId);
      if (!project) return null;

      const currentFiles = this.getProjectFiles(project);

      const allSnapshots = await storage.getProjectSnapshots(projectId, 100000);
      const previousFiles = this.replaySnapshots(allSnapshots);
      const diff = this.computeDiff(previousFiles, currentFiles);

      if (diff.added.length === 0 && diff.modified.length === 0 && diff.deleted.length === 0) {
        return null;
      }

      const snapshot = await storage.createProjectSnapshot({
        projectId,
        label,
        trigger,
        fileDiff: diff,
      });

      this.log("Snapshot created", {
        projectId,
        snapshotNumber: snapshot.snapshotNumber,
        trigger,
        added: diff.added.length,
        modified: diff.modified.length,
        deleted: diff.deleted.length,
      });

      return snapshot;
    } catch (err) {
      this.logError("Failed to capture snapshot", { error: String(err), projectId });
      return null;
    }
  }

  computeDiff(
    previousFiles: GeneratedFile[],
    currentFiles: GeneratedFile[]
  ): FileDiff {
    const prevMap = new Map(previousFiles.map(f => [f.path, f.content]));
    const currMap = new Map(currentFiles.map(f => [f.path, f.content]));

    const added: FileDiff["added"] = [];
    const modified: FileDiff["modified"] = [];
    const deleted: FileDiff["deleted"] = [];

    for (const [path, content] of currMap) {
      const prev = prevMap.get(path);
      if (prev === undefined) {
        added.push({ path, content });
      } else if (prev !== content) {
        modified.push({ path, content, previousContent: prev });
      }
    }

    for (const [path, content] of prevMap) {
      if (!currMap.has(path)) {
        deleted.push({ path, previousContent: content });
      }
    }

    return { added, modified, deleted };
  }

  private replaySnapshots(snapshots: ProjectSnapshot[]): GeneratedFile[] {
    if (snapshots.length === 0) return [];

    const sorted = [...snapshots].sort((a, b) => a.snapshotNumber - b.snapshotNumber);
    const fileMap = new Map<string, string>();

    for (const snapshot of sorted) {
      const diff = snapshot.fileDiff;
      for (const added of diff.added) {
        fileMap.set(added.path, added.content);
      }
      for (const mod of diff.modified) {
        fileMap.set(mod.path, mod.content);
      }
      for (const del of diff.deleted) {
        fileMap.delete(del.path);
      }
    }

    return Array.from(fileMap.entries()).map(([path, content]) => ({ path, content }));
  }

  async restoreSnapshot(
    projectId: string,
    snapshotId: string
  ): Promise<{ success: boolean; restoredFiles: GeneratedFile[] } | null> {
    const targetSnapshot = await storage.getProjectSnapshot(snapshotId);
    if (!targetSnapshot || targetSnapshot.projectId !== projectId) return null;

    const project = await storage.getProject(projectId);
    if (!project) return null;

    const currentFiles = this.getProjectFiles(project);

    const allSnapshots = await storage.getProjectSnapshots(projectId, 100000);
    const sortedSnapshots = allSnapshots.sort((a, b) => a.snapshotNumber - b.snapshotNumber);

    const fileMap = new Map<string, string>();
    for (const snapshot of sortedSnapshots) {
      if (snapshot.snapshotNumber > targetSnapshot.snapshotNumber) break;

      const diff = snapshot.fileDiff;
      for (const added of diff.added) {
        fileMap.set(added.path, added.content);
      }
      for (const mod of diff.modified) {
        fileMap.set(mod.path, mod.content);
      }
      for (const del of diff.deleted) {
        fileMap.delete(del.path);
      }
    }

    const restoredFiles: GeneratedFile[] = Array.from(fileMap.entries()).map(([path, content]) => ({ path, content }));

    const restoreDiff = this.computeDiff(currentFiles, restoredFiles);
    if (restoreDiff.added.length > 0 || restoreDiff.modified.length > 0 || restoreDiff.deleted.length > 0) {
      await storage.createProjectSnapshot({
        projectId,
        label: `Restored to snapshot #${targetSnapshot.snapshotNumber}`,
        trigger: "restore",
        fileDiff: restoreDiff,
      });
    }

    const updatePayload: Record<string, unknown> = { generatedFiles: restoredFiles };
    const entryFile = restoredFiles.find(f => f.path === SINGLE_FILE_PATH) || restoredFiles[0];
    if (entryFile) {
      updatePayload.generatedCode = entryFile.content;
    } else {
      updatePayload.generatedCode = "";
    }
    await storage.updateProject(projectId, updatePayload);

    return { success: true, restoredFiles };
  }

  async getTimeline(projectId: string, limit = 50, offset = 0): Promise<ProjectSnapshot[]> {
    return storage.getProjectSnapshots(projectId, limit, offset);
  }
}

export const snapshotService = new SnapshotService();
