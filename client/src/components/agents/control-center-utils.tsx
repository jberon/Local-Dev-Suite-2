export function SkeletonPulse({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-muted rounded ${className}`} />;
}

export const friendlyStatus = (status: string): string => {
  const map: Record<string, string> = {
    queued: "Waiting in line",
    running: "Building",
    paused: "Paused",
    completed: "Done",
    failed: "Error",
    cancelled: "Stopped",
  };
  return map[status] || status;
};

export type TabView = "agents" | "projects" | "activity" | "metrics";

export const formatTimeAgo = (timestamp: number) => {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

export const formatDuration = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}m ${secs}s`;
};

export const formatModelName = (model: string | null) => {
  if (!model) return "—";
  const parts = model.split("/");
  const name = parts[parts.length - 1];
  if (name.length > 25) return name.slice(0, 22) + "...";
  return name;
};
