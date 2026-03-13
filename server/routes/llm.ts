import { Router } from "express";
import { storage } from "../storage";
import { LLM } from "../lib/constants";
import { 
  createLLMClient, 
  checkConnection, 
  LLM_DEFAULTS, 
  getLLMQueueStatus, 
  getConnectionHealth, 
  getTelemetry, 
  getExtendedQueueTelemetry,
  getCircuitBreakerStatus,
  resetCircuitBreaker,
  getCloudSettings,
  setCloudSettings,
  isCloudProviderActive,
  checkCloudConnection,
  getActiveLLMClient,
  isReplitIntegrationAvailable,
} from "../llm-client";
import { llmSettingsSchema } from "@shared/schema";
import { z } from "zod";
import { llmRateLimiter } from "../middleware/rate-limit";
import { enhancePromptRateLimit } from "../middleware/rate-limiter";
import logger from "../lib/logger";
import { asyncHandler } from "../lib/async-handler";
import { getErrorMessage } from "../lib/errors";
import {
  detectedHardware,
  detectedChip,
  M4_PRO_OPTIMIZED,
  getOptimalConfig,
  getRecommendedModels,
  matchLoadedModels,
  MODEL_CATALOG,
  getMemoryPressure,
} from "../lib/m4-pro-config";

const router = Router();

const SYSTEM_PROMPT = `You are a React code generator. Output ONLY valid JavaScript/JSX code. No explanations. No markdown. No commentary.

RULES:
1. Use Tailwind CSS classes for all styling
2. Use useState, useEffect, useRef, useCallback, useMemo directly (not React.useState)
3. Make the UI modern, clean, responsive, and professional
4. Handle edge cases, loading states, empty states
5. All state management must use React hooks
6. Do NOT wrap code in markdown code blocks
7. Do NOT add explanatory text before or after the code
8. Chart.js and Recharts are available globally if needed for charts

SINGLE-FILE MODE (simple apps with one component):
- Start your response with "function App()" - nothing before it
- Do NOT use import statements - hooks are available globally
- End with: const root = ReactDOM.createRoot(document.getElementById('root')); root.render(<App />);

MULTI-FILE MODE (complex apps with multiple components, pages, or hooks):
Split code into separate files using [FILE: path] tags:

[FILE: src/App.tsx]
import Header from './components/Header';
export default function App() { ... }
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);

[FILE: src/components/Header.tsx]
export default function Header() { ... }

Multi-file rules:
- src/App.tsx is always the entry point with the ReactDOM.createRoot render call
- Use relative imports between files (e.g., import Header from './components/Header')
- Each [FILE: path] tag starts a new file; content continues until the next [FILE:] or end of output

CRITICAL: Output ONLY valid code. No explanations. No markdown.`;

const PROMPT_ENHANCEMENT_SYSTEM = `You are a prompt enhancement specialist. Your job is to take simple, brief app descriptions and transform them into detailed, comprehensive prompts that will help an AI code generator create a better app.

RULES:
1. Keep the original intent but add helpful details
2. Add specific UI/UX suggestions (colors, layout, interactions)
3. Suggest useful features the user might want
4. Specify responsive design considerations
5. Include accessibility considerations
6. Keep the enhanced prompt concise but comprehensive (2-3 paragraphs max)
7. Output ONLY the enhanced prompt text - no explanations or labels`;

const ERROR_FIX_SYSTEM = `You are a code fixer. Fix the broken React code. Output ONLY the fixed code.

RULES:
1. Output ONLY valid JavaScript/JSX code - no explanations, no markdown
2. Start with "function App()" - nothing before it
3. Fix all syntax errors, missing brackets, undefined variables
4. Keep the original functionality and design
5. Use hooks directly (useState, not React.useState)
6. End with: const root = ReactDOM.createRoot(document.getElementById('root')); root.render(<App />);
7. Do NOT use import statements

CRITICAL: Your entire response must be valid JavaScript. Nothing else.`;

const REFINEMENT_SYSTEM = `You are a React code modifier. You have existing code and a user's modification request. Output the complete modified code.

RULES:
1. Output ONLY valid JavaScript/JSX code - no explanations, no markdown
2. Keep all existing functionality unless the user asks to remove it
3. Apply the requested changes completely
4. Use hooks directly (useState, not React.useState)

SINGLE-FILE: If the existing code is a single file, output the complete updated code. Start with "function App()" and end with the ReactDOM.createRoot render call.

MULTI-FILE: If the existing code uses multiple files (indicated by [FILE: path] tags), output your changes using the same format:
[FILE: src/components/Header.tsx]
// complete updated file content

Only include files you are changing. Unchanged files will be preserved automatically.

CRITICAL: Output ONLY valid code. No explanations. No markdown.`;

