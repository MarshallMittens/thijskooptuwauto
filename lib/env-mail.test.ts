import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getOperationsConfig } from "./env";

describe("mail activation configuration", () => {
  beforeEach(() => { vi.stubEnv("OPERATIONS_JOB_SECRET", "test-secret-".repeat(4)); vi.stubEnv("OUTBOX_DELIVERY_ENABLED", "true"); vi.stubEnv("RESEND_API_KEY", "test-key"); vi.stubEnv("OUTBOX_DELIVERY_STARTED_AT", "2026-11-29T12:00:00Z"); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("normalizes the forward-only UTC activation time", () => { expect(getOperationsConfig()).toMatchObject({ deliveryEnabled: true, deliveryStartedAt: "2026-11-29T12:00:00.000Z" }); });
  it.each([undefined, "", "2026-11-29", "nonsense", "2026-11-29T12:00:00+01:00"])("refuses activation without an explicit UTC cutoff", value => { vi.stubEnv("OUTBOX_DELIVERY_STARTED_AT", value); expect(getOperationsConfig).toThrow("OUTBOX_DELIVERY_STARTED_AT"); });
  it("permits an unconfigured cutoff only while delivery is disabled", () => { vi.stubEnv("OUTBOX_DELIVERY_ENABLED", "false"); vi.stubEnv("OUTBOX_DELIVERY_STARTED_AT", undefined); expect(getOperationsConfig()).toMatchObject({ deliveryEnabled: false, deliveryStartedAt: null }); });
  it("requires a provider key for enabled delivery", () => { vi.stubEnv("RESEND_API_KEY", undefined); expect(getOperationsConfig).toThrow("RESEND_API_KEY"); });
});
