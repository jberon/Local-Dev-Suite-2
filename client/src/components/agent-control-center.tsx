import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Cpu,
  Activity,
  Zap,
  Search,
  Plus,
  FileCode,
  Clock,
  MessageSquare,
  Loader2,
  Copy,
  Trash2,
  ExternalLink,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  GitCompare,
  LayoutGrid,
  List,
  Filter,
  SortAsc,
  MoreVertical,
  Play,
  Square,
  Layers,
  MemoryStick,
  Gauge,
  Server,
  Bot,
  Rocket,
  XCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Timer,
  TrendingUp,
  Radio,
  CircleDot,
  Pause,
  RotateCcw,
  Bell,
  BellOff,
  GripVertical,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useIsMobile } from "@/hooks/use-mobile";

interface AgentJob {
  id: string;
  projectId: string;
  projectName: string;
  prompt: string;
  status: "queued" | "running" | "paused" | "completed" | "failed" | "cancelled";
  priority: number;
  queuedAt: number;
  startedAt: number | null;
  completedAt: number | null;
  slotId: string | null;
  model: string | null;
  error: string | null;
  tokensUsed: number;
  streamChunks: string[];
  phase: string;
  estimatedTimeMs: number | null;
  progress: number;
  complexityScore?: number;
  preferredModel?: string | null;
  retryCount?: number;
  maxRetries?: number;
}

interface AgentEvent {
  id: string;
  timestamp: number;
  projectId: string;
  projectName: string;
  type: "queued" | "started" | "progress" | "completed" | "failed" | "cancelled" | "knowledge_shared" | "resource_warning";
  message: string;
  metadata?: Record<string, unknown>;
}

interface ResourceInfo {
  totalMemoryGB: number;
  freeMemoryGB: number;
  cpuCores: number;
  cpuUsagePercent: number;
  maxConcurrentAgents: number;
  currentConcurrentAgents: number;
  queuedAgents: number;
  modelSlots: {
    total: number;
    busy: number;
    available: number;
  };
  platform: string;
  arch: string;
}

interface QueueStats {
  totalJobs: number;
  runningJobs: number;
  queuedJobs: number;
  completedJobs: number;
  failedJobs: number;
  avgCompletionTimeMs: number;
  throughputPerHour: number;
}

interface GenerationStatus {
  projectId: string;
  status: "generating" | "idle" | "error" | "completed";
  phase: string | null;
  startedAt: number | null;
}

interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  fileCount: number;
  hasCode: boolean;
}

interface PoolStats {
  totalSlots: number;
  busySlots: number;
  availableSlots: number;
  models: Array<{
    model: string;
    endpoint: string;
    totalSlots: number;
    busySlots: number;
    avgLatencyMs: number;
    completedTasks: number;
  }>;
  throughput: {
    tasksPerMinute: number;
    tokensPerMinute: number;
  };
}

type TabView = "agents" | "projects" | "activity";

interface AgentControlCenterProps {
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onCompareProjects?: (idA: string, idB: string) => void;
}

