import type { Feed } from "./geveild";
import type { Analysis } from "./analyse";

export const trackerPath = "/beheer/faillissementen";
export const stages = { new: "Nieuw", review: "In onderzoek", contacted: "Contact gelegd", bid: "Bod uitgebracht", won: "Gekocht", closed: "Afgesloten" };
export const ownerships = { unknown: "Nog te controleren", owned: "Eigendom", lease: "Alleen lease", mixed: "Eigendom en lease", none: "Geen voertuigen in de boedel" };
export const relationships = { new: "Nog niet gevraagd", asked: "Aanmelding gevraagd", listed: "Op de opkoperslijst", declined: "Geen contact gewenst" };
export const kinds = { note: "Notitie", call: "Telefoongesprek", email: "E-mail", bid: "Bod" };

export type Dossier = {
  id: string;
  source_id: string | null;
  case_number: string | null;
  company: string;
  city: string | null;
  declared_on: string | null;
  source_url: string | null;
  curator_id: string | null;
  curator_manual: boolean;
  sector: string | null;
  stars: number;
  vehicles: string[];
  ownership_hint: Analysis["ownershipHint"];
  sale_hint: Analysis["saleHint"];
  score: number;
  report_on: string | null;
  terminated_on: string | null;
  stage: keyof typeof stages;
  ownership: keyof typeof ownerships;
  evidence: string | null;
  sale_url: string | null;
  follow_up: string | null;
  signal_at: string;
  seen_at: string | null;
  mailed_at: string | null;
  created_at: string;
  revision: number;
};
export type Curator = {
  id: string;
  source_id: string | null;
  name: string;
  office: string | null;
  email: string | null;
  phone: string | null;
  relationship: keyof typeof relationships;
  created_at: string;
};
export type ContactEvent = {
  id: string;
  case_id: string;
  kind: keyof typeof kinds;
  note: string;
  amount_cents: number | null;
  created_at: string;
  created_by: string | null;
  request_id: string;
};
export type VehicleLot = {
  id: string;
  source_url: string;
  auction_date: string;
  lot_url: string;
  hidden: boolean;
  created_at: string;
};
export type SyncState = {
  id: number;
  locked_until: string;
  last_success: string | null;
  last_attempt: string | null;
  error_code: string | null;
  checked: number;
  pending_reports: number;
  pending_since: string | null;
  notify_error: boolean;
  geveild_feed: Feed | null;
  geveild_checked_at: string | null;
  geveild_failed: boolean;
};

type Table<Row, Insert = never, Update = never> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };
export type TrackerTables = {
  insolvency_vehicle_lots: Table<VehicleLot, Pick<VehicleLot, "source_url" | "auction_date" | "lot_url">, Pick<VehicleLot, "hidden">>;
  insolvency_cases: Table<Dossier,
    Pick<Dossier, "case_number" | "company" | "city" | "declared_on" | "source_url" | "curator_id" | "sector" | "stars" | "vehicles" | "ownership_hint" | "sale_hint" | "score">,
    Partial<Pick<Dossier, "case_number" | "declared_on" | "stage" | "ownership" | "evidence" | "sale_url" | "follow_up" | "seen_at" | "curator_id">>>;
  insolvency_curators: Table<Curator, Pick<Curator, "name" | "office" | "email" | "phone">,
    Pick<Curator, "office" | "email" | "phone" | "relationship">>;
  insolvency_events: Table<ContactEvent>;
  insolvency_sync: Table<SyncState>;
};

export function amsterdamDay(at: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(at);
}

export type Overview = Pick<Dossier, "id" | "source_url" | "company" | "case_number" | "city" | "declared_on" | "curator_id" | "sector" | "stars" | "score" | "vehicles" | "ownership_hint" | "sale_hint" | "ownership" | "stage" | "terminated_on" | "follow_up" | "signal_at" | "seen_at">;

export function active(row: Overview) {
  return !row.terminated_on && row.stage !== "closed" && row.stage !== "won";
}

export function promising(row: Overview) {
  if (!active(row) || row.sale_hint === "sold" || row.ownership === "none" || row.ownership === "lease") return false;
  return row.ownership !== "unknown" || row.score > 10;
}

export function canRecordBid(row: Dossier) {
  return active(row) && (row.ownership === "owned" || row.ownership === "mixed") && !!row.evidence?.trim();
}

export function secureLink(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
