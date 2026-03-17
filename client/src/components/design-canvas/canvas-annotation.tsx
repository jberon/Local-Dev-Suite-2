import { useState, useRef, useEffect } from "react";
import { Trash2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DesignCanvasAnnotation } from "@shared/schema";

interface CanvasAnnotationProps {
  annotation: DesignCanvasAnnotation;
  onUpdate: (updates: Partial<Pick<DesignCanvasAnnotation, "content" | "posX" | "posY" | "width" | "height">>) => void;
  onDelete: () => void;
  onDragStart: (offsetX: number, offsetY: number) => void;
}

export function CanvasAnnotation({
  annotation,
  onUpdate,
  onDelete,
  onDragStart,
}: CanvasAnnotationProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(annotation.content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    if (editContent.trim() !== annotation.content) {
      onUpdate({ content: editContent.trim() });
    }
    setIsEditing(false);
  };

  const handleDragStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = (e.currentTarget as HTMLElement).closest("[data-testid]");
    if (el) {
      const rect = el.getBoundingClientRect();
      onDragStart(e.clientX - rect.left, e.clientY - rect.top);
    } else {
      onDragStart(0, 0);
    }
  };

  if (annotation.type === "arrow" && annotation.arrowFrom && annotation.arrowTo) {
    const from = annotation.arrowFrom;
    const to = annotation.arrowTo;
    const dx = to.x - from.x;
    const dy = to.y - from.y;

    const svgLeft = Math.min(from.x, to.x) - 10;
    const svgTop = Math.min(from.y, to.y) - 10;
    const svgW = Math.abs(dx) + 20;
    const svgH = Math.abs(dy) + 20;

    return (
      <div
        className="absolute group"
        style={{ left: svgLeft, top: svgTop, width: svgW, height: svgH }}
        data-testid={`canvas-annotation-${annotation.id}`}
      >
        <svg
          className="absolute inset-0"
          width={svgW}
          height={svgH}
        >
          <defs>
            <marker
              id={`arrowhead-${annotation.id}`}
              markerWidth="8"
              markerHeight="6"
              refX="7"
              refY="3"
              orient="auto"
            >
              <polygon
                points="0 0, 8 3, 0 6"
                className="fill-muted-foreground"
              />
            </marker>
          </defs>
          <line
            x1={from.x - svgLeft}
            y1={from.y - svgTop}
            x2={to.x - svgLeft}
            y2={to.y - svgTop}
            className="stroke-muted-foreground"
            strokeWidth="1.5"
            markerEnd={`url(#arrowhead-${annotation.id})`}
          />
          <line
            x1={from.x - svgLeft}
            y1={from.y - svgTop}
            x2={to.x - svgLeft}
            y2={to.y - svgTop}
            stroke="transparent"
            strokeWidth="12"
            className="cursor-pointer"
          />
        </svg>
        <Button
          variant="ghost"
          size="icon"
          className="absolute -top-2 -right-2 h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-background/80 backdrop-blur-sm rounded-full shadow-sm"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          data-testid={`button-delete-annotation-${annotation.id}`}
        >
          <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
        </Button>
      </div>
    );
  }

  return (
    <div
      className="absolute group"
      style={{
        left: annotation.posX,
        top: annotation.posY,
        minWidth: 100,
      }}
      data-testid={`canvas-annotation-${annotation.id}`}
    >
      <div className="rounded-lg border border-amber-300/50 dark:border-amber-700/50 bg-amber-50/90 dark:bg-amber-950/60 shadow-sm backdrop-blur-sm px-2.5 py-1.5 flex items-start gap-1.5">
        <div
          className="cursor-grab active:cursor-grabbing p-0.5 rounded hover:bg-amber-200/50 dark:hover:bg-amber-800/50 mt-0.5 shrink-0"
          onMouseDown={handleDragStart}
          data-testid={`drag-handle-annotation-${annotation.id}`}
        >
          <GripVertical className="h-3 w-3 text-amber-600/50 dark:text-amber-400/50" />
        </div>

        {isEditing ? (
          <textarea
            ref={textareaRef}
            className="text-xs bg-transparent border-0 outline-none resize-none min-w-[80px] text-amber-900 dark:text-amber-100 flex-1"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            onBlur={handleSave}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSave();
              }
              if (e.key === "Escape") {
                setEditContent(annotation.content);
                setIsEditing(false);
              }
            }}
            rows={Math.max(1, editContent.split("\n").length)}
            data-testid={`textarea-annotation-${annotation.id}`}
          />
        ) : (
          <span
            className="text-xs text-amber-900 dark:text-amber-100 cursor-pointer flex-1 whitespace-pre-wrap"
            onClick={() => { setIsEditing(true); setEditContent(annotation.content); }}
            data-testid={`text-annotation-${annotation.id}`}
          >
            {annotation.content}
          </span>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shrink-0 mt-0.5"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          data-testid={`button-delete-annotation-${annotation.id}`}
        >
          <Trash2 className="h-2.5 w-2.5 text-amber-600/60 hover:text-red-500" />
        </Button>
      </div>
    </div>
  );
}
