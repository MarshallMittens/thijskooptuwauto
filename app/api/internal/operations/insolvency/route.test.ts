import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const run = vi.hoisted(() => vi.fn());
vi.mock("@/lib/insolvency/sync", () => ({ runTracker: run }));
const secret = "cron-only-".repeat(4);
const request = (authorization = "") => new Request("https://example.test", { headers: { authorization } });

describe("dagelijkse controle", () => {
  afterEach(() => { vi.unstubAllEnvs(); run.mockReset(); });
  it("weigert een onjuiste, ontbrekende of te korte sleutel", async () => {
    vi.stubEnv("CRON_SECRET", secret);
    for (const header of ["", secret, "Bearer " + secret + "x"]) {
      expect((await GET(request(header))).status).toBe(401);
    }
    vi.stubEnv("CRON_SECRET", "kort");
    expect((await GET(request("Bearer kort"))).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });
  it("geeft alleen de tellingen en veilige fouten terug", async () => {
    vi.stubEnv("CRON_SECRET", secret);
    run.mockResolvedValueOnce({ checked: 5 }).mockRejectedValueOnce(new Error("sensitive"));
    const response = await GET(request("Bearer " + secret));
    expect(await response.json()).toEqual({ checked: 5 });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const error = await GET(request("Bearer " + secret));
    expect(error.status).toBe(503);
    expect(await error.json()).toEqual({ error: "operation_unavailable" });
  });
});
