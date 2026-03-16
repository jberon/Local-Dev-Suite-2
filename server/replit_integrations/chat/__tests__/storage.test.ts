import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockDelete = vi.fn();
const mockFrom = vi.fn();
const mockWhere = vi.fn();
const mockOrderBy = vi.fn();
const mockValues = vi.fn();
const mockReturning = vi.fn();

vi.mock("../../../db", () => ({
  db: {
    select: () => ({ from: mockFrom }),
    insert: () => ({ values: mockValues }),
    delete: () => ({ where: mockWhere }),
  },
}));

vi.mock("../../../../shared/models/chat", () => ({
  conversations: { id: "id", createdAt: "created_at" },
  messages: { conversationId: "conversation_id", createdAt: "created_at" },
}));

vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual("drizzle-orm");
  return {
    ...actual,
    eq: vi.fn((a, b) => ({ type: "eq", a, b })),
    desc: vi.fn((col) => ({ type: "desc", col })),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  mockFrom.mockReturnValue({ where: mockWhere, orderBy: mockOrderBy });
  mockWhere.mockReturnValue({ orderBy: mockOrderBy });
  mockWhere.mockResolvedValue(undefined);
  mockOrderBy.mockResolvedValue([]);
  mockValues.mockReturnValue({ returning: mockReturning });
  mockReturning.mockResolvedValue([{ id: 1 }]);
});

describe("chatStorage", () => {
  it("module can be imported", async () => {
    const mod = await import("../storage");
    expect(mod.chatStorage).toBeDefined();
    expect(typeof mod.chatStorage.getConversation).toBe("function");
    expect(typeof mod.chatStorage.getAllConversations).toBe("function");
    expect(typeof mod.chatStorage.createConversation).toBe("function");
    expect(typeof mod.chatStorage.deleteConversation).toBe("function");
    expect(typeof mod.chatStorage.getMessagesByConversation).toBe("function");
    expect(typeof mod.chatStorage.createMessage).toBe("function");
  });

  it("IChatStorage interface is exported", async () => {
    const mod = await import("../storage");
    expect(mod.chatStorage).toBeDefined();
  });
});
