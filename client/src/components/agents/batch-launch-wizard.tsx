import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Loader2,
  XCircle,
  Rocket,
  Gauge,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Layers,
  Lightbulb,
  Clock,
  HardDrive,
  AlertTriangle,
  ListOrdered,
  Cpu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { AGENT_PROMPT_TEMPLATES } from "@shared/agent-types";
import type { ProjectSummary, GenerationStatus, ResourceInfo } from "@shared/agent-types";

export interface BatchLaunchWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectSummary[];
  statusMap: Map<string, GenerationStatus>;
  resources: ResourceInfo | undefined;
  batchSelectedProjects: Set<string>;
  batchPrompt: string;
  batchSearchFilter: string;
  batchFilteredProjects: ProjectSummary[];
  isPending: boolean;
  onBatchProjectToggle: (projectId: string) => void;
  onBatchPromptChange: (value: string) => void;
  onBatchSearchFilterChange: (value: string) => void;
  onBatchLaunch: () => void;
  onClose: () => void;
}

const STEP_LABELS = ["Select Projects", "Configure Prompt", "Confirm & Launch"];

function getComplexityColor(complexity: "low" | "medium" | "high") {
  switch (complexity) {
    case "low": return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border";
    case "medium": return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 border";
    case "high": return "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border";
  }
}

function estimateComplexity(prompt: string): { label: string; score: number } {
  const len = prompt.trim().length;
  if (len < 80) return { label: "Low", score: 1 };
  if (len < 250) return { label: "Medium", score: 2 };
  return { label: "High", score: 3 };
}

