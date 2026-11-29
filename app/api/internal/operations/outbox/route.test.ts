import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ config: vi.fn(), run: vi.fn() }));
vi.mock("@/lib/env", () => ({ getOperationsConfig: mocks.config }));
vi.mock("@/lib/operations/outbox", () => ({ runOutboxBatch: mocks.run }));
import { GET, POST } from "./route";

const cronSecret = "cron-secret-".repeat(4), operationSecret = "operations-secret-".repeat(3);
const request = (token?: string) => new Request("https://www.example.test/api/internal/operations/outbox", { headers: token ? { authorization: `Bearer ${token}` } : undefined });

describe("authenticated periodic mail processing", () => {
  beforeEach(() => { vi.resetAllMocks(); vi.stubEnv("CRON_SECRET", cronSecret); vi.stubEnv("OPERATIONS_JOB_SECRET", operationSecret); mocks.config.mockReturnValue({}); mocks.run.mockResolvedValue({ processed: 0, failed: 0, cancelled: 0 }); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([undefined, "wrong", operationSecret])("rejects an unauthorized cron call", async token => {
    const response = await GET(request(token));
    expect(response.status).toBe(401); expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.run).not.toHaveBeenCalled(); expect(mocks.config).not.toHaveBeenCalled();
  });
  it("authorizes a cron only with its own bearer secret", async () => {
    const response = await GET(request(cronSecret)); expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ processed: 0, failed: 0, cancelled: 0 }); expect(mocks.run).toHaveBeenCalledWith(25);
  });
  it.each([undefined, "short"])("fails closed when the cron credential is not configured", async value => {
    vi.stubEnv("CRON_SECRET", value); expect((await GET(request(cronSecret))).status).toBe(401); expect(mocks.run).not.toHaveBeenCalled();
  });
  it("preserves POST job authentication and rejects the cron credential there", async () => {
    expect((await POST(request(cronSecret))).status).toBe(401);
    expect((await POST(request(operationSecret))).status).toBe(200); expect(mocks.run).toHaveBeenCalledOnce();
  });
  it("returns a fixed 503 without environment or provider details", async () => {
    mocks.run.mockRejectedValue(new Error("private provider data"));
    const response = await GET(request(cronSecret)); expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "operation_unavailable" });
  });
});
