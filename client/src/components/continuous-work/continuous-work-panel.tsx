import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Zap,
  CheckCircle2,
  AlertCircle,
  FileText,
  Code2,
  Search,
  Brain,
  Loader2,
  ChevronDown,
  ChevronUp,
  Infinity,
  Settings2,
  Clock,
  Users,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

type Phase = "idle" | "planning" | "building" | "validating" | "documenting" | "deciding" | "paused";
type FocusArea = "features" | "documentation" | "quality" | "testing" | "refactoring";
type Pace = "careful" | "balanced" | "fast";

interface WorkLogEntry {
  id: number;
  phase: Phase;
  action: string;
  result: string;
  timestamp: number;
  iteration: number;
  persona?: string;
  durationMs?: number;
}

interface SessionState {
  projectId: string;
  phase: Phase;
  iteration: number;
  workLog: WorkLogEntry[];
  config: {
    focusAreas: FocusArea[];
    pace: Pace;
    maxIterations: number | null;
    intervalSeconds: number | null;
  };
  startedAt: number;
  currentAction?: string;
  error?: string;
}

const PHASE_CONFIG: Record<Phase, { label: string; icon: typeof Play; color: string; bgColor: string }> = {
  idle: { label: "Idle", icon: Square, color: "text-muted-foreground", bgColor: "bg-muted" },
  planning: { label: "Planning", icon: Brain, color: "text-blue-500", bgColor: "bg-blue-500/10" },
  building: { label: "Building", icon: Code2, color: "text-emerald-500", bgColor: "bg-emerald-500/10" },
  validating: { label: "Validating", icon: Search, color: "text-amber-500", bgColor: "bg-amber-500/10" },
  documenting: { label: "Documenting", icon: FileText, color: "text-purple-500", bgColor: "bg-purple-500/10" },
  deciding: { label: "Deciding", icon: Zap, color: "text-orange-500", bgColor: "bg-orange-500/10" },
  paused: { label: "Paused", icon: Pause, color: "text-muted-foreground", bgColor: "bg-muted" },
};

const PERSONAS: Record<string, { name: string; role: string; color: string; initials: string; activePhase: Phase }> = {
  marty: { name: "Marty Cagan", role: "Product Manager", color: "bg-blue-500", initials: "MC", activePhase: "planning" },
  martin: { name: "Martin Fowler", role: "Architect", color: "bg-emerald-500", initials: "MF", activePhase: "building" },
  kent: { name: "Kent Beck", role: "QA Engineer", color: "bg-amber-500", initials: "KB", activePhase: "validating" },
  ben: { name: "Ben Thompson", role: "Researcher", color: "bg-purple-500", initials: "BT", activePhase: "documenting" },
  julie: { name: "Julie Zhuo", role: "Design Lead", color: "bg-orange-500", initials: "JZ", activePhase: "deciding" },
};

const FOCUS_OPTIONS: { value: FocusArea; label: string; description: string }[] = [
  { value: "features", label: "Features", description: "Build new functionality" },
  { value: "documentation", label: "Documentation", description: "Write docs & descriptions" },
  { value: "quality", label: "Code Quality", description: "Review & improve code" },
  { value: "testing", label: "Testing", description: "Validate correctness" },
  { value: "refactoring", label: "Refactoring", description: "Restructure & clean up" },
];

function useElapsedTime(startedAt: number | undefined, isRunning: boolean): string {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!isRunning || !startedAt) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning, startedAt]);

  if (!startedAt || !isRunning) return "0:00";
  const elapsed = Math.floor((now - startedAt) / 1000);
  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

interface ContinuousWorkPanelProps {
  projectId: string;
  onSessionChange?: (isActive: boolean) => void;
}

