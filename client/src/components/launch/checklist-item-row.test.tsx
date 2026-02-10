import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ChecklistItemRow } from "./checklist-item-row";

describe("ChecklistItemRow", () => {
  const mockItem = {
    id: "1",
    label: "Setup Database",
    description: "Configure the database connection",
    required: true,
    link: undefined as string | undefined,
  };

  it("renders item label", () => {
    render(
      <ChecklistItemRow
        item={mockItem}
        checked={false}
        onToggle={() => {}}
      />
    );
    expect(screen.getByText("Setup Database")).toBeInTheDocument();
  });

  it("renders item description", () => {
    render(
      <ChecklistItemRow
        item={mockItem}
        checked={false}
        onToggle={() => {}}
      />
    );
    expect(screen.getByText("Configure the database connection")).toBeInTheDocument();
  });

  it("renders unchecked state with circle icon", () => {
    const { container } = render(
      <ChecklistItemRow
        item={mockItem}
        checked={false}
        onToggle={() => {}}
      />
    );
    expect(container).toBeInTheDocument();
  });

  it("renders checked state with check circle icon", () => {
    const { container } = render(
      <ChecklistItemRow
        item={mockItem}
        checked={true}
        onToggle={() => {}}
      />
    );
    expect(container).toBeInTheDocument();
  });

  it("applies strikethrough when checked", () => {
    const { container } = render(
      <ChecklistItemRow
        item={mockItem}
        checked={true}
        onToggle={() => {}}
      />
    );
    const label = container.querySelector(".line-through");
    expect(label?.textContent).toContain("Setup Database");
  });

  it("renders required badge when item is required and not checked", () => {
    render(
      <ChecklistItemRow
        item={mockItem}
        checked={false}
        onToggle={() => {}}
      />
    );
    expect(screen.getByText("Required")).toBeInTheDocument();
  });

  it("does not render required badge when checked", () => {
    render(
      <ChecklistItemRow
        item={mockItem}
        checked={true}
        onToggle={() => {}}
      />
    );
    expect(screen.queryByText("Required")).not.toBeInTheDocument();
  });

  it("calls onToggle when clicked", () => {
    const onToggle = vi.fn();
    render(
      <ChecklistItemRow
        item={mockItem}
        checked={false}
        onToggle={onToggle}
      />
    );
    fireEvent.click(screen.getByTestId("checklist-item-1"));
    expect(onToggle).toHaveBeenCalled();
  });

  it("renders external link when provided", () => {
    const itemWithLink = {
      ...mockItem,
      link: "https://example.com/docs",
    };
    render(
      <ChecklistItemRow
        item={itemWithLink}
        checked={false}
        onToggle={() => {}}
      />
    );
    const link = screen.getByRole("link");
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "https://example.com/docs");
  });

  it("external link opens in new tab", () => {
    const itemWithLink = {
      ...mockItem,
      link: "https://example.com",
    };
    render(
      <ChecklistItemRow
        item={itemWithLink}
        checked={false}
        onToggle={() => {}}
      />
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("stops event propagation when link is clicked", () => {
    const onToggle = vi.fn();
    const itemWithLink = {
      ...mockItem,
      link: "https://example.com",
    };
    render(
      <ChecklistItemRow
        item={itemWithLink}
        checked={false}
        onToggle={onToggle}
      />
    );
    fireEvent.click(screen.getByRole("link"));
    expect(onToggle).not.toHaveBeenCalled();
  });
});
