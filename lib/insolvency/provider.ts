import "server-only";

import { z } from "zod";

export type SourceCase = {
  id: string;
  number: string;
  name: string;
  city: string | null;
  declared: string;
  terminated: string | null;
  url: string;
  sbi: string | null;
  curator: { name: string; slug: string | null } | null;
  lastReport: string | null;
  reportCount: number;
  summary?: string;
};

const api = "https://api.faillissement.app/api/v1/";
const maxBytes = 4 * 1024 * 1024;
const maxPages = 100;
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,249}$/);
const day = z.string().date();
const entry = z.object({
  id, slug: id, name: z.string().trim().min(1), insolvency_number: z.string(), summary: z.string().nullish(),
  procedure: z.string(), status: z.enum(["active", "terminated", "converted", "transferred", "annulled"]),
  declared_on: day, terminated_on: day.nullable(), legal_form: z.string().nullable(),
  sbi_code: z.string().nullable(), last_report_on: day.nullable(), report_count: z.number().int().nonnegative(),
  location: z.object({ city: z.string().nullable() }),
  curator: z.object({ name: z.string().trim().min(1), slug: id.nullable() }).nullable(),
});
const index = z.object({
  data: z.array(entry).max(100),
  meta: z.object({ page: z.number().int().positive(), last_page: z.number().int().nonnegative() }),
});
const documents = z.object({ data: z.array(z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("publication") }),
  z.object({ kind: z.literal("report"), id, date: day }),
])) });
const excerpt = z.object({ source: z.object({ excerpt: z.string().nullable() }).nullable() });
const reportSummary = z.object({
  data: z.object({
    id, case: z.object({ id }), sections: z.array(z.object({ heading: z.string() })),
    values: z.array(excerpt), topics: z.array(excerpt),
  }),
});
const reportText = z.object({ data: z.object({ id, pages: z.array(z.object({ text: z.string() })) }) });

// Explicit legal forms take precedence. An unknown form is not an invitation to
// import an individual, a sole trader or a partnership on a name match.
function legalEntity({ legal_form: form, name }: z.infer<typeof entry>) {
  if (!form?.trim()) return /(?:^|\s)(?:b\.?\s*v|n\.?\s*v)\.?$/i.test(name)
    || /^(stichting|vereniging|co[oö]peratie)\s/i.test(name);
  const normalized = form.trim().toLowerCase().replace(/[.\s_-]/g, "");
  return /^(?:bv|nv|stichting|vereniging|co[oö]peratie|beslotenvennootschap|naamlozevennootschap|onderlingewaarborgmaatschappij)(?:$|met|zonder|ua|ba|wa)/.test(normalized);
}

function normalize(row: z.infer<typeof entry>, today: string): SourceCase | null {
  const number = row.insolvency_number.toUpperCase().replace(/\s/g, "");
  if (!/^F[./-]?\d/.test(number) || !/^[A-Z0-9./-]{3,64}$/.test(number)
    || /^(?:s|w)$|surse|suspension|schuldsanering|wsnp|debt/i.test(row.procedure)
    || !legalEntity(row) || row.declared_on > today) return null;
  return {
    id: row.id, number, name: row.name.slice(0, 250), city: row.location.city?.trim().slice(0, 150) || null,
    declared: row.declared_on, terminated: row.terminated_on ?? (row.status === "active" ? null : today),
    url: `https://faillissement.app/faillissement/${row.slug}`, sbi: row.sbi_code,
    curator: row.curator && { name: row.curator.name.slice(0, 250), slug: row.curator.slug },
    lastReport: row.last_report_on, reportCount: row.report_count, ...(row.summary ? { summary: row.summary } : {}),
  };
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error("provider_invalid_response");
  return result.data;
}

// Content-Length may be missing or reflect the compressed transfer size.
async function body(response: Response) {
  if (!response.body) throw new Error("provider_invalid_response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0, raw = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new Error("provider_too_large");
    }
    raw += decoder.decode(value, { stream: true });
  }
  try { return JSON.parse(raw + decoder.decode()) as unknown; }
  catch { throw new Error("provider_invalid_response"); }
}

type Transport = (url: string, init: RequestInit) => Promise<Response>;

export function createProvider(key: string, request: Transport = fetch) {
  async function get(path: string) {
    const signal = AbortSignal.timeout(10_000);
    try {
      const response = await request(api + path, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
        signal, redirect: "error", cache: "no-store",
      });
      if (response.status !== 200) {
        await response.body?.cancel();
        if (response.status === 202) return null;
        throw new Error(`provider_status_${response.status}`);
      }
      const result = await body(response);
      if (result === null) throw new Error("provider_invalid_response");
      return result;
    } catch (error) {
      if (error instanceof Error && /^provider_(?:status_\d{3}|invalid_response|too_large)$/.test(error.message)) throw error;
      throw new Error(signal.aborted ? "provider_timeout" : "provider_unavailable");
    }
  }

  async function recent(since: string, today: string): Promise<SourceCase[]> {
    const found = new Map<string, SourceCase>();
    // A report may arrive months after the last register publication.
    for (const reports of [false, true]) {
      const params = reports
        ? new URLSearchParams({ sort: "last_report_desc", has_report: "1" })
        : new URLSearchParams({ cir_publication_from: since, cir_publication_to: today });
      params.set("per_page", "100");
      for (let page = 1; ; page++) {
        if (page > maxPages) throw new Error("provider_page_limit");
        params.set("page", String(page));
        const response = await get(`cases?${params}`);
        if (response === null) throw new Error("provider_processing");
        const { data, meta } = parse(index, response);
        if (meta.page !== page || (!data.length && page < meta.last_page)) throw new Error("provider_invalid_response");
        let reachedEnd = false;
        for (const row of data) {
          if (reports && row.last_report_on && row.last_report_on < since) reachedEnd = true;
          if (reports && (!row.last_report_on || row.last_report_on < since || row.last_report_on > today)) continue;
          const item = normalize(row, today);
          if (item) found.set(item.id, item);
        }
        if (reachedEnd || page >= meta.last_page) break;
      }
    }
    return [...found.values()];
  }

  async function report(item: SourceCase, full: boolean): Promise<string | null> {
    const response = await get(`cases/${parse(id, item.id)}/documents`);
    if (response === null) return null;
    // The documents API is newest-first and mixes reports with publications.
    const latest = parse(documents, response).data.find(doc => doc.kind === "report");
    if (!latest || (item.lastReport && latest.date < item.lastReport)) return null;
    const record = await get(`reports/${latest.id}${full ? "/text" : ""}`);
    if (record === null) return null;
    if (full) {
      const { data } = parse(reportText, record);
      if (data.id !== latest.id) throw new Error("provider_invalid_response");
      return data.pages.map(page => page.text).join("\n").trim() || null;
    }
    const { data } = parse(reportSummary, record);
    if (data.id !== latest.id || data.case.id !== item.id) throw new Error("provider_invalid_response");
    const fragments = [
      ...data.sections.map(section => section.heading),
      ...[...data.values, ...data.topics].map(value => value.source?.excerpt),
    ].filter(part => part?.trim());
    // Separate unrelated snippets so an ownership cue cannot cross fragments.
    return [...new Set(fragments)].join(".\n") || null;
  }

  return { recent, report };
}
