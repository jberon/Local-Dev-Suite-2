export function calculateComplexityScore(prompt: string): number {
  const lowerPrompt = prompt.toLowerCase();
  const words = prompt.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;

  const wordScore = Math.min(3, wordCount / 50);

  const technicalKeywords = [
    "database", "auth", "api", "real-time", "websocket",
    "deploy", "test", "integration", "multi-page", "full-stack"
  ];
  let keywordScore = 0;
  for (const keyword of technicalKeywords) {
    if (lowerPrompt.includes(keyword)) {
      keywordScore++;
    }
  }
  keywordScore = Math.min(4, keywordScore);

  const commaCount = (prompt.match(/,/g) || []).length;
  const andCount = (lowerPrompt.match(/\band\b/g) || []).length;
  const numberedListCount = (prompt.match(/\d+[\.\)]/g) || []).length;
  const featureCount = commaCount + andCount + numberedListCount;
  const featureScore = Math.min(3, featureCount / 3);

  const rawScore = wordScore + keywordScore + featureScore;
  return Math.max(1, Math.min(10, Math.round(rawScore)));
}

export function selectModelAffinity(prompt: string): string | undefined {
  const lowerPrompt = prompt.toLowerCase();
  if (lowerPrompt.includes("plan") || lowerPrompt.includes("architect") || lowerPrompt.includes("design")) {
    return "planner";
  }
  if (lowerPrompt.includes("test") || lowerPrompt.includes("validate") || lowerPrompt.includes("review")) {
    return "reviewer";
  }
  return undefined;
}
