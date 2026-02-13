export interface IntelligenceFeature {
  active: boolean;
  description: string;
  totalReviews?: number;
  patternsLearned?: number;
  averageScore?: number | null;
  hasMemory?: boolean;
  keyDecisions?: number;
  preferences?: number;
  errorsTracked?: number;
}

export interface IntelligenceStatus {
  projectId: string;
  features: {
    promptEnhancement: IntelligenceFeature;
    reviewLearning: IntelligenceFeature;
    conversationMemory: IntelligenceFeature;
    smartSuggestions: IntelligenceFeature;
    autoFix: IntelligenceFeature;
  };
  projectState: {
    totalGenerations: number;
    totalRefinements: number;
    featuresBuilt: number;
    healthStatus: string;
  } | null;
  feedbackPatterns: number;
  services?: {
    enhancedAnalysis: { active: boolean };
    feedbackLearning: { active: boolean; patternsCount: number };
    extendedThinking: { active: boolean; mode: string };
    smartContext: { active: boolean };
  };
  version?: string;
}

export interface SmartSuggestion {
  id: string;
  type: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  prompt: string;
}

export interface ConversationMemory {
  keyDecisions: string[];
  userPreferences: Record<string, string>;
  errorsEncountered: string[];
  techStack: string[];
  patterns: string[];
}

export interface PatternData {
  feedbackPatterns: Array<{
    id: string;
    category: string;
    pattern: string;
    replacement: string;
    frequency: number;
    confidence: number;
  }>;
  reviewPatterns: Array<{
    category: string;
    description: string;
    frequency: number;
    severity: string;
    avoidInstruction: string;
  }>;
  stats: {
    totalFeedback: number;
    learnedPatterns: number;
    applicationRate: number;
    topCategories: Array<{ category: string; count: number }>;
    totalReviews: number;
    averageReviewScore: number | null;
  };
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
