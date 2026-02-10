import { describe, it, expect, beforeEach } from "vitest";
import { reducer, useToast, toast } from "./use-toast";

describe("reducer", () => {
  const initialState = { toasts: [] };

  it("adds a toast with ADD_TOAST", () => {
    const newToast = { id: "1", title: "Test", open: true } as any;
    const state = reducer(initialState, { type: "ADD_TOAST", toast: newToast });
    expect(state.toasts).toHaveLength(1);
    expect(state.toasts[0].id).toBe("1");
  });

  it("limits toasts to TOAST_LIMIT", () => {
    const toast1 = { id: "1", title: "T1", open: true } as any;
    const toast2 = { id: "2", title: "T2", open: true } as any;
    let state = reducer(initialState, { type: "ADD_TOAST", toast: toast1 });
    state = reducer(state, { type: "ADD_TOAST", toast: toast2 });
    expect(state.toasts).toHaveLength(1);
    expect(state.toasts[0].id).toBe("2");
  });

  it("updates a toast with UPDATE_TOAST", () => {
    const existing = { id: "1", title: "Original", open: true } as any;
    let state = reducer(initialState, { type: "ADD_TOAST", toast: existing });
    state = reducer(state, { type: "UPDATE_TOAST", toast: { id: "1", title: "Updated" } });
    expect(state.toasts[0].title).toBe("Updated");
  });

  it("dismisses a specific toast", () => {
    const existing = { id: "1", title: "Test", open: true } as any;
    let state = reducer(initialState, { type: "ADD_TOAST", toast: existing });
    state = reducer(state, { type: "DISMISS_TOAST", toastId: "1" });
    expect(state.toasts[0].open).toBe(false);
  });

  it("dismisses all toasts when no toastId", () => {
    const existing = { id: "1", title: "Test", open: true } as any;
    let state = reducer(initialState, { type: "ADD_TOAST", toast: existing });
    state = reducer(state, { type: "DISMISS_TOAST" });
    expect(state.toasts[0].open).toBe(false);
  });

  it("removes a specific toast", () => {
    const existing = { id: "1", title: "Test", open: true } as any;
    let state = reducer(initialState, { type: "ADD_TOAST", toast: existing });
    state = reducer(state, { type: "REMOVE_TOAST", toastId: "1" });
    expect(state.toasts).toHaveLength(0);
  });

  it("removes all toasts when no toastId", () => {
    const existing = { id: "1", title: "Test", open: true } as any;
    let state = reducer(initialState, { type: "ADD_TOAST", toast: existing });
    state = reducer(state, { type: "REMOVE_TOAST" });
    expect(state.toasts).toHaveLength(0);
  });
});

describe("toast function", () => {
  it("returns id, dismiss, and update", () => {
    const result = toast({ title: "Test" } as any);
    expect(result.id).toBeDefined();
    expect(typeof result.dismiss).toBe("function");
    expect(typeof result.update).toBe("function");
  });
});

describe("useToast", () => {
  it("is exported as a function", () => {
    expect(typeof useToast).toBe("function");
  });
});
