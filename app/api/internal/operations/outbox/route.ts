import { getOperationsConfig } from "@/lib/env";
import { verifyJobSecret } from "@/lib/operations/job-secret";
import { runOutboxBatch } from "@/lib/operations/outbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

async function runAuthorized(request: Request, expected: string | undefined) {
  const authorization = request.headers.get("authorization");
  const provided = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!expected || expected.length < 32 || !verifyJobSecret(provided, expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  try {
    // Validate configuration only after authentication, without exposing environment failures.
    getOperationsConfig();
    const result = await runOutboxBatch(25);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "operation_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export function GET(request: Request) {
  return runAuthorized(request, process.env.CRON_SECRET);
}

export function POST(request: Request) {
  return runAuthorized(request, process.env.OPERATIONS_JOB_SECRET);
}
