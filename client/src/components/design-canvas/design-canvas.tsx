import { useState, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Smartphone,
  Tablet,
  Monitor,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Type,
  ArrowRight,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { apiRequest, queryClient as qc } from "@/lib/queryClient";
import { CanvasFrame } from "./canvas-frame";
import { CanvasAnnotation } from "./canvas-annotation";
import type { DesignCanvasFrame, DesignCanvasAnnotation } from "@shared/schema";

interface DesignCanvasProps {
  projectId: string;
  onUseDesign?: (code: string) => void;
  onClose: () => void;
}

const VIEWPORT_PRESETS = {
  mobile: { w: 375, h: 667, label: "Mobile" },
  tablet: { w: 768, h: 1024, label: "Tablet" },
  desktop: { w: 1280, h: 800, label: "Desktop" },
} as const;

type ViewportKey = keyof typeof VIEWPORT_PRESETS;

interface CanvasState {
  frames: DesignCanvasFrame[];
  annotations: DesignCanvasAnnotation[];
}

export function DesignCanvas({ projectId, onUseDesign, onClose }: DesignCanvasProps) {
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.6);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [addMode, setAddMode] = useState<"frame" | "text" | "arrow" | null>(null);
  const [selectedViewport, setSelectedViewport] = useState<ViewportKey>("desktop");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [arrowStart, setArrowStart] = useState<{ x: number; y: number } | null>(null);

  const canvasQueryKey = ["/api/projects", projectId, "canvas"];

  const { data: canvasState, isLoading } = useQuery<CanvasState>({
    queryKey: canvasQueryKey,
  });

  const frames = canvasState?.frames || [];
  const annotations = canvasState?.annotations || [];

  const invalidateCanvas = () => queryClient.invalidateQueries({ queryKey: canvasQueryKey });

  const createFrameMutation = useMutation({
    mutationFn: async (data: { label: string; viewportSize: string; posX: number; posY: number; width: number; height: number }) => {
      const vp = VIEWPORT_PRESETS[data.viewportSize as ViewportKey] || VIEWPORT_PRESETS.desktop;
      const res = await apiRequest("POST", `/api/projects/${projectId}/canvas/frames`, {
        ...data,
        viewportWidth: vp.w,
        viewportHeight: vp.h,
      });
      return res.json() as Promise<DesignCanvasFrame>;
    },
    onSuccess: invalidateCanvas,
  });

  const updateFrameMutation = useMutation({
    mutationFn: async ({ frameId, updates }: { frameId: string; updates: Partial<Pick<DesignCanvasFrame, "label" | "posX" | "posY" | "width" | "height" | "viewportSize" | "viewportWidth" | "viewportHeight">> }) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/canvas/frames/${frameId}`, updates);
      return res.json() as Promise<DesignCanvasFrame>;
    },
    onSuccess: invalidateCanvas,
  });

  const deleteFrameMutation = useMutation({
    mutationFn: async (frameId: string) => {
      await apiRequest("DELETE", `/api/projects/${projectId}/canvas/frames/${frameId}`);
    },
    onSuccess: invalidateCanvas,
  });

  const generateFrameMutation = useMutation({
    mutationFn: async ({ frameId, prompt }: { frameId: string; prompt: string }) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/canvas/frames/${frameId}/generate`, { prompt });
      return res.json() as Promise<DesignCanvasFrame>;
    },
    onSuccess: invalidateCanvas,
  });

  const approveFrameMutation = useMutation({
    mutationFn: async (frameId: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/canvas/frames/${frameId}/approve`);
      return res.json() as Promise<DesignCanvasFrame>;
    },
    onSuccess: invalidateCanvas,
  });

  const promoteFrameMutation = useMutation({
    mutationFn: async (frameId: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/canvas/frames/${frameId}/promote`);
      return res.json() as Promise<{ success: boolean; promoted: boolean }>;
    },
    onSuccess: () => {
      invalidateCanvas();
      qc.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });

  const createAnnotationMutation = useMutation({
    mutationFn: async (data: { type: string; content: string; posX: number; posY: number; width?: number; height?: number; arrowFrom?: { x: number; y: number }; arrowTo?: { x: number; y: number } }) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/canvas/annotations`, data);
      return res.json() as Promise<DesignCanvasAnnotation>;
    },
    onSuccess: invalidateCanvas,
  });

  const updateAnnotationMutation = useMutation({
    mutationFn: async ({ annotationId, updates }: { annotationId: string; updates: Partial<Pick<DesignCanvasAnnotation, "content" | "posX" | "posY" | "width" | "height">> }) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/canvas/annotations/${annotationId}`, updates);
      return res.json() as Promise<DesignCanvasAnnotation>;
    },
    onSuccess: invalidateCanvas,
  });

  const deleteAnnotationMutation = useMutation({
    mutationFn: async (annotationId: string) => {
      await apiRequest("DELETE", `/api/projects/${projectId}/canvas/annotations/${annotationId}`);
    },
    onSuccess: invalidateCanvas,
  });

  const canvasToWorld = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }, [pan, zoom]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    setZoom(prev => Math.min(2, Math.max(0.1, prev + delta)));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.target === canvasRef.current || (e.target as HTMLElement).dataset.canvasBg === "true") {
      const world = canvasToWorld(e.clientX, e.clientY);

      if (addMode === "text") {
        createAnnotationMutation.mutate({
          type: "text",
          content: "New note",
          posX: Math.round(world.x),
          posY: Math.round(world.y),
          width: 200,
          height: 40,
        });
        setAddMode(null);
        return;
      }

      if (addMode === "arrow") {
        if (!arrowStart) {
          setArrowStart(world);
        } else {
          createAnnotationMutation.mutate({
            type: "arrow",
            content: "",
            posX: Math.round(Math.min(arrowStart.x, world.x)),
            posY: Math.round(Math.min(arrowStart.y, world.y)),
            arrowFrom: { x: Math.round(arrowStart.x), y: Math.round(arrowStart.y) },
            arrowTo: { x: Math.round(world.x), y: Math.round(world.y) },
          });
          setArrowStart(null);
          setAddMode(null);
        }
        return;
      }

      if (addMode === "frame") {
        const vp = VIEWPORT_PRESETS[selectedViewport];
        createFrameMutation.mutate({
          label: `${vp.label} Frame ${frames.length + 1}`,
          viewportSize: selectedViewport,
          posX: Math.round(world.x),
          posY: Math.round(world.y),
          width: Math.round(vp.w * 0.35),
          height: Math.round(vp.h * 0.35),
        });
        setAddMode(null);
        return;
      }

      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  }, [addMode, pan, zoom, selectedViewport, frames.length, arrowStart, canvasToWorld, createFrameMutation, createAnnotationMutation]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
    }
    if (draggingId && canvasRef.current) {
      const world = canvasToWorld(e.clientX, e.clientY);
      setDragPos({ x: world.x - dragOffset.x, y: world.y - dragOffset.y });
    }
  }, [isPanning, panStart, draggingId, dragOffset, canvasToWorld]);

  const handleMouseUp = useCallback(() => {
    if (draggingId && dragPos) {
      const posX = Math.round(dragPos.x);
      const posY = Math.round(dragPos.y);
      const isFrame = frames.some(f => f.id === draggingId);
      if (isFrame) {
        updateFrameMutation.mutate({ frameId: draggingId, updates: { posX, posY } });
      } else {
        updateAnnotationMutation.mutate({ annotationId: draggingId, updates: { posX, posY } });
      }
    }
    setIsPanning(false);
    setDraggingId(null);
    setDragPos(null);
  }, [draggingId, dragPos, frames, updateFrameMutation, updateAnnotationMutation]);

  const handleDragStart = useCallback((id: string, offsetX: number, offsetY: number) => {
    setDraggingId(id);
    setDragOffset({ x: offsetX, y: offsetY });
  }, []);

  const fitToView = useCallback(() => {
    if (frames.length === 0 && annotations.length === 0) {
      setPan({ x: 0, y: 0 });
      setZoom(0.6);
      return;
    }
    const allItems = [
      ...frames.map(f => ({ x: f.posX, y: f.posY, w: f.width, h: f.height })),
      ...annotations.map(a => ({ x: a.posX, y: a.posY, w: a.width, h: a.height })),
    ];
    const minX = Math.min(...allItems.map(i => i.x));
    const minY = Math.min(...allItems.map(i => i.y));
    const maxX = Math.max(...allItems.map(i => i.x + i.w));
    const maxY = Math.max(...allItems.map(i => i.y + i.h));
    const contentW = maxX - minX + 100;
    const contentH = maxY - minY + 100;
    const container = canvasRef.current;
    if (!container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const newZoom = Math.min(cw / contentW, ch / contentH, 1);
    setZoom(Math.max(0.1, newZoom));
    setPan({
      x: (cw - contentW * newZoom) / 2 - minX * newZoom + 50 * newZoom,
      y: (ch - contentH * newZoom) / 2 - minY * newZoom + 50 * newZoom,
    });
  }, [frames, annotations]);

  const addFrameAtCenter = useCallback(() => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = (rect.width / 2 - pan.x) / zoom;
    const cy = (rect.height / 2 - pan.y) / zoom;
    const vp = VIEWPORT_PRESETS[selectedViewport];
    const w = Math.round(vp.w * 0.35);
    const h = Math.round(vp.h * 0.35);
    createFrameMutation.mutate({
      label: `${vp.label} Frame ${frames.length + 1}`,
      viewportSize: selectedViewport,
      posX: Math.round(cx - w / 2),
      posY: Math.round(cy - h / 2),
      width: w,
      height: h,
    });
  }, [pan, zoom, selectedViewport, frames.length, createFrameMutation]);

  const handlePromoteDesign = useCallback((frameId: string, code: string) => {
    promoteFrameMutation.mutate(frameId, {
      onSuccess: () => {
        onUseDesign?.(code);
      },
    });
  }, [promoteFrameMutation, onUseDesign]);

  const getAddModeLabel = () => {
    if (addMode === "frame") return `Click to place a ${VIEWPORT_PRESETS[selectedViewport].label.toLowerCase()} design frame`;
    if (addMode === "text") return "Click to place a text note";
    if (addMode === "arrow" && !arrowStart) return "Click to set arrow start point";
    if (addMode === "arrow" && arrowStart) return "Click to set arrow end point";
    return "";
  };

  return (
    <div className="flex flex-col h-full bg-background" data-testid="design-canvas">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/40 bg-muted/30 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-tight">Design Canvas</span>
          <span className="text-xs text-muted-foreground">{frames.length} frame{frames.length !== 1 ? "s" : ""}</span>
        </div>

        <div className="flex items-center gap-1">
          <div className="flex items-center border rounded-lg p-0.5 mr-2">
            {(["mobile", "tablet", "desktop"] as const).map((vp) => {
              const Icon = vp === "mobile" ? Smartphone : vp === "tablet" ? Tablet : Monitor;
              return (
                <Tooltip key={vp}>
                  <TooltipTrigger asChild>
                    <Button
                      variant={selectedViewport === vp ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setSelectedViewport(vp)}
                      data-testid={`button-viewport-${vp}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{VIEWPORT_PRESETS[vp].label} ({VIEWPORT_PRESETS[vp].w}x{VIEWPORT_PRESETS[vp].h})</TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={addMode === "frame" ? "secondary" : "ghost"}
                size="icon"
                className="h-7 w-7"
                onClick={() => { setAddMode(addMode === "frame" ? null : "frame"); setArrowStart(null); }}
                data-testid="button-add-frame"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add frame (click on canvas)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={addMode === "text" ? "secondary" : "ghost"}
                size="icon"
                className="h-7 w-7"
                onClick={() => { setAddMode(addMode === "text" ? null : "text"); setArrowStart(null); }}
                data-testid="button-add-text"
              >
                <Type className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add text note (click on canvas)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={addMode === "arrow" ? "secondary" : "ghost"}
                size="icon"
                className="h-7 w-7"
                onClick={() => { setAddMode(addMode === "arrow" ? null : "arrow"); setArrowStart(null); }}
                data-testid="button-add-arrow"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add arrow (click start then end)</TooltipContent>
          </Tooltip>

          <div className="w-px h-5 bg-border/50 mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setZoom(z => Math.min(2, z + 0.1))}
                data-testid="button-zoom-in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>

          <span className="text-xs text-muted-foreground w-10 text-center tabular-nums" data-testid="text-zoom-level">
            {Math.round(zoom * 100)}%
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setZoom(z => Math.max(0.1, z - 0.1))}
                data-testid="button-zoom-out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={fitToView}
                data-testid="button-fit-view"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fit to view</TooltipContent>
          </Tooltip>

          <div className="w-px h-5 bg-border/50 mx-1" />

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
            data-testid="button-close-canvas"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {addMode && (
        <div className="px-3 py-1.5 bg-primary/10 border-b border-primary/20 flex items-center gap-2">
          <span className="text-xs text-primary font-medium">
            {getAddModeLabel()}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-5 text-xs px-1.5"
            onClick={() => { setAddMode(null); setArrowStart(null); }}
          >
            Cancel
          </Button>
        </div>
      )}

      <div
        ref={canvasRef}
        className={`flex-1 overflow-hidden relative ${addMode ? "cursor-crosshair" : isPanning ? "cursor-grabbing" : "cursor-grab"}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        data-testid="canvas-viewport"
      >
        <div
          className="absolute inset-0"
          data-canvas-bg="true"
          style={{
            backgroundImage: `radial-gradient(circle, hsl(var(--border) / 0.3) 1px, transparent 1px)`,
            backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        />

        <div
          className="absolute"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
          }}
        >
          {annotations.map((annotation) => {
            const isDragging = draggingId === annotation.id && dragPos;
            const displayAnnotation = isDragging
              ? { ...annotation, posX: Math.round(dragPos.x), posY: Math.round(dragPos.y) }
              : annotation;
            return (
              <CanvasAnnotation
                key={annotation.id}
                annotation={displayAnnotation}
                onUpdate={(updates) => updateAnnotationMutation.mutate({ annotationId: annotation.id, updates })}
                onDelete={() => deleteAnnotationMutation.mutate(annotation.id)}
                onDragStart={(ox, oy) => handleDragStart(annotation.id, ox, oy)}
              />
            );
          })}

          {frames.map((frame) => {
            const isDragging = draggingId === frame.id && dragPos;
            const displayFrame = isDragging
              ? { ...frame, posX: Math.round(dragPos.x), posY: Math.round(dragPos.y) }
              : frame;
            return (
              <CanvasFrame
                key={frame.id}
                frame={displayFrame}
                onGenerate={(prompt) => generateFrameMutation.mutate({ frameId: frame.id, prompt })}
                onApprove={() => approveFrameMutation.mutate(frame.id)}
                onDelete={() => deleteFrameMutation.mutate(frame.id)}
                onUpdate={(updates) => updateFrameMutation.mutate({ frameId: frame.id, updates })}
                onPromoteDesign={(code) => handlePromoteDesign(frame.id, code)}
                onDragStart={(ox, oy) => handleDragStart(frame.id, ox, oy)}
                isGenerating={generateFrameMutation.isPending && generateFrameMutation.variables?.frameId === frame.id}
                isPromoting={promoteFrameMutation.isPending && promoteFrameMutation.variables === frame.id}
              />
            );
          })}
        </div>

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Loading canvas...</span>
            </div>
          </div>
        )}

        {!isLoading && frames.length === 0 && annotations.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center pointer-events-auto">
              <Monitor className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
              <p className="text-sm font-medium text-muted-foreground mb-1">
                Empty canvas
              </p>
              <p className="text-xs text-muted-foreground/60 mb-4 max-w-[280px]">
                Create design frames to explore and compare UI mockups before building
              </p>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={addFrameAtCenter}
                data-testid="button-add-first-frame"
              >
                <Plus className="h-3.5 w-3.5" />
                Add first frame
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
