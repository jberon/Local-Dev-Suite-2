import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ProjectList } from "./project-list";

vi.mock("@/components/ui/sidebar", () => ({
  SidebarMenu: ({ children, ...props }: any) => <ul {...props}>{children}</ul>,
  SidebarMenuButton: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>{children}</button>
  ),
  SidebarMenuItem: ({ children, ...props }: any) => <li {...props}>{children}</li>,
}));

vi.mock("@/components/ui/scroll-area", () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => <div onClick={onClick} role="menuitem">{children}</div>,
  DropdownMenuTrigger: ({ children }: any) => <div>{children}</div>,
}));

describe("ProjectList", () => {
  const defaultProps = {
    projects: [
      { id: "1", name: "Project One" },
      { id: "2", name: "Project Two" },
    ],
    activeProjectId: "1",
    activeGenerationSet: new Set<string>(),
    onSelectProject: vi.fn(),
    onDeleteProject: vi.fn(),
    onRenameProject: vi.fn(),
  };

  it("renders project list", () => {
    render(<ProjectList {...defaultProps} />);
    expect(screen.getByText("Project One")).toBeInTheDocument();
    expect(screen.getByText("Project Two")).toBeInTheDocument();
  });

  it("shows empty state when no projects", () => {
    render(<ProjectList {...defaultProps} projects={[]} />);
    expect(screen.getByText(/No projects yet/)).toBeInTheDocument();
  });

  it("calls onSelectProject when clicking a project", () => {
    render(<ProjectList {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-project-1"));
    expect(defaultProps.onSelectProject).toHaveBeenCalledWith("1");
  });

  it("shows generating indicator for active generation", () => {
    const props = { ...defaultProps, activeGenerationSet: new Set(["2"]) };
    render(<ProjectList {...props} />);
    expect(screen.getByTestId("indicator-generating-2")).toBeInTheDocument();
  });

  it("renders project menu buttons", () => {
    render(<ProjectList {...defaultProps} />);
    expect(screen.getByTestId("button-project-menu-1")).toBeInTheDocument();
    expect(screen.getByTestId("button-project-menu-2")).toBeInTheDocument();
  });

  it("shows rename option in dropdown", () => {
    render(<ProjectList {...defaultProps} />);
    expect(screen.getAllByText("Rename")).toHaveLength(2);
  });
});
