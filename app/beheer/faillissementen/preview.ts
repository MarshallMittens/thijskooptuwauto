import "server-only";
import { analyse } from "@/lib/insolvency/analyse";
import { amsterdamDay, type Curator, type Dossier, type ContactEvent, type SyncState } from "@/lib/insolvency/model";
import { fields } from "@/lib/insolvency/signals";

// Never assume a preview points to a separate Supabase project.
export function previewOnly() {
  return process.env.VERCEL_ENV === "preview" && process.env.INSOLVENCY_PREVIEW_DB !== "true";
}

export function previewData() {
  const now = new Date();
  const stamp = now.toISOString();
  const day = amsterdamDay(now);
  const id = (n: number) => "10000000-0000-4000-8000-" + n.toString().padStart(12, "0");
  const curators: Curator[] = [1, 2].map(n => ({
    id: id(n), name: "Voorbeeldcurator " + n, source_id: null, office: "Testkantoor " + n,
    phone: null, email: null, relationship: n === 1 ? "listed" : "asked", created_at: stamp,
  }));
  function example(n: number, company: string, report: string): Dossier {
    return {
      id: id(n + 10), source_id: null, case_number: "F.00/00/" + n, company, city: "Voorbeelddam", declared_on: day,
      source_url: null, curator_manual: false, curator_id: n === 3 ? null : id(n % 2 + 1), ...fields(analyse({ name: company, report })),
      report_on: report ? day : null, terminated_on: null, stage: "new", ownership: "unknown", evidence: null,
      sale_url: null, follow_up: null, signal_at: stamp, seen_at: null, mailed_at: null, created_at: stamp, revision: 1,
    };
  }
  const cases: Dossier[] = [
    example(1, "Voorbeeld Koeriers B.V.", "Vier bestelbussen in eigendom staan te koop."),
    { ...example(2, "Demo Installatietechniek B.V.", "De bedrijfswagens behoren tot de boedel."),
      stage: "contacted", seen_at: stamp, follow_up: day, ownership: "owned", evidence: "Bevestigd in de fictieve inventarislijst." },
    example(3, "Voorbeeld Hoveniers B.V.", ""),
    example(4, "Test Schoonmaak B.V.", "Alle voertuigen worden geleased."),
  ];
  const state: SyncState = {
    id: 1, locked_until: "", last_success: null, last_attempt: null, error_code: null, checked: 0, pending_reports: 0, pending_since: null, notify_error: false,
    geveild_feed: null, geveild_checked_at: null, geveild_failed: false,
  };
  const events: Pick<ContactEvent, "id" | "kind" | "note" | "created_at" | "amount_cents">[] = [
    { id: id(20), kind: "call", note: "Voorbeeldgesprek. De curator stuurt de inventarislijst en de uiterste bieddatum.", created_at: stamp, amount_cents: null },
  ];
  return { cases, curators, state, events };
}
