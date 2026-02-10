import { describe, it, expect, vi, beforeEach } from "vitest";

const mockExecute = vi.fn();

vi.mock("../../db", () => ({
  db: { execute: mockExecute },
}));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = { statusCode: 200, _json: null };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  mockExecute.mockResolvedValue({ rows: [] });
  const mod = await import("../database");
  router = mod.default;
});

function getHandler(method: string, path: string) {
  const layer = router.stack.find(
    (l: any) => l.route?.path === path && l.route?.methods[method]
  );
  if (!layer) throw new Error(`No route found: ${method} ${path}`);
  const handlers = layer.route.stack.map((s: any) => s.handle);
  return handlers[handlers.length - 1];
}

describe("GET /database/tables", () => {
  it("returns list of tables", async () => {
    const tables = [{ table_name: "users", column_count: 5 }];
    mockExecute.mockResolvedValue({ rows: tables });
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/tables")(req, res);
    expect(res._json).toEqual({ tables });
  });
});

describe("GET /database/tables/:tableName/schema", () => {
  it("returns schema information", async () => {
    const columns = [{ column_name: "id", data_type: "integer" }];
    const constraints = [{ constraint_name: "pk", constraint_type: "PRIMARY KEY" }];
    const indexes = [{ indexname: "idx_1", indexdef: "CREATE INDEX..." }];

    mockExecute
      .mockResolvedValueOnce({ rows: columns })
      .mockResolvedValueOnce({ rows: constraints })
      .mockResolvedValueOnce({ rows: indexes });

    const req = createMockReq({ params: { tableName: "users" } });
    const res = createMockRes();
    await getHandler("get", "/tables/:tableName/schema")(req, res);
    expect(res._json).toEqual({ columns, constraints, indexes });
  });
});

describe("GET /database/tables/:tableName/data", () => {
  it("returns table data with defaults", async () => {
    const data = [{ id: 1, name: "Alice" }];
    mockExecute
      .mockResolvedValueOnce({ rows: [{ count: 10 }] })
      .mockResolvedValueOnce({ rows: data });

    const req = createMockReq({
      params: { tableName: "users" },
      query: {},
    });
    const res = createMockRes();
    await getHandler("get", "/tables/:tableName/data")(req, res);
    expect(res._json.data).toEqual(data);
    expect(res._json.total).toBe(10);
    expect(res._json.limit).toBe(50);
    expect(res._json.offset).toBe(0);
  });

  it("applies orderBy and orderDir", async () => {
    mockExecute
      .mockResolvedValueOnce({ rows: [{ count: 5 }] })
      .mockResolvedValueOnce({ rows: [] });

    const req = createMockReq({
      params: { tableName: "users" },
      query: { orderBy: "name", orderDir: "desc", limit: "10", offset: "5" },
    });
    const res = createMockRes();
    await getHandler("get", "/tables/:tableName/data")(req, res);
    expect(res._json.limit).toBe(10);
    expect(res._json.offset).toBe(5);
  });
});

describe("POST /database/query", () => {
  it("executes a valid SELECT query", async () => {
    const rows = [{ id: 1 }];
    mockExecute
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ rows });

    const req = createMockReq({ body: { query: "SELECT * FROM users" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res._json.rows).toEqual(rows);
    expect(res._json.rowCount).toBe(1);
    expect(res._json.duration).toBeTypeOf("number");
  });

  it("returns 400 when query is missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Query is required");
  });

  it("returns 400 when query is too long", async () => {
    const req = createMockReq({ body: { query: "SELECT " + "x".repeat(5001) } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Query too long (max 5000 characters)");
  });

  it("returns 403 for non-read-only queries", async () => {
    const req = createMockReq({ body: { query: "DELETE FROM users" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res._json.error).toContain("read-only");
  });

  it("returns 403 for dangerous patterns (pg_sleep)", async () => {
    const req = createMockReq({ body: { query: "SELECT pg_sleep(100)" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res._json.error).toContain("expensive operations");
  });

  it("returns 403 for multiple statements", async () => {
    const req = createMockReq({ body: { query: "SELECT 1; SELECT 2" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res._json.error).toContain("single-statement");
  });

  it("allows EXPLAIN queries", async () => {
    mockExecute
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ rows: [{ "QUERY PLAN": "Seq Scan" }] });

    const req = createMockReq({ body: { query: "EXPLAIN SELECT * FROM users" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res._json.rows).toBeDefined();
  });

  it("allows WITH queries", async () => {
    mockExecute
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ rows: [] });

    const req = createMockReq({ body: { query: "WITH cte AS (SELECT 1) SELECT * FROM cte" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res._json.rows).toBeDefined();
  });

  it("returns 400 when query execution fails", async () => {
    mockExecute
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("relation does not exist"));

    const req = createMockReq({ body: { query: "SELECT * FROM nonexistent" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("relation does not exist");
  });

  it("handles array results from drizzle", async () => {
    const rows = [{ id: 1 }, { id: 2 }];
    mockExecute
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(rows);

    const req = createMockReq({ body: { query: "SELECT * FROM users" } });
    const res = createMockRes();
    await getHandler("post", "/query")(req, res);
    expect(res._json.rows).toEqual(rows);
    expect(res._json.rowCount).toBe(2);
  });
});

describe("GET /database/stats", () => {
  it("returns database statistics", async () => {
    const tableStats = [{ table_name: "users", row_count: 100 }];
    const dbSize = { size: "42 MB" };
    const tableCount = { count: 5 };

    mockExecute
      .mockResolvedValueOnce({ rows: tableStats })
      .mockResolvedValueOnce({ rows: [dbSize] })
      .mockResolvedValueOnce({ rows: [tableCount] });

    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/stats")(req, res);
    expect(res._json.tables).toEqual(tableStats);
    expect(res._json.databaseSize).toBe("42 MB");
    expect(res._json.tableCount).toBe(5);
  });
});
