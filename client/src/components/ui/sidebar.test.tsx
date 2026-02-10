import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { SidebarProvider, Sidebar, SidebarContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, SidebarGroup, SidebarGroupLabel, SidebarGroupContent } from "./sidebar";
import { TooltipProvider } from "./tooltip";

describe("Sidebar", () => {
  it("exports sidebar components", async () => {
    const sidebarModule = await import("./sidebar");
    expect(sidebarModule.Sidebar).toBeDefined();
    expect(sidebarModule.SidebarProvider).toBeDefined();
    expect(sidebarModule.SidebarTrigger).toBeDefined();
    expect(sidebarModule.SidebarContent).toBeDefined();
    expect(sidebarModule.SidebarMenu).toBeDefined();
    expect(sidebarModule.SidebarMenuItem).toBeDefined();
    expect(sidebarModule.SidebarMenuButton).toBeDefined();
  });

  it("renders sidebar with provider", () => {
    render(
      <TooltipProvider>
        <SidebarProvider>
          <Sidebar>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupLabel>Menu</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton>Home</SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
        </SidebarProvider>
      </TooltipProvider>
    );
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Menu")).toBeInTheDocument();
  });
});
