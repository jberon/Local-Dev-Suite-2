import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ToastProvider, ToastViewport, Toast, ToastTitle, ToastDescription, ToastClose, ToastAction } from "./toast";

describe("Toast", () => {
  it("renders toast with title", () => {
    render(
      <ToastProvider>
        <Toast open>
          <ToastTitle>Toast Title</ToastTitle>
          <ToastDescription>Toast body</ToastDescription>
          <ToastClose />
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );
    expect(screen.getByText("Toast Title")).toBeInTheDocument();
    expect(screen.getByText("Toast body")).toBeInTheDocument();
  });

  it("renders toast action", () => {
    render(
      <ToastProvider>
        <Toast open>
          <ToastAction altText="Undo">Undo</ToastAction>
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );
    expect(screen.getByText("Undo")).toBeInTheDocument();
  });
});
