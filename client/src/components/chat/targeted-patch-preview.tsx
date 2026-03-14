import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, X, ChevronDown, ChevronRight, FileCode2, ArrowLeftRight } from "lucide-react";

interface PatchChange {
  path: string;
  originalCode: string;
  patchedCode: string;
  explanations: string[];
}

interface TargetedPatchPreviewProps {
  changes: PatchChange[];
  onAccept: () => void;
  onReject: () => void;
}

interface LineDiff {
  type: "added" | "removed" | "unchanged";
  content: string;
  lineNumber: number;
}

function computeSimpleDiff(original: string, modified: string): LineDiff[] {
  const origLines = original.split("\n");
  const modLines = modified.split("\n");
  const result: LineDiff[] = [];

  const bSet = new Set<string>();
  for (const line of modLines) bSet.add(line);
  const aSet = new Set<string>();
  for (const line of origLines) aSet.add(line);

  let oi = 0;
  let mi = 0;
  let lineNum = 1;

  while (oi < origLines.length || mi < modLines.length) {
    if (oi < origLines.length && mi < modLines.length && origLines[oi] === modLines[mi]) {
      result.push({ type: "unchanged", content: origLines[oi], lineNumber: lineNum++ });
      oi++;
      mi++;
    } else if (oi < origLines.length && !bSet.has(origLines[oi])) {
      result.push({ type: "removed", content: origLines[oi], lineNumber: lineNum++ });
      oi++;
    } else if (mi < modLines.length && !aSet.has(modLines[mi])) {
      result.push({ type: "added", content: modLines[mi], lineNumber: lineNum++ });
      mi++;
    } else if (oi < origLines.length) {
      result.push({ type: "removed", content: origLines[oi], lineNumber: lineNum++ });
      oi++;
    } else {
      result.push({ type: "added", content: modLines[mi], lineNumber: lineNum++ });
      mi++;
    }
  }

  return result;
}

function FileDiffView({ change }: { change: PatchChange }) {
  const [expanded, setExpanded] = useState(true);

  const diff = useMemo(
    () => computeSimpleDiff(change.originalCode, change.patchedCode),
    [change.originalCode, change.patchedCode]
  );

  const stats = useMemo(() => {
    const added = diff.filter(d => d.type === "added").length;
    const removed = diff.filter(d => d.type === "removed").length;
    return { added, removed };
  }, [diff]);

  const contextDiff = useMemo(() => {
    const changedIndices = new Set<number>();
    diff.forEach((line, idx) => {
      if (line.type !== "unchanged") changedIndices.add(idx);
    });

    const visible = new Set<number>();
    changedIndices.forEach(idx => {
      for (let i = Math.max(0, idx - 3); i <= Math.min(diff.length - 1, idx + 3); i++) {
        visible.add(i);
      }
    });

    const lines: Array<LineDiff & { isCollapsed?: boolean }> = [];
    let lastVisible = -1;

    for (let i = 0; i < diff.length; i++) {
      if (visible.has(i)) {
        if (lastVisible !== -1 && i - lastVisible > 1) {
          lines.push({ type: "unchanged", content: `... ${i - lastVisible - 1} unchanged lines ...`, lineNumber: 0, isCollapsed: true });
        }
        lines.push(diff[i]);
        lastVisible = i;
      }
    }

    return lines;
  }, [diff]);

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden" data-testid={`patch-file-${change.path}`}>
      <button
        className="w-full flex items-center gap-2 px-3 py-2 bg-muted/30 hover:bg-muted/50 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
        data-testid={`patch-toggle-${change.path}`}
      >
        {expanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
        <FileCode2 className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-sm font-medium flex-1 truncate">{change.path}</span>
        {stats.added > 0 && (
          <Badge variant="outline" className="text-xs text-green-600 dark:text-green-400 border-green-600/30">
            +{stats.added}
          </Badge>
        )}
        {stats.removed > 0 && (
          <Badge variant="outline" className="text-xs text-red-600 dark:text-red-400 border-red-600/30">
            -{stats.removed}
          </Badge>
        )}
      </button>

      {expanded && (
        <div className="overflow-x-auto">
          <div className="font-mono text-xs leading-5">
            {contextDiff.map((line, idx) => {
              if ((line as LineDiff & { isCollapsed?: boolean }).isCollapsed) {
                return (
                  <div key={idx} className="px-3 py-0.5 text-muted-foreground bg-muted/20 text-center text-xs">
                    {line.content}
                  </div>
                );
              }
              return (
                <div
                  key={idx}
                  className={`px-3 py-0 flex ${
                    line.type === "added"
                      ? "bg-green-500/10 text-green-700 dark:text-green-300"
                      : line.type === "removed"
                      ? "bg-red-500/10 text-red-700 dark:text-red-300"
                      : "text-muted-foreground"
                  }`}
                >
                  <span className="w-5 text-right mr-2 opacity-40 select-none flex-shrink-0">
                    {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
                  </span>
                  <span className="whitespace-pre">{line.content}</span>
                </div>
              );
            })}
          </div>

          {change.explanations.length > 0 && (
            <div className="px-3 py-2 border-t border-border/30 bg-muted/20">
              {change.explanations.map((exp, idx) => (
                <p key={idx} className="text-xs text-muted-foreground">{exp}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TargetedPatchPreview({ changes, onAccept, onReject }: TargetedPatchPreviewProps) {
  const totalAdded = changes.reduce((sum, c) => {
    const origLines = c.originalCode.split("\n").length;
    const patchedLines = c.patchedCode.split("\n").length;
    return sum + Math.max(0, patchedLines - origLines);
  }, 0);

  const totalRemoved = changes.reduce((sum, c) => {
    const origLines = c.originalCode.split("\n").length;
    const patchedLines = c.patchedCode.split("\n").length;
    return sum + Math.max(0, origLines - patchedLines);
  }, 0);

  return (
    <div className="rounded-xl border border-border/60 bg-card shadow-sm overflow-hidden" data-testid="targeted-patch-preview">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40 bg-muted/20">
        <ArrowLeftRight className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">Targeted Changes</span>
        <Badge variant="secondary" className="text-xs ml-auto">
          {changes.length} file{changes.length !== 1 ? "s" : ""}
        </Badge>
        {totalAdded > 0 && <span className="text-xs text-green-600 dark:text-green-400">+{totalAdded}</span>}
        {totalRemoved > 0 && <span className="text-xs text-red-600 dark:text-red-400">-{totalRemoved}</span>}
      </div>

      <div className="p-3 space-y-2">
        {changes.map((change, idx) => (
          <FileDiffView key={idx} change={change} />
        ))}
      </div>

      <div className="flex items-center gap-2 px-4 py-3 border-t border-border/40 bg-muted/10">
        <Button
          size="sm"
          onClick={onAccept}
          className="gap-1.5"
          data-testid="patch-accept"
        >
          <Check className="h-3.5 w-3.5" />
          Apply Changes
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onReject}
          className="gap-1.5"
          data-testid="patch-reject"
        >
          <X className="h-3.5 w-3.5" />
          Reject
        </Button>
      </div>
    </div>
  );
}
