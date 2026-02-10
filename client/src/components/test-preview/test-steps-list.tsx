import { Badge } from "@/components/ui/badge";
import { 
  Check,
  X,
  Loader2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type { TestStep } from "./types";
import { ACTION_ICONS } from "./types";

interface TestStepsListProps {
  testSteps: TestStep[];
  currentStepIndex: number;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}

export function TestStepsList({ testSteps, currentStepIndex, isExpanded, onToggleExpanded }: TestStepsListProps) {
  return (
    <>
      <div 
        className="flex items-center gap-2 px-4 py-2 border-b cursor-pointer hover-elevate"
        onClick={onToggleExpanded}
        data-testid="button-toggle-steps"
      >
        {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <span className="text-sm font-medium">Test Steps</span>
        <Badge variant="secondary" className="ml-auto">{testSteps.length}</Badge>
      </div>

      {isExpanded && (
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {testSteps.map((step, index) => {
            const ActionIcon = ACTION_ICONS[step.action] || Check;
            const isActive = index === currentStepIndex;
            
            return (
              <div
                key={step.id}
                className={`p-2.5 rounded-lg border transition-all duration-300 ${
                  isActive 
                    ? "border-primary bg-primary/5 shadow-sm" 
                    : step.status === "passed"
                    ? "border-green-500/30 bg-green-500/5"
                    : step.status === "failed"
                    ? "border-red-500/30 bg-red-500/5"
                    : "border-transparent"
                }`}
                data-testid={`test-step-${step.id}`}
              >
                <div className="flex items-center gap-2.5">
                  <div className={`h-5 w-5 rounded-full flex items-center justify-center transition-all duration-500 ${
                    step.status === "pending" 
                      ? "border-2 border-muted-foreground/30 bg-transparent" 
                      : step.status === "running"
                      ? "border-2 border-primary bg-primary/10"
                      : step.status === "passed"
                      ? "bg-green-500 border-green-500"
                      : "bg-red-500 border-red-500"
                  }`}>
                    {step.status === "pending" && null}
                    {step.status === "running" && (
                      <Loader2 className="h-3 w-3 animate-spin text-primary" />
                    )}
                    {step.status === "passed" && (
                      <Check className="h-3 w-3 text-white animate-in zoom-in duration-300" />
                    )}
                    {step.status === "failed" && (
                      <X className="h-3 w-3 text-white animate-in zoom-in duration-300" />
                    )}
                  </div>
                  
                  <span className={`text-sm flex-1 ${
                    step.status === "passed" ? "text-green-700 dark:text-green-400" :
                    step.status === "failed" ? "text-red-700 dark:text-red-400" :
                    isActive ? "text-foreground" : "text-muted-foreground"
                  }`}>
                    {step.description}
                  </span>
                  
                  <div className={`p-1 rounded ${
                    step.status === "running" ? "bg-primary/10" : "bg-muted/50"
                  }`}>
                    <ActionIcon className={`h-3 w-3 ${
                      step.status === "running" ? "text-primary" : "text-muted-foreground"
                    }`} />
                  </div>
                </div>
                
                {step.duration && (
                  <div className="text-xs text-muted-foreground mt-1 ml-7">
                    {step.duration}ms
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
