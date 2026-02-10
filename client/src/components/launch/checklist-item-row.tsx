import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, ExternalLink } from "lucide-react";
import type { ChecklistItem } from "./types";

export function ChecklistItemRow({ item, checked, onToggle }: { 
  item: ChecklistItem; 
  checked: boolean; 
  onToggle: () => void;
}) {
  return (
    <div 
      className="flex items-start gap-3 p-3 rounded-md hover-elevate cursor-pointer"
      onClick={onToggle}
      data-testid={`checklist-item-${item.id}`}
    >
      <button className="mt-0.5 shrink-0" aria-label={`Toggle ${item.label}`}>
        {checked ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <Circle className="h-5 w-5 text-muted-foreground" />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={checked ? "line-through text-muted-foreground" : "font-medium"}>
            {item.label}
          </span>
          {item.required && !checked && (
            <Badge variant="outline" className="text-xs">Required</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{item.description}</p>
      </div>
      {item.link && (
        <a
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-muted-foreground hover:text-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}
