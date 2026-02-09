import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({
  db: {
    insert: vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    }),
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([
            { id: "whd_1", attempts: 1, maxAttempts: 5, lastAttemptAt: Date.now(), url: "http://example.com", payload: {} },
          ]),
        }),
      }),
    }),
  },
}));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { WebhookDeliveryService } from "../webhook-delivery.service";
import { db } from "../../db";

describe("WebhookDeliveryService", () => {
  let service: WebhookDeliveryService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WebhookDeliveryService();
  });

  it("should insert a delivery record and attempt delivery", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("OK", { status: 200 })
    );

    await service.deliver("http://example.com/hook", { event: "test" }, { jobId: "job-1" });

    expect(db!.insert).toHaveBeenCalled();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://example.com/hook",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );

    vi.restoreAllMocks();
  });

  it("should update delivery status when fetch returns non-ok", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Internal Server Error", { status: 500 })
    );

    await service.deliver("http://example.com/hook", { event: "fail" });

    expect(db!.update).toHaveBeenCalled();

    vi.restoreAllMocks();
  });

  it("should handle fetch errors gracefully", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network error"));

    await service.deliver("http://example.com/hook", { event: "error" });

    expect(db!.update).toHaveBeenCalled();

    vi.restoreAllMocks();
  });

  it("should mark delivery as delivered on successful response", async () => {
    const setMock = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
    (db!.update as any).mockReturnValue({ set: setMock });

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("OK", { status: 200 })
    );

    await service.deliver("http://example.com/hook", { event: "success" });

    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "delivered",
        attempts: 1,
      })
    );

    vi.restoreAllMocks();
  });

  it("should stop and start retry loop without errors", () => {
    service.startRetryLoop(100_000);
    service.startRetryLoop(100_000);
    service.stopRetryLoop();
    service.stopRetryLoop();
  });
});
