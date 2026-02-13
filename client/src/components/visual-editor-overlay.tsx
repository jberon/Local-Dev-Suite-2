import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  MousePointer2,
  Undo2,
  Check,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { ElementInspector, getPropertyValue } from "@/components/visual-editor/element-inspector";
import { PendingChangesFooter } from "@/components/visual-editor/pending-changes-footer";

interface SelectedElement {
  tag: string;
  id?: string;
  veId: string;
  classes: string[];
  text: string;
  rect: { x: number; y: number; width: number; height: number };
  computedStyles: Record<string, string>;
  attributes: Record<string, string>;
}

interface PropertyChange {
  property: string;
  oldValue: string;
  newValue: string;
  elementId: string;
}

interface VisualEditorOverlayProps {
  enabled: boolean;
  onToggle: () => void;
  projectId?: string;
  code: string;
  onCodeUpdate?: (updatedCode: string) => void;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

export function VisualEditorOverlay({
  enabled,
  onToggle,
  projectId,
  code,
  onCodeUpdate,
  iframeRef,
}: VisualEditorOverlayProps) {
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [pendingChanges, setPendingChanges] = useState<PropertyChange[]>([]);
  const [editingProperty, setEditingProperty] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "ve-element-selected") {
        setSelectedElement(event.data.element);
        setEditingProperty(null);
      }
      if (event.data?.type === "ve-element-hover") {
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !iframeRef?.current) return;

    const injectScript = async () => {
      try {
        const response = await fetch("/api/optimization/visual-editor/inspector-script");
        const data = await response.json();
        if (data.script && iframeRef.current?.contentWindow) {
          iframeRef.current.contentWindow.postMessage(
            { type: "ve-inject-inspector", script: data.script },
            "*"
          );
        }
      } catch {
      }
    };

    const timer = setTimeout(injectScript, 500);
    return () => clearTimeout(timer);
  }, [enabled, iframeRef]);

  const startEdit = useCallback((property: string, currentValue: string) => {
    setEditingProperty(property);
    setEditValue(currentValue);
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingProperty(null);
    setEditValue("");
  }, []);

  const confirmEdit = useCallback(() => {
    if (!editingProperty || !selectedElement) return;

    const change: PropertyChange = {
      property: editingProperty,
      oldValue: getPropertyValue(selectedElement, editingProperty),
      newValue: editValue,
      elementId: selectedElement.veId,
    };

    setPendingChanges(prev => [...prev, change]);
    setEditingProperty(null);
    setEditValue("");
  }, [editingProperty, editValue, selectedElement]);

  const applyChanges = useCallback(async () => {
    if (pendingChanges.length === 0 || !projectId) return;
    setIsApplying(true);

    try {
      const patches = pendingChanges.map(change => ({
        elementId: change.elementId,
        property: change.property,
        oldValue: change.oldValue,
        newValue: change.newValue,
      }));

      const response = await apiRequest("POST", "/api/optimization/visual-editor/apply-patches", {
        projectId,
        patches,
        sourceCode: code,
      });

      const result = await response.json();
      if (result.results?.length > 0) {
        const lastSuccessful = result.results.filter((r: any) => r.success).pop();
        if (lastSuccessful && onCodeUpdate) {
          onCodeUpdate(lastSuccessful.updatedCode);
        }
      }
      setPendingChanges([]);
    } catch {
    } finally {
      setIsApplying(false);
    }
  }, [pendingChanges, projectId, code, onCodeUpdate]);

  const undoLastChange = useCallback(() => {
    setPendingChanges(prev => prev.slice(0, -1));
  }, []);

  if (!enabled) {
    return null;
  }

  return (
    <div className="flex flex-col h-full" data-testid="visual-editor-overlay">
      <div className="flex items-center justify-between p-2 border-b gap-2">
        <div className="flex items-center gap-1.5">
          <MousePointer2 className="w-4 h-4 text-primary" />
          <span className="text-xs font-medium">Visual Editor</span>
          <Badge variant="secondary" className="text-[10px]">
            Beta
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          {pendingChanges.length > 0 && (
            <>
              <Badge variant="outline" className="text-[10px]">
                {pendingChanges.length} change{pendingChanges.length !== 1 ? "s" : ""}
              </Badge>
              <Button
                size="icon"
                variant="ghost"
                onClick={undoLastChange}
                title="Undo last change"
                data-testid="button-undo-change"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="sm"
                onClick={applyChanges}
                disabled={isApplying}
                data-testid="button-apply-changes"
              >
                <Check className="w-3.5 h-3.5 mr-1" />
                Apply
              </Button>
            </>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={onToggle}
            data-testid="button-close-visual-editor"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        {selectedElement ? (
          <ElementInspector
            selectedElement={selectedElement}
            editingProperty={editingProperty}
            editValue={editValue}
            onStartEdit={startEdit}
            onConfirm={confirmEdit}
            onCancel={cancelEdit}
            onEditValueChange={setEditValue}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground p-4 text-center">
            <MousePointer2 className="w-8 h-8 mb-3 opacity-50" />
            <p className="text-sm font-medium">Click any element in the preview</p>
            <p className="text-xs mt-1 opacity-75">
              Select an element to inspect and edit its properties
            </p>
          </div>
        )}
      </ScrollArea>

      <PendingChangesFooter changes={pendingChanges} />
    </div>
  );
}

export type { SelectedElement, PropertyChange };
