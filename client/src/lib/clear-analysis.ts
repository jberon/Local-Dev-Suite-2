export interface ClearDimension {
  key: "concise" | "logical" | "explicit" | "adaptive" | "reflective";
  label: string;
  score: number;
  maxScore: number;
  tip: string;
}

export interface ClearAnalysis {
  dimensions: ClearDimension[];
  overallScore: number;
  maxScore: number;
}

interface ProjectContext {
  hasCode?: boolean;
  hasDataModel?: boolean;
  hasFiles?: boolean;
  fileCount?: number;
  projectName?: string;
  recentMessages?: string[];
}

const SPECIFICITY_MARKERS = [
  "button", "form", "input", "table", "list", "card", "modal", "dialog",
  "sidebar", "header", "footer", "navbar", "grid", "flex", "column",
  "row", "section", "page", "tab", "dropdown", "menu", "icon", "image",
  "chart", "graph", "dashboard", "login", "signup", "profile", "search",
  "filter", "sort", "pagination", "notification", "toast", "alert",
  "badge", "avatar", "checkbox", "radio", "toggle", "slider", "progress",
  "spinner", "skeleton", "tooltip", "popover", "accordion",
];

const STRUCTURE_MARKERS = [
  "should", "must", "include", "with", "using", "display", "show",
  "contain", "feature", "support", "allow", "enable", "have",
];

const EDGE_CASE_MARKERS = [
  "error", "empty", "loading", "fallback", "offline", "retry",
  "timeout", "validation", "invalid", "404", "no data", "no results",
  "disabled", "readonly", "overflow", "truncat", "responsive",
  "mobile", "tablet", "desktop", "breakpoint", "edge case",
  "accessibility", "a11y", "screen reader", "keyboard",
];

const VAGUE_PHRASES = [
  "make it look good", "make it nice", "something cool", "whatever works",
  "just do it", "make it work", "a simple", "basic", "normal",
  "standard", "regular", "default", "generic", "general",
];

export function analyzeClear(prompt: string, context?: ProjectContext): ClearAnalysis {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return {
      dimensions: getEmptyDimensions(),
      overallScore: 0,
      maxScore: 5,
    };
  }

  const lower = trimmed.toLowerCase();
  const words = trimmed.split(/\s+/);
  const wordCount = words.length;
  const sentences = trimmed.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const sentenceCount = sentences.length;

  const concise = analyzeConcise(lower, wordCount, sentenceCount);
  const logical = analyzeLogical(lower, sentenceCount);
  const explicit = analyzeExplicit(lower, wordCount);
  const adaptive = analyzeAdaptive(lower, context);
  const reflective = analyzeReflective(lower);

  const dimensions: ClearDimension[] = [concise, logical, explicit, adaptive, reflective];
  const overallScore = dimensions.reduce((sum, d) => sum + d.score, 0);

  return { dimensions, overallScore, maxScore: 5 };
}

function getEmptyDimensions(): ClearDimension[] {
  return [
    { key: "concise", label: "Concise", score: 0, maxScore: 1, tip: "Start typing to see analysis" },
    { key: "logical", label: "Logical", score: 0, maxScore: 1, tip: "Structure your request clearly" },
    { key: "explicit", label: "Explicit", score: 0, maxScore: 1, tip: "Include specific details" },
    { key: "adaptive", label: "Adaptive", score: 0, maxScore: 1, tip: "Reference your project context" },
    { key: "reflective", label: "Reflective", score: 0, maxScore: 1, tip: "Consider edge cases" },
  ];
}

function analyzeConcise(lower: string, wordCount: number, sentenceCount: number): ClearDimension {
  const hasVague = VAGUE_PHRASES.some(p => lower.includes(p));
  const tooShort = wordCount < 5;
  const tooLong = wordCount > 150;
  const reasonable = wordCount >= 5 && wordCount <= 150;
  const goodDensity = !hasVague && reasonable;

  if (tooShort) {
    return { key: "concise", label: "Concise", score: 0, maxScore: 1, tip: "Add more detail — your prompt is too short to be actionable" };
  }
  if (tooLong) {
    return { key: "concise", label: "Concise", score: 0, maxScore: 1, tip: "Consider tightening — long prompts can dilute focus" };
  }
  if (hasVague) {
    return { key: "concise", label: "Concise", score: 0, maxScore: 1, tip: "Replace vague phrases like \"make it nice\" with specific requirements" };
  }
  if (goodDensity) {
    return { key: "concise", label: "Concise", score: 1, maxScore: 1, tip: "Good length and clarity" };
  }
  return { key: "concise", label: "Concise", score: 0, maxScore: 1, tip: "Be direct — state what you want built" };
}

