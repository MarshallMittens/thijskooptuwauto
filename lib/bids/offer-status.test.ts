import { describe, expect, it } from "vitest";
import { getDealerOfferStatus } from "./offer-status";

describe("dealer offer filter", () => {
  it("defaults to active offers on a fresh page", () => {
    expect(getDealerOfferStatus(undefined)).toBe("active");
    expect(getDealerOfferStatus("invalid")).toBe("active");
  });
  it("still lets dealers explicitly see historical and scheduled offers", () => {
    expect(getDealerOfferStatus("")).toBe("");
    expect(getDealerOfferStatus("closed")).toBe("closed");
    expect(getDealerOfferStatus("scheduled")).toBe("scheduled");
    expect(getDealerOfferStatus("active")).toBe("active");
  });
});
