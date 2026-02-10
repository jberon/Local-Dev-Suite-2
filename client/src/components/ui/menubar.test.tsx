import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Menubar, MenubarMenu, MenubarTrigger, MenubarContent, MenubarItem, MenubarSeparator, MenubarShortcut } from "./menubar";

describe("Menubar", () => {
  it("renders without crashing", () => {
    render(
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
        </MenubarMenu>
      </Menubar>
    );
    expect(screen.getByText("File")).toBeInTheDocument();
  });

  it("renders menubar role", () => {
    render(
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>Edit</MenubarTrigger>
        </MenubarMenu>
      </Menubar>
    );
    expect(screen.getByRole("menubar")).toBeInTheDocument();
  });
});
