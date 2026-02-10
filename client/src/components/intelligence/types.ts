export interface IntelligenceStatus {
  services: {
    enhancedAnalysis: { active: boolean };
    feedbackLearning: { active: boolean; patternsCount: number };
    extendedThinking: { active: boolean; mode: string };
    smartContext: { active: boolean };
  };
  version: string;
}

export interface AnalysisResult {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  issues: Array<{
    id: string;
    type: string;
    severity: string;
    message: string;
    line?: number;
    suggestion?: string;
    autoFixable: boolean;
  }>;
  metrics: {
    linesOfCode: number;
    cyclomaticComplexity: number;
    cognitiveComplexity: number;
    maintainabilityIndex: number;
    duplicatePercentage: number;
  };
  suggestions: string[];
  securityFindings: Array<{
    type: string;
    severity: string;
    description: string;
    remediation: string;
  }>;
  bestPracticeViolations: Array<{
    rule: string;
    category: string;
    description: string;
    severity: string;
    recommendation: string;
  }>;
}

export interface LearningStats {
  totalFeedback: number;
  learnedPatterns: number;
  applicationRate: number;
  topCategories: Array<{ category: string; count: number }>;
}

export interface IntelligenceDashboardProps {
  projectId?: string;
  code?: string;
}

export const GRADE_COLORS: Record<string, string> = {
  A: "text-green-500",
  B: "text-blue-500",
  C: "text-yellow-500",
  D: "text-orange-500",
  F: "text-red-500"
};

export const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-blue-500",
  info: "bg-gray-500"
};
