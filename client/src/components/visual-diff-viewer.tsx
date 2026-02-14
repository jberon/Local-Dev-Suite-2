import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GitBranch, ArrowLeftRight, Copy, Check, ChevronDown, ChevronRight } from "lucide-react";

interface DiffLine {
  type: "added" | "removed" | "unchanged" | "header";
  content: string;
  oldLineNum?: number;
  newLineNum?: number;
}

interface VisualDiffViewerProps {
  originalCode: string;
  modifiedCode: string;
  language?: string;
  fileName?: string;
  onAccept?: (code: string) => void;
  onRevert?: () => void;
}

export function VisualDiffViewer({
  originalCode,
  modifiedCode,
  language = "javascript",
  fileName,
  onAccept,
  onRevert,
}: VisualDiffViewerProps) {
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const diff = useMemo(() => computeDiff(originalCode, modifiedCode), [originalCode, modifiedCode]);

  const stats = useMemo(() => {
    const added = diff.filter(d => d.type === "added").length;
    const removed = diff.filter(d => d.type === "removed").length;
    const unchanged = diff.filter(d => d.type === "unchanged").length;
    const total = added + removed + unchanged;
    const changePercent = total > 0 ? Math.round(((added + removed) / total) * 100) : 0;
    return { added, removed, unchanged, changePercent };
  }, [diff]);

  const handleCopy = () => {
    navigator.clipboard.writeText(modifiedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (originalCode === modifiedCode) {
    return (
      <div className="border rounded-md p-4 text-center text-muted-foreground" data-testid="diff-no-changes">
        <GitBranch className="h-5 w-5 mx-auto mb-2" />
        <p className="text-sm">No changes detected</p>
      </div>
    );
  }

  return (
    <div className="border rounded-md overflow-hidden bg-card" data-testid="diff-viewer">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-muted/30">
        <div className="flex items-center gap-2 flex-wrap">
          {fileName && (
            <span className="text-sm font-mono text-muted-foreground" data-testid="text-diff-filename">
              {fileName}
            </span>
          )}
          <Badge variant="secondary" data-testid="badge-diff-added">
            +{stats.added}
          </Badge>
          <Badge variant="secondary" data-testid="badge-diff-removed">
            -{stats.removed}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {stats.changePercent}% changed
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            data-testid="button-diff-collapse"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
          <Button
            variant={viewMode === "unified" ? "default" : "ghost"}
            size="sm"
            onClick={() => setViewMode("unified")}
            data-testid="button-diff-unified"
          >
            Unified
          </Button>
          <Button
            variant={viewMode === "split" ? "default" : "ghost"}
            size="sm"
            onClick={() => setViewMode("split")}
            data-testid="button-diff-split"
          >
            <ArrowLeftRight className="h-3 w-3 mr-1" />
            Split
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleCopy}
            data-testid="button-diff-copy"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {!collapsed && (
        <ScrollArea className="max-h-96">
          {viewMode === "unified" ? (
            <UnifiedView diff={diff} />
          ) : (
            <SplitView diff={diff} />
          )}
        </ScrollArea>
      )}

      {(onAccept || onRevert) && (
        <div className="flex items-center justify-end gap-2 px-3 py-2 border-t bg-muted/30">
          {onRevert && (
            <Button variant="outline" size="sm" onClick={onRevert} data-testid="button-diff-revert">
              Revert Changes
            </Button>
          )}
          {onAccept && (
            <Button size="sm" onClick={() => onAccept(modifiedCode)} data-testid="button-diff-accept">
              Accept Changes
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function UnifiedView({ diff }: { diff: DiffLine[] }) {
  return (
    <div className="font-mono text-xs" data-testid="diff-unified-view">
      {diff.map((line, idx) => (
        <div
          key={idx}
          className={`flex ${
            line.type === "added"
              ? "bg-green-500/10"
              : line.type === "removed"
                ? "bg-red-500/10"
                : line.type === "header"
                  ? "bg-muted/50 text-muted-foreground"
                  : ""
          }`}
        >
          <span className="w-10 text-right text-muted-foreground/50 select-none px-1 shrink-0 border-r border-border/40">
            {line.oldLineNum || ""}
          </span>
          <span className="w-10 text-right text-muted-foreground/50 select-none px-1 shrink-0 border-r border-border/40">
            {line.newLineNum || ""}
          </span>
          <span className={`w-4 text-center select-none shrink-0 ${
            line.type === "added" ? "text-green-500" : line.type === "removed" ? "text-red-500" : ""
          }`}>
            {line.type === "added" ? "+" : line.type === "removed" ? "-" : line.type === "header" ? "@" : " "}
          </span>
          <span className="flex-1 px-2 whitespace-pre overflow-x-auto">
            {line.content}
          </span>
        </div>
      ))}
    </div>
  );
}

function SplitView({ diff }: { diff: DiffLine[] }) {
  const leftLines = diff.filter(d => d.type !== "added");
  const rightLines = diff.filter(d => d.type !== "removed");

  return (
    <div className="flex font-mono text-xs" data-testid="diff-split-view">
      <div className="flex-1 border-r border-border/40">
        {leftLines.map((line, idx) => (
          <div
            key={idx}
            className={`flex ${line.type === "removed" ? "bg-red-500/10" : ""}`}
          >
            <span className="w-8 text-right text-muted-foreground/50 select-none px-1 shrink-0 border-r border-border/40">
              {line.oldLineNum || ""}
            </span>
            <span className="flex-1 px-2 whitespace-pre overflow-x-auto">
              {line.content}
            </span>
          </div>
        ))}
      </div>
      <div className="flex-1">
        {rightLines.map((line, idx) => (
          <div
            key={idx}
            className={`flex ${line.type === "added" ? "bg-green-500/10" : ""}`}
          >
            <span className="w-8 text-right text-muted-foreground/50 select-none px-1 shrink-0 border-r border-border/40">
              {line.newLineNum || ""}
            </span>
            <span className="flex-1 px-2 whitespace-pre overflow-x-auto">
              {line.content}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function computeDiff(original: string, modified: string): DiffLine[] {
  const oldLines = original.split("\n");
  const newLines = modified.split("\n");
  const result: DiffLine[] = [];

  const lcs = computeLCS(oldLines, newLines);
  let oldIdx = 0;
  let newIdx = 0;

  for (const [oldMatch, newMatch] of lcs) {
    while (oldIdx < oldMatch) {
      result.push({ type: "removed", content: oldLines[oldIdx], oldLineNum: oldIdx + 1 });
      oldIdx++;
    }
    while (newIdx < newMatch) {
      result.push({ type: "added", content: newLines[newIdx], newLineNum: newIdx + 1 });
      newIdx++;
    }
    result.push({
      type: "unchanged",
      content: oldLines[oldIdx],
      oldLineNum: oldIdx + 1,
      newLineNum: newIdx + 1,
    });
    oldIdx++;
    newIdx++;
  }

  while (oldIdx < oldLines.length) {
    result.push({ type: "removed", content: oldLines[oldIdx], oldLineNum: oldIdx + 1 });
    oldIdx++;
  }
  while (newIdx < newLines.length) {
    result.push({ type: "added", content: newLines[newIdx], newLineNum: newIdx + 1 });
    newIdx++;
  }

  return result;
}

function computeLCS(a: string[], b: string[]): Array<[number, number]> {
  const m = a.length;
  const n = b.length;

  if (m > 500 || n > 500) {
    return computeSimpleLCS(a, b);
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const result: Array<[number, number]> = [];
  let i = m;
  let j = n;

  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      result.unshift([i - 1, j - 1]);
      i--;
      j--;
    } else if (dp[i - 1][j] > dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }

  return result;
}

function computeSimpleLCS(a: string[], b: string[]): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  const bSet = new Map<string, number[]>();
  b.forEach((line, idx) => {
    if (!bSet.has(line)) bSet.set(line, []);
    bSet.get(line)!.push(idx);
  });

  let lastJ = -1;
  for (let i = 0; i < a.length; i++) {
    const matches = bSet.get(a[i]);
    if (matches) {
      const nextJ = matches.find(j => j > lastJ);
      if (nextJ !== undefined) {
        result.push([i, nextJ]);
        lastJ = nextJ;
      }
    }
  }
  return result;
}
