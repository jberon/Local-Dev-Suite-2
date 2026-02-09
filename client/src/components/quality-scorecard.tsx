import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { CheckCircle, XCircle, AlertTriangle } from "lucide-react";

interface QualityScore {
  compileCheck: { passed: boolean; errors?: string[] };
  renderCheck: { passed: boolean; errors?: string[] };
  promptMatchScore: number;
  overallGrade: "A" | "B" | "C" | "D" | "F";
  timestamp: string;
}

interface QualityScorecardProps {
  projectId: string;
}

function getGradeColor(grade: string): string {
  switch (grade) {
    case "A": return "text-green-600 dark:text-green-400";
    case "B": return "text-blue-600 dark:text-blue-400";
    case "C": return "text-yellow-600 dark:text-yellow-400";
    case "D": return "text-orange-600 dark:text-orange-400";
    case "F": return "text-red-600 dark:text-red-400";
    default: return "text-muted-foreground";
  }
}

function getGradeBg(grade: string): string {
  switch (grade) {
    case "A": return "bg-green-100 dark:bg-green-900/30 border-green-200 dark:border-green-800";
    case "B": return "bg-blue-100 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800";
    case "C": return "bg-yellow-100 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800";
    case "D": return "bg-orange-100 dark:bg-orange-900/30 border-orange-200 dark:border-orange-800";
    case "F": return "bg-red-100 dark:bg-red-900/30 border-red-200 dark:border-red-800";
    default: return "bg-muted";
  }
}

function CheckStatus({ passed, label, errors, testId }: { passed: boolean; label: string; errors?: string[]; testId: string }) {
  const icon = passed
    ? <CheckCircle className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
    : <XCircle className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />;

  const content = (
    <div className="flex items-center gap-1.5" data-testid={testId}>
      {icon}
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );

  if (errors && errors.length > 0) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {content}
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[250px]">
          <div className="space-y-1">
            {errors.map((err, i) => (
              <div key={i} className="flex items-start gap-1.5 text-xs">
                <AlertTriangle className="h-3 w-3 text-red-500 mt-0.5 shrink-0" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}

export function QualityScorecard({ projectId }: QualityScorecardProps) {
  const { data: score, isLoading } = useQuery<QualityScore>({
    queryKey: ["/api/projects", projectId, "quality-score"],
    enabled: !!projectId,
    refetchInterval: false,
  });

  if (isLoading || !score) {
    return null;
  }

  return (
    <Card className="p-3" data-testid="quality-scorecard">
      <div className="flex items-center gap-3 flex-wrap" data-testid="quality-scorecard-content">
        <div className={`flex items-center justify-center w-8 h-8 rounded-md border font-bold text-sm ${getGradeBg(score.overallGrade)}`} data-testid="quality-grade">
          <span className={getGradeColor(score.overallGrade)}>{score.overallGrade}</span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <CheckStatus
            passed={score.compileCheck.passed}
            label="Compile"
            errors={score.compileCheck.errors}
            testId="quality-compile-check"
          />

          <CheckStatus
            passed={score.renderCheck.passed}
            label="Render"
            errors={score.renderCheck.errors}
            testId="quality-render-check"
          />

          <div className="flex items-center gap-1.5" data-testid="quality-prompt-match">
            <Badge variant="secondary" className="text-xs font-mono px-1.5">
              {score.promptMatchScore}%
            </Badge>
            <span className="text-xs text-muted-foreground">Match</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
