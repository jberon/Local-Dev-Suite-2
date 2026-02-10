import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
  queryClient: {
    invalidateQueries: vi.fn(),
  },
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn().mockImplementation(({ mutationFn, onSuccess, onError }: any) => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  })),
}));

import { useProjectMutations } from "./use-project-mutations";

describe("useProjectMutations", () => {
  it("is exported as a function", () => {
    expect(typeof useProjectMutations).toBe("function");
  });
});
