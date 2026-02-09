import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { RotateCcw } from "lucide-react";
import type { DataModel } from "@shared/schema";

interface RegenerateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editedPrompt: string;
  setEditedPrompt: (prompt: string) => void;
  dataModel?: DataModel;
  onRegenerate: () => void;
}

export function RegenerateDialog({
  open,
  onOpenChange,
  editedPrompt,
  setEditedPrompt,
  dataModel,
  onRegenerate,
}: RegenerateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Regenerate Project</DialogTitle>
          <DialogDescription>
            Edit the prompt and regenerate your project with the same data model.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Textarea
            value={editedPrompt}
            onChange={(e) => setEditedPrompt(e.target.value)}
            placeholder="Describe what you want to build..."
            className="min-h-[120px]"
            data-testid="input-regenerate-prompt"
          />
          {dataModel && (
            <p className="text-xs text-muted-foreground mt-2">
              Will regenerate with {dataModel.entities.length} data {dataModel.entities.length === 1 ? 'entity' : 'entities'}: {dataModel.entities.map(e => e.name).join(', ')}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-regenerate">
            Cancel
          </Button>
          <Button onClick={onRegenerate} disabled={!editedPrompt.trim()} data-testid="button-confirm-regenerate">
            <RotateCcw className="h-4 w-4 mr-2" />
            Regenerate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