router.post("/status", asyncHandler(async (req, res) => {
  try {
    const { endpoint } = req.body;
    const result = await checkConnection(endpoint || LLM.DEFAULT_ENDPOINT);
    res.json(result);
  } catch (error: unknown) {
    res.json({ 
      connected: false, 
      error: getErrorMessage(error) 
    });
  }
}));

router.get("/queue-status", asyncHandler(async (_req, res) => {
  const extendedQueue = getExtendedQueueTelemetry();
  res.json({
    queue: {
      ...getLLMQueueStatus(),
      maxQueueSize: extendedQueue.maxQueueSize,
      utilizationPercent: extendedQueue.utilizationPercent,
      isOverloaded: extendedQueue.isOverloaded,
      isFull: extendedQueue.pending >= extendedQueue.maxQueueSize,
    },
    health: getConnectionHealth(),
    telemetry: getTelemetry(),
    circuitBreaker: getCircuitBreakerStatus(),
  });
}));

router.post("/reset-circuit-breaker", asyncHandler(async (_req, res) => {
  resetCircuitBreaker();
  res.json({ 
    success: true, 
    message: "Circuit breaker reset",
    status: getCircuitBreakerStatus(),
  });
}));

router.get("/models", asyncHandler(async (req, res) => {
  const endpoint = (req.query.endpoint as string) || LLM.DEFAULT_ENDPOINT;
  const result = await checkConnection(endpoint);
  
  if (result.connected && result.models) {
    res.json({ 
      success: true,
      models: result.models,
      endpoint,
    });
  } else {
    res.json({ 
      success: false,
      error: result.error || "No models available",
      endpoint,
    });
  }
}));

router.get("/hardware", asyncHandler(async (_req, res) => {
  const optimalConfig = getOptimalConfig();
  const { planner, builder, alternatives } = getRecommendedModels();

  res.json({
    detected: {
      ...detectedHardware,
      chip: detectedChip,
    },
    config: {
      hardware: optimalConfig.hardware,
      lmStudio: optimalConfig.lmStudio,
      memory: optimalConfig.memory,
    },
    recommended: {
      planner: {
        model: planner,
        temperature: optimalConfig.recommended.plannerTemperature,
        contextLength: optimalConfig.recommended.plannerContextLength,
      },
      builder: {
        model: builder,
        temperature: optimalConfig.recommended.builderTemperature,
        contextLength: optimalConfig.recommended.builderContextLength,
      },
      alternatives,
    },
    catalog: MODEL_CATALOG,
  });
}));

router.get("/models/recommend", asyncHandler(async (req, res) => {
  const endpoint = (req.query.endpoint as string) || LLM.DEFAULT_ENDPOINT;

  let loadedModelIds: string[] = [];
  try {
    const result = await checkConnection(endpoint);
    if (result.connected && result.models) {
      loadedModelIds = result.models;
    }
  } catch {
    // LM Studio may not be running
  }

  const { planner, builder, alternatives } = getRecommendedModels();
  const matches = matchLoadedModels(loadedModelIds);

  res.json({
    loadedModels: loadedModelIds,
    recommended: { planner, builder, alternatives },
    matches: {
      plannerMatch: matches.plannerMatch,
      builderMatch: matches.builderMatch,
      allMatches: matches.allMatches,
    },
    hardwareSummary: {
      totalMemoryGB: detectedHardware.totalMemoryGB,
      freeMemoryGB: detectedHardware.freeMemoryGB,
      isAppleSilicon: detectedHardware.isAppleSilicon,
      chip: detectedChip?.chip || null,
      gpuCores: detectedChip?.gpuCores || M4_PRO_OPTIMIZED.hardware.gpuCores,
    },
  });
}));

router.get("/memory-pressure", asyncHandler(async (_req, res) => {
  const pressure = getMemoryPressure();
  res.json(pressure);
}));

const enhancePromptSchema = z.object({
  prompt: z.string().min(1),
  settings: llmSettingsSchema,
});

router.post("/enhance-prompt", enhancePromptRateLimit, asyncHandler(async (req, res) => {
  const parsed = enhancePromptSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const { prompt, settings } = parsed.data;

  const { client: openai, isCloud, provider } = getActiveLLMClient({
    endpoint: settings.endpoint,
    model: settings.model,
    temperature: LLM_DEFAULTS.temperature.creative,
  });

  const response = await openai.chat.completions.create({
    model: isCloud ? (settings.model || "gpt-4o-mini") : (settings.model || "local-model"),
    messages: [
      { role: "system", content: PROMPT_ENHANCEMENT_SYSTEM },
      { role: "user", content: prompt },
    ],
    temperature: LLM_DEFAULTS.temperature.creative,
    max_tokens: 500,
  });

  const enhancedPrompt = response.choices[0]?.message?.content?.trim() || prompt;
  res.json({ 
    original: prompt, 
    enhanced: enhancedPrompt,
    improvement: enhancedPrompt.length > prompt.length * 1.5 
  });
}));

