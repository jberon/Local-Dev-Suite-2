import { Router } from "express";
import { asyncHandler } from "../lib/async-handler";
import { templateGalleryService } from "../services/template-gallery.service";
import { codeScaffoldLibraryService } from "../services/code-scaffold-library.service";
import { getErrorMessage } from "../lib/errors";

const router = Router();

router.get("/", asyncHandler((_req, res) => {
  try {
    res.json(templateGalleryService.getTemplates());
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/categories", asyncHandler((_req, res) => {
  try {
    res.json(templateGalleryService.getCategories());
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/search", asyncHandler((req, res) => {
  try {
    const query = String(req.query.q || "");
    res.json(templateGalleryService.searchTemplates(query));
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:id", asyncHandler((req, res) => {
  try {
    const template = templateGalleryService.getTemplate(req.params.id as string);
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/scaffolds", asyncHandler((_req, res) => {
  try {
    res.json(codeScaffoldLibraryService.getAll().map(s => ({
      id: s.id,
      name: s.name,
      description: s.description,
      category: s.category,
      tags: s.tags,
      successRate: s.successRate,
      usageCount: s.usageCount,
    })));
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/scaffolds/stats", asyncHandler((_req, res) => {
  try {
    res.json(codeScaffoldLibraryService.getStats());
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/scaffolds/match", asyncHandler((req, res) => {
  try {
    const prompt = String(req.query.prompt || "");
    if (!prompt) return res.status(400).json({ error: "prompt query param required" });
    const matches = codeScaffoldLibraryService.findRelevantScaffolds(prompt);
    res.json(matches.map(m => ({
      id: m.scaffold.id,
      name: m.scaffold.name,
      category: m.scaffold.category,
      relevance: m.relevance,
      reason: m.reason,
    })));
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

export default router;
