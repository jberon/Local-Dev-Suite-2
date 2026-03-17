import { Router } from "express";
import { designCanvasService } from "../services/design-canvas.service";

const router = Router();

router.get("/:projectId/canvas", async (req, res) => {
  try {
    const state = await designCanvasService.getCanvasState(req.params.projectId);
    res.json(state);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/:projectId/canvas/frames", async (req, res) => {
  try {
    const frame = await designCanvasService.createFrame({
      projectId: req.params.projectId,
      ...req.body,
    });
    res.json(frame);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch("/:projectId/canvas/frames/:frameId", async (req, res) => {
  try {
    const frame = await designCanvasService.updateFrame(req.params.frameId, req.body);
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }
    res.json(frame);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:projectId/canvas/frames/:frameId", async (req, res) => {
  try {
    await designCanvasService.deleteFrame(req.params.frameId);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/:projectId/canvas/frames/:frameId/approve", async (req, res) => {
  try {
    const frame = await designCanvasService.approveFrame(req.params.frameId);
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }
    res.json(frame);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/:projectId/canvas/frames/:frameId/generate", async (req, res) => {
  try {
    const { prompt } = req.body;
    const frame = await designCanvasService.getFrame(req.params.frameId);
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }

    await designCanvasService.updateFrame(req.params.frameId, {
      status: "generating",
      prompt: prompt || frame.prompt,
    });

    const generationPrompt = prompt || frame.prompt || frame.label;

    try {
      const { chatGenerationService } = await import("../services/chat-generation.service");
      const result = await chatGenerationService.generateDesignFrame({
        prompt: generationPrompt,
        viewportSize: frame.viewportSize as string,
        viewportWidth: frame.viewportWidth,
        viewportHeight: frame.viewportHeight,
      });

      const updated = await designCanvasService.updateFrame(req.params.frameId, {
        generatedCode: result.code,
        status: "ready",
        prompt: generationPrompt,
      });

      res.json(updated);
    } catch (genError: any) {
      const updated = await designCanvasService.updateFrame(req.params.frameId, {
        status: "failed",
        error: genError.message,
      });
      res.json(updated);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/:projectId/canvas/annotations", async (req, res) => {
  try {
    const annotation = await designCanvasService.createAnnotation({
      projectId: req.params.projectId,
      ...req.body,
    });
    res.json(annotation);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch("/:projectId/canvas/annotations/:annotationId", async (req, res) => {
  try {
    const annotation = await designCanvasService.updateAnnotation(req.params.annotationId, req.body);
    if (!annotation) {
      res.status(404).json({ error: "Annotation not found" });
      return;
    }
    res.json(annotation);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:projectId/canvas/annotations/:annotationId", async (req, res) => {
  try {
    await designCanvasService.deleteAnnotation(req.params.annotationId);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
