import { useState, useCallback } from "react";
import { apiRequest } from "@/lib/queryClient";
import { getErrorMessage } from "@/lib/errors";

interface UseLocalBuildOptions {
  projectId?: string;
  toast: (opts: { title: string; description?: string; variant?: "default" | "destructive" }) => void;
}

interface UseLocalBuildReturn {
  localBuildStatus: "idle" | "building" | "running" | "error";
  localBuildPort: number | null;
  localBuildLogs: string[];
  localBuildPath: string | null;
  showLocalBuildLogs: boolean;
  setShowLocalBuildLogs: (show: boolean) => void;
  handleLocalBuild: () => Promise<void>;
  handleStopLocalBuild: () => Promise<void>;
}

export function useLocalBuild({ projectId, toast }: UseLocalBuildOptions): UseLocalBuildReturn {
  const [localBuildStatus, setLocalBuildStatus] = useState<"idle" | "building" | "running" | "error">("idle");
  const [localBuildPort, setLocalBuildPort] = useState<number | null>(null);
  const [localBuildLogs, setLocalBuildLogs] = useState<string[]>([]);
  const [showLocalBuildLogs, setShowLocalBuildLogs] = useState(false);
  const [localBuildPath, setLocalBuildPath] = useState<string | null>(null);

  const handleLocalBuild = useCallback(async () => {
    if (!projectId) {
      toast({ title: "Error", description: "No project selected", variant: "destructive" });
      return;
    }

    setLocalBuildStatus("building");
    setLocalBuildLogs(["Starting local build..."]);
    setShowLocalBuildLogs(true);

    try {
      const eventSource = new EventSource(`/api/local-build/${projectId}/build-stream`);

      eventSource.addEventListener("log", (e) => {
        const data = JSON.parse(e.data);
        setLocalBuildLogs((prev) => [...prev, data.message]);
      });

      eventSource.addEventListener("status", (e) => {
        const data = JSON.parse(e.data);
        if (data.status === "running") {
          setLocalBuildStatus("running");
        } else if (data.status === "error") {
          setLocalBuildStatus("error");
        }
      });

      eventSource.addEventListener("ready", (e) => {
        const data = JSON.parse(e.data);
        setLocalBuildPort(data.port);
        setLocalBuildStatus("running");
        toast({
          title: "Local Build Ready!",
          description: `App running at localhost:${data.port}`
        });
      });

      eventSource.addEventListener("complete", (e) => {
        const data = JSON.parse(e.data);
        setLocalBuildPort(data.port);
        setLocalBuildPath(data.projectPath);
        setLocalBuildStatus("running");
        eventSource.close();
      });

      eventSource.addEventListener("error", (e) => {
        try {
          const data = JSON.parse((e as MessageEvent).data);
          setLocalBuildLogs((prev) => [...prev, `Error: ${data.message}`]);
        } catch {
          setLocalBuildLogs((prev) => [...prev, "Build failed"]);
        }
        setLocalBuildStatus("error");
        eventSource.close();
      });

      eventSource.onerror = () => {
        setLocalBuildStatus("error");
        eventSource.close();
      };
    } catch (error: unknown) {
      setLocalBuildStatus("error");
      setLocalBuildLogs((prev) => [...prev, `Error: ${getErrorMessage(error)}`]);
      toast({ title: "Build Failed", description: getErrorMessage(error), variant: "destructive" });
    }
  }, [projectId, toast]);

  const handleStopLocalBuild = useCallback(async () => {
    if (!projectId) return;

    try {
      await apiRequest("POST", `/api/local-build/${projectId}/stop-build`);
      setLocalBuildStatus("idle");
      setLocalBuildPort(null);
      setLocalBuildLogs((prev) => [...prev, "Build stopped"]);
      toast({ title: "Build Stopped" });
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error), variant: "destructive" });
    }
  }, [projectId, toast]);

  return {
    localBuildStatus,
    localBuildPort,
    localBuildLogs,
    localBuildPath,
    showLocalBuildLogs,
    setShowLocalBuildLogs,
    handleLocalBuild,
    handleStopLocalBuild,
  };
}
