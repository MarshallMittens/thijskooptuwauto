import { verifyJobSecret } from "@/lib/operations/job-secret";
import { runTracker } from "@/lib/insolvency/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  const headers = { "Cache-Control": "no-store" };
  if (!secret || secret.length < 32 || !auth?.startsWith("Bearer ") || !verifyJobSecret(auth.slice(7), secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  try {
    return Response.json(await runTracker(), { headers });
  } catch {
    return Response.json({ error: "operation_unavailable" }, { status: 503, headers });
  }
}
