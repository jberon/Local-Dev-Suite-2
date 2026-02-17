import { createContext, useContext } from "react";
import type { useProjectWorkspace } from "@/hooks/use-project-workspace";

export type WorkspaceState = ReturnType<typeof useProjectWorkspace>;

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({
  value,
  children,
}: {
  value: WorkspaceState;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
