type StorageSchema = {
  "theme": "light" | "dark";
  "localforge-session": {
    activeProjectId?: string | null;
    agentMode?: string;
    timestamp: number;
  };
  "localforge-air-gap-mode": boolean;
  "localforge-first-run-dismissed": boolean;
  "localforge_onboarding_completed": boolean;
  "localforge-onboarding-skipped": boolean;
  "onboarding-complete": boolean;
  "agent-audio-enabled": boolean;
  "localforge-llm-settings": Record<string, unknown>;
  "localforge-experience-level": string;
  [key: `localforge-project-versions-${string}`]: Array<{
    id: string;
    name: string;
    timestamp: number;
    code: string;
    files: Array<{ path: string; content: string }>;
    prompt: string;
  }>;
  [key: `localforge-settings-${string}`]: Record<string, unknown>;
  [key: `localforge-dual-model-${string}`]: Record<string, unknown>;
  [key: `localforge-cloud-${string}`]: Record<string, unknown>;
};

type StorageKey = keyof StorageSchema | (string & {});

type StorageValidator = (value: unknown) => boolean;

const STORAGE_VALIDATORS: Partial<Record<string, StorageValidator>> = {
  "theme": (v): v is "light" | "dark" => v === "light" || v === "dark",
  "localforge-air-gap-mode": (v): v is boolean => typeof v === "boolean",
  "localforge-first-run-dismissed": (v): v is boolean => typeof v === "boolean",
  "localforge_onboarding_completed": (v): v is boolean => typeof v === "boolean",
  "localforge-onboarding-skipped": (v): v is boolean => typeof v === "boolean",
  "onboarding-complete": (v): v is boolean => typeof v === "boolean",
  "agent-audio-enabled": (v): v is boolean => typeof v === "boolean",
  "localforge-experience-level": (v): v is string => typeof v === "string",
  "localforge-llm-settings": (v) => typeof v === "object" && v !== null && !Array.isArray(v),
  "localforge-session": (v) =>
    typeof v === "object" && v !== null && "timestamp" in v && typeof (v as Record<string, unknown>).timestamp === "number",
};

function getValidator(key: string): StorageValidator | undefined {
  if (STORAGE_VALIDATORS[key]) return STORAGE_VALIDATORS[key];
  if (key.startsWith("localforge-project-versions-"))
    return (v) => Array.isArray(v);
  if (key.startsWith("localforge-settings-") || key.startsWith("localforge-dual-model-") || key.startsWith("localforge-cloud-"))
    return (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  return undefined;
}

class StorageService {
  private available: boolean;

  constructor() {
    this.available = this.checkAvailability();
  }

  private checkAvailability(): boolean {
    try {
      const testKey = "__storage_test__";
      window.localStorage.setItem(testKey, "1");
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  get<K extends StorageKey>(
    key: K,
    fallback?: K extends keyof StorageSchema ? StorageSchema[K] : unknown
  ): K extends keyof StorageSchema ? StorageSchema[K] | undefined : unknown {
    type ReturnVal = K extends keyof StorageSchema ? StorageSchema[K] | undefined : unknown;
    if (!this.available) return fallback as ReturnVal;
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback as ReturnVal;
      try {
        const parsed: unknown = JSON.parse(raw);
        const validator = getValidator(key);
        if (validator && !validator(parsed)) {
          return fallback as ReturnVal;
        }
        return parsed as ReturnVal;
      } catch {
        const validator = getValidator(key);
        if (validator && !validator(raw)) {
          return fallback as ReturnVal;
        }
        return raw as ReturnVal;
      }
    } catch {
      return fallback as ReturnVal;
    }
  }

  set<K extends StorageKey>(
    key: K,
    value: K extends keyof StorageSchema ? StorageSchema[K] : unknown
  ): void {
    if (!this.available) return;
    try {
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      localStorage.setItem(key, serialized);
    } catch {
    }
  }

  remove(key: StorageKey): void {
    if (!this.available) return;
    try {
      localStorage.removeItem(key);
    } catch {
    }
  }

  has(key: StorageKey): boolean {
    if (!this.available) return false;
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  }

  clear(): void {
    if (!this.available) return;
    try {
      localStorage.clear();
    } catch {
    }
  }

  get isAvailable(): boolean {
    return this.available;
  }
}

export const storage = new StorageService();