export function AgentControlCenter({
  onSelectProject,
  onCreateProject,
  onCompareProjects,
}: AgentControlCenterProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState<TabView>("agents");
  const [search, setSearch] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSelection, setCompareSelection] = useState<string[]>([]);
  const [sortField, setSortField] = useState<"updatedAt" | "name" | "createdAt">("updatedAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [filterStatus, setFilterStatus] = useState<"all" | "generating" | "has-code" | "empty">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [batchWizardOpen, setBatchWizardOpen] = useState(false);
  const [batchSelectedProjects, setBatchSelectedProjects] = useState<Set<string>>(new Set());
  const [batchPrompt, setBatchPrompt] = useState("");
  const [batchSearchFilter, setBatchSearchFilter] = useState("");
  const activityEndRef = useRef<HTMLDivElement>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const prevJobsRef = useRef<AgentJob[]>([]);

  const { data: projects = [] } = useQuery<ProjectSummary[]>({
    queryKey: ["/api/projects"],
    refetchInterval: 5000,
  });

  const { data: generationStatuses } = useQuery<{
    activeCount: number;
    statuses: GenerationStatus[];
  }>({
    queryKey: ["/api/projects/status/generations"],
    refetchInterval: 5000,
  });

  const { data: resources } = useQuery<ResourceInfo>({
    queryKey: ["/api/agent-queue/resources"],
  });

  const { data: queueStats } = useQuery<QueueStats>({
    queryKey: ["/api/agent-queue/stats"],
  });

  const { data: jobs = [] } = useQuery<AgentJob[]>({
    queryKey: ["/api/agent-queue/jobs"],
  });

  const { data: events = [] } = useQuery<AgentEvent[]>({
    queryKey: ["/api/agent-queue/events"],
  });

  const { data: poolStats } = useQuery<PoolStats>({
    queryKey: ["/api/parallel/pool/stats"],
    refetchInterval: 3000,
  });

  const [sseConnected, setSseConnected] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(() => {
    try { return localStorage.getItem("agent-audio-enabled") === "true"; } catch { return false; }
  });
  const [dragOverJobId, setDragOverJobId] = useState<string | null>(null);
  const dragSourceRef = useRef<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const playCompletionSound = useCallback(() => {
    if (!audioEnabled) return;
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.24);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
    } catch {}
  }, [audioEnabled, getAudioContext]);

  const toggleAudio = useCallback(() => {
    getAudioContext();
    setAudioEnabled(prev => {
      const next = !prev;
      try { localStorage.setItem("agent-audio-enabled", String(next)); } catch {}
      return next;
    });
  }, [getAudioContext]);

  useEffect(() => {
    let evtSource: EventSource | null = null;
    let reconnectDelay = 1000;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const handleMessage = (e: MessageEvent) => {
      try {
        const msg = JSON.parse(e.data);
        switch (msg.type) {
          case "job:update":
            queryClient.setQueryData<AgentJob[]>(["/api/agent-queue/jobs"], (old) => {
              if (!old) return [msg.data];
              const idx = old.findIndex(j => j.id === msg.data.id);
              if (idx >= 0) {
                const next = [...old];
                next[idx] = msg.data;
                return next;
              }
              return [msg.data, ...old];
            });
            break;
          case "resource:update":
            queryClient.setQueryData(["/api/agent-queue/resources"], msg.data);
            break;
          case "event:new":
            queryClient.setQueryData<AgentEvent[]>(["/api/agent-queue/events"], (old) => {
              if (!old) return [msg.data];
              if (old.find(ev => ev.id === msg.data.id)) return old;
              return [...old, msg.data];
            });
            break;
          case "stats:update":
            queryClient.setQueryData(["/api/agent-queue/stats"], msg.data);
            break;
          case "initial:state":
            if (msg.data.jobs) queryClient.setQueryData(["/api/agent-queue/jobs"], msg.data.jobs);
            if (msg.data.stats) queryClient.setQueryData(["/api/agent-queue/stats"], msg.data.stats);
            if (msg.data.resources) queryClient.setQueryData(["/api/agent-queue/resources"], msg.data.resources);
            if (msg.data.events) queryClient.setQueryData(["/api/agent-queue/events"], msg.data.events);
            break;
        }
      } catch {}
    };

    const connect = () => {
      if (closed) return;
      evtSource = new EventSource("/api/agent-queue/stream");

      evtSource.onopen = () => {
        setSseConnected(true);
        reconnectDelay = 1000;
      };

      evtSource.onmessage = handleMessage;

      evtSource.onerror = () => {
        setSseConnected(false);
        evtSource?.close();
        evtSource = null;
        if (!closed) {
          reconnectTimer = setTimeout(() => {
            connect();
          }, reconnectDelay);
          reconnectDelay = Math.min(reconnectDelay * 2, 30000);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      evtSource?.close();
    };
  }, []);

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "granted") {
      setNotificationsEnabled(true);
    }
  }, []);

  const toggleNotifications = useCallback(async () => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") {
      setNotificationsEnabled(prev => !prev);
    } else if (Notification.permission !== "denied") {
      const result = await Notification.requestPermission();
      if (result === "granted") setNotificationsEnabled(true);
    }
  }, []);

  useEffect(() => {
    if (prevJobsRef.current.length === 0) {
      prevJobsRef.current = jobs;
      return;
    }
    for (const job of jobs) {
      const prev = prevJobsRef.current.find(j => j.id === job.id);
      if (prev && prev.status === "running" && job.status === "completed") {
        playCompletionSound();
        if (notificationsEnabled) {
          try {
            new Notification("Agent Completed", {
              body: `"${job.projectName}" finished building`,
              icon: "/favicon.ico",
            });
          } catch {}
        }
      }
    }
    prevJobsRef.current = jobs;
  }, [jobs, notificationsEnabled, playCompletionSound]);

  const statusMap = useMemo(() => {
    const map = new Map<string, GenerationStatus>();
    generationStatuses?.statuses.forEach(s => map.set(s.projectId, s));
    return map;
  }, [generationStatuses]);

  const activeCount = generationStatuses?.activeCount ?? 0;

  const cancelMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("POST", `/api/agent-queue/jobs/${jobId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects/status/generations"] });
      toast({ title: "Agent stopped" });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("POST", `/api/agent-queue/jobs/${jobId}/pause`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      toast({ title: "Agent paused" });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("POST", `/api/agent-queue/jobs/${jobId}/resume`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      toast({ title: "Agent resumed" });
    },
  });

  const retryMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("POST", `/api/agent-queue/jobs/${jobId}/retry`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      toast({ title: "Retrying agent..." });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (projectId: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/duplicate`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project duplicated" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (projectId: string) => {
      await apiRequest("DELETE", `/api/projects/${projectId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project deleted" });
      setDeleteConfirm(null);
    },
  });

  const clearCompletedMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/agent-queue/clear-completed");
      return res.json();
    },
    onSuccess: (data: { cleared: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      toast({ title: `Cleared ${data.cleared} completed jobs` });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ jobId, newPriority }: { jobId: string; newPriority: number }) => {
      await apiRequest("POST", `/api/agent-queue/jobs/${jobId}/reorder`, { newPriority });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
    },
  });

  const handleDragStart = useCallback((jobId: string) => {
    dragSourceRef.current = jobId;
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, jobId: string) => {
    e.preventDefault();
    if (dragSourceRef.current && dragSourceRef.current !== jobId) {
      setDragOverJobId(jobId);
    }
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverJobId(null);
  }, []);

  const handleDrop = useCallback((targetJobId: string) => {
    const sourceId = dragSourceRef.current;
    setDragOverJobId(null);
    dragSourceRef.current = null;
    if (!sourceId || sourceId === targetJobId) return;
    const sourceJob = jobs.find(j => j.id === sourceId);
    const targetJob = jobs.find(j => j.id === targetJobId);
    if (sourceJob?.status === "queued" && targetJob?.status === "queued") {
      reorderMutation.mutate({ jobId: sourceId, newPriority: targetJob.priority });
    }
  }, [jobs, reorderMutation]);

  const batchEnqueueMutation = useMutation({
    mutationFn: async (items: Array<{ projectId: string; projectName: string; prompt: string }>) => {
      const res = await apiRequest("POST", "/api/agent-queue/enqueue/batch", { items });
      return res.json();
    },
    onSuccess: (data: { enqueued: number; skipped: number; skippedDetails?: Array<{ projectName: string; reason: string }> }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects/status/generations"] });
      if (data.skipped > 0 && data.skippedDetails) {
        const skippedNames = data.skippedDetails.map(s => s.projectName).join(", ");
        toast({
          title: `Launched ${data.enqueued} agents`,
          description: `${data.skipped} skipped (already active): ${skippedNames}`,
        });
      } else {
        toast({ title: `Launched ${data.enqueued} agents` });
      }
      setBatchWizardOpen(false);
      setBatchSelectedProjects(new Set());
      setBatchPrompt("");
      setBatchSearchFilter("");
      setActiveTab("agents");
    },
    onError: () => {
      toast({ title: "Failed to launch batch", variant: "destructive" });
    },
  });

  const handleBatchLaunch = () => {
    if (batchSelectedProjects.size === 0 || !batchPrompt.trim()) return;
    const items = Array.from(batchSelectedProjects).map(projectId => {
      const project = projects.find(p => p.id === projectId);
      return {
        projectId,
        projectName: project?.name || "Unknown",
        prompt: batchPrompt.trim(),
      };
    });
    batchEnqueueMutation.mutate(items);
  };

  const handleBatchProjectToggle = (projectId: string) => {
    setBatchSelectedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else if (next.size < 10) next.add(projectId);
      return next;
    });
  };

  const batchFilteredProjects = useMemo(() => {
    if (!batchSearchFilter.trim()) return projects;
    const q = batchSearchFilter.toLowerCase();
    return projects.filter(p => p.name.toLowerCase().includes(q));
  }, [projects, batchSearchFilter]);

  useEffect(() => {
    if (compareSelection.length === 2 && onCompareProjects) {
      onCompareProjects(compareSelection[0], compareSelection[1]);
      setCompareSelection([]);
      setCompareMode(false);
    }
  }, [compareSelection, onCompareProjects]);

  const formatTimeAgo = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const seconds = Math.floor(diff / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  const formatModelName = (model: string | null) => {
    if (!model) return "—";
    const parts = model.split("/");
    const name = parts[parts.length - 1];
    if (name.length > 25) return name.slice(0, 22) + "...";
    return name;
  };

  const activeJobs = jobs.filter(j => j.status === "running" || j.status === "queued" || j.status === "paused");
  const completedJobs = jobs.filter(j => j.status === "completed" || j.status === "failed" || j.status === "cancelled");

  const filteredProjects = useMemo(() => {
    let result = [...projects];
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(q));
    }
    if (filterStatus !== "all") {
      result = result.filter(p => {
        const status = statusMap.get(p.id);
        switch (filterStatus) {
          case "generating": return status?.status === "generating";
          case "has-code": return p.hasCode;
          case "empty": return !p.hasCode && p.messageCount === 0;
          default: return true;
        }
      });
    }
    result.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name": cmp = a.name.localeCompare(b.name); break;
        case "createdAt": cmp = a.createdAt - b.createdAt; break;
        default: cmp = a.updatedAt - b.updatedAt; break;
      }
      return sortOrder === "desc" ? -cmp : cmp;
    });
    return result;
  }, [projects, search, filterStatus, sortField, sortOrder, statusMap]);

  const getEventIcon = (type: AgentEvent["type"]) => {
    switch (type) {
      case "queued": return <Clock className="h-3.5 w-3.5 text-muted-foreground" />;
      case "started": return <Play className="h-3.5 w-3.5 text-blue-500" />;
      case "progress": return <Activity className="h-3.5 w-3.5 text-blue-400" />;
      case "completed": return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
      case "failed": return <XCircle className="h-3.5 w-3.5 text-red-500" />;
      case "cancelled": return <Square className="h-3.5 w-3.5 text-amber-500" />;
      case "knowledge_shared": return <Sparkles className="h-3.5 w-3.5 text-purple-500" />;
      case "resource_warning": return <AlertCircle className="h-3.5 w-3.5 text-amber-500" />;
    }
  };

  const handleCompareToggle = (projectId: string) => {
    setCompareSelection(prev => {
      if (prev.includes(projectId)) return prev.filter(id => id !== projectId);
      if (prev.length >= 2) return [prev[1], projectId];
      return [...prev, projectId];
    });
  };

  const renderResourceBar = () => {
    if (!resources) return null;

    const memUsedPercent = Math.round(((resources.totalMemoryGB - resources.freeMemoryGB) / resources.totalMemoryGB) * 100);
    const agentCapacity = resources.maxConcurrentAgents > 0
      ? Math.round((resources.currentConcurrentAgents / resources.maxConcurrentAgents) * 100)
      : 0;

    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" data-testid="resource-bar">
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <Bot className="h-4 w-4 text-primary" />
            <span className="text-xs font-medium text-foreground">Agents</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground" data-testid="text-active-agents">
              {resources.currentConcurrentAgents}
            </span>
            <span className="text-xs text-muted-foreground">/ {resources.maxConcurrentAgents} max</span>
          </div>
          <Progress value={agentCapacity} className="mt-1.5 h-1.5" />
          {resources.queuedAgents > 0 && (
            <span className="text-[10px] text-amber-500 mt-1 block">+{resources.queuedAgents} queued</span>
          )}
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <MemoryStick className="h-4 w-4 text-blue-500" />
            <span className="text-xs font-medium text-foreground">Memory</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground" data-testid="text-memory-used">
              {(resources.totalMemoryGB - resources.freeMemoryGB).toFixed(1)}
            </span>
            <span className="text-xs text-muted-foreground">/ {resources.totalMemoryGB.toFixed(0)} GB</span>
          </div>
          <Progress value={memUsedPercent} className="mt-1.5 h-1.5" />
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <Cpu className="h-4 w-4 text-emerald-500" />
            <span className="text-xs font-medium text-foreground">CPU</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground" data-testid="text-cpu-usage">
              {resources.cpuUsagePercent}%
            </span>
            <span className="text-xs text-muted-foreground">{resources.cpuCores} cores</span>
          </div>
          <Progress value={resources.cpuUsagePercent} className="mt-1.5 h-1.5" />
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <Server className="h-4 w-4 text-amber-500" />
            <span className="text-xs font-medium text-foreground">Model Slots</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground" data-testid="text-model-slots">
              {resources.modelSlots.available}
            </span>
            <span className="text-xs text-muted-foreground">/ {resources.modelSlots.total} available</span>
          </div>
          <Progress
            value={resources.modelSlots.total > 0 ? Math.round((resources.modelSlots.busy / resources.modelSlots.total) * 100) : 0}
            className="mt-1.5 h-1.5"
          />
        </Card>
      </div>
    );
  };

  const renderCompletionChart = () => {
    const completedWithTime = jobs
      .filter(j => j.status === "completed" && j.startedAt && j.completedAt)
      .sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0))
      .slice(-20)
      .map(j => (j.completedAt! - j.startedAt!) / 1000);

    if (completedWithTime.length < 2) return null;

    const max = Math.max(...completedWithTime);
    const min = Math.min(...completedWithTime);
    const range = max - min || 1;
    const w = 120;
    const h = 30;
    const points = completedWithTime.map((v, i) => {
      const x = (i / (completedWithTime.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 4) - 2;
      return `${x},${y}`;
    }).join(" ");

    return (
      <div className="flex items-center gap-2" data-testid="chart-completion-times">
        <BarChart3 className="h-3 w-3 text-muted-foreground" />
        <svg width={w} height={h} className="shrink-0">
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-primary/60"
          />
        </svg>
        <span className="text-[10px] text-muted-foreground">{completedWithTime[completedWithTime.length - 1].toFixed(0)}s last</span>
      </div>
    );
  };

  const renderStatsRow = () => {
    if (!queueStats) return null;
    return (
      <div className="flex items-center gap-4 mb-4 text-xs text-muted-foreground flex-wrap" data-testid="stats-row">
        <span className="flex items-center gap-1">
          <TrendingUp className="h-3 w-3" />
          {queueStats.throughputPerHour} builds/hr
        </span>
        {queueStats.avgCompletionTimeMs > 0 && (
          <span className="flex items-center gap-1">
            <Timer className="h-3 w-3" />
            avg {formatDuration(queueStats.avgCompletionTimeMs)}
          </span>
        )}
        <span className="flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" />
          {queueStats.completedJobs} completed
        </span>
        {queueStats.failedJobs > 0 && (
          <span className="flex items-center gap-1 text-red-400">
            <XCircle className="h-3 w-3" />
            {queueStats.failedJobs} failed
          </span>
        )}
        {renderCompletionChart()}
      </div>
    );
  };

  const renderAgentCard = (job: AgentJob) => {
    const isExpanded = expandedJob === job.id;
    const elapsed = job.startedAt ? Date.now() - job.startedAt : 0;
    const isActive = job.status === "running" || job.status === "queued" || job.status === "paused";
    const isDraggable = job.status === "queued";
    const isDragTarget = dragOverJobId === job.id;

    return (
      <Card
        key={job.id}
        className={`overflow-visible transition-all ${
          job.status === "running" ? "ring-1 ring-blue-500/30" :
          job.status === "paused" ? "ring-1 ring-amber-500/30" :
          job.status === "queued" ? "ring-1 ring-amber-500/20" : ""
        } ${isDragTarget ? "ring-2 ring-primary/50 bg-primary/5" : ""}`}
        data-testid={`card-agent-job-${job.id}`}
        draggable={isDraggable}
        onDragStart={() => isDraggable && handleDragStart(job.id)}
        onDragOver={(e) => isDraggable && handleDragOver(e, job.id)}
        onDragLeave={handleDragLeave}
        onDrop={() => isDraggable && handleDrop(job.id)}
        onDragEnd={() => { setDragOverJobId(null); dragSourceRef.current = null; }}
      >
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            {isDraggable && (
              <GripVertical className="h-4 w-4 text-muted-foreground/40 cursor-grab shrink-0" />
            )}
            {job.status === "running" && (
              <div className="relative">
                <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                <div className="absolute inset-0 bg-blue-500/20 rounded-full animate-ping" />
              </div>
            )}
            {job.status === "queued" && <Clock className="h-5 w-5 text-amber-500" />}
            {job.status === "completed" && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
            {job.status === "failed" && <XCircle className="h-5 w-5 text-red-500" />}
            {job.status === "paused" && <Pause className="h-5 w-5 text-amber-500" />}
            {job.status === "cancelled" && <Square className="h-5 w-5 text-muted-foreground" />}

            <button
              className="text-sm font-medium text-foreground hover:underline truncate text-left flex-1"
              onClick={() => onSelectProject(job.projectId)}
              data-testid={`link-agent-project-${job.projectId}`}
            >
              {job.projectName}
            </button>

            {job.model && (
              <Badge variant="secondary" className="text-[10px] shrink-0" data-testid={`badge-model-${job.id}`}>
                <Layers className="h-2.5 w-2.5 mr-0.5" />
                {formatModelName(job.model)}
              </Badge>
            )}

            {job.status === "running" && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-amber-500"
                onClick={(e) => { e.stopPropagation(); pauseMutation.mutate(job.id); }}
                data-testid={`button-pause-agent-${job.id}`}
              >
                <Pause className="h-3.5 w-3.5" />
              </Button>
            )}
            {job.status === "paused" && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-emerald-500"
                onClick={(e) => { e.stopPropagation(); resumeMutation.mutate(job.id); }}
                data-testid={`button-resume-agent-${job.id}`}
              >
                <Play className="h-3.5 w-3.5" />
              </Button>
            )}
            {job.status === "failed" && job.retryCount !== undefined && job.maxRetries !== undefined && job.retryCount < job.maxRetries && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-blue-500"
                onClick={(e) => { e.stopPropagation(); retryMutation.mutate(job.id); }}
                data-testid={`button-retry-agent-${job.id}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            )}

            {isActive && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-red-500"
                onClick={(e) => { e.stopPropagation(); cancelMutation.mutate(job.id); }}
                data-testid={`button-stop-agent-${job.id}`}
              >
                <Square className="h-3.5 w-3.5" />
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => setExpandedJob(isExpanded ? null : job.id)}
              data-testid={`button-expand-agent-${job.id}`}
            >
              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          </div>

          {job.status === "running" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-blue-500 font-medium">{job.phase}</span>
                <span className="text-muted-foreground">{job.progress}%</span>
              </div>
              <Progress value={job.progress} className="h-1.5" />
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                <span>{formatDuration(elapsed)} elapsed</span>
                {job.estimatedTimeMs && (
                  <span>~{formatDuration(Math.max(0, job.estimatedTimeMs - elapsed))} remaining</span>
                )}
                {job.tokensUsed > 0 && <span>{job.tokensUsed.toLocaleString()} tokens</span>}
              </div>
            </div>
          )}

          {job.status === "queued" && (
            <div className="flex items-center gap-2 text-xs text-amber-500">
              <Radio className="h-3 w-3" />
              <span>Waiting for model slot... (priority: {job.priority.toFixed(1)})</span>
            </div>
          )}

          {job.status === "paused" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-amber-500 font-medium">Paused</span>
                <span className="text-muted-foreground">{job.progress}%</span>
              </div>
              <Progress value={job.progress} className="h-1.5" />
            </div>
          )}

          {job.status === "completed" && (
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="text-emerald-500">Completed</span>
              {job.completedAt && job.startedAt && (
                <span>{formatDuration(job.completedAt - job.startedAt)}</span>
              )}
              {job.tokensUsed > 0 && <span>{job.tokensUsed.toLocaleString()} tokens</span>}
            </div>
          )}

          {job.status === "failed" && (
            <div className="text-xs text-red-400 truncate">
              {job.error || "Unknown error"}
            </div>
          )}

          {isExpanded && (
            <div className="mt-3 pt-3 border-t border-border/40 space-y-2">
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Prompt:</span> {job.prompt.slice(0, 300)}
                {job.prompt.length > 300 && "..."}
              </div>
              {job.streamChunks.length > 0 && (
                <div className="bg-muted/50 rounded-md p-2 max-h-32 overflow-y-auto">
                  <pre className="text-[10px] text-muted-foreground whitespace-pre-wrap font-mono">
                    {job.streamChunks.slice(-20).join("")}
                  </pre>
                </div>
              )}
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
                <span>Job: {job.id}</span>
                {job.slotId && <span>Slot: {job.slotId.split("::").pop()}</span>}
                <span>Queued: {new Date(job.queuedAt).toLocaleTimeString()}</span>
                {job.complexityScore !== undefined && (
                  <span>Complexity: {job.complexityScore}/10</span>
                )}
                {job.retryCount !== undefined && job.retryCount > 0 && (
                  <span>Retries: {job.retryCount}/{job.maxRetries || 3}</span>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>
    );
  };

  const renderModelPool = () => {
    if (!poolStats || poolStats.models.length === 0) return null;

    const overallUtilization = poolStats.totalSlots > 0
      ? Math.round((poolStats.busySlots / poolStats.totalSlots) * 100) : 0;

    return (
      <div className="mb-4 space-y-3" data-testid="card-model-pool">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">Model Pool</span>
            <Badge variant="secondary" className="text-[10px]">
              {poolStats.busySlots}/{poolStats.totalSlots} busy
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {poolStats.throughput.tasksPerMinute > 0 && (
              <Badge variant="secondary" className="text-[10px] gap-1">
                <TrendingUp className="h-2.5 w-2.5" />
                {poolStats.throughput.tasksPerMinute}/min
              </Badge>
            )}
          </div>
        </div>

        <Card className="p-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-muted-foreground">Overall Utilization</span>
            <span className="text-xs font-medium text-foreground">{overallUtilization}%</span>
          </div>
          <Progress value={overallUtilization} className="h-2" />
          <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
            <span>{poolStats.availableSlots} available</span>
            <span>{poolStats.busySlots} active</span>
            {poolStats.throughput.tokensPerMinute > 0 && (
              <span>{poolStats.throughput.tokensPerMinute.toLocaleString()} tok/min</span>
            )}
          </div>
        </Card>

        <div className={`grid gap-2 ${poolStats.models.length > 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
          {poolStats.models.map((model, i) => {
            const utilization = model.totalSlots > 0
              ? Math.round((model.busySlots / model.totalSlots) * 100) : 0;
            return (
              <Card key={i} className="p-3" data-testid={`card-model-${i}`}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    model.busySlots === model.totalSlots ? "bg-red-500" :
                    model.busySlots > 0 ? "bg-blue-500 animate-pulse" : "bg-emerald-500"
                  }`} />
                  <span className="text-xs font-medium text-foreground truncate flex-1">
                    {formatModelName(model.model)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground">Slots</span>
                    <span className="text-[10px] font-medium text-foreground">{model.busySlots}/{model.totalSlots}</span>
                  </div>
                  <Progress value={utilization} className="h-1" />
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground flex-wrap">
                    {model.avgLatencyMs > 0 && (
                      <span className="flex items-center gap-0.5">
                        <Timer className="h-2.5 w-2.5" />
                        {(model.avgLatencyMs / 1000).toFixed(1)}s
                      </span>
                    )}
                    <span className="flex items-center gap-0.5">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      {model.completedTasks}
                    </span>
                    <span className="text-[10px] truncate max-w-[80px]" title={model.endpoint}>
                      {model.endpoint.replace(/^https?:\/\//, "").split("/")[0]}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  const renderAgentsTab = () => (
    <div>
      {renderResourceBar()}
      {renderStatsRow()}
      {renderModelPool()}

      {activeJobs.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
            <h3 className="text-sm font-medium text-foreground">Active Agents ({activeJobs.length})</h3>
          </div>
          <div className="space-y-2">
            {activeJobs.map(renderAgentCard)}
          </div>
        </div>
      )}

      {activeJobs.length === 0 && (
        <Card className="mb-4 p-6 text-center" data-testid="card-no-active-agents">
          <Bot className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-1">No active agents</p>
          <p className="text-xs text-muted-foreground/70 mb-3">
            Open a project and start generating to see agents here
          </p>
          <Button size="sm" onClick={onCreateProject} data-testid="button-new-project-agents">
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            New Project
          </Button>
        </Card>
      )}

      {completedJobs.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-muted-foreground">Recent ({completedJobs.length})</h3>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs h-7"
              onClick={() => clearCompletedMutation.mutate()}
              data-testid="button-clear-completed"
            >
              Clear
            </Button>
          </div>
          <div className="space-y-2">
            {completedJobs.slice(0, 10).map(renderAgentCard)}
          </div>
        </div>
      )}
    </div>
  );

  const renderProjectCard = (project: ProjectSummary) => {
    const status = statusMap.get(project.id);
    const isGenerating = status?.status === "generating";
    const isSelected = compareSelection.includes(project.id);

    if (viewMode === "list") {
      return (
        <Card
          key={project.id}
          className={`overflow-visible hover-elevate transition-all ${isSelected ? "ring-2 ring-primary" : ""} ${compareMode ? "cursor-pointer" : ""}`}
          onClick={() => compareMode ? handleCompareToggle(project.id) : onSelectProject(project.id)}
          data-testid={`card-project-${project.id}`}
        >
          <div className="flex items-center gap-3 p-3">
            <div className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${isGenerating ? "bg-blue-500/10" : "bg-gradient-to-br from-muted/80 to-muted"}`}>
              {isGenerating ? <Loader2 className="h-5 w-5 text-blue-500 animate-spin" /> : <FileCode className="h-5 w-5 text-muted-foreground/40" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-medium text-foreground truncate">{project.name}</h3>
                {isGenerating && (
                  <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 border gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {status?.phase || "Building"}
                  </Badge>
                )}
                {project.hasCode && !isGenerating && (
                  <Badge variant="secondary" className="text-[10px]">
                    <FileCode className="h-2.5 w-2.5 mr-0.5" />
                    Code
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                {project.messageCount > 0 && (
                  <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{project.messageCount}</span>
                )}
                {project.fileCount > 0 && (
                  <span className="flex items-center gap-1"><FileCode className="h-3 w-3" />{project.fileCount} files</span>
                )}
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTimeAgo(project.updatedAt)}</span>
              </div>
            </div>
            {!compareMode && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()} data-testid={`button-project-menu-${project.id}`}>
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); }}>
                    <ExternalLink className="h-4 w-4 mr-2" />Open
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); duplicateMutation.mutate(project.id); }}>
                    <Copy className="h-4 w-4 mr-2" />Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-red-600 dark:text-red-400" onClick={(e) => { e.stopPropagation(); setDeleteConfirm(project.id); }}>
                    <Trash2 className="h-4 w-4 mr-2" />Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </Card>
      );
    }

    return (
      <Card
        key={project.id}
        className={`overflow-visible hover-elevate transition-all cursor-pointer ${isSelected ? "ring-2 ring-primary" : ""}`}
        onClick={() => compareMode ? handleCompareToggle(project.id) : onSelectProject(project.id)}
        data-testid={`card-project-${project.id}`}
      >
        <div className={`h-20 flex items-center justify-center rounded-t-md relative ${isGenerating ? "bg-blue-500/5" : "bg-gradient-to-br from-muted/80 to-muted"}`}>
          {isGenerating ? (
            <div className="flex flex-col items-center gap-1">
              <Loader2 className="h-7 w-7 text-blue-500 animate-spin" />
              <span className="text-[10px] text-blue-500 font-medium">{status?.phase || "Building..."}</span>
            </div>
          ) : (
            <FileCode className="h-7 w-7 text-muted-foreground/30" />
          )}
          {!compareMode && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-7 w-7" onClick={(e) => e.stopPropagation()}>
                  <MoreVertical className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); }}>
                  <ExternalLink className="h-4 w-4 mr-2" />Open
                </DropdownMenuItem>
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); duplicateMutation.mutate(project.id); }}>
                  <Copy className="h-4 w-4 mr-2" />Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-600 dark:text-red-400" onClick={(e) => { e.stopPropagation(); setDeleteConfirm(project.id); }}>
                  <Trash2 className="h-4 w-4 mr-2" />Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {compareMode && isSelected && (
            <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
            </div>
          )}
        </div>
        <div className="p-3 space-y-1">
          <h3 className="text-sm font-medium text-foreground truncate">{project.name}</h3>
          <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
            {project.messageCount > 0 && (
              <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{project.messageCount}</span>
            )}
            {project.fileCount > 0 && (
              <span className="flex items-center gap-1"><FileCode className="h-3 w-3" />{project.fileCount}</span>
            )}
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTimeAgo(project.updatedAt)}</span>
          </div>
        </div>
      </Card>
    );
  };

  const renderProjectsTab = () => (
    <div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            data-testid="input-search-projects"
          />
        </div>
        <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as typeof filterStatus)}>
          <SelectTrigger className="w-[130px]" data-testid="select-filter">
            <Filter className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="generating">Building</SelectItem>
            <SelectItem value="has-code">Has Code</SelectItem>
            <SelectItem value="empty">Empty</SelectItem>
          </SelectContent>
        </Select>
        <Select value={`${sortField}-${sortOrder}`} onValueChange={(v) => {
          const [field, order] = v.split("-") as [typeof sortField, typeof sortOrder];
          setSortField(field);
          setSortOrder(order);
        }}>
          <SelectTrigger className="w-[150px]" data-testid="select-sort">
            <SortAsc className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="updatedAt-desc">Recent first</SelectItem>
            <SelectItem value="updatedAt-asc">Oldest first</SelectItem>
            <SelectItem value="name-asc">Name A-Z</SelectItem>
            <SelectItem value="name-desc">Name Z-A</SelectItem>
            <SelectItem value="createdAt-desc">Newest</SelectItem>
          </SelectContent>
        </Select>
        {!isMobile && (
          <div className="flex items-center border rounded-md">
            <Button variant="ghost" size="icon" className={`h-9 w-9 rounded-r-none ${viewMode === "grid" ? "bg-muted" : ""}`} onClick={() => setViewMode("grid")}>
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className={`h-9 w-9 rounded-l-none ${viewMode === "list" ? "bg-muted" : ""}`} onClick={() => setViewMode("list")}>
              <List className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {compareMode && (
        <Card className="mb-3 p-3 bg-primary/5 border-primary/20">
          <div className="flex items-center justify-between">
            <span className="text-xs text-foreground">Select 2 projects to compare ({compareSelection.length}/2)</span>
            <Button variant="outline" size="sm" onClick={() => { setCompareMode(false); setCompareSelection([]); }}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      {filteredProjects.length > 0 ? (
        viewMode === "grid" || isMobile ? (
          <div className={`grid gap-3 ${isMobile ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`} data-testid="grid-projects">
            {filteredProjects.map(renderProjectCard)}
          </div>
        ) : (
          <div className="space-y-2" data-testid="list-projects">
            {filteredProjects.map(renderProjectCard)}
          </div>
        )
      ) : (
        <Card className="p-8 text-center">
          <FileCode className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            {search ? "No projects match your search" : "No projects yet"}
          </p>
        </Card>
      )}
    </div>
  );

  const renderActivityTab = () => (
    <div>
      {events.length === 0 ? (
        <Card className="p-8 text-center" data-testid="card-no-activity">
          <Radio className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-1">No activity yet</p>
          <p className="text-xs text-muted-foreground/70">Agent actions will appear here in real-time</p>
        </Card>
      ) : (
        <div className="space-y-0.5" data-testid="activity-feed">
          {events.slice().reverse().slice(0, 100).map(event => (
            <div
              key={event.id}
              className="flex items-start gap-2 py-2 px-3 rounded-md hover-elevate"
              data-testid={`event-${event.id}`}
            >
              <div className="mt-0.5 shrink-0">{getEventIcon(event.type)}</div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-foreground">{event.message}</p>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                  <span>{formatTimeAgo(event.timestamp)}</span>
                  <button
                    className="hover:underline"
                    onClick={() => onSelectProject(event.projectId)}
                  >
                    {event.projectName}
                  </button>
                </div>
              </div>
            </div>
          ))}
          <div ref={activityEndRef} />
        </div>
      )}
    </div>
  );

  const tabs: { id: TabView; label: string; icon: typeof Activity; count?: number }[] = [
    { id: "agents", label: "Agents", icon: Bot, count: activeJobs.length || undefined },
    { id: "projects", label: "Projects", icon: LayoutGrid, count: projects.length || undefined },
    { id: "activity", label: "Activity", icon: Radio, count: events.length > 0 ? events.length : undefined },
  ];

  return (
    <div className={`${isMobile ? "px-4 pt-4 pb-20" : "p-6 max-w-[1200px] mx-auto"}`} data-testid="agent-control-center">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-3">
          <h1 className={`${isMobile ? "text-xl" : "text-2xl"} font-semibold text-foreground`} data-testid="text-control-center-title">
            Control Center
          </h1>
          {activeCount > 0 && (
            <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 border gap-1" data-testid="badge-active-count">
              <Activity className="h-3 w-3 animate-pulse" />
              {activeCount} active
            </Badge>
          )}
          <div className="flex items-center gap-1" data-testid="indicator-sse-status">
            <div className={`w-2 h-2 rounded-full ${sseConnected ? "bg-emerald-500" : "bg-red-500 animate-pulse"}`} />
            <span className="text-[10px] text-muted-foreground">{sseConnected ? "Live" : "Reconnecting..."}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === "projects" && !compareMode && onCompareProjects && projects.length >= 2 && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setCompareMode(true)} data-testid="button-compare">
              <GitCompare className="h-3.5 w-3.5" />
              {!isMobile && "Compare"}
            </Button>
          )}
          {projects.length >= 2 && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setBatchWizardOpen(true)} data-testid="button-batch-launch">
              <Rocket className="h-3.5 w-3.5" />
              {!isMobile && "Batch Launch"}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleAudio}
            title={audioEnabled ? "Sound on" : "Sound off"}
            data-testid="button-toggle-audio"
          >
            {audioEnabled ? (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-muted-foreground"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleNotifications}
            title={notificationsEnabled ? "Notifications on" : "Notifications off"}
            data-testid="button-toggle-notifications"
          >
            {notificationsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4 text-muted-foreground" />}
          </Button>
          <Button variant="default" size="sm" className="gap-1.5" onClick={onCreateProject} data-testid="button-new-project">
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1 mb-4 border-b border-border/40">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab.id
                ? "text-foreground border-primary"
                : "text-muted-foreground border-transparent hover:text-foreground"
            }`}
            onClick={() => setActiveTab(tab.id)}
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            {tab.count !== undefined && (
              <Badge variant="secondary" className="text-[10px] h-5 min-w-[20px] justify-center">
                {tab.count}
              </Badge>
            )}
          </button>
        ))}
      </div>

      {activeTab === "agents" && renderAgentsTab()}
      {activeTab === "projects" && renderProjectsTab()}
      {activeTab === "activity" && renderActivityTab()}

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this project and all its data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={batchWizardOpen} onOpenChange={(open) => {
        setBatchWizardOpen(open);
        if (!open) {
          setBatchSelectedProjects(new Set());
          setBatchPrompt("");
          setBatchSearchFilter("");
        }
      }}>
        <DialogContent className="max-w-lg" data-testid="dialog-batch-launch">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Rocket className="h-5 w-5 text-primary" />
              Batch Launch Agents
            </DialogTitle>
            <DialogDescription>
              Select projects and provide a prompt to launch multiple AI agents simultaneously.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs font-medium mb-1.5 block">Select Projects ({batchSelectedProjects.size}/10)</Label>
              <div className="relative mb-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Filter projects..."
                  value={batchSearchFilter}
                  onChange={(e) => setBatchSearchFilter(e.target.value)}
                  className="pl-9 h-8 text-xs"
                  data-testid="input-batch-search"
                />
              </div>
              <div className="border rounded-md max-h-[200px] overflow-y-auto">
                {batchFilteredProjects.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">No projects found</div>
                ) : (
                  batchFilteredProjects.map(project => (
                    <label
                      key={project.id}
                      className="flex items-center gap-3 px-3 py-2 hover-elevate cursor-pointer border-b border-border/20 last:border-b-0"
                      data-testid={`batch-project-${project.id}`}
                    >
                      <Checkbox
                        checked={batchSelectedProjects.has(project.id)}
                        onCheckedChange={() => handleBatchProjectToggle(project.id)}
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
                        onClick={() => handleBatchProjectToggle(id)}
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

            <div>
              <Label className="text-xs font-medium mb-1.5 block">Prompt for all agents</Label>
              <Textarea
                value={batchPrompt}
                onChange={(e) => setBatchPrompt(e.target.value)}
                placeholder="Describe what each agent should build or refine..."
                className="resize-none text-sm min-h-[80px]"
                data-testid="textarea-batch-prompt"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                This prompt will be sent to each selected project&apos;s agent.
              </p>
            </div>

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

          <DialogFooter>
            <Button variant="outline" onClick={() => setBatchWizardOpen(false)} data-testid="button-batch-cancel">
              Cancel
            </Button>
            <Button
              onClick={handleBatchLaunch}
              disabled={batchSelectedProjects.size === 0 || !batchPrompt.trim() || batchEnqueueMutation.isPending}
              className="gap-1.5"
              data-testid="button-batch-go"
            >
              {batchEnqueueMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Rocket className="h-3.5 w-3.5" />
              )}
              Launch {batchSelectedProjects.size} Agent{batchSelectedProjects.size !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
