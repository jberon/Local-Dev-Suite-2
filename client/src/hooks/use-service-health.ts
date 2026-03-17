import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface ServiceHealthData {
  serper: { configured: boolean; reachable: boolean };
  cloud: { active: boolean; provider: string; reachable: boolean };
}

export function useServiceHealth() {
  let serperApiKey = "";
  try {
    const saved = localStorage.getItem("llm-settings");
    if (saved) {
      const parsed = JSON.parse(saved);
      serperApiKey = parsed.serperApiKey || "";
    }
  } catch (err) {
    console.warn("[service-health] Failed to read LLM settings from localStorage", err);
  }

  const { data, isLoading } = useQuery<ServiceHealthData>({
    queryKey: ["/api/health/services", serperApiKey ? "with-key" : "no-key"],
    queryFn: async () => {
      const res = await apiRequest("POST", "/api/health/services", { serperApiKey });
      return res.json();
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

  return {
    serperConfigured: data?.serper.configured ?? false,
    serperReachable: data?.serper.reachable ?? false,
    cloudActive: data?.cloud.active ?? false,
    cloudReachable: data?.cloud.reachable ?? false,
    cloudProvider: data?.cloud.provider ?? "none",
    isLoading,
  };
}
