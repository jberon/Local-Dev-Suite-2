import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./logger", () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("./service-registry", () => ({
  serviceRegistry: {
    register: vi.fn(),
    destroyAll: vi.fn(),
  },
}));

import { BaseService, ManagedMap } from "./base-service";
import { serviceRegistry } from "./service-registry";
import logger from "./logger";

class TestService extends BaseService {
  destroyed = false;
  constructor(name: string = "TestService") {
    super(name);
  }
  destroy() {
    this.destroyed = true;
  }
  publicLog(msg: string, meta?: Record<string, unknown>) {
    this.log(msg, meta);
  }
  publicLogError(msg: string, meta?: Record<string, unknown>) {
    this.logError(msg, meta);
  }
  publicLogWarn(msg: string, meta?: Record<string, unknown>) {
    this.logWarn(msg, meta);
  }
  publicCreateMap<K, V>(config: { maxSize: number; strategy: "lru" | "fifo" }) {
    return this.createManagedMap<K, V>(config);
  }
}

describe("BaseService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers with serviceRegistry on construction", () => {
    new TestService("MySvc");
    expect(serviceRegistry.register).toHaveBeenCalledWith("MySvc", expect.any(TestService));
  });

  it("logs initialization message", () => {
    new TestService("InitSvc");
    expect(logger.info).toHaveBeenCalledWith("InitSvc initialized");
  });

  it("log adds service name to meta", () => {
    const svc = new TestService("LogSvc");
    svc.publicLog("hello", { extra: 1 });
    expect(logger.info).toHaveBeenCalledWith("hello", { service: "LogSvc", extra: 1 });
  });

  it("log works without meta", () => {
    const svc = new TestService("LogSvc2");
    vi.clearAllMocks();
    svc.publicLog("no-meta");
    expect(logger.info).toHaveBeenCalledWith("no-meta", { service: "LogSvc2" });
  });

  it("logError calls logger.error", () => {
    const svc = new TestService("ErrSvc");
    vi.clearAllMocks();
    svc.publicLogError("bad", { code: 500 });
    expect(logger.error).toHaveBeenCalledWith("bad", { service: "ErrSvc", code: 500 });
  });

  it("logWarn calls logger.warn", () => {
    const svc = new TestService("WarnSvc");
    vi.clearAllMocks();
    svc.publicLogWarn("careful");
    expect(logger.warn).toHaveBeenCalledWith("careful", { service: "WarnSvc" });
  });

  it("createManagedMap returns a ManagedMap", () => {
    const svc = new TestService("MapSvc");
    const map = svc.publicCreateMap({ maxSize: 5, strategy: "lru" });
    expect(map).toBeInstanceOf(ManagedMap);
  });
});

describe("ManagedMap", () => {
  describe("basic operations", () => {
    it("set and get", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      expect(map.get("a")).toBe(1);
    });

    it("has returns true for existing keys", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("x", 42);
      expect(map.has("x")).toBe(true);
      expect(map.has("y")).toBe(false);
    });

    it("delete removes a key", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      expect(map.delete("a")).toBe(true);
      expect(map.get("a")).toBeUndefined();
      expect(map.size).toBe(0);
    });

    it("delete returns false for missing key", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      expect(map.delete("missing")).toBe(false);
    });

    it("size reflects number of entries", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      expect(map.size).toBe(0);
      map.set("a", 1);
      map.set("b", 2);
      expect(map.size).toBe(2);
    });

    it("clear removes all entries", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      map.set("b", 2);
      map.clear();
      expect(map.size).toBe(0);
    });

    it("values returns all values", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      map.set("b", 2);
      expect(map.values()).toEqual(expect.arrayContaining([1, 2]));
    });

    it("keys returns all keys", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      map.set("b", 2);
      expect(map.keys()).toEqual(expect.arrayContaining(["a", "b"]));
    });

    it("entries returns all entries", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      const entries = map.entries();
      expect(entries).toEqual([["a", 1]]);
    });

    it("forEach iterates over entries", () => {
      const map = new ManagedMap<string, number>({ maxSize: 10, strategy: "fifo" });
      map.set("a", 1);
      map.set("b", 2);
      const collected: [string, number][] = [];
      map.forEach((v, k) => collected.push([k, v]));
      expect(collected).toHaveLength(2);
    });
  });

  describe("FIFO eviction", () => {
    it("evicts oldest entry when maxSize exceeded", () => {
      const map = new ManagedMap<string, number>({ maxSize: 2, strategy: "fifo" });
      map.set("a", 1);
      map.set("b", 2);
      map.set("c", 3);
      expect(map.has("a")).toBe(false);
      expect(map.has("b")).toBe(true);
      expect(map.has("c")).toBe(true);
    });

    it("does not reorder on get with fifo", () => {
      const map = new ManagedMap<string, number>({ maxSize: 2, strategy: "fifo" });
      map.set("a", 1);
      map.set("b", 2);
      map.get("a");
      map.set("c", 3);
      expect(map.has("a")).toBe(false);
    });
  });

  describe("LRU eviction", () => {
    it("evicts least recently used entry", () => {
      const map = new ManagedMap<string, number>({ maxSize: 2, strategy: "lru" });
      map.set("a", 1);
      map.set("b", 2);
      map.get("a");
      map.set("c", 3);
      expect(map.has("a")).toBe(true);
      expect(map.has("b")).toBe(false);
      expect(map.has("c")).toBe(true);
    });

    it("touching on set reorders existing keys", () => {
      const map = new ManagedMap<string, number>({ maxSize: 2, strategy: "lru" });
      map.set("a", 1);
      map.set("b", 2);
      map.set("a", 10);
      map.set("c", 3);
      expect(map.has("a")).toBe(true);
      expect(map.has("b")).toBe(false);
    });

    it("get returns undefined and does not touch for missing key", () => {
      const map = new ManagedMap<string, number>({ maxSize: 2, strategy: "lru" });
      expect(map.get("missing")).toBeUndefined();
    });
  });
});
