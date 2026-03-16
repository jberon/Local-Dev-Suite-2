import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  Globe,
  Brain,
  ExternalLink,
  Link2,
  Download,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface DeliverableSource {
  url: string;
  title: string;
  snippet?: string;
  type: "web-search" | "competitor-site" | "market-data";
}

interface Deliverable {
  id: string;
  hubId: string;
  type: string;
  title: string;
  content: string;
  executiveId: string;
  status: string;
  sources?: DeliverableSource[];
  dataOrigin?: string;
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

  const handleExport = (delivId: string, format: "pdf" | "md") => {
    const url = `/api/projects/${projectId}/business-hub/deliverables/${delivId}/export?format=${format}`;
    const link = document.createElement("a");
    link.href = url;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: `Exporting as ${format === "pdf" ? "PDF" : "Markdown"}` });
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

          const sources = (d.sources || []) as DeliverableSource[];
          const isWebResearched = d.dataOrigin === "web-researched" || sources.length > 0;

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
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <Badge variant="secondary" className="text-[10px] py-0">
                        {TYPE_LABELS[d.type] || d.type}
                      </Badge>
                      <span className={`flex items-center gap-1 text-[10px] ${statusConfig.color}`}>
                        <StatusIcon className="h-3 w-3" />
                        {statusConfig.label}
                      </span>
                      {isWebResearched ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                          data-testid={`badge-web-researched-${d.id}`}
                        >
                          <Globe className="h-2.5 w-2.5 mr-0.5" />
                          Web Researched
                          {sources.length > 0 && (
                            <span className="ml-0.5 opacity-70">({sources.length})</span>
                          )}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 border-violet-500/30 text-violet-600 dark:text-violet-400"
                          data-testid={`badge-ai-only-${d.id}`}
                        >
                          <Brain className="h-2.5 w-2.5 mr-0.5" />
                          AI Analysis
                        </Badge>
                      )}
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
                  {sources.length > 0 && (
                    <div
                      className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-3 space-y-2"
                      data-testid={`sources-panel-${d.id}`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <Link2 className="h-3 w-3" />
                        Sources ({sources.length})
                      </div>
                      <div className="space-y-1.5">
                        {sources.map((src, idx) => (
                          <a
                            key={idx}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-start gap-2 text-xs group hover:bg-emerald-500/5 rounded p-1.5 -mx-1.5 transition-colors duration-200"
                            data-testid={`source-link-${d.id}-${idx}`}
                          >
                            <Badge
                              variant="outline"
                              className="text-[10px] py-0 shrink-0 mt-0.5 border-emerald-500/30"
                            >
                              {src.type === "competitor-site" ? "Competitor" : src.type === "market-data" ? "Market Data" : "Web"}
                            </Badge>
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 line-clamp-1 transition-colors duration-200">
                                {src.title}
                              </div>
                              {src.snippet && (
                                <div className="text-muted-foreground line-clamp-1 mt-0.5">{src.snippet}</div>
                              )}
                            </div>
                            <ExternalLink className="h-3 w-3 shrink-0 mt-0.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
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
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`button-export-deliverable-${d.id}`}
                        >
                          <Download className="h-3 w-3 mr-1" />
                          Export
                          <ChevronDown className="h-3 w-3 ml-1" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="rounded-xl">
                        <DropdownMenuItem
                          onClick={() => handleExport(d.id, "pdf")}
                          data-testid={`export-pdf-${d.id}`}
                        >
                          <FileText className="h-3.5 w-3.5 mr-2" />
                          Download PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleExport(d.id, "md")}
                          data-testid={`export-md-${d.id}`}
                        >
                          <Code className="h-3.5 w-3.5 mr-2" />
                          Download Markdown
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
