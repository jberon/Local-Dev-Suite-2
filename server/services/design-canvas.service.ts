import { BaseService } from "../lib/base-service";
import { db } from "../db";
import { designCanvasFrames, designCanvasAnnotations } from "@shared/schema";
import type { DesignCanvasFrame, DesignCanvasAnnotation } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";

class DesignCanvasService extends BaseService {
  private static instance: DesignCanvasService;

  private constructor() {
    super("DesignCanvasService");
  }

  static getInstance(): DesignCanvasService {
    if (!DesignCanvasService.instance) {
      DesignCanvasService.instance = new DesignCanvasService();
    }
    return DesignCanvasService.instance;
  }

  async getFrames(projectId: string): Promise<DesignCanvasFrame[]> {
    const rows = await db
      .select()
      .from(designCanvasFrames)
      .where(eq(designCanvasFrames.projectId, projectId));
    return rows as unknown as DesignCanvasFrame[];
  }

  async getFrame(frameId: string): Promise<DesignCanvasFrame | undefined> {
    const [row] = await db
      .select()
      .from(designCanvasFrames)
      .where(eq(designCanvasFrames.id, frameId));
    return row as unknown as DesignCanvasFrame | undefined;
  }

  async createFrame(data: {
    projectId: string;
    label: string;
    prompt?: string;
    viewportSize?: string;
    viewportWidth?: number;
    viewportHeight?: number;
    posX?: number;
    posY?: number;
    width?: number;
    height?: number;
  }): Promise<DesignCanvasFrame> {
    const now = Date.now();
    const id = randomUUID();

    const viewportDefaults: Record<string, { w: number; h: number }> = {
      mobile: { w: 375, h: 667 },
      tablet: { w: 768, h: 1024 },
      desktop: { w: 1280, h: 800 },
    };
    const vp = viewportDefaults[data.viewportSize || "desktop"] || { w: 1280, h: 800 };

    const [row] = await db
      .insert(designCanvasFrames)
      .values({
        id,
        projectId: data.projectId,
        label: data.label,
        prompt: data.prompt || null,
        viewportSize: data.viewportSize || "desktop",
        viewportWidth: data.viewportWidth ?? vp.w,
        viewportHeight: data.viewportHeight ?? vp.h,
        posX: data.posX ?? 0,
        posY: data.posY ?? 0,
        width: data.width ?? 400,
        height: data.height ?? 300,
        status: "empty",
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.log("Created canvas frame", { id, projectId: data.projectId, label: data.label });
    return row as unknown as DesignCanvasFrame;
  }

  async updateFrame(
    frameId: string,
    updates: Partial<{
      label: string;
      prompt: string;
      generatedCode: string;
      viewportSize: string;
      viewportWidth: number;
      viewportHeight: number;
      posX: number;
      posY: number;
      width: number;
      height: number;
      status: string;
      error: string;
    }>
  ): Promise<DesignCanvasFrame | undefined> {
    const [row] = await db
      .update(designCanvasFrames)
      .set({ ...updates, updatedAt: Date.now() } as any)
      .where(eq(designCanvasFrames.id, frameId))
      .returning();
    return row as unknown as DesignCanvasFrame | undefined;
  }

  async deleteFrame(frameId: string): Promise<boolean> {
    const result = await db
      .delete(designCanvasFrames)
      .where(eq(designCanvasFrames.id, frameId));
    return true;
  }

  async approveFrame(frameId: string): Promise<DesignCanvasFrame | undefined> {
    return this.updateFrame(frameId, { status: "approved" });
  }

  async getAnnotations(projectId: string): Promise<DesignCanvasAnnotation[]> {
    const rows = await db
      .select()
      .from(designCanvasAnnotations)
      .where(eq(designCanvasAnnotations.projectId, projectId));
    return rows as unknown as DesignCanvasAnnotation[];
  }

  async createAnnotation(data: {
    projectId: string;
    type?: string;
    content: string;
    posX?: number;
    posY?: number;
    width?: number;
    height?: number;
    arrowFrom?: { x: number; y: number };
    arrowTo?: { x: number; y: number };
    color?: string;
  }): Promise<DesignCanvasAnnotation> {
    const id = randomUUID();
    const [row] = await db
      .insert(designCanvasAnnotations)
      .values({
        id,
        projectId: data.projectId,
        type: data.type || "text",
        content: data.content,
        posX: data.posX ?? 0,
        posY: data.posY ?? 0,
        width: data.width ?? 200,
        height: data.height ?? 40,
        arrowFrom: data.arrowFrom || null,
        arrowTo: data.arrowTo || null,
        color: data.color || "default",
        createdAt: Date.now(),
      })
      .returning();
    return row as unknown as DesignCanvasAnnotation;
  }

  async updateAnnotation(
    annotationId: string,
    updates: Partial<{
      content: string;
      posX: number;
      posY: number;
      width: number;
      height: number;
      arrowFrom: { x: number; y: number };
      arrowTo: { x: number; y: number };
      color: string;
    }>
  ): Promise<DesignCanvasAnnotation | undefined> {
    const [row] = await db
      .update(designCanvasAnnotations)
      .set(updates as any)
      .where(eq(designCanvasAnnotations.id, annotationId))
      .returning();
    return row as unknown as DesignCanvasAnnotation | undefined;
  }

  async deleteAnnotation(annotationId: string): Promise<boolean> {
    await db
      .delete(designCanvasAnnotations)
      .where(eq(designCanvasAnnotations.id, annotationId));
    return true;
  }

  async getCanvasState(projectId: string): Promise<{
    frames: DesignCanvasFrame[];
    annotations: DesignCanvasAnnotation[];
  }> {
    const [frames, annotations] = await Promise.all([
      this.getFrames(projectId),
      this.getAnnotations(projectId),
    ]);
    return { frames, annotations };
  }

  async deleteAllForProject(projectId: string): Promise<void> {
    await Promise.all([
      db.delete(designCanvasFrames).where(eq(designCanvasFrames.projectId, projectId)),
      db.delete(designCanvasAnnotations).where(eq(designCanvasAnnotations.projectId, projectId)),
    ]);
    this.log("Deleted all canvas data for project", { projectId });
  }
}

export const designCanvasService = DesignCanvasService.getInstance();
