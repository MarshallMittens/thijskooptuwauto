import { describe, expect, it } from "vitest";

import { getSafeInternalPath, getSignInRedirectPath } from "./safe-redirect";

describe("getSafeInternalPath", () => {
  it("behoudt een intern pad met query en fragment", () => {
    expect(getSafeInternalPath("/dealer?tab=biedingen#actief", "/dealer")).toBe(
      "/dealer?tab=biedingen#actief",
    );
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/%5cevil.example",
    "/%2f%2fevil.example",
    " /dealer",
    "%2Fdealer",
  ])("weigert een onveilig redirectdoel: %s", (candidate) => {
    expect(getSafeInternalPath(candidate, "/dealer")).toBe("/dealer");
  });

  it("gebruikt de fallback voor ontbrekende invoer", () => {
    expect(getSafeInternalPath(null, "/dealer")).toBe("/dealer");
  });
});

describe("bestemming na inloggen", () => {
  it.each([undefined, null, "", "/beheer", "/beheer/", "/dealer", "/dealer/"])("opent autoaanvragen voor een beheerder met terugkeerpad %s", (candidate) => {
    expect(getSignInRedirectPath(candidate, { isStaff: true })).toBe("/beheer/aanvragen");
  });

  it.each(["https://evil.example", "//evil.example", "/%5cevil.example"])("valt bij een onveilig doel terug op autoaanvragen: %s", (candidate) => {
    expect(getSignInRedirectPath(candidate, { isStaff: true })).toBe("/beheer/aanvragen");
  });

  it("behoudt een specifieke interne bestemming voor een beheerder", () => {
    const path = "/beheer/aanvragen/10000000-0000-4000-8000-000000000001?tab=fotos#gegevens";
    expect(getSignInRedirectPath(path, { isStaff: true })).toBe(path);
    expect(getSignInRedirectPath("/dealer/aanbod/10000000-0000-4000-8000-000000000001", { isStaff: true })).toBe("/dealer/aanbod/10000000-0000-4000-8000-000000000001");
  });

  it("laat een dealer of ontbrekende toegangscontext nooit standaard in beheer landen", () => {
    expect(getSignInRedirectPath(null, { isStaff: false })).toBe("/dealer");
    expect(getSignInRedirectPath(null, null)).toBe("/dealer");
    expect(getSignInRedirectPath("https://evil.example", { isStaff: false })).toBe("/dealer");
  });
});
