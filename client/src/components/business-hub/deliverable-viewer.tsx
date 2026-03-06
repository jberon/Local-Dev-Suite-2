import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  FileText,
  CheckCircle2,
  Clock,
  Rocket,
  Type,
  Code,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface Deliverable {
  id: string;
  hubId: string;
  type: string;
  title: string;
  content: string;
  executiveId: string;
  status: string;
  createdAt: number;
  updatedAt: number;
}

interface DeliverableViewerProps {
  deliverables: Deliverable[];
  projectId: string;
}

const TYPE_LABELS: Record<string, string> = {
  "marketing-copy": "Marketing Copy",
  "pricing-strategy": "Pricing Strategy",
  "launch-plan": "Launch Plan",
  "ad-campaign": "Ad Campaign",
  "competitor-analysis": "Competitor Analysis",
  "growth-roadmap": "Growth Roadmap",
  "brand-guidelines": "Brand Guidelines",
  "press-release": "Press Release",
  "social-media-plan": "Social Media Plan",
  "financial-projection": "Financial Projection",
  "seo-strategy": "SEO Strategy",
  "partnership-proposal": "Partnership Proposal",
};

const STATUS_CONFIG: Record<string, { icon: typeof Clock; color: string; label: string }> = {
  draft: { icon: Clock, color: "text-yellow-500", label: "Draft" },
  approved: { icon: CheckCircle2, color: "text-green-500", label: "Approved" },
  executed: { icon: Rocket, color: "text-blue-500", label: "Executed" },
};

const EXEC_EMOJIS: Record<string, string> = {
  ceo: "👔",
  cmo: "📣",
  cfo: "💰",
  "head-of-growth": "🚀",
  "head-of-product-marketing": "✨",
};

export function DeliverableViewer({ deliverables, projectId }: DeliverableViewerProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rawViewIds, setRawViewIds] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const toggleRawView = (id: string) => {
    setRawViewIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateMutation = useMutation({
    mutationFn: async ({ delivId, status }: { delivId: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/business-hub/deliverables/${delivId}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "business-hub", "deliverables"] });
    },
  });

  const handleCopy = async (content: string) => {
    await navigator.clipboard.writeText(content);
    toast({ title: "Copied to clipboard" });
  };

  if (deliverables.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-muted-foreground">
        <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p>No deliverables yet</p>
        <p className="text-xs mt-1">The executive team will produce artifacts as they work</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="space-y-2 p-1">
        {deliverables.map((d) => {
          const isExpanded = expandedId === d.id;
          const statusConfig = STATUS_CONFIG[d.status] || STATUS_CONFIG.draft;
          const StatusIcon = statusConfig.icon;

          return (
            <Card key={d.id} className="overflow-hidden" data-testid={`deliverable-${d.id}`}>
              <CardHeader
                className="p-3 cursor-pointer"
                onClick={() => setExpandedId(isExpanded ? null : d.id)}
              >
                <div className="flex items-start gap-2">
                  <span className="text-lg shrink-0">{EXEC_EMOJIS[d.executiveId] || "📄"}</span>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-sm line-clamp-1">{d.title}</CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-[10px] py-0">
                        {TYPE_LABELS[d.type] || d.type}
                      </Badge>
                      <span className={`flex items-center gap-1 text-[10px] ${statusConfig.color}`}>
                        <StatusIcon className="h-3 w-3" />
                        {statusConfig.label}
                      </span>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                  )}
                </div>
              </CardHeader>
              {isExpanded && (
                <CardContent className="p-3 pt-0 space-y-3">
                  <div className="bg-muted/30 rounded-md p-3 text-sm max-h-[400px] overflow-y-auto">
                    {rawViewIds.has(d.id) ? (
                      <pre className="whitespace-pre-wrap font-mono text-xs">{d.content}</pre>
                    ) : (
                      <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:text-sm prose-headings:font-semibold prose-p:text-sm prose-li:text-sm">
                        <ReactMarkdown>{d.content}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleRawView(d.id)}
                      data-testid={`button-toggle-raw-${d.id}`}
                    >
                      {rawViewIds.has(d.id) ? (
                        <><Type className="h-3 w-3 mr-1" />Formatted</>
                      ) : (
                        <><Code className="h-3 w-3 mr-1" />Raw</>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(d.content)}
                      data-testid={`button-copy-deliverable-${d.id}`}
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                    {d.status === "draft" && (
                      <Button
                        size="sm"
                        onClick={() => updateMutation.mutate({ delivId: d.id, status: "approved" })}
                        disabled={updateMutation.isPending}
                        data-testid={`button-approve-deliverable-${d.id}`}
                      >
                        <Check className="h-3 w-3 mr-1" />
                        Approve
                      </Button>
                    )}
                    {d.status === "approved" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => updateMutation.mutate({ delivId: d.id, status: "executed" })}
                        disabled={updateMutation.isPending}
                        data-testid={`button-execute-deliverable-${d.id}`}
                      >
                        <Rocket className="h-3 w-3 mr-1" />
                        Mark Executed
                      </Button>
                    )}
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </ScrollArea>
  );
}
