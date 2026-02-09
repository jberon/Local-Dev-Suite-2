import { useState, useEffect, useMemo, useCallback } from "react";
import type { ProjectSummary } from "@shared/agent-types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeftRight, Copy, GitCompare, Loader2, X, Check, FileCode, Minus, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CompareViewProps {
  projects: ProjectSummary[];
  initialLeftId?: string;
  initialRightId?: string;
  onClose: () => void;
}

export function CompareView({ projects, initialLeftId, initialRightId, onClose }: CompareViewProps) {
  const { toast } = useToast();
  const [leftProjectId, setLeftProjectId] = useState<string>(initialLeftId || "");
  const [rightProjectId, setRightProjectId] = useState<string>(initialRightId || "");
  const [leftCode, setLeftCode] = useState<string>("");
  const [rightCode, setRightCode] = useState<string>("");
  const [loadingLeft, setLoadingLeft] = useState(false);
  const [loadingRight, setLoadingRight] = useState(false);
  const [copiedSide, setCopiedSide] = useState<"left" | "right" | null>(null);

  const fetchCode = useCallback(async (projectId: string, side: "left" | "right") => {
    if (side === "left") setLoadingLeft(true);
    else setLoadingRight(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) {
        const project = await res.json();
        const code = project.generatedCode || "";
        if (side === "left") setLeftCode(code);
        else setRightCode(code);
      }
    } catch {
      if (side === "left") setLeftCode("");
      else setRightCode("");
    } finally {
      if (side === "left") setLoadingLeft(false);
      else setLoadingRight(false);
    }
  }, []);

  useEffect(() => {
    if (leftProjectId) fetchCode(leftProjectId, "left");
    else setLeftCode("");
  }, [leftProjectId, fetchCode]);

  useEffect(() => {
    if (rightProjectId) fetchCode(rightProjectId, "right");
    else setRightCode("");
  }, [rightProjectId, fetchCode]);

  const similarity = useMemo(() => {
    if (!leftCode || !rightCode) return null;
    const leftLines = new Set(leftCode.split("\n"));
    const rightLines = new Set(rightCode.split("\n"));
    const intersection = Array.from(leftLines).filter(l => rightLines.has(l)).length;
    const union = new Set(Array.from(leftLines).concat(Array.from(rightLines))).size;
    return union > 0 ? Math.round((intersection / union) * 100) : 0;
  }, [leftCode, rightCode]);

  const diff = useMemo(() => {
    if (!leftCode || !rightCode) return { added: 0, removed: 0, unchanged: 0 };
    const leftLines = leftCode.split("\n");
    const rightLines = new Set(rightCode.split("\n"));
    let removed = 0, unchanged = 0;
    leftLines.forEach(l => rightLines.has(l) ? unchanged++ : removed++);
    const leftLinesSet = new Set(leftLines);
    let added = 0;
    rightCode.split("\n").forEach(l => { if (!leftLinesSet.has(l)) added++; });
    return { added, removed, unchanged };
  }, [leftCode, rightCode]);

  const getDiffLines = useCallback((code: string, otherCode: string) => {
    if (!code) return [];
    const otherLines = new Set(otherCode.split("\n"));
    return code.split("\n").map((line, idx) => ({
      line,
      lineNumber: idx + 1,
      type: !otherCode ? ("unchanged" as const) : otherLines.has(line) ? ("unchanged" as const) : ("changed" as const),
    }));
  }, []);

  const leftDiffLines = useMemo(() => getDiffLines(leftCode, rightCode), [leftCode, rightCode, getDiffLines]);
  const rightDiffLines = useMemo(() => getDiffLines(rightCode, leftCode), [rightCode, leftCode, getDiffLines]);

  const handleSwap = useCallback(() => {
    setLeftProjectId(rightProjectId);
    setRightProjectId(leftProjectId);
  }, [leftProjectId, rightProjectId]);

  const handleCopy = useCallback(async (code: string, side: "left" | "right") => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedSide(side);
      setTimeout(() => setCopiedSide(null), 2000);
      toast({ title: "Code copied to clipboard" });
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  }, [toast]);

  const leftProject = projects.find(p => p.id === leftProjectId);
  const rightProject = projects.find(p => p.id === rightProjectId);
  const loading = loadingLeft || loadingRight;

  const renderCodePanel = (
    side: "left" | "right",
    projectId: string,
    setProjectId: (id: string) => void,
    code: string,
    diffLines: Array<{ line: string; lineNumber: number; type: "unchanged" | "changed" }>,
    isLoading: boolean,
    otherProjectId: string,
    project: ProjectSummary | undefined,
  ) => (
    <div className="flex-1 min-w-0 flex flex-col" data-testid={`panel-compare-${side}`}>
      <div className="flex items-center gap-2 p-3 border-b bg-muted/30 flex-wrap">
        <Badge variant="secondary" className="text-[10px] shrink-0">
          {side === "left" ? "A" : "B"}
        </Badge>
        <Select value={projectId} onValueChange={setProjectId}>
          <SelectTrigger className="flex-1 min-w-[140px]" data-testid={`select-compare-${side}`}>
            <SelectValue placeholder={`Select project ${side === "left" ? "A" : "B"}`} />
          </SelectTrigger>
          <SelectContent>
            {projects.filter(p => p.id !== otherProjectId).map(p => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {code && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleCopy(code, side)}
            data-testid={`button-copy-${side}`}
          >
            {copiedSide === side ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2 px-3 py-1.5 border-b bg-muted/10 text-xs text-muted-foreground flex-wrap">
        {project && (
          <>
            <span>{project.fileCount} files</span>
            <span>{code ? code.split("\n").length : 0} lines</span>
          </>
        )}
      </div>
      <ScrollArea className="flex-1 h-[450px]">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !projectId ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
            <FileCode className="h-8 w-8 text-muted-foreground/30" />
            <span className="text-sm">Select a project</span>
          </div>
        ) : !code ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
            <FileCode className="h-8 w-8 text-muted-foreground/30" />
            <span className="text-sm">No generated code</span>
          </div>
        ) : (
          <pre className="text-xs leading-relaxed" data-testid={`code-panel-${side}`}>
            {diffLines.map((dl, i) => (
              <div
                key={i}
                className={`flex font-mono ${
                  dl.type === "changed"
                    ? side === "left"
                      ? "bg-red-500/10"
                      : "bg-green-500/10"
                    : ""
                }`}
              >
                <span className="select-none text-muted-foreground/50 w-12 text-right pr-3 shrink-0 py-px">
                  {dl.lineNumber}
                </span>
                <span className="whitespace-pre-wrap break-all py-px pr-3 text-foreground">
                  {dl.line}
                </span>
              </div>
            ))}
          </pre>
        )}
      </ScrollArea>
    </div>
  );

  return (
    <div data-testid="compare-view">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold text-foreground" data-testid="text-compare-title">
            Compare Projects
          </h2>
          {similarity !== null && (
            <Badge
              variant="secondary"
              className="text-xs gap-1"
              data-testid="badge-similarity"
            >
              {similarity}% similar
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {leftProjectId && rightProjectId && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={handleSwap}
              data-testid="button-swap-projects"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Swap
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            data-testid="button-close-compare-view"
          >
            <X className="h-3.5 w-3.5 mr-1" />
            Close
          </Button>
        </div>
      </div>

      {leftCode && rightCode && (
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-green-500/20 border border-green-500/30" />
            <span className="text-xs text-muted-foreground">
              <Plus className="h-3 w-3 inline mr-0.5" />
              {diff.added} added
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-red-500/20 border border-red-500/30" />
            <span className="text-xs text-muted-foreground">
              <Minus className="h-3 w-3 inline mr-0.5" />
              {diff.removed} removed
            </span>
          </div>
          <span className="text-xs text-muted-foreground" data-testid="text-unchanged-count">
            {diff.unchanged} unchanged
          </span>
        </div>
      )}

      <Card className="overflow-visible">
        <div className="flex divide-x min-h-[450px]">
          {renderCodePanel("left", leftProjectId, setLeftProjectId, leftCode, leftDiffLines, loadingLeft, rightProjectId, leftProject)}
          {renderCodePanel("right", rightProjectId, setRightProjectId, rightCode, rightDiffLines, loadingRight, leftProjectId, rightProject)}
        </div>
      </Card>
    </div>
  );
}
