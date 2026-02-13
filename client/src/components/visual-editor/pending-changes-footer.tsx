import type { PropertyChange } from "@/components/visual-editor-overlay";

interface PendingChangesFooterProps {
  changes: PropertyChange[];
}

export function PendingChangesFooter({ changes }: PendingChangesFooterProps) {
  if (changes.length === 0) return null;

  return (
    <div className="border-t p-2 space-y-1">
      <p className="text-[10px] text-muted-foreground font-medium">Pending Changes:</p>
      {changes.map((change, i) => (
        <div key={i} className="flex items-center gap-1 text-[10px]">
          <span className="font-mono text-primary">{change.property}</span>
          <span className="text-muted-foreground">:</span>
          <span className="text-red-500 line-through truncate max-w-[60px]">{change.oldValue}</span>
          <span className="text-muted-foreground">-&gt;</span>
          <span className="text-green-500 truncate max-w-[60px]">{change.newValue}</span>
        </div>
      ))}
    </div>
  );
}
