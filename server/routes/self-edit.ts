import { Router } from "express";
import { selfEditService } from "../services/self-edit.service";
import { logger } from "../lib/logger";

const router = Router();

router.get("/files", async (_req, res) => {
  try {
    const directory = typeof _req.query.dir === "string" ? _req.query.dir : undefined;
    const files = selfEditService.listEditableFiles(directory);
    res.json({ files });
  } catch (error) {
    logger.error("[self-edit] Failed to list files", { error });
    res.status(500).json({ error: "Failed to list files" });
  }
});

router.get("/protected", (_req, res) => {
  res.json({ protected: selfEditService.getProtectedFiles() });
});

router.post("/read-file", async (req, res) => {
  try {
    const { filePath } = req.body;
    if (!filePath || typeof filePath !== "string") {
      res.status(400).json({ error: "filePath is required" });
      return;
    }
    if (selfEditService.isProtected(filePath)) {
      res.status(403).json({ error: "This file is protected and cannot be viewed for editing" });
      return;
    }
    const content = selfEditService.readFile(filePath);
    if (content === null) {
      res.status(404).json({ error: "File not found" });
      return;
    }
    res.json({ filePath, content });
  } catch (error) {
    logger.error("[self-edit] Failed to read file", { error });
    res.status(500).json({ error: "Failed to read file" });
  }
});

router.post("/propose", async (req, res) => {
  try {
    const { prompt, settings, targetFiles } = req.body;
    if (!prompt || typeof prompt !== "string") {
      res.status(400).json({ error: "prompt is required" });
      return;
    }
    if (!settings || !settings.endpoint) {
      res.status(400).json({ error: "LLM settings with endpoint are required" });
      return;
    }

    const proposal = await selfEditService.proposeChanges(prompt, settings, targetFiles);
    res.json({
      id: proposal.id,
      explanation: proposal.explanation,
      timestamp: proposal.timestamp,
      changes: proposal.changes.map((c) => ({
        filePath: c.filePath,
        diff: c.diff,
        linesAdded: c.diff.split("\n").filter((l) => l.startsWith("+ ")).length,
        linesRemoved: c.diff.split("\n").filter((l) => l.startsWith("- ")).length,
      })),
    });
  } catch (error) {
    logger.error("[self-edit] Failed to propose changes", { error });
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to propose changes" });
  }
});

router.get("/proposal", (_req, res) => {
  const proposal = selfEditService.getPendingProposal();
  if (!proposal) {
    res.json({ pending: false });
    return;
  }
  res.json({
    pending: true,
    id: proposal.id,
    explanation: proposal.explanation,
    timestamp: proposal.timestamp,
    changes: proposal.changes.map((c) => ({
      filePath: c.filePath,
      diff: c.diff,
      linesAdded: c.diff.split("\n").filter((l) => l.startsWith("+ ")).length,
      linesRemoved: c.diff.split("\n").filter((l) => l.startsWith("- ")).length,
    })),
  });
});

router.post("/apply", async (req, res) => {
  try {
    const { proposalId } = req.body;
    if (!proposalId || typeof proposalId !== "string") {
      res.status(400).json({ error: "proposalId is required" });
      return;
    }

    const result = await selfEditService.applyWithBootTest(proposalId);
    res.json(result);
  } catch (error) {
    logger.error("[self-edit] Failed to apply changes", { error });
    res.status(500).json({ error: "Failed to apply changes" });
  }
});

router.post("/discard", (_req, res) => {
  selfEditService.discardProposal();
  res.json({ discarded: true });
});

router.get("/snapshots", (_req, res) => {
  res.json({ snapshots: selfEditService.getSnapshots() });
});

router.post("/restore", async (req, res) => {
  try {
    const { snapshotId } = req.body;
    if (!snapshotId || typeof snapshotId !== "string") {
      res.status(400).json({ error: "snapshotId is required" });
      return;
    }

    const result = selfEditService.restoreSnapshot(snapshotId);
    res.json(result);
  } catch (error) {
    logger.error("[self-edit] Failed to restore snapshot", { error });
    res.status(500).json({ error: "Failed to restore snapshot" });
  }
});

router.post("/boot-test", async (_req, res) => {
  try {
    const http = await import("http");
    const testResult = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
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

    res.json(testResult);
  } catch (error) {
    res.json({ ok: false, error: error instanceof Error ? error.message : "Boot test failed" });
  }
});

export default router;
