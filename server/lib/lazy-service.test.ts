import { describe, it, expect, vi } from "vitest";
import { lazyService } from "./lazy-service";

describe("lazyService", () => {
  it("does not call factory until property access", () => {
    const factory = vi.fn(() => ({ value: 42 }));
    const service = lazyService(factory);
    expect(factory).not.toHaveBeenCalled();
    const _ = service.value;
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("calls factory only once", () => {
    const factory = vi.fn(() => ({ a: 1, b: 2 }));
    const service = lazyService(factory);
    const _ = service.a;
    const __ = service.b;
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("returns property values from the created instance", () => {
    const service = lazyService(() => ({ name: "test", count: 5 }));
    expect(service.name).toBe("test");
    expect(service.count).toBe(5);
  });

  it("binds methods to the instance", () => {
    const service = lazyService(() => {
      const obj = {
        items: [] as string[],
        add(item: string) {
          this.items.push(item);
        },
        getItems() {
          return this.items;
        },
      };
      return obj;
    });

    service.add("hello");
    service.add("world");
    expect(service.getItems()).toEqual(["hello", "world"]);
  });

  it("supports setting properties", () => {
    const service = lazyService<{ value: number }>(() => ({ value: 0 }));
    service.value = 99;
    expect(service.value).toBe(99);
  });

  it("set triggers factory if not initialized", () => {
    const factory = vi.fn(() => ({ x: 0 }));
    const service = lazyService(factory);
    expect(factory).not.toHaveBeenCalled();
    service.x = 10;
    expect(factory).toHaveBeenCalledTimes(1);
    expect(service.x).toBe(10);
  });

  it("works with class instances", () => {
    class MyService {
      private data = new Map<string, number>();
      set(key: string, val: number) {
        this.data.set(key, val);
      }
      get(key: string) {
        return this.data.get(key);
      }
    }
    const service = lazyService(() => new MyService());
    service.set("a", 1);
    expect(service.get("a")).toBe(1);
  });

  it("returns undefined for nonexistent properties", () => {
    const service = lazyService<any>(() => ({}));
    expect(service.nonexistent).toBeUndefined();
  });
});
