import { useState } from "react";
import { useLocation } from "wouter";
import { AgentControlCenter } from "@/components/agent-control-center";
import { ProjectCompare } from "@/components/project-compare";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AgentsPage() {
  const [, navigate] = useLocation();
  const [compareProjects, setCompareProjects] = useState<{ idA: string; idB: string } | null>(null);

  const { data: projects = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ["/api/projects"],
  });

  if (compareProjects) {
    return (
      <div className="min-h-screen bg-background" data-testid="page-agents-compare">
        <div className="flex items-center justify-between px-4 h-12 border-b border-border/40 bg-muted/30 shrink-0">
          <Button variant="ghost" size="sm" onClick={() => setCompareProjects(null)} data-testid="button-back-from-compare">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Agents
          </Button>
          <ThemeToggle />
        </div>
        <ProjectCompare
          projectIdA={compareProjects.idA}
          projectIdB={compareProjects.idB}
          onClose={() => setCompareProjects(null)}
          allProjects={projects.map(p => ({ id: p.id, name: p.name }))}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background" data-testid="page-agents">
      <div className="flex items-center justify-between px-4 h-12 border-b border-border/40 bg-muted/30 shrink-0">
        <Button variant="ghost" size="sm" onClick={() => navigate("/")} data-testid="button-back-home">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Home
        </Button>
        <ThemeToggle />
      </div>
      <AgentControlCenter
        onSelectProject={(id) => navigate(`/?project=${id}`)}
        onCreateProject={() => navigate("/")}
        onCompareProjects={(idA, idB) => setCompareProjects({ idA, idB })}
      />
    </div>
  );
}