function analyzeLogical(lower: string, sentenceCount: number): ClearDimension {
  const hasWhat = /\b(build|create|make|add|implement|generate|design|show|display)\b/.test(lower);
  const hasHow = STRUCTURE_MARKERS.some(m => lower.includes(m));
  const hasMultipleParts = sentenceCount >= 2 || lower.includes(",") || lower.includes("and ");

  const structureScore = (hasWhat ? 1 : 0) + (hasHow ? 1 : 0) + (hasMultipleParts ? 1 : 0);

  if (structureScore >= 2) {
    return { key: "logical", label: "Logical", score: 1, maxScore: 1, tip: "Clear structure with what to build and how" };
  }
  if (!hasWhat) {
    return { key: "logical", label: "Logical", score: 0, maxScore: 1, tip: "Start with what to build (e.g., \"Create a...\", \"Build a...\")" };
  }
  return { key: "logical", label: "Logical", score: 0, maxScore: 1, tip: "Add structure — describe how it should work or what it should look like" };
}

function analyzeExplicit(lower: string, wordCount: number): ClearDimension {
  const specificityCount = SPECIFICITY_MARKERS.filter(m => lower.includes(m)).length;
  const hasNumbers = /\b\d+\b/.test(lower);
  const hasColors = /\b(red|blue|green|purple|orange|yellow|pink|gray|grey|white|black|dark|light)\b/.test(lower);
  const hasLayout = /\b(left|right|top|bottom|center|between|around|column|row|grid|flex)\b/.test(lower);

  const explicitScore = specificityCount + (hasNumbers ? 1 : 0) + (hasColors ? 1 : 0) + (hasLayout ? 1 : 0);

  if (explicitScore >= 3) {
    return { key: "explicit", label: "Explicit", score: 1, maxScore: 1, tip: "Specific and detailed requirements" };
  }
  if (specificityCount === 0) {
    return { key: "explicit", label: "Explicit", score: 0, maxScore: 1, tip: "Name specific components (buttons, forms, cards) instead of abstract concepts" };
  }
  return { key: "explicit", label: "Explicit", score: 0, maxScore: 1, tip: "Add more specifics — colors, sizes, layout details, or data types" };
}

function analyzeAdaptive(lower: string, context?: ProjectContext): ClearDimension {
  if (!context) {
    return { key: "adaptive", label: "Adaptive", score: 0, maxScore: 1, tip: "No project context available" };
  }

  const mentionsExisting = /\b(existing|current|update|modify|change|edit|refactor|improve|fix)\b/.test(lower);
  const mentionsData = /\b(data|model|schema|database|api|endpoint|field|column|table)\b/.test(lower);
  const mentionsProject = context.projectName ? lower.includes(context.projectName.toLowerCase()) : false;

  const hasConversationHistory = context.recentMessages && context.recentMessages.length > 0;
  const buildsContinuity = hasConversationHistory && (
    /\b(also|next|now|then|after that|additionally)\b/.test(lower) ||
    mentionsExisting
  );

  if (context.hasCode && !mentionsExisting && !mentionsData && !buildsContinuity) {
    const tip = hasConversationHistory
      ? "Reference earlier requests or say what to update — the AI has context from your conversation"
      : "You have existing code — mention what to keep, update, or extend";
    return { key: "adaptive", label: "Adaptive", score: 0, maxScore: 1, tip };
  }
  if (context.hasDataModel && !mentionsData) {
    return { key: "adaptive", label: "Adaptive", score: 0, maxScore: 1, tip: "Reference your existing data model to get more accurate results" };
  }
  if (mentionsExisting || mentionsData || mentionsProject || buildsContinuity) {
    return { key: "adaptive", label: "Adaptive", score: 1, maxScore: 1, tip: "Good use of project context" };
  }
  if (!context.hasCode && !context.hasDataModel && !hasConversationHistory) {
    return { key: "adaptive", label: "Adaptive", score: 1, maxScore: 1, tip: "Fresh project — no existing context to reference" };
  }
  if (hasConversationHistory && !context.hasCode) {
    return { key: "adaptive", label: "Adaptive", score: 1, maxScore: 1, tip: "Building on your conversation" };
  }
  return { key: "adaptive", label: "Adaptive", score: 0, maxScore: 1, tip: "Mention how this relates to your existing project" };
}

function analyzeReflective(lower: string): ClearDimension {
  const edgeCaseCount = EDGE_CASE_MARKERS.filter(m => lower.includes(m)).length;
  const mentionsStates = /\b(state|when|if|empty|loading|error|success|fail)\b/.test(lower);
  const mentionsResponsive = /\b(responsive|mobile|tablet|desktop|screen|breakpoint)\b/.test(lower);
  const mentionsAccessibility = /\b(accessible|a11y|aria|screen reader|keyboard|focus)\b/.test(lower);

  const reflectiveScore = edgeCaseCount + (mentionsStates ? 1 : 0) + (mentionsResponsive ? 1 : 0) + (mentionsAccessibility ? 1 : 0);

  if (reflectiveScore >= 2) {
    return { key: "reflective", label: "Reflective", score: 1, maxScore: 1, tip: "Considers edge cases and states" };
  }
  if (!mentionsStates && !mentionsResponsive) {
    return { key: "reflective", label: "Reflective", score: 0, maxScore: 1, tip: "Consider error states, loading states, empty states, or responsive behavior" };
  }
  return { key: "reflective", label: "Reflective", score: 0, maxScore: 1, tip: "Add edge cases — what happens when data is missing, loading, or invalid?" };
}
