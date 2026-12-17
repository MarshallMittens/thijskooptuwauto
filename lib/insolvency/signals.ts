import { createHash } from "node:crypto";
import { analyse, type Analysis } from "./analyse";
import { amsterdamDay, type Dossier } from "./model";
import type { SourceCase } from "./provider";

export function scanKey(row: SourceCase, full: boolean) {
  return createHash("sha256").update(JSON.stringify([row.id, row.lastReport, row.reportCount, full])).digest("hex");
}

export function startDay(now: Date, lastSuccess: string | null, pendingSince?: string | null) {
  // Overlap for late publications. Catch up after outages without scanning the entire register.
  const day = 86_400_000;
  const last = lastSuccess ? Date.parse(lastSuccess) : now.getTime() - 3 * day;
  const oldest = amsterdamDay(new Date(now.getTime() - 30 * day));
  const normal = amsterdamDay(new Date(last - 3 * day));
  const requested = pendingSince && pendingSince < normal ? pendingSince : normal;
  return requested < oldest ? oldest : requested;
}

export function fields(a: Analysis) {
  return { sector: a.sector, stars: a.stars, vehicles: a.vehicles, ownership_hint: a.ownershipHint, sale_hint: a.saleHint, score: a.score };
}

export function sourceChanges(row: SourceCase, old: Dossier | undefined, report: string | null, now: string) {
  // Manual records have their own provenance. Never attach a report on a name match.
  if (old && old.source_id !== row.id) return null;
  if (row.terminated) return old && !old.terminated_on ? { terminated_on: row.terminated } : null;
  const fresh = report !== null && !!row.lastReport && (!old?.report_on || row.lastReport >= old.report_on);
  const a = analyse({ name: row.name, sbi: row.sbi, summary: row.summary, report: fresh ? report : null });
  if (!old && !a.relevant) return null;

  // A repeated index entry without text must never erase a previous report.
  const preserve = old && (!fresh || !a.vehicles.length) && old.vehicles.length > 0;
  const signals = preserve ? {
    ...fields(a), vehicles: old.vehicles, ownership_hint: old.ownership_hint,
    sale_hint: old.sale_hint, score: old.score,
  } : fields(a);
  const changed = !old || signals.sale_hint !== old.sale_hint || signals.ownership_hint !== old.ownership_hint
    || signals.score !== old.score || signals.vehicles.join() !== old.vehicles.join();
  return {
    source_id: row.id, case_number: row.number, company: row.name, city: row.city, declared_on: row.declared,
    source_url: row.url, terminated_on: null, ...signals,
    ...(fresh && a.vehicles.length ? { report_on: row.lastReport } : {}),
    ...(changed ? { signal_at: now, seen_at: null, mailed_at: null } : {}),
  };
}
