export const ANALYTICS_SYSTEM = "You are a data analyst. Respond only with valid JSON arrays.";

export const ANALYTICS_QUERY_SYSTEM = "You are a helpful analytics assistant. Give clear, data-driven answers.";

export const ANALYTICS_INSIGHTS_TEMPLATE = (data: {
  totalGenerations: number;
  successRate: string;
  avgGenTime: string;
  positiveFeedback: number;
  negativeFeedback: number;
  templateUsage: string;
  recentTrends: string;
  positivePrompts: string;
  negativeFeedbackSamples: string;
}) => `You are an analytics expert. Analyze this app usage data and provide actionable insights.

DATA SUMMARY:
- Total generations: ${data.totalGenerations}
- Success rate: ${data.successRate}%
- Average generation time: ${data.avgGenTime}s
- Positive feedback: ${data.positiveFeedback}
- Negative feedback: ${data.negativeFeedback}
- Template usage: ${data.templateUsage}

RECENT TRENDS (last 7 days):
${data.recentTrends}

SAMPLE POSITIVE FEEDBACK PROMPTS:
${data.positivePrompts}

SAMPLE NEGATIVE FEEDBACK:
${data.negativeFeedbackSamples}

Based on this data, provide 3-5 specific, actionable insights. For each insight include:
1. A clear title
2. Description of what the data shows
3. Whether it's actionable (yes/no)
4. Priority (high/medium/low)
5. Type (pattern/recommendation/trend/warning)

Output as JSON array:
[{"title": "...", "description": "...", "actionable": true, "priority": "high", "type": "recommendation"}]`;

export const ANALYTICS_QUERY_TEMPLATE = (data: {
  totalGenerations: number;
  successRate: string;
  successfulGenerations: number;
  failedGenerations: number;
  avgGenTime: string;
  templateUsage: string;
  recentTrends: string;
  query: string;
}) => `You are an analytics assistant. Answer the user's question about their app generation data.

CURRENT DATA:
- Total generations: ${data.totalGenerations}
- Success rate: ${data.successRate}%
- Successful: ${data.successfulGenerations}, Failed: ${data.failedGenerations}
- Average generation time: ${data.avgGenTime} seconds
- Template usage: ${data.templateUsage}

RECENT TRENDS (last 7 days):
${data.recentTrends}

USER QUESTION: "${data.query}"

Provide a clear, helpful answer based on the data. Be specific with numbers when relevant. Keep the response concise but informative.`;