const fixCodeSchema = z.object({
  code: z.string().min(1),
  errors: z.array(z.string()),
  settings: llmSettingsSchema,
});

router.post("/fix-code", llmRateLimiter, asyncHandler(async (req, res) => {
  const parsed = fixCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const { code, errors, settings } = parsed.data;

  const { client: openai, isCloud, provider } = getActiveLLMClient({
    endpoint: settings.endpoint,
    model: settings.model,
    temperature: LLM_DEFAULTS.temperature.deterministic,
  });

  const response = await openai.chat.completions.create({
    model: isCloud ? (settings.model || "gpt-4o-mini") : (settings.model || "local-model"),
    messages: [
      { role: "system", content: ERROR_FIX_SYSTEM },
      { role: "user", content: `BROKEN CODE:\n\`\`\`jsx\n${code}\n\`\`\`\n\nERRORS:\n${errors.join("\n")}` },
    ],
    temperature: LLM_DEFAULTS.temperature.deterministic,
    max_tokens: LLM_DEFAULTS.maxTokens.quickApp,
  });

  let fixedCode = response.choices[0]?.message?.content?.trim() || code;
  
  fixedCode = fixedCode
    .replace(/^```(?:jsx?|javascript|typescript|tsx)?\n?/gm, "")
    .replace(/```$/gm, "")
    .trim();

  res.json({ 
    original: code,
    fixed: fixedCode,
    errorsFixed: errors.length 
  });
}));

const assistCodeSchema = z.object({
  prompt: z.string().min(1),
  action: z.enum(["explain", "fix", "improve"]),
  code: z.string().min(1),
  fullCode: z.string(),
  settings: llmSettingsSchema,
});

router.post("/assist", llmRateLimiter, asyncHandler(async (req, res) => {
  const parsed = assistCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const { prompt, action, code, settings } = parsed.data;

  const { client: openai, isCloud } = getActiveLLMClient({
    endpoint: settings.endpoint,
    model: settings.model,
    temperature: LLM_DEFAULTS.temperature.planner,
  });

  const systemPrompts: Record<string, string> = {
    explain: "You are a helpful coding assistant. Explain code clearly and concisely for developers of all skill levels.",
    fix: "You are an expert code debugger. Identify bugs and issues, then provide the corrected code. Return the fixed code in a code block.",
    improve: "You are a code quality expert. Suggest improvements for readability, performance, and best practices. Return the improved code in a code block.",
  };

  const response = await openai.chat.completions.create({
    model: isCloud ? (settings.model || "gpt-4o-mini") : (settings.model || "local-model"),
    messages: [
      { role: "system", content: systemPrompts[action] },
      { role: "user", content: prompt },
    ],
    temperature: LLM_DEFAULTS.temperature.planner,
    max_tokens: LLM_DEFAULTS.maxTokens.plan,
  });

  const content = response.choices[0]?.message?.content?.trim() || "";

  const codeMatch = content.match(/```(?:jsx?|javascript|typescript|tsx)?\n?([\s\S]*?)```/);
  const suggestedCode = codeMatch ? codeMatch[1].trim() : null;

  const explanation = content.replace(/```(?:jsx?|javascript|typescript|tsx)?\n?[\s\S]*?```/g, "").trim();

  res.json({
    action,
    result: content,
    explanation: explanation || content,
    suggestedCode: action !== "explain" ? suggestedCode : null,
  });
}));

