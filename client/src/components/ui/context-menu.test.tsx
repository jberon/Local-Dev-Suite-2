import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuCheckboxItem, ContextMenuRadioGroup, ContextMenuRadioItem, ContextMenuSub, ContextMenuSubTrigger, ContextMenuSubContent, ContextMenuSeparator, ContextMenuLabel } from "./context-menu";

describe("ContextMenu", () => {
  it("renders trigger", () => {
    render(
      <ContextMenu>
        <ContextMenuTrigger>Right click me</ContextMenuTrigger>
      </ContextMenu>
    );
    expect(screen.getByText("Right click me")).toBeInTheDocument();
  });

  it("exports all sub-components", () => {
    expect(ContextMenu).toBeDefined();
    expect(ContextMenuTrigger).toBeDefined();
    expect(ContextMenuContent).toBeDefined();
    expect(ContextMenuItem).toBeDefined();
    expect(ContextMenuCheckboxItem).toBeDefined();
    expect(ContextMenuRadioGroup).toBeDefined();
    expect(ContextMenuRadioItem).toBeDefined();
    expect(ContextMenuSeparator).toBeDefined();
    expect(ContextMenuLabel).toBeDefined();
  });
});
