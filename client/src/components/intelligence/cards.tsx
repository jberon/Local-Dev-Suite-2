import {
  Shield,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AnalysisResult } from "./types";
import { SEVERITY_COLORS } from "./types";

export function ServiceStatusCard({ 
  name, 
  active, 
  icon, 
  detail 
}: { 
  name: string; 
  active: boolean; 
  icon: React.ReactNode;
  detail?: string;
}) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border bg-card">
      <div className={`p-2 rounded-md ${active ? "bg-green-500/10 text-green-500" : "bg-muted text-muted-foreground"}`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{name}</div>
        {detail && <div className="text-xs text-muted-foreground capitalize">{detail}</div>}
      </div>
      {active ? (
        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
      ) : (
        <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />
      )}
    </div>
  );
}

export function MetricsSection({ metrics }: { metrics: AnalysisResult["metrics"] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <MetricCard label="Lines of Code" value={metrics.linesOfCode} />
      <MetricCard 
        label="Cyclomatic Complexity" 
        value={metrics.cyclomaticComplexity}
        status={metrics.cyclomaticComplexity <= 10 ? "good" : metrics.cyclomaticComplexity <= 20 ? "warning" : "bad"}
      />
      <MetricCard 
        label="Cognitive Complexity" 
        value={metrics.cognitiveComplexity}
        status={metrics.cognitiveComplexity <= 15 ? "good" : metrics.cognitiveComplexity <= 30 ? "warning" : "bad"}
      />
      <MetricCard 
        label="Maintainability" 
        value={metrics.maintainabilityIndex}
        status={metrics.maintainabilityIndex >= 65 ? "good" : metrics.maintainabilityIndex >= 40 ? "warning" : "bad"}
      />
    </div>
  );
}

export function MetricCard({ 
  label, 
  value, 
  status 
}: { 
  label: string; 
  value: number; 
  status?: "good" | "warning" | "bad" 
}) {
  const statusColor = status === "good" ? "text-green-500" : status === "warning" ? "text-yellow-500" : status === "bad" ? "text-red-500" : "";
  
  return (
    <div className="p-3 rounded-lg border bg-muted/30">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-lg font-bold ${statusColor}`}>{value}</div>
    </div>
  );
}

export function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="p-4 rounded-lg border bg-muted/30 flex items-center gap-3">
      <div className="p-2 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
        {icon}
      </div>
      <div>
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

export function IssueCard({ issue }: { issue: AnalysisResult["issues"][0] }) {
  return (
    <div className="p-3 rounded-lg border bg-card">
      <div className="flex items-start gap-2">
        <Badge className={`${SEVERITY_COLORS[issue.severity]} text-white text-xs`}>
          {issue.severity}
        </Badge>
        <div className="flex-1 min-w-0">
          <div className="text-sm">{issue.message}</div>
          {issue.line && (
            <div className="text-xs text-muted-foreground mt-1">Line {issue.line}</div>
          )}
          {issue.suggestion && (
            <div className="text-xs text-blue-500 mt-1">{issue.suggestion}</div>
          )}
        </div>
        {issue.autoFixable && (
          <Badge variant="outline" className="text-xs shrink-0">Auto-fixable</Badge>
        )}
      </div>
    </div>
  );
}

export function ViolationCard({ violation }: { violation: AnalysisResult["bestPracticeViolations"][0] }) {
  return (
    <div className="p-3 rounded-lg border bg-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs uppercase">{violation.category}</Badge>
            <span className="text-sm font-medium">{violation.rule}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{violation.description}</p>
          <p className="text-xs text-blue-500 mt-1">{violation.recommendation}</p>
        </div>
      </div>
    </div>
  );
}

export function SecurityFindingCard({ finding }: { finding: AnalysisResult["securityFindings"][0] }) {
  return (
    <div className="p-4 rounded-lg border bg-card">
      <div className="flex items-start gap-3">
        <Shield className={`h-5 w-5 shrink-0 ${
          finding.severity === "critical" ? "text-red-500" :
          finding.severity === "high" ? "text-orange-500" :
          finding.severity === "medium" ? "text-yellow-500" :
          "text-blue-500"
        }`} />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Badge className={`${SEVERITY_COLORS[finding.severity]} text-white text-xs`}>
              {finding.severity}
            </Badge>
            <span className="text-sm font-medium uppercase">{finding.type}</span>
          </div>
          <p className="text-sm mt-2">{finding.description}</p>
          <div className="mt-2 p-2 rounded bg-muted/50">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium">Remediation:</span> {finding.remediation}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
