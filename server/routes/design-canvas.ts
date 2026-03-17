import { Router } from "express";
import { designCanvasService } from "../services/design-canvas.service";
import { storage } from "../storage";
import { getErrorMessage } from "../lib/errors";

const router = Router();

router.get("/:projectId/canvas", async (req, res) => {
  try {
    const state = await designCanvasService.getCanvasState(req.params.projectId);
    res.json(state);
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post("/:projectId/canvas/frames", async (req, res) => {
  try {
    const { label, prompt, viewportSize, viewportWidth, viewportHeight, posX, posY, width, height } = req.body;
    if (!label || typeof label !== "string") {
      res.status(400).json({ error: "label is required" });
      return;
    }
    const frame = await designCanvasService.createFrame({
      projectId: req.params.projectId,
      label,
      prompt,
      viewportSize,
      viewportWidth,
      viewportHeight,
      posX,
      posY,
      width,
      height,
    });
    res.json(frame);
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.patch("/:projectId/canvas/frames/:frameId", async (req, res) => {
  try {
    const { label, prompt, posX, posY, width, height, viewportSize, viewportWidth, viewportHeight } = req.body;
    const frame = await designCanvasService.updateFrame(req.params.projectId, req.params.frameId, {
      label,
      prompt,
      posX,
      posY,
      width,
      height,
      viewportSize,
      viewportWidth,
      viewportHeight,
    });
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }
    res.json(frame);
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.delete("/:projectId/canvas/frames/:frameId", async (req, res) => {
  try {
    await designCanvasService.deleteFrame(req.params.projectId, req.params.frameId);
    res.json({ success: true });
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post("/:projectId/canvas/frames/:frameId/approve", async (req, res) => {
  try {
    const frame = await designCanvasService.approveFrame(req.params.projectId, req.params.frameId);
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }
    res.json(frame);
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post("/:projectId/canvas/frames/:frameId/generate", async (req, res) => {
  try {
    const { prompt } = req.body;
    const { projectId, frameId } = req.params;
    const frame = await designCanvasService.getFrame(projectId, frameId);
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }

    await designCanvasService.updateFrame(projectId, frameId, {
      status: "generating",
      prompt: prompt || frame.prompt,
    });

    const generationPrompt = prompt || frame.prompt || frame.label;

    try {
      const { chatGenerationService } = await import("../services/chat-generation.service");
      const result = await chatGenerationService.generateDesignFrame({
        prompt: generationPrompt,
        viewportSize: frame.viewportSize,
        viewportWidth: frame.viewportWidth,
        viewportHeight: frame.viewportHeight,
      });

      const updated = await designCanvasService.updateFrame(projectId, frameId, {
        generatedCode: result.code,
        status: "ready",
        prompt: generationPrompt,
      });

      res.json(updated);
    } catch (genErr: unknown) {
      const updated = await designCanvasService.updateFrame(projectId, frameId, {
        status: "failed",
        error: getErrorMessage(genErr),
      });
      res.json(updated);
    }
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post("/:projectId/canvas/frames/:frameId/promote", async (req, res) => {
  try {
    const { projectId, frameId } = req.params;
    const frame = await designCanvasService.getFrame(projectId, frameId);
    if (!frame) {
      res.status(404).json({ error: "Frame not found" });
      return;
    }
    if (!frame.generatedCode) {
      res.status(400).json({ error: "Frame has no generated code to promote" });
      return;
    }

    const project = await storage.getProject(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    await storage.updateProject(projectId, {
      generatedCode: frame.generatedCode,
      updatedAt: Date.now(),
    });

    await designCanvasService.updateFrame(projectId, frameId, { status: "approved" });

    res.json({ success: true, promoted: true });
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post("/:projectId/canvas/annotations", async (req, res) => {
  try {
    const { type, content, posX, posY, width, height, arrowFrom, arrowTo, color } = req.body;
    const annotationType = type || "text";
    if (annotationType === "text" && (!content || typeof content !== "string")) {
      res.status(400).json({ error: "content is required for text annotations" });
      return;
    }
    const annotation = await designCanvasService.createAnnotation({
      projectId: req.params.projectId,
      type: annotationType,
      content: content || "",
      posX,
      posY,
      width,
      height,
      arrowFrom,
      arrowTo,
      color,
    });
    res.json(annotation);
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.patch("/:projectId/canvas/annotations/:annotationId", async (req, res) => {
  try {
    const { content, posX, posY, width, height, arrowFrom, arrowTo, color } = req.body;
    const annotation = await designCanvasService.updateAnnotation(
      req.params.projectId,
      req.params.annotationId,
      { content, posX, posY, width, height, arrowFrom, arrowTo, color }
    );
    if (!annotation) {
      res.status(404).json({ error: "Annotation not found" });
      return;
    }
    res.json(annotation);
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.delete("/:projectId/canvas/annotations/:annotationId", async (req, res) => {
  try {
    await designCanvasService.deleteAnnotation(req.params.projectId, req.params.annotationId);
    res.json({ success: true });
  } catch (err: unknown) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

export default router;
