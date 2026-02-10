import { MousePointer2, Terminal, Loader2, Check, Globe, Brain } from "lucide-react";

export interface TestStep {
  id: string;
  action: "click" | "type" | "wait" | "verify" | "navigate" | "analyze";
  target?: string;
  value?: string;
  description: string;
  thought?: string;
  x?: number;
  y?: number;
  status: "pending" | "running" | "passed" | "failed";
  duration?: number;
}

export interface TestPreviewProps {
  code: string;
  isVisible: boolean;
  onClose: () => void;
  llmEndpoint?: string;
  projectName?: string;
}

export const ACTION_ICONS = {
  click: MousePointer2,
  type: Terminal,
  wait: Loader2,
  verify: Check,
  navigate: Globe,
  analyze: Brain,
};
