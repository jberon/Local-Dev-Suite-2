import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./logger", () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("./errors", () => ({
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

import { serviceRegistry, type Destroyable } from "./service-registry";
import logger from "./logger";

function makeService(destroyFn?: () => void): Destroyable {
  return { destroy: destroyFn || vi.fn() };
}

describe("ServiceRegistry", () => {
  beforeEach(() => {
    serviceRegistry.destroyAll();
    vi.clearAllMocks();
  });

  it("registers a service and retrieves it by name", () => {
    const svc = makeService();
    serviceRegistry.register("test-svc", svc);
    expect(serviceRegistry.get("test-svc")).toBe(svc);
  });

  it("returns undefined for unregistered service", () => {
    expect(serviceRegistry.get("nonexistent")).toBeUndefined();
  });

  it("warns and replaces when registering duplicate name", () => {
    const svc1 = makeService();
    const svc2 = makeService();
    serviceRegistry.register("dup", svc1);
    serviceRegistry.register("dup", svc2);
    expect(logger.warn).toHaveBeenCalledWith("Service already registered, replacing", { name: "dup" });
    expect(serviceRegistry.get("dup")).toBe(svc2);
  });

  it("unregisters a service", () => {
    const svc = makeService();
    serviceRegistry.register("to-remove", svc);
    serviceRegistry.unregister("to-remove");
    expect(serviceRegistry.get("to-remove")).toBeUndefined();
  });

  it("getRegisteredNames returns all registered names", () => {
    serviceRegistry.register("a", makeService());
    serviceRegistry.register("b", makeService());
    const names = serviceRegistry.getRegisteredNames();
    expect(names).toContain("a");
    expect(names).toContain("b");
  });

  it("getCount returns the number of registered services", () => {
    expect(serviceRegistry.getCount()).toBe(0);
    serviceRegistry.register("x", makeService());
    expect(serviceRegistry.getCount()).toBe(1);
  });

  it("destroyAll calls destroy on all services and clears", () => {
    const destroy1 = vi.fn();
    const destroy2 = vi.fn();
    serviceRegistry.register("s1", makeService(destroy1));
    serviceRegistry.register("s2", makeService(destroy2));
    serviceRegistry.destroyAll();
    expect(destroy1).toHaveBeenCalled();
    expect(destroy2).toHaveBeenCalled();
    expect(serviceRegistry.getCount()).toBe(0);
  });

  it("destroyAll logs info for each destroyed service", () => {
    serviceRegistry.register("svc", makeService());
    serviceRegistry.destroyAll();
    expect(logger.info).toHaveBeenCalledWith("Service destroyed: svc");
  });

  it("destroyAll catches errors from destroy and logs them", () => {
    const badDestroy = () => {
      throw new Error("destroy failed");
    };
    serviceRegistry.register("bad-svc", makeService(badDestroy));
    expect(() => serviceRegistry.destroyAll()).not.toThrow();
    expect(logger.error).toHaveBeenCalledWith("Failed to destroy service: bad-svc", { error: "destroy failed" });
    expect(serviceRegistry.getCount()).toBe(0);
  });
});
