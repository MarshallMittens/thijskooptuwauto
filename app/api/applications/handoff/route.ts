import { randomBytes } from "node:crypto";
import { handoffRequest } from "@/lib/applications/handoff";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRateLimitActorKey, hashDraftToken } from "@/lib/security/public-request";

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  // Next can normalize the internal URL to localhost behind a proxy. Check the browser-facing host.
  const site = request.headers.get("sec-fetch-site");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if ((site && site !== "same-origin") ||
      (origin && origin !== "https://" + host && origin !== "http://" + host) ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ state: "invalid" }, 403);
  }
  if (Number(request.headers.get("content-length")) > 65536) return reply({ state: "invalid" }, 413);
  const parsed = handoffRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ state: "invalid" }, 400);
  const input = parsed.data;
  const token = input.action === "issue" ? randomBytes(32).toString("base64url") : input.token;
  try {
    const { data, error } = await createAdminClient().rpc("application_photo_handoff", {
      p_action: input.action,
      p_token_hash: hashDraftToken(token),
      p_attempt: input.action === "claim" ? null : input.attempt,
      p_payload: input.action === "issue" ? input.payload : null,
      p_actor: input.action === "issue" ? createRateLimitActorKey(request) : null,
    });
    if (error || !data) return reply({ state: "unavailable" }, 503);
    if (data.state === "limited") return reply({ state: "limited" }, 429);
    if (input.action === "issue" && data.state === "ready") {
      return reply({ state: "ready", token, expiresAt: data.expiresAt });
    }
    if (input.action === "claim" && data.state === "received") {
      return reply({ state: "received", attempt: data.attempt, payload: data.payload });
    }
    return reply({ state: data.state });
  } catch {
    return reply({ state: "unavailable" }, 503);
  }
}
