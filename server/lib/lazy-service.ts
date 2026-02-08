type ServiceFactory<T> = () => T;

export function lazyService<T extends object>(factory: ServiceFactory<T>): T {
  let instance: T | null = null;

  return new Proxy({} as T, {
    get(_target, prop: string | symbol) {
      if (!instance) {
        instance = factory();
      }
      const value = (instance as Record<string | symbol, unknown>)[prop];
      if (typeof value === "function") {
        return value.bind(instance);
      }
      return value;
    },
    set(_target, prop: string | symbol, value: unknown) {
      if (!instance) {
        instance = factory();
      }
      (instance as Record<string | symbol, unknown>)[prop] = value;
      return true;
    },
  });
}