router.post("/test-cloud", asyncHandler(async (req, res) => {
  const { provider, apiKey, baseUrl, model } = req.body;
  
  if (!provider || !apiKey) {
    return res.status(400).json({ error: "Provider and API key are required" });
  }

  let testUrl = baseUrl;
  let headers: Record<string, string> = {};
  let testBody: Record<string, unknown> = {};

  switch (provider) {
    case "openai":
      testUrl = baseUrl || "https://api.openai.com/v1";
      headers = {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      };
      testBody = {
        model: model || "gpt-4o-mini",
        messages: [{ role: "user", content: "Hi" }],
        max_tokens: 5,
      };
      break;
      
    case "anthropic":
      testUrl = baseUrl || "https://api.anthropic.com/v1";
      headers = {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      };
      testBody = {
        model: model || "claude-3-haiku-20240307",
        messages: [{ role: "user", content: "Hi" }],
        max_tokens: 5,
      };
      break;
      
    case "google":
      testUrl = `${baseUrl || "https://generativelanguage.googleapis.com/v1beta"}/models/${model || "gemini-pro"}:generateContent?key=${apiKey}`;
      headers = { "Content-Type": "application/json" };
      testBody = {
        contents: [{ parts: [{ text: "Hi" }] }],
        generationConfig: { maxOutputTokens: 5 },
      };
      break;
      
    case "groq":
    case "together":
    case "custom":
      testUrl = baseUrl || (provider === "groq" ? "https://api.groq.com/openai/v1" : "https://api.together.xyz/v1");
      headers = {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      };
      testBody = {
        model: model || (provider === "groq" ? "llama-3.1-8b-instant" : "meta-llama/Llama-3-8b-chat-hf"),
        messages: [{ role: "user", content: "Hi" }],
        max_tokens: 5,
      };
      break;
      
    default:
      return res.status(400).json({ error: "Unknown provider" });
  }

  let endpoint: string;
  if (provider === "google") {
    endpoint = testUrl;
  } else if (provider === "anthropic") {
    endpoint = `${testUrl}/messages`;
  } else {
    endpoint = `${testUrl}/chat/completions`;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(testBody),
  });

  if (response.ok) {
    logger.info("Cloud LLM connection test successful", { provider });
    res.json({ connected: true, provider });
  } else {
    const errorText = await response.text();
    logger.warn("Cloud LLM connection test failed", { provider, status: response.status, error: errorText });
    res.status(400).json({ connected: false, error: errorText });
  }
}));

router.get("/cloud-settings", asyncHandler(async (_req, res) => {
  res.json(getCloudSettings());
}));

router.post("/cloud-settings", asyncHandler(async (req, res) => {
  setCloudSettings(req.body);
  logger.info("Cloud LLM settings updated", { provider: req.body.provider });
  res.json({ success: true });
}));

router.get("/active-provider", asyncHandler(async (_req, res) => {
  const cloudActive = isCloudProviderActive();
  const settings = getCloudSettings();
  
  if (cloudActive) {
    const cloudStatus = await checkCloudConnection();
    res.json({
      provider: settings.provider,
      isCloud: true,
      connected: cloudStatus.connected,
      error: cloudStatus.error,
    });
  } else {
    const localStatus = await checkConnection(LLM.DEFAULT_ENDPOINT);
    res.json({
      provider: "local",
      isCloud: false,
      connected: localStatus.connected,
      error: localStatus.error,
    });
  }
}));

let testModeStatusCache: { data: unknown; expiresAt: number } | null = null;
const TEST_MODE_CACHE_TTL_MS = 2000;

router.get("/test-mode/status", asyncHandler(async (_req, res) => {
  const now = Date.now();
  if (testModeStatusCache && now < testModeStatusCache.expiresAt) {
    return res.json(testModeStatusCache.data);
  }

  const available = isReplitIntegrationAvailable();
  const settings = getCloudSettings();
  const isActive = settings.provider === "replit";
  
  let connected = false;
  let error: string | undefined;
  
  if (isActive && available) {
    const cloudStatus = await checkCloudConnection();
    connected = cloudStatus.connected;
    error = cloudStatus.error;
  }
  
  const responseData = {
    available,
    active: isActive,
    connected,
    error,
    model: isActive ? (settings.model || "gpt-4o-mini") : null,
  };

  testModeStatusCache = { data: responseData, expiresAt: now + TEST_MODE_CACHE_TTL_MS };
  res.json(responseData);
}));

router.post("/test-mode/enable", asyncHandler(async (req, res) => {
  if (!isReplitIntegrationAvailable()) {
    return res.status(400).json({ 
      success: false, 
      error: "Replit AI Integrations not available. Please configure the integration first." 
    });
  }
  
  const model = req.body?.model || "gpt-4o-mini";
  
  setCloudSettings({
    provider: "replit",
    model,
    temperature: 0.7,
  });
  testModeStatusCache = null;
  
  logger.info("Test mode enabled", { model });
  
  const cloudStatus = await checkCloudConnection();
  
  res.json({ 
    success: true, 
    provider: "replit",
    model,
    connected: cloudStatus.connected,
    error: cloudStatus.error,
    message: cloudStatus.connected 
      ? "Test mode enabled! Using Replit AI Integrations (OpenAI)." 
      : "Test mode enabled but connection failed.",
  });
}));

router.post("/test-mode/disable", (_req, res) => {
  setCloudSettings({ provider: "none" });
  testModeStatusCache = null;
  logger.info("Test mode disabled, reverting to local LLM");
  res.json({ 
    success: true, 
    message: "Test mode disabled. Reverted to local LLM (LM Studio).",
  });
});

export { SYSTEM_PROMPT, REFINEMENT_SYSTEM };
export default router;
