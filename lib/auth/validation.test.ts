import { describe, expect, it } from "vitest";

import { credentialsSchema, passwordUpdateSchema, recoveryEmailSchema, signInCredentialsSchema } from "./validation";

describe("authvalidatie", () => {
  it("accepteert een geldig hersteladres", () => {
    expect(recoveryEmailSchema.safeParse({ email: "dealer@example.test" }).success).toBe(true);
  });

  it("weigert een ongeldig hersteladres", () => {
    expect(recoveryEmailSchema.safeParse({ email: "geen-adres" }).success).toBe(false);
  });

  it("laat bestaande kortere wachtwoorden uitsluitend bij inloggen aan Supabase controleren", () => {
    const input = { email: "dealer@example.test", password: "oudtest8" };
    expect(signInCredentialsSchema.safeParse(input).success).toBe(true);
    expect(signInCredentialsSchema.safeParse({ ...input, password: "" }).success).toBe(false);
    expect(credentialsSchema.safeParse(input).success).toBe(false);
  });

  it("vereist een lang en gelijk bevestigd nieuw wachtwoord", () => {
    expect(
      passwordUpdateSchema.safeParse({
        password: "veilig-testwachtwoord",
        confirmation: "veilig-testwachtwoord",
      }).success,
    ).toBe(true);
    expect(
      passwordUpdateSchema.safeParse({
        password: "veilig-testwachtwoord",
        confirmation: "ander-testwachtwoord",
      }).success,
    ).toBe(false);
    expect(
      passwordUpdateSchema.safeParse({ password: "te-kort", confirmation: "te-kort" }).success,
    ).toBe(false);
  });
});
