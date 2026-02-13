import { Router } from "express";
import { storage } from "../storage";
import { asyncHandler } from "../lib/async-handler";
import { promptEnhancerService } from "../services/prompt-enhancer.service";
import { reviewLearningService } from "../services/review-learning.service";
import { smartSuggestionsService } from "../services/smart-suggestions.service";
import { smartContextService } from "../services/smart-context.service";
import { feedbackLearningService } from "../services/feedback-learning.service";
import { projectStateService } from "../services/project-state.service";
import { logger } from "../lib/logger";

const router = Router();

router.get("/:id/intelligence/status", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const memory = smartContextService.getProjectMemory(projectId);
  const state = projectStateService.getState(projectId);
  const feedbackPatterns = feedbackLearningService.getProjectPatterns(projectId);
  const reviewLearnings = reviewLearningService.getLearnings(projectId);

  res.json({
    projectId,
    features: {
      promptEnhancement: { active: true, description: "Enriches prompts with project context, tech stack, and patterns" },
      reviewLearning: {
        active: true,
        description: "Learns from code reviews to prevent recurring issues",
        totalReviews: reviewLearnings?.totalReviews || 0,
        patternsLearned: reviewLearnings?.patterns.length || 0,
        averageScore: reviewLearnings ? Math.round(reviewLearnings.averageScore) : null,
      },
      conversationMemory: {
        active: true,
        description: "Remembers key decisions, preferences, and patterns across sessions",
        hasMemory: !!memory,
        keyDecisions: memory?.keyDecisions.length || 0,
        preferences: memory ? Object.keys(memory.userPreferences).length : 0,
        errorsTracked: memory?.errorsEncountered.length || 0,
      },
      smartSuggestions: { active: true, description: "Analyzes generated code and suggests improvements" },
      autoFix: { active: true, description: "Automatically validates and fixes code issues during generation" },
    },
    projectState: state ? {
      totalGenerations: state.totalGenerations,
      totalRefinements: state.totalRefinements,
      featuresBuilt: state.features.filter(f => f.status === "built" || f.status === "modified").length,
      healthStatus: state.health.renders ? "healthy" : "issues_detected",
    } : null,
    feedbackPatterns: feedbackPatterns.length,
  });
}));

router.get("/:id/intelligence/suggestions", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  if (!project.generatedCode) {
    return res.json({ suggestions: [], message: "No generated code to analyze" });
  }

  const suggestions = smartSuggestionsService.analyze(
    project.generatedCode,
    project.lastPrompt || project.name
  );

  res.json({ suggestions });
}));

router.get("/:id/intelligence/memory", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const memory = smartContextService.getProjectMemory(projectId);

  if (!memory) {
    if (project.messages && project.messages.length > 0) {
      const msgs = project.messages.map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        timestamp: m.timestamp,
      }));
      const updatedMemory = smartContextService.updateProjectMemory(projectId, msgs);
      return res.json({ memory: updatedMemory });
    }
    return res.json({ memory: null, message: "No conversation history to build memory from" });
  }

  res.json({ memory });
}));

router.get("/:id/intelligence/patterns", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const feedbackPatterns = feedbackLearningService.getProjectPatterns(projectId);
  const reviewLearnings = reviewLearningService.getLearnings(projectId);
  const feedbackStats = feedbackLearningService.getStats();

  res.json({
    feedbackPatterns: feedbackPatterns.map(p => ({
      id: p.id,
      category: p.category,
      pattern: p.pattern,
      replacement: p.replacement,
      frequency: p.frequency,
      confidence: Math.round(p.confidence * 100),
    })),
    reviewPatterns: reviewLearnings?.patterns.map(p => ({
      category: p.category,
      description: p.description,
      frequency: p.frequency,
      severity: p.severity,
      avoidInstruction: p.avoidInstruction,
    })) || [],
    stats: {
      totalFeedback: feedbackStats.totalFeedback,
      learnedPatterns: feedbackStats.learnedPatterns,
      applicationRate: feedbackStats.applicationRate,
      topCategories: feedbackStats.topCategories,
      totalReviews: reviewLearnings?.totalReviews || 0,
      averageReviewScore: reviewLearnings ? Math.round(reviewLearnings.averageScore) : null,
    },
  });
}));

router.post("/:id/intelligence/learn", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  await reviewLearningService.loadFromHistory(projectId);

  if (project.messages && project.messages.length > 0) {
    const msgs = project.messages.map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content,
      timestamp: m.timestamp,
    }));
    smartContextService.updateProjectMemory(projectId, msgs);
  }

  const memory = smartContextService.getProjectMemory(projectId);
  const reviewLearnings = reviewLearningService.getLearnings(projectId);
  const feedbackPatterns = feedbackLearningService.getProjectPatterns(projectId);

  res.json({
    success: true,
    summary: {
      memoryBuilt: !!memory,
      keyDecisions: memory?.keyDecisions.length || 0,
      reviewPatternsLearned: reviewLearnings?.patterns.length || 0,
      feedbackPatterns: feedbackPatterns.length,
    },
  });
}));

export default router;
