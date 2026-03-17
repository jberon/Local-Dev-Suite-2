import { Router } from "express";
import { storage } from "../storage";
import { securityScannerService } from "../services/security-scanner.service";
import { computeSecurityScore } from "@shared/schema";

const router = Router();

router.post("/:projectId/security/scan", async (req, res) => {
  const { projectId } = req.params;
  const project = await storage.getProject(projectId);
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const files = project.generatedFiles && project.generatedFiles.length > 0
    ? project.generatedFiles.map(f => ({ path: f.path, content: f.content }))
    : project.generatedCode
      ? [{ path: "app.tsx", content: project.generatedCode }]
      : [];

  const dismissedFingerprints = await storage.getSecurityFindingFingerprints(projectId);

  await storage.clearUndismissedSecurityFindings(projectId);

  if (files.length === 0) {
    const persisted = await storage.getSecurityFindings(projectId);
    res.json({
      projectId,
      findings: persisted,
      scannedAt: Date.now(),
      scannedFiles: 0,
      totalIssues: 0,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 0,
      lowCount: 0,
      securityScore: computeSecurityScore(persisted),
    });
    return;
  }

  const result = securityScannerService.scanFiles(projectId, files);

  for (const finding of result.findings) {
    const fp = `${finding.ruleId}::${finding.filePath || ""}::${finding.line || 0}`;
    if (dismissedFingerprints.get(fp)) {
      continue;
    }
    await storage.createSecurityFinding({
      projectId: finding.projectId,
      ruleId: finding.ruleId,
      severity: finding.severity,
      category: finding.category,
      title: finding.title,
      description: finding.description,
      filePath: finding.filePath || undefined,
      line: finding.line || undefined,
      snippet: finding.snippet || undefined,
      suggestedFix: finding.suggestedFix || undefined,
      dismissed: false,
    });
  }

  const persisted = await storage.getSecurityFindings(projectId);
  const activeFindings = persisted.filter(f => !f.dismissed);
  res.json({
    ...result,
    findings: persisted,
    totalIssues: activeFindings.length,
    criticalCount: activeFindings.filter(f => f.severity === "critical").length,
    highCount: activeFindings.filter(f => f.severity === "high").length,
    mediumCount: activeFindings.filter(f => f.severity === "medium").length,
    lowCount: activeFindings.filter(f => f.severity === "low").length,
    securityScore: computeSecurityScore(activeFindings),
  });
});

router.get("/:projectId/security/findings", async (req, res) => {
  const { projectId } = req.params;
  const findings = await storage.getSecurityFindings(projectId);
  const score = computeSecurityScore(findings);
  res.json({ findings, securityScore: score });
});

router.patch("/:projectId/security/findings/:findingId/dismiss", async (req, res) => {
  const { projectId, findingId } = req.params;
  const updated = await storage.dismissSecurityFinding(projectId, findingId);
  if (!updated) {
    res.status(404).json({ error: "Finding not found" });
    return;
  }
  res.json(updated);
});

router.get("/security/rules", (_req, res) => {
  res.json(securityScannerService.getRules());
});

export default router;