export function BatchLaunchWizard({
  open,
  onOpenChange,
  projects,
  statusMap,
  resources,
  batchSelectedProjects,
  batchPrompt,
  batchSearchFilter,
  batchFilteredProjects,
  isPending,
  onBatchProjectToggle,
  onBatchPromptChange,
  onBatchSearchFilterChange,
  onBatchLaunch,
  onClose,
}: BatchLaunchWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState("auto");

  // Note: /api/v1/agent-queue/* is the preferred versioned path; /api/agent-queue/* is deprecated
  const { data: modelData } = useQuery<{ models: Array<{ id: string; name: string; description: string }>; resources: any }>({ queryKey: ["/api/agent-queue/models"] });

  const { data: estimate, isLoading: estimating } = useQuery({
    queryKey: ["/api/agent-queue/estimate", batchPrompt, batchSelectedProjects.size],
    queryFn: () => apiRequest("POST", "/api/agent-queue/estimate", {
      prompts: [batchPrompt],
      projectCount: batchSelectedProjects.size,
    }).then(r => r.json()),
    enabled: step === 3 && batchSelectedProjects.size > 0 && batchPrompt.trim().length > 0,
  });

  const firstSelectedProjectId = Array.from(batchSelectedProjects)[0] || "";
  const { data: knowledgeData } = useQuery<{ insights: any[] }>({
    queryKey: ["/api/agent-queue/knowledge", firstSelectedProjectId],
    enabled: !!firstSelectedProjectId,
  });

  const selectedTemplate = AGENT_PROMPT_TEMPLATES.find(t => t.id === selectedTemplateId);
  const complexity = selectedTemplate
    ? { label: selectedTemplate.complexity.charAt(0).toUpperCase() + selectedTemplate.complexity.slice(1), score: selectedTemplate.complexity === "low" ? 1 : selectedTemplate.complexity === "medium" ? 2 : 3 }
    : estimateComplexity(batchPrompt);

  const selectedProjectNames = Array.from(batchSelectedProjects)
    .map(id => projects.find(p => p.id === id)?.name)
    .filter(Boolean) as string[];

  const canProceedStep1 = batchSelectedProjects.size > 0;
  const canProceedStep2 = batchPrompt.trim().length > 0;

  const handleClose = () => {
    setStep(1);
    setSelectedTemplateId("");
    onClose();
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const template = AGENT_PROMPT_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      onBatchPromptChange(template.prompt);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => {
      onOpenChange(o);
      if (!o) handleClose();
    }}>
      <DialogContent className="max-w-lg" data-testid="dialog-batch-launch">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Rocket className="h-5 w-5 text-primary" />
            Batch Launch Agents
          </DialogTitle>
          <DialogDescription>
            {STEP_LABELS[step - 1]} (Step {step} of 3)
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-1 mb-2" data-testid="wizard-step-indicators">
          {STEP_LABELS.map((label, i) => {
            const stepNum = i + 1;
            const isActive = step === stepNum;
            const isCompleted = step > stepNum;
            return (
              <div key={label} className="flex items-center gap-1 flex-1">
                <div
                  className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium shrink-0 ${
                    isCompleted
                      ? "bg-primary text-primary-foreground"
                      : isActive
                        ? "bg-primary/20 text-primary border border-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                  data-testid={`wizard-step-${stepNum}`}
                >
                  {isCompleted ? <CheckCircle2 className="h-3.5 w-3.5" /> : stepNum}
                </div>
                {i < STEP_LABELS.length - 1 && (
                  <div className={`flex-1 h-px ${isCompleted ? "bg-primary" : "bg-border"}`} />
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-4 py-2 min-h-[280px]">
          {step === 1 && (
            <div data-testid="wizard-step-1-content">
              <Label className="text-xs font-medium mb-1.5 block">Select Projects ({batchSelectedProjects.size}/10)</Label>
              <div className="relative mb-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Filter projects..."
                  value={batchSearchFilter}
                  onChange={(e) => onBatchSearchFilterChange(e.target.value)}
                  className="pl-9 h-8 text-xs"
                  data-testid="input-batch-search"
                />
              </div>
              <div className="border rounded-md max-h-[200px] overflow-y-auto">
                {batchFilteredProjects.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground" data-testid="text-no-projects">No projects found</div>
                ) : (
                  batchFilteredProjects.map(project => (
                    <label
                      key={project.id}
                      className="flex items-center gap-3 px-3 py-2 hover-elevate cursor-pointer border-b border-border/20 last:border-b-0"
                      data-testid={`batch-project-${project.id}`}
                    >
                      <Checkbox
                        checked={batchSelectedProjects.has(project.id)}
                        onCheckedChange={() => onBatchProjectToggle(project.id)}
                        disabled={!batchSelectedProjects.has(project.id) && batchSelectedProjects.size >= 10}
                        data-testid={`checkbox-batch-${project.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-sm font-medium text-foreground truncate block">{project.name}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {project.fileCount > 0 ? `${project.fileCount} files` : "No files"}
                          {project.messageCount > 0 && ` | ${project.messageCount} messages`}
                        </span>
                      </div>
                      {statusMap.get(project.id)?.status === "generating" && (
                        <Badge variant="secondary" className="text-[10px] shrink-0 bg-blue-500/10 text-blue-500 border-blue-500/20 border">
                          Active
                        </Badge>
                      )}
                    </label>
                  ))
                )}
              </div>
              {batchSelectedProjects.size > 0 && (
                <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                  {Array.from(batchSelectedProjects).map(id => {
                    const p = projects.find(proj => proj.id === id);
                    return p ? (
                      <Badge
                        key={id}
                        variant="secondary"
                        className="text-[10px] cursor-pointer gap-1"
                        onClick={() => onBatchProjectToggle(id)}
                        data-testid={`badge-batch-selected-${id}`}
                      >
                        {p.name}
                        <XCircle className="h-2.5 w-2.5" />
                      </Badge>
                    ) : null;
                  })}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4" data-testid="wizard-step-2-content">
              <div>
                <Label className="text-xs font-medium mb-1.5 block">Prompt Template</Label>
                <Select value={selectedTemplateId} onValueChange={handleTemplateChange}>
                  <SelectTrigger data-testid="select-template-trigger">
                    <SelectValue placeholder="Choose a template..." />
                  </SelectTrigger>
                  <SelectContent data-testid="select-template-content">
                    {AGENT_PROMPT_TEMPLATES.map(t => (
                      <SelectItem key={t.id} value={t.id} data-testid={`select-template-${t.id}`}>
                        <div className="flex items-center gap-2">
                          <span>{t.name}</span>
                          <Badge
                            variant={t.complexity === "low" ? "default" : t.complexity === "medium" ? "secondary" : "destructive"}
                            className={`text-[10px] ${getComplexityColor(t.complexity)}`}
                          >
                            {t.complexity}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">{t.category}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedTemplate && (
                  <p className="text-[10px] text-muted-foreground mt-1" data-testid="text-template-description">
                    {selectedTemplate.description}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium mb-1.5 block">Model</Label>
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger data-testid="select-model">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(modelData?.models || []).map((m) => (
                      <SelectItem key={m.id} value={m.id} data-testid={`select-model-${m.id}`}>
                        <div className="flex items-center gap-2">
                          <span>{m.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground" data-testid="text-model-description">
                  {modelData?.models?.find((m) => m.id === selectedModel)?.description}
                </p>
              </div>

              <div>
                <Label className="text-xs font-medium mb-1.5 block">Prompt for all agents</Label>
                <Textarea
                  value={batchPrompt}
                  onChange={(e) => {
                    onBatchPromptChange(e.target.value);
                    if (selectedTemplateId) {
                      const t = AGENT_PROMPT_TEMPLATES.find(tmpl => tmpl.id === selectedTemplateId);
                      if (t && e.target.value !== t.prompt) {
                        setSelectedTemplateId("");
                      }
                    }
                  }}
                  placeholder="Describe what each agent should build or refine..."
                  className="resize-none text-sm min-h-[100px]"
                  data-testid="textarea-batch-prompt"
                />
                <p className="text-[10px] text-muted-foreground mt-1">
                  This prompt will be sent to each selected project&apos;s agent.
                </p>
              </div>

              {(knowledgeData?.insights?.length ?? 0) > 0 && (
                <div className="space-y-1" data-testid="knowledge-insights-section">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Lightbulb className="h-3 w-3" />
                    <span>Knowledge from similar projects</span>
                  </div>
                  <div className="text-xs space-y-1">
                    {knowledgeData!.insights!.slice(0, 3).map((insight: any, i: number) => (
                      <div key={i} className="flex items-center gap-1 text-muted-foreground flex-wrap" data-testid={`knowledge-insight-${i}`}>
                        <span>Pattern: {insight.category || insight.pattern}</span>
                        {insight.relevanceScore && (
                          <Badge variant="secondary" className="text-[10px]">
                            Score: {Math.round(insight.relevanceScore * 100)}%
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {resources && (
                <Card className="p-3 bg-muted/30">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Gauge className="h-3.5 w-3.5" />
                    <span>
                      {resources.maxConcurrentAgents - resources.currentConcurrentAgents} agent slots available.
                      {batchSelectedProjects.size > (resources.maxConcurrentAgents - resources.currentConcurrentAgents) && (
                        <span className="text-amber-500 ml-1">
                          {batchSelectedProjects.size - (resources.maxConcurrentAgents - resources.currentConcurrentAgents)} will be queued.
                        </span>
                      )}
                    </span>
                  </div>
                </Card>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3" data-testid="wizard-step-3-content">
              <div>
                <Label className="text-xs font-medium mb-2 block flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  Selected Projects ({selectedProjectNames.length})
                </Label>
                <div className="flex flex-wrap gap-1" data-testid="summary-project-list">
                  {selectedProjectNames.map((name, i) => (
                    <Badge key={i} variant="secondary" className="text-[10px]" data-testid={`summary-project-${i}`}>
                      {name}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs font-medium mb-1.5 block flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  Prompt
                </Label>
                <Card className="p-3 bg-muted/30">
                  <p className="text-xs text-foreground whitespace-pre-wrap max-h-[80px] overflow-y-auto" data-testid="summary-prompt-text">
                    {batchPrompt}
                  </p>
                </Card>
              </div>

              <div>
                <Label className="text-xs font-medium mb-1.5 block flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5" />
                  Resource Estimation
                </Label>
                {estimating ? (
                  <div className="space-y-2" data-testid="estimation-loading">
                    <Skeleton className="h-16 w-full rounded-md" />
                    <Skeleton className="h-16 w-full rounded-md" />
                  </div>
                ) : estimate ? (
                  <div className="grid grid-cols-2 gap-2" data-testid="estimation-results">
                    <Card className="p-3 bg-muted/30" data-testid="estimation-time">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-[10px] font-medium text-muted-foreground">Time Estimate</span>
                      </div>
                      <p className="text-sm font-semibold text-foreground" data-testid="estimation-time-value">
                        ~{estimate.time.estimatedMinutes} min
                      </p>
                      <p className="text-[10px] text-muted-foreground" data-testid="estimation-time-detail">
                        {estimate.time.batches} batch{estimate.time.batches !== 1 ? "es" : ""} of {estimate.time.maxConcurrent} concurrent
                      </p>
                    </Card>

                    <Card className="p-3 bg-muted/30" data-testid="estimation-memory">
                      <div className="flex items-center gap-1.5 mb-1">
                        <HardDrive className={`h-3.5 w-3.5 ${estimate.resources.estimatedMemoryGB > estimate.resources.availableMemoryGB ? "text-red-500" : "text-muted-foreground"}`} />
                        <span className="text-[10px] font-medium text-muted-foreground">Memory</span>
                      </div>
                      <p className={`text-sm font-semibold ${estimate.resources.estimatedMemoryGB > estimate.resources.availableMemoryGB ? "text-red-500 dark:text-red-400" : "text-foreground"}`} data-testid="estimation-memory-value">
                        {estimate.resources.estimatedMemoryGB} GB / {estimate.resources.availableMemoryGB} GB
                      </p>
                      {estimate.resources.estimatedMemoryGB > estimate.resources.availableMemoryGB && (
                        <p className="text-[10px] text-red-500 dark:text-red-400 flex items-center gap-1" data-testid="estimation-memory-warning">
                          <AlertTriangle className="h-3 w-3" />
                          May exceed available memory
                        </p>
                      )}
                    </Card>

                    <Card className="p-3 bg-muted/30" data-testid="estimation-complexity">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-[10px] font-medium text-muted-foreground">Complexity</span>
                      </div>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${
                          estimate.complexity.level === "Low"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border"
                            : estimate.complexity.level === "Medium"
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 border"
                              : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border"
                        }`}
                        data-testid="estimation-complexity-badge"
                      >
                        {estimate.complexity.level} ({estimate.complexity.average})
                      </Badge>
                    </Card>

                    <Card className="p-3 bg-muted/30" data-testid="estimation-slots">
                      <div className="flex items-center gap-1.5 mb-1">
                        <ListOrdered className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-[10px] font-medium text-muted-foreground">Model Slots</span>
                      </div>
                      <p className="text-sm font-semibold text-foreground" data-testid="estimation-slots-value">
                        {estimate.resources.modelSlotsNeeded} / {estimate.resources.modelSlotsAvailable} available
                      </p>
                      {estimate.resources.willQueue && (
                        <p className="text-[10px] text-amber-500 dark:text-amber-400" data-testid="estimation-slots-queued">
                          Some agents will be queued
                        </p>
                      )}
                    </Card>

                    {(estimate.queue.currentlyQueued > 0 || estimate.queue.currentlyRunning > 0) && (
                      <Card className="col-span-2 p-3 bg-amber-500/5 border-amber-500/20 border" data-testid="estimation-queue-impact">
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                          <span className="text-xs text-amber-600 dark:text-amber-400" data-testid="estimation-queue-text">
                            {estimate.queue.currentlyRunning > 0 && `${estimate.queue.currentlyRunning} job${estimate.queue.currentlyRunning !== 1 ? "s" : ""} running`}
                            {estimate.queue.currentlyRunning > 0 && estimate.queue.currentlyQueued > 0 && ", "}
                            {estimate.queue.currentlyQueued > 0 && `${estimate.queue.currentlyQueued} job${estimate.queue.currentlyQueued !== 1 ? "s" : ""} already queued`}
                          </span>
                        </div>
                      </Card>
                    )}
                  </div>
                ) : (
                  <Card className="p-3 bg-muted/30">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground" data-testid="estimation-unavailable">
                      <Gauge className="h-3.5 w-3.5" />
                      <span>Resource estimation unavailable</span>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
          <div>
            {step > 1 && (
              <Button
                variant="outline"
                onClick={() => setStep((step - 1) as 1 | 2 | 3)}
                className="gap-1.5"
                data-testid="button-batch-back"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            )}
            {step === 1 && (
              <Button variant="outline" onClick={handleClose} data-testid="button-batch-cancel">
                Cancel
              </Button>
            )}
          </div>
          <div>
            {step < 3 && (
              <Button
                onClick={() => setStep((step + 1) as 1 | 2 | 3)}
                disabled={step === 1 ? !canProceedStep1 : !canProceedStep2}
                className="gap-1.5"
                data-testid="button-batch-next"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
            {step === 3 && (
              <Button
                onClick={onBatchLaunch}
                disabled={isPending}
                className="gap-1.5"
                data-testid="button-batch-go"
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Rocket className="h-3.5 w-3.5" />
                )}
                Launch {batchSelectedProjects.size} Agent{batchSelectedProjects.size !== 1 ? "s" : ""}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
