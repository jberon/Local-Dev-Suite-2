import { useState } from "react";
import type { ProjectSummary } from "@shared/agent-types";
import { AGENT_PROMPT_TEMPLATES } from "@shared/agent-types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Wrench, Search, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface RefactorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectSummary[];
}

interface RefactorResult {
  total: number;
  queued: number;
  failed: number;
  results: Array<{ projectId: string; jobId: string; status: string }>;
  errors: Array<{ projectId: string; error: string }>;
}

const refactoringTemplates = AGENT_PROMPT_TEMPLATES.filter(t => t.category === "refactoring");

export function RefactorDialog({ open, onOpenChange, projects }: RefactorDialogProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState("");
  const [label, setLabel] = useState("");
  const [launching, setLaunching] = useState(false);
  const [result, setResult] = useState<RefactorResult | null>(null);
  const [search, setSearch] = useState("");
  const { toast } = useToast();

  const filteredProjects = projects.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const toggleProject = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === filteredProjects.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredProjects.map(p => p.id)));
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    const template = refactoringTemplates.find(t => t.id === templateId);
    if (template) {
      setPrompt(template.prompt);
      if (!label.trim()) {
        setLabel(template.name);
      }
    }
  };

  const handleLaunch = async () => {
    if (selectedIds.size === 0 || !prompt.trim()) return;
    setLaunching(true);
    try {
      // Note: /api/v1/agent-queue/* is the preferred versioned path; /api/agent-queue/* is deprecated
      const res = await apiRequest("POST", "/api/agent-queue/refactor", {
        projectIds: Array.from(selectedIds),
        prompt: prompt.trim(),
        label: label.trim() || undefined,
      });
      const data: RefactorResult = await res.json();
      setResult(data);
      toast({
        title: "Refactoring launched",
        description: `${data.queued} agents queued across ${data.total} projects`,
      });
    } catch (err) {
      toast({ title: "Launch failed", description: String(err), variant: "destructive" });
    } finally {
      setLaunching(false);
    }
  };

  const handleClose = () => {
    setResult(null);
    setSelectedIds(new Set());
    setPrompt("");
    setLabel("");
    setSearch("");
    onOpenChange(false);
  };

  const allSelected = filteredProjects.length > 0 && selectedIds.size === filteredProjects.length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[85vh] flex flex-col" data-testid="refactor-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-refactor-title">
            <Wrench className="h-5 w-5" />
            Cross-Project Refactoring
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-4 overflow-y-auto flex-1" data-testid="refactor-results">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant="secondary" data-testid="badge-refactor-total">
                Total: {result.total}
              </Badge>
              <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border" data-testid="badge-refactor-queued">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Queued: {result.queued}
              </Badge>
              {result.failed > 0 && (
                <Badge variant="secondary" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border" data-testid="badge-refactor-failed">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  Failed: {result.failed}
                </Badge>
              )}
            </div>

            {result.results.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Queued Successfully</p>
                {result.results.map(r => {
                  const proj = projects.find(p => p.id === r.projectId);
                  return (
                    <div key={r.jobId} className="flex items-center gap-2 text-sm py-1" data-testid={`refactor-result-success-${r.projectId}`}>
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span className="text-foreground truncate">{proj?.name || r.projectId}</span>
                      <span className="text-muted-foreground text-xs ml-auto shrink-0">Job: {r.jobId.slice(0, 8)}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Failed</p>
                {result.errors.map((e, i) => {
                  const proj = projects.find(p => p.id === e.projectId);
                  return (
                    <div key={i} className="flex items-center gap-2 text-sm py-1" data-testid={`refactor-result-error-${e.projectId}`}>
                      <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                      <span className="text-foreground truncate">{proj?.name || e.projectId}</span>
                      <span className="text-muted-foreground text-xs ml-auto shrink-0 max-w-[200px] truncate">{e.error}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <DialogFooter>
              <Button onClick={handleClose} data-testid="button-refactor-done">Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4 overflow-y-auto flex-1">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search projects..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9"
                    data-testid="input-refactor-search"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={selectAll} data-testid="button-refactor-select-all">
                  {allSelected ? "Deselect All" : "Select All"}
                </Button>
              </div>

              <div className="border rounded-md max-h-[180px] overflow-y-auto" data-testid="list-refactor-projects">
                {filteredProjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground p-3 text-center">No projects found</p>
                ) : (
                  filteredProjects.map(p => (
                    <label
                      key={p.id}
                      className="flex items-center gap-3 px-3 py-2 hover-elevate cursor-pointer"
                      data-testid={`refactor-project-${p.id}`}
                    >
                      <Checkbox
                        checked={selectedIds.has(p.id)}
                        onCheckedChange={() => toggleProject(p.id)}
                        data-testid={`checkbox-refactor-project-${p.id}`}
                      />
                      <span className="text-sm text-foreground truncate flex-1">{p.name}</span>
                      {p.hasCode && (
                        <Badge variant="secondary" className="text-[10px]">Code</Badge>
                      )}
                    </label>
                  ))
                )}
              </div>

              {selectedIds.size > 0 && (
                <p className="text-xs text-muted-foreground" data-testid="text-refactor-selected-count">
                  {selectedIds.size} project{selectedIds.size !== 1 ? "s" : ""} selected
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Input
                placeholder="Label (optional, e.g. 'Update auth across all')"
                value={label}
                onChange={e => setLabel(e.target.value)}
                data-testid="input-refactor-label"
              />
            </div>

            {refactoringTemplates.length > 0 && (
              <div className="space-y-2">
                <Select onValueChange={handleTemplateSelect} data-testid="select-refactor-template">
                  <SelectTrigger data-testid="trigger-refactor-template">
                    <SelectValue placeholder="Use a template..." />
                  </SelectTrigger>
                  <SelectContent>
                    {refactoringTemplates.map(t => (
                      <SelectItem key={t.id} value={t.id} data-testid={`option-refactor-template-${t.id}`}>
                        {t.name} - {t.description}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Textarea
                placeholder="Describe the refactoring task to run across selected projects..."
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                rows={4}
                data-testid="textarea-refactor-prompt"
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={handleClose} data-testid="button-refactor-cancel">
                Cancel
              </Button>
              <Button
                onClick={handleLaunch}
                disabled={selectedIds.size === 0 || !prompt.trim() || launching}
                data-testid="button-refactor-launch"
              >
                {launching ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Wrench className="h-4 w-4 mr-2" />
                )}
                Launch on {selectedIds.size} Project{selectedIds.size !== 1 ? "s" : ""}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
