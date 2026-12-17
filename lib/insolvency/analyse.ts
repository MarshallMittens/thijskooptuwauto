type Input = { name: string; sbi?: string | null; summary?: string | null; report?: string | null };
export type Analysis = {
  sector: string | null;
  stars: 0 | 4 | 5;
  vehicles: string[];
  ownershipHint: "unknown" | "lease" | "owned" | "mixed" | "none";
  saleHint: "unknown" | "open" | "sold";
  score: number;
  relevant: boolean;
};

// CBS SBI 2008 and 2025. Test 43.2 before the broader construction division.
const sectors = [
  ["Koeriersbedrijven", 5, /^5320/, /\b(?:koerier\w*|pakketbezorg\w*|couriers?)\b/],
  ["Installatiebedrijven", 5, /^432/, /\b(?:installatie(?:s|bedrijf|bedrijven|techniek|service)?|installateurs?|loodgieter\w*|elektrotechniek|elektriciens?)\b/],
  ["Bouwbedrijven", 5, /^(?:410|412|42|43)/, /\b(?:(?:woning|wegen|utiliteits)?bouw(?:bedrijf|bedrijven|groep|onderneming)?|aannemer\w*|dakdekker\w*|timmerbedrijf)\b/],
  ["Autoverhuurbedrijven", 5, /^771[12]/, /\b(?:(?:auto|bus|bestelbus) ?verhuur\w*|verhuur van (?:personen)?autos?|car rental)\b/],
  ["Schoonmaakbedrijven", 4, /^812/, /\b(?:schoonmaak\w*|glazenwass\w*|interieurreiniging|cleaning)\b/],
  ["Beveiligingsbedrijven", 4, /^80(?:0[19]|10|20)/, /\b(?:beveiliging\w*|bewakingsdienst\w*|security)\b/],
  ["Hoveniersbedrijven", 4, /^8130(?:1|$)/, /\b(?:hovenier\w*|groenvoorziening\w*|tuin(?:aanleg|onderhoud))\b/],
  ["Thuiszorgorganisaties", 4, /^(?:88101|86942)$/, /\b(?:thuiszorg\w*|wijkverpleging|thuisverpleging|zorg aan huis)\b/],
] as const;

const terms = [
  ["wagenpark", /\b(?:wagenpark(?:en)?|autovloot|voertuigvloot)\b/],
  ["bedrijfsauto’s", /\bbedrijfs ?(?:autos?|wagens?|bus(?:jes?|sen)?)\b/],
  ["bestelbussen", /\bbestel ?(?:bus(?:jes?|sen)?|autos?|wagens?)\b/],
  ["voertuigen", /\b(?:motor|bedrijfs|lease)?voertuig(?:en)?\b/],
  ["auto’s", /\b(?:personen|lease|huur)?autos?\b/],
  ["vrachtwagens", /\b(?:vracht(?:autos?|wagens?)|trucks?)\b/],
] as const;

function clean(value?: string | null) {
  return (value ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g, "")
    .replace(/-\r?\n/g, "").replace(/[-\s]+/g, " ");
}

// Associate cues only with a nearby vehicle in the same clause. Return fixed
// labels, never report fragments. These are review hints, not proof of title.
function fleet(text: string) {
  const vehicles = new Set<string>();
  let owned = false, lease = false, excluded = false, sold = false, open = false;
  for (const clause of text.split(/[.,;!?]|\b(?:maar|echter)\b/)) {
    let subject = clause;
    for (const [label, pattern] of terms) {
      if (!pattern.test(clause)) continue;
      vehicles.add(label);
      subject = subject.replace(new RegExp(pattern, "g"), token => token.startsWith("lease") ? "lease voertuig" : "voertuig");
    }
    for (const match of subject.matchAll(/\bvoertuig\b/g)) {
      const context = subject.slice(Math.max(0, match.index - 65), match.index + 73);
      const absent = /\b(?:geen (?:enkel |eigen |lease )?voertuig|voertuig (?:is |zijn )?niet (?:aanwezig|aangetroffen))\b/;
      const outsideEstate = /\b(?:niet tot de boedel|eigendom (?:van|bij) (?:derden|een derde|de bank))\b/;
      if (absent.test(context) || outsideEstate.test(context)) {
        excluded = true;
        continue;
      }
      const positive = context.replace(/\b(?:geen|niet|zonder) (?:meer |langer |sprake van )?(?:in |te )?\w+/g, "");
      lease ||= /\b(?:geleas(?:ed|t)e?|lease\w*|lessor)\b/.test(positive);
      owned ||= /\b(?:eigen voertuig|in eigendom(?! (?:van|bij))|eigendom (?:van|bij) (?:de )?(?:gefailleerde|failliet|curanda|vennootschap|boedel)|beho(?:ort|ren) tot de boedel)\b/.test(positive);
      sold ||= /\b(?:verkocht|geveild)\b/.test(positive) && !/\b(?:worden|wordt|zal|zullen|te worden)\b/.test(context);
      open ||= /\b(?:te koop|ter verkoop aangeboden|biedingen? (?:welkom|mogelijk|kunnen)|word(?:t|en) geveild|veiling (?:loopt|sluit))\b/.test(positive);
    }
  }
  const ownershipHint: Analysis["ownershipHint"] = lease ? (owned ? "mixed" : "lease") : owned ? "owned" : excluded ? "none" : "unknown";
  const saleHint: Analysis["saleHint"] = sold ? "sold" : open ? "open" : "unknown";
  return { vehicles: [...vehicles], ownershipHint, saleHint };
}

export function analyse({ name, sbi, summary, report }: Input): Analysis {
  const code = (sbi ?? "").trim().replace(/\./g, "");
  const title = clean(name), description = clean(summary), body = clean(report);
  const sector = sectors.find(([, , pattern]) => /^\d{3,5}$/.test(code) && pattern.test(code))
    ?? sectors.find(([, , , pattern]) => pattern.test(title))
    ?? sectors.find(([, , , pattern]) => pattern.test(description));
  const stars = sector?.[1] ?? 0;
  const detail = fleet(body);
  const signals = detail.vehicles.length ? detail : fleet(description);
  const { ownershipHint, saleHint, vehicles } = signals;
  // Keep negative updates for existing cases, but demote them below all leads.
  const score = ownershipHint === "none" || saleHint === "sold" ? 0
    : ownershipHint === "lease" ? 10
    : stars * 5 + (vehicles.length ? 35 : 0) + (ownershipHint === "owned" || ownershipHint === "mixed" ? 15 : 0)
      + (saleHint === "open" ? 25 : 0);
  return { sector: sector?.[0] ?? null, stars, ...signals, score, relevant: !!sector || vehicles.length > 0 };
}
