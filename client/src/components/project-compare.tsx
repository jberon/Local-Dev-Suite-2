import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  FileCode,
  GitCompare,
  Loader2,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Project } from "@shared/schema";

interface ProjectCompareProps {
  projectIdA: string;
  projectIdB: string;
  onClose: () => void;
  allProjects: Array<{ id: string; name: string }>;
}

export function ProjectCompare({
  projectIdA: initialIdA,
  projectIdB: initialIdB,
  onClose,
  allProjects,
}: ProjectCompareProps) {
  const { toast } = useToast();
  const [idA, setIdA] = useState(initialIdA);
  const [idB, setIdB] = useState(initialIdB);
  const [copiedTo, setCopiedTo] = useState<"a" | "b" | null>(null);

  const { data: projectA, isLoading: loadingA } = useQuery<Project>({
    queryKey: ["/api/projects", idA],
    enabled: !!idA,
  });

  const { data: projectB, isLoading: loadingB } = useQuery<Project>({
    queryKey: ["/api/projects", idB],
    enabled: !!idB,
  });

  const copyMutation = useMutation({
    mutationFn: async ({ targetId, code }: { targetId: string; code: string }) => {
      await apiRequest("PATCH", `/api/projects/${targetId}/code`, {
        generatedCode: code,
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", vars.targetId] });
      const direction = vars.targetId === idA ? "a" : "b";
      setCopiedTo(direction);
      setTimeout(() => setCopiedTo(null), 2000);
      toast({ title: "Code copied successfully" });
    },
    onError: () => {
      toast({ title: "Failed to copy code", variant: "destructive" });
    },
  });

  const diff = useMemo(() => {
    if (!projectA?.generatedCode || !projectB?.generatedCode) return null;

    const linesA = projectA.generatedCode.split("\n");
    const linesB = projectB.generatedCode.split("\n");

    const maxLines = Math.max(linesA.length, linesB.length);
    let sameCount = 0;
    let diffCount = 0;

    for (let i = 0; i < maxLines; i++) {
      if (linesA[i] === linesB[i]) {
        sameCount++;
      } else {
        diffCount++;
      }
    }

    return {
      linesA: linesA.length,
      linesB: linesB.length,
      sameCount,
      diffCount,
      similarity: maxLines > 0 ? Math.round((sameCount / maxLines) * 100) : 0,
    };
  }, [projectA?.generatedCode, projectB?.generatedCode]);

  const isLoading = loadingA || loadingB;

  const renderCodePanel = (project: Project | undefined, loading: boolean, label: string, side: "a" | "b") => {
    if (loading) {
      return (
        <div className="flex-1 flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      );
    }

    if (!project) {
      return (
        <div className="flex-1 flex items-center justify-center py-12 text-muted-foreground text-sm">
          Project not found
        </div>
      );
    }

    const code = project.generatedCode || "";
    const lines = code.split("\n");

    return (
      <div className="flex-1 min-w-0 flex flex-col" data-testid={`panel-compare-${side}`}>
        <div className="flex items-center justify-between gap-2 p-2 border-b bg-muted/30 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <Badge variant="secondary" className="text-[10px] shrink-0">{label}</Badge>
            <span className="text-sm font-medium truncate">{project.name}</span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-muted-foreground">{lines.length} lines</span>
            {code && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1 text-xs h-7"
                onClick={() => copyMutation.mutate({
                  targetId: side === "a" ? idB : idA,
                  code,
                })}
                disabled={copyMutation.isPending}
                data-testid={`button-copy-to-${side === "a" ? "b" : "a"}`}
              >
                {copiedTo === (side === "a" ? "b" : "a") ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy to {side === "a" ? "B" : "A"}
              </Button>
            )}
          </div>
        </div>
        <ScrollArea className="flex-1 h-[500px]">
          {code ? (
            <pre className="p-3 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words text-foreground">
              {code}
            </pre>
          ) : (
            <div className="flex items-center justify-center h-full py-12 text-sm text-muted-foreground">
              <FileCode className="h-8 w-8 mr-2 text-muted-foreground/30" />
              No generated code
            </div>
          )}
        </ScrollArea>
      </div>
    );
  };

  return (
    <div className="p-4 max-w-[1400px] mx-auto" data-testid="project-compare">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <Button variant="ghost" size="sm" onClick={onClose} data-testid="button-close-compare">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold text-foreground">Compare Projects</h1>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <Select value={idA} onValueChange={setIdA}>
          <SelectTrigger className="w-[220px]" data-testid="select-project-a">
            <SelectValue placeholder="Select project A" />
          </SelectTrigger>
          <SelectContent>
            {allProjects.filter(p => p.id !== idB).map(p => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <GitCompare className="h-4 w-4 text-muted-foreground shrink-0" />

        <Select value={idB} onValueChange={setIdB}>
          <SelectTrigger className="w-[220px]" data-testid="select-project-b">
            <SelectValue placeholder="Select project B" />
          </SelectTrigger>
          <SelectContent>
            {allProjects.filter(p => p.id !== idA).map(p => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {diff && (
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <Badge variant="secondary" className="text-xs gap-1">
              {diff.similarity}% similar
            </Badge>
            <span className="text-xs text-muted-foreground">
              {diff.diffCount} different line{diff.diffCount !== 1 ? "s" : ""}
            </span>
          </div>
        )}
      </div>

      <Card className="overflow-visible">
        <div className="flex divide-x min-h-[500px]">
          {renderCodePanel(projectA, loadingA, "A", "a")}
          {renderCodePanel(projectB, loadingB, "B", "b")}
        </div>
      </Card>
    </div>
  );
}
