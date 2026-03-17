import { useState, useEffect } from "react";
import {
  Layers,
  RefreshCw,
  Award,
  Activity,
  CheckCircle2,
  Circle,
  Loader2,
  Zap,
} from "lucide-react";

type DeepBuildStage = "decomposition" | "multi-pass" | "best-of-n" | "continuous" | "idle";

interface DeepBuildState {
  stage: DeepBuildStage;
  decomposition: {
    totalSteps: number;
    completedSteps: number;
    currentStep?: string;
  };
  multiPass: {
    currentPass: number;
    totalPasses: number;
  };
  bestOfN: {
    candidates: number;
    bestScore: number | null;
  };
  continuous: {
    iteration: number;
    maxIterations: number;
    autonomyLevel?: string;
  };
}

interface DeepBuildDashboardProps {
  generationPhase: string | null;
  isGenerating: boolean;
  buildMode?: string | null;
}

function parsePhaseToState(phase: string | null, prev: DeepBuildState): DeepBuildState {
  if (!phase) return prev;

  const state = { ...prev };

  if (phase.includes("decomposition") || phase.includes("Decomposing")) {
    state.stage = "decomposition";
  }
  if (phase.includes("multi-pass") || phase.includes("Multi-pass")) {
    state.stage = "multi-pass";
  }
  if (phase.includes("best-of-N") || phase.includes("Best of")) {
    state.stage = "best-of-n";
  }
  if (phase.includes("continuous refinement") || phase.includes("continuous work")) {
    state.stage = "continuous";
  }

  const stepMatch = phase.match(/step (\d+).*?(\d+)/i);
  if (stepMatch) {
    state.decomposition.completedSteps = parseInt(stepMatch[1]);
    state.decomposition.totalSteps = parseInt(stepMatch[2]);
  }

  const passMatch = phase.match(/pass (\d+).*?(\d+)/i);
  if (passMatch) {
    state.multiPass.currentPass = parseInt(passMatch[1]);
    state.multiPass.totalPasses = parseInt(passMatch[2]);
  }

  const candidateMatch = phase.match(/(\d+) candidate/i);
  if (candidateMatch) {
    state.bestOfN.candidates = parseInt(candidateMatch[1]);
  }

  const scoreMatch = phase.match(/score[:\s]*(\d+)/i);
  if (scoreMatch) {
    state.bestOfN.bestScore = parseInt(scoreMatch[1]);
  }

  const iterMatch = phase.match(/iteration (\d+)/i);
  if (iterMatch) {
    state.continuous.iteration = parseInt(iterMatch[1]);
  }

  const autonomyMatch = phase.match(/\((\w+) autonomy\)/i);
  if (autonomyMatch) {
    state.continuous.autonomyLevel = autonomyMatch[1];
  }

  return state;
}

const initialState: DeepBuildState = {
  stage: "idle",
  decomposition: { totalSteps: 0, completedSteps: 0 },
  multiPass: { currentPass: 0, totalPasses: 3 },
  bestOfN: { candidates: 5, bestScore: null },
  continuous: { iteration: 0, maxIterations: 3 },
};

export function DeepBuildDashboard({ generationPhase, isGenerating, buildMode }: DeepBuildDashboardProps) {
  const [state, setState] = useState<DeepBuildState>(initialState);

  const effectiveBuildMode = buildMode || localStorage.getItem("localforge-build-mode");

  useEffect(() => {
    if (!isGenerating) {
      setState(initialState);
      return;
    }
    setState(prev => parsePhaseToState(generationPhase, prev));
  }, [generationPhase, isGenerating]);

  if (effectiveBuildMode !== "deep-build" || !isGenerating) return null;

  const stages: Array<{
    id: DeepBuildStage;
    label: string;
    icon: typeof Layers;
    detail: string;
  }> = [
    {
      id: "decomposition",
      label: "Decomposition",
      icon: Layers,
      detail: state.decomposition.totalSteps > 0
        ? `${state.decomposition.completedSteps}/${state.decomposition.totalSteps} steps`
        : "Breaking down features",
    },
    {
      id: "multi-pass",
      label: "Multi-Pass",
      icon: RefreshCw,
      detail: state.multiPass.currentPass > 0
        ? `Pass ${state.multiPass.currentPass}/${state.multiPass.totalPasses}`
        : "Iterative refinement",
    },
    {
      id: "best-of-n",
      label: "Best-of-N",
      icon: Award,
      detail: state.bestOfN.bestScore !== null
        ? `Best score: ${state.bestOfN.bestScore}/100 (${state.bestOfN.candidates} candidates)`
        : `${state.bestOfN.candidates} candidates`,
    },
    {
      id: "continuous",
      label: "Continuous",
      icon: Activity,
      detail: state.continuous.iteration > 0
        ? `Iteration ${state.continuous.iteration}/${state.continuous.maxIterations}`
        : state.continuous.autonomyLevel
          ? `${state.continuous.autonomyLevel} autonomy`
          : "Refinement loop",
    },
  ];

  const stageOrder: DeepBuildStage[] = ["decomposition", "multi-pass", "best-of-n", "continuous"];
  const currentIdx = stageOrder.indexOf(state.stage);

  return (
    <div
      className="bg-muted/30 border rounded-xl p-3 space-y-2 animate-in fade-in duration-300"
      data-testid="deep-build-dashboard"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-foreground">
        <Zap className="h-3.5 w-3.5 text-primary" />
        <span>Deep Build Pipeline</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {stages.map((s, idx) => {
          const Icon = s.icon;
          const isActive = s.id === state.stage;
          const isComplete = currentIdx > idx;
          const isPending = currentIdx < idx;

          return (
            <div
              key={s.id}
              className={`flex flex-col items-center gap-1 p-2 rounded-lg text-center transition-all duration-200 ${
                isActive
                  ? "bg-primary/10 border border-primary/20"
                  : isComplete
                    ? "bg-muted/50"
                    : "opacity-50"
              }`}
              data-testid={`deep-build-stage-${s.id}`}
            >
              <div className="relative">
                {isActive ? (
                  <Loader2 className="h-4 w-4 text-primary animate-spin" />
                ) : isComplete ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <span className="text-[11px] font-medium leading-tight">{s.label}</span>
              <span className="text-[10px] text-muted-foreground leading-tight">{s.detail}</span>
            </div>
          );
        })}
      </div>

      {generationPhase && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1 border-t">
          <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" />
          <span className="truncate">{generationPhase}</span>
        </div>
      )}
    </div>
  );
}