export function ContinuousWorkPanel({ projectId, onSessionChange }: ContinuousWorkPanelProps) {
  const { toast } = useToast();
  const logEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const [session, setSession] = useState<SessionState | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [focusAreas, setFocusAreas] = useState<FocusArea[]>(["features", "documentation", "quality"]);
  const [pace, setPace] = useState<Pace>("balanced");
  const [maxIterations, setMaxIterations] = useState<string>("");
  const [intervalSeconds, setIntervalSeconds] = useState<string>("");

  const isActive = session != null && session.phase !== "idle" && session.phase !== "paused";
  const isPaused = session?.phase === "paused";
  const isIdle = !session || session.phase === "idle";

  const elapsedTime = useElapsedTime(session?.startedAt, isActive || isPaused);

  useEffect(() => {
    onSessionChange?.(isActive || isPaused);
  }, [isActive, isPaused, onSessionChange]);

  const { data: statusData, refetch: refetchStatus } = useQuery<{ active: boolean; session?: SessionState }>({
    queryKey: ["/api/projects", projectId, "continuous", "status"],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/continuous/status`);
      return res.json();
    },
    refetchInterval: isActive ? 5000 : false,
  });

  useEffect(() => {
    if (statusData?.session) {
      setSession(statusData.session);
      const cfg = statusData.session.config;
      if (cfg) {
        setFocusAreas(cfg.focusAreas || ["features", "documentation", "quality"]);
        setPace(cfg.pace || "balanced");
        setMaxIterations(cfg.maxIterations != null ? String(cfg.maxIterations) : "");
        setIntervalSeconds(cfg.intervalSeconds != null ? String(cfg.intervalSeconds) : "");
      }
    } else if (statusData && !statusData.active) {
      setSession(null);
    }
  }, [statusData]);

  const connectSSE = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(`/api/projects/${projectId}/continuous/stream`);
    eventSourceRef.current = es;

    const handleEvent = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (event.type === "session_state") {
          if (data.phase && data.phase !== "idle") {
            setSession(data);
          }
        } else if (event.type === "phase_change") {
          setSession(prev => prev ? { ...prev, phase: data.phase, currentAction: undefined } : null);
        } else if (event.type === "session_started" || event.type === "session_resumed") {
          refetchStatus();
        } else if (event.type === "session_stopped" || event.type === "session_complete") {
          setSession(null);
          refetchStatus();
        } else if (event.type === "session_auto_paused") {
          refetchStatus();
        } else if (event.type === "session_error") {
          setSession(prev => prev ? { ...prev, phase: "idle", error: data.error } : null);
        } else {
          refetchStatus();
        }
      } catch (err) {
        console.warn("[continuous-work] SSE event parse failed (non-blocking)", err);
      }
    };

    const eventTypes = [
      "session_state", "phase_change", "session_started", "session_resumed",
      "session_paused", "session_stopped", "session_complete", "session_auto_paused",
      "session_error", "plan_decided", "build_complete", "build_skipped",
      "validation_complete", "documentation_updated", "decision_made", "iteration_error",
    ];
    for (const type of eventTypes) {
      es.addEventListener(type, handleEvent);
    }

    es.onerror = () => {
      es.close();
      setTimeout(connectSSE, 3000);
    };

    return () => {
      es.close();
    };
  }, [projectId, refetchStatus]);

  useEffect(() => {
    const cleanup = connectSSE();
    return cleanup;
  }, [connectSSE]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.workLog?.length]);

  const startMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/continuous/start`, {
        focusAreas,
        pace,
        maxIterations: maxIterations ? parseInt(maxIterations) : null,
        intervalSeconds: intervalSeconds ? parseFloat(intervalSeconds) : null,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setSession(data.session);
      toast({ title: "Autopilot started", description: "The AI team is now working on your project." });
    },
    onError: (err) => {
      toast({ title: "Failed to start", description: err.message, variant: "destructive" });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/continuous/pause`);
      return res.json();
    },
    onSuccess: (data) => {
      setSession(data.session);
      toast({ title: "Autopilot paused" });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/continuous/resume`);
      return res.json();
    },
    onSuccess: (data) => {
      setSession(data.session);
      toast({ title: "Autopilot resumed" });
    },
  });

  const stopMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/continuous/stop`);
      return res.json();
    },
    onSuccess: (data) => {
      setSession(data.session);
      toast({ title: "Autopilot stopped" });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });

  const currentPhase = session?.phase || "idle";
  const PhaseIcon = PHASE_CONFIG[currentPhase].icon;

  const completedIterations = session?.iteration || 0;
  const totalActions = session?.workLog?.length || 0;
  const buildCount = session?.workLog?.filter(e => e.phase === "building" && e.action.startsWith("Built:")).length || 0;

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto p-6 gap-4" data-testid="continuous-work-panel">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2" data-testid="text-autopilot-title">
            <Zap className="h-6 w-6 text-amber-500" />
            Autopilot
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Let the AI team continuously build, test, and improve your project
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(isActive || isPaused) && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="text-elapsed-time">
              <Clock className="h-3.5 w-3.5" />
              <span className="font-mono">{elapsedTime}</span>
            </div>
          )}
          {isActive && (
            <Badge variant="outline" className="animate-pulse border-emerald-500 text-emerald-500" data-testid="badge-autopilot-active">
              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              Active
            </Badge>
          )}
          {isPaused && (
            <Badge variant="outline" className="border-amber-500 text-amber-500" data-testid="badge-autopilot-paused">
              <Pause className="h-3 w-3 mr-1" />
              Paused
            </Badge>
          )}
        </div>
      </div>

      {(isActive || isPaused) && (
        <div className="flex items-center gap-1 py-2" data-testid="team-roster">
          <Users className="h-3.5 w-3.5 text-muted-foreground mr-1" />
          {Object.entries(PERSONAS).map(([id, persona]) => {
            const isWorking = isActive && persona.activePhase === currentPhase;
            return (
              <Tooltip key={id}>
                <TooltipTrigger>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] font-bold transition-all ${persona.color} ${
                      isWorking ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-background scale-110" : "opacity-40"
                    }`}
                    data-testid={`avatar-${id}`}
                  >
                    {persona.initials}
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <p className="font-medium">{persona.name}</p>
                  <p className="text-muted-foreground">{persona.role}</p>
                  {isWorking && <p className="text-emerald-500 mt-0.5">Working now...</p>}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      )}

      {isActive && (
        <Card className="border-emerald-500/30 bg-emerald-500/5" data-testid="card-current-phase">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-full ${PHASE_CONFIG[currentPhase].bgColor} ${PHASE_CONFIG[currentPhase].color}`}>
                  <PhaseIcon className="h-5 w-5 animate-pulse" />
                </div>
                <div>
                  <p className="font-medium">{PHASE_CONFIG[currentPhase].label}</p>
                  <p className="text-xs text-muted-foreground max-w-md truncate">{session?.currentAction || "Working..."}</p>
                </div>
              </div>
              <div className="ml-auto flex items-center gap-6 text-sm">
                <div className="text-center">
                  <p className="font-mono text-lg" data-testid="text-iteration-count">{completedIterations}</p>
                  <p className="text-xs text-muted-foreground">
                    of {session?.config.maxIterations || "∞"}
                  </p>
                </div>
                <div className="text-center">
                  <p className="font-mono text-lg" data-testid="text-build-count">{buildCount}</p>
                  <p className="text-xs text-muted-foreground">builds</p>
                </div>
                <div className="text-center">
                  <p className="font-mono text-lg">{totalActions}</p>
                  <p className="text-xs text-muted-foreground">actions</p>
                </div>
              </div>
            </div>

            <div className="flex gap-1 mt-3">
              {(["planning", "building", "validating", "documenting", "deciding"] as Phase[]).map((phase) => {
                const phases = ["planning", "building", "validating", "documenting", "deciding"];
                const currentIdx = phases.indexOf(currentPhase);
                const phaseIdx = phases.indexOf(phase);
                return (
                  <Tooltip key={phase}>
                    <TooltipTrigger asChild>
                      <div
                        className={`h-2 flex-1 rounded-full transition-all ${
                          phase === currentPhase
                            ? "bg-emerald-500 animate-pulse"
                            : phaseIdx < currentIdx
                            ? "bg-emerald-500/40"
                            : "bg-muted"
                        }`}
                      />
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs">{PHASE_CONFIG[phase].label}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {isPaused && (
        <Card className="border-amber-500/30 bg-amber-500/5" data-testid="card-paused-summary">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <Pause className="h-5 w-5 text-amber-500" />
              <div>
                <p className="font-medium">Paused at cycle {session?.iteration}</p>
                <p className="text-xs text-muted-foreground">{buildCount} builds completed · {totalActions} total actions</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-2" data-testid="controls-autopilot">
        {isIdle && (
          <Button
            onClick={() => startMutation.mutate()}
            disabled={startMutation.isPending || !projectId}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            data-testid="button-start-autopilot"
          >
            {startMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
            Start Autopilot
          </Button>
        )}
        {isActive && (
          <Button
            onClick={() => pauseMutation.mutate()}
            disabled={pauseMutation.isPending}
            variant="outline"
            data-testid="button-pause-autopilot"
          >
            <Pause className="h-4 w-4 mr-2" />
            Pause
          </Button>
        )}
        {isPaused && (
          <Button
            onClick={() => resumeMutation.mutate()}
            disabled={resumeMutation.isPending}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            data-testid="button-resume-autopilot"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Resume
          </Button>
        )}
        {(isActive || isPaused) && (
          <Button
            onClick={() => stopMutation.mutate()}
            disabled={stopMutation.isPending}
            variant="destructive"
            data-testid="button-stop-autopilot"
          >
            <Square className="h-4 w-4 mr-2" />
            Stop
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowConfig(!showConfig)}
          className="ml-auto"
          data-testid="button-toggle-config"
        >
          <Settings2 className="h-4 w-4 mr-1" />
          Configure
          {showConfig ? <ChevronUp className="h-4 w-4 ml-1" /> : <ChevronDown className="h-4 w-4 ml-1" />}
        </Button>
      </div>

      {showConfig && (
        <Card data-testid="card-config">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-2 block">Focus Areas</Label>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {FOCUS_OPTIONS.map((opt) => (
                  <div key={opt.value} className="flex items-center gap-1.5">
                    <Switch
                      id={`focus-${opt.value}`}
                      checked={focusAreas.includes(opt.value)}
                      onCheckedChange={(checked) => {
                        setFocusAreas(prev =>
                          checked ? [...prev, opt.value] : prev.filter(f => f !== opt.value)
                        );
                      }}
                      disabled={isActive}
                      data-testid={`switch-focus-${opt.value}`}
                    />
                    <Label htmlFor={`focus-${opt.value}`} className="text-sm cursor-pointer">
                      {opt.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-1">
                <Label className="text-xs text-muted-foreground mb-1 block">Pace</Label>
                <Select value={pace} onValueChange={(v) => setPace(v as Pace)} disabled={isActive}>
                  <SelectTrigger data-testid="select-pace">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="careful">Careful (more review)</SelectItem>
                    <SelectItem value="balanced">Balanced</SelectItem>
                    <SelectItem value="fast">Fast</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label className="text-xs text-muted-foreground mb-1 block">Max Iterations</Label>
                <Input
                  type="number"
                  placeholder="∞ unlimited"
                  value={maxIterations}
                  onChange={(e) => setMaxIterations(e.target.value)}
                  disabled={isActive}
                  min={1}
                  data-testid="input-max-iterations"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Cycle Interval (seconds)</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  placeholder="Auto (based on pace)"
                  value={intervalSeconds}
                  onChange={(e) => setIntervalSeconds(e.target.value)}
                  disabled={isActive}
                  min={0}
                  max={86400}
                  step={1}
                  data-testid="input-interval-seconds"
                />
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {intervalSeconds
                    ? Number(intervalSeconds) >= 3600
                      ? `${Math.floor(Number(intervalSeconds) / 3600)}h ${Math.floor((Number(intervalSeconds) % 3600) / 60)}m`
                      : Number(intervalSeconds) >= 60
                        ? `${Math.floor(Number(intervalSeconds) / 60)}m ${Number(intervalSeconds) % 60}s`
                        : `${intervalSeconds}s`
                    : pace === "careful" ? "5s" : pace === "balanced" ? "2s" : "0.5s"
                  }
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Time to wait between each cycle. Leave empty to use pace setting.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {session?.error && (
        <Card className="border-destructive/50 bg-destructive/5" data-testid="card-error">
          <CardContent className="pt-4 pb-4 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0" />
            <span className="text-sm text-destructive">{session.error}</span>
          </CardContent>
        </Card>
      )}

      <Card className="flex-1 overflow-hidden flex flex-col min-h-[200px]" data-testid="card-work-log">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" />
              Work Log
            </span>
            {session?.workLog && session.workLog.length > 0 && (
              <Badge variant="secondary" className="text-xs">{session.workLog.length} entries</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-y-auto pr-2">
          {(!session?.workLog || session.workLog.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Infinity className="h-8 w-8 mb-2 opacity-30" />
              <p className="text-sm">No activity yet</p>
              <p className="text-xs mt-1">Start autopilot to let the AI team work</p>
            </div>
          ) : (
            <div className="space-y-1">
              {session.workLog.map((entry, idx) => {
                const persona = entry.persona ? PERSONAS[entry.persona] : null;
                const phaseConf = PHASE_CONFIG[entry.phase];
                const isNewIteration = idx === 0 || entry.iteration !== session.workLog[idx - 1].iteration;

                return (
                  <div key={entry.id}>
                    {isNewIteration && (
                      <div className="flex items-center gap-2 py-1.5 mt-1">
                        <div className="h-px flex-1 bg-border" />
                        <span className="text-[10px] text-muted-foreground font-medium px-2">Cycle {entry.iteration}</span>
                        <div className="h-px flex-1 bg-border" />
                      </div>
                    )}
                    <div
                      className="flex gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                      data-testid={`log-entry-${entry.id}`}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {persona ? (
                          <div className={`w-7 h-7 rounded-full ${persona.color} flex items-center justify-center text-white text-[10px] font-bold`}>
                            {persona.initials}
                          </div>
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center">
                            <phaseConf.icon className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          {persona && (
                            <span className="text-xs font-medium">{persona.name}</span>
                          )}
                          <Badge variant="outline" className={`text-[10px] px-1 py-0 ${phaseConf.color}`}>
                            {phaseConf.label}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground ml-auto whitespace-nowrap">
                            {entry.durationMs ? `${(entry.durationMs / 1000).toFixed(1)}s` : ""}
                          </span>
                        </div>
                        <p className="text-sm mt-0.5 truncate">{entry.action}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{entry.result}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={logEndRef} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
