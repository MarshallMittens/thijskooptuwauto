// Only inspect the title of an individual lot. Never return free text or plates.
const models: [string, string[]][] = [
  ["Mercedes-Benz", ["Sprinter", "Vito", "Viano", "Citan", "Actros", "Atego", "Arocs", "A-Klasse", "B-Klasse", "C-Klasse", "E-Klasse", "V-Klasse"]],
  ["Volkswagen", ["Transporter", "Crafter", "Caddy", "Amarok", "Multivan", "LT", "T4", "T5", "T6", "T7", "Golf", "Polo", "Passat", "Tiguan", "Up", "ID.3", "ID.4", "ID. Buzz"]],
  ["Ford", ["Transit Custom", "Transit Connect", "Transit Courier", "Transit", "Tourneo", "Ranger", "Focus", "Fiesta", "Mondeo", "Kuga"]],
  ["Renault", ["Master", "Trafic", "Kangoo", "Express", "Clio", "Mégane", "Scénic", "Captur", "Zoe"]],
  ["Dacia", ["Dokker", "Duster", "Sandero", "Logan", "Jogger", "Spring", "Lodgy"]],
  ["Opel", ["Movano", "Vivaro", "Combo", "Astra", "Corsa", "Insignia", "Mokka"]],
  ["Citroën", ["Jumper", "Jumpy", "Berlingo", "Nemo", "C1", "C3", "C4", "C5"]],
  ["Peugeot", ["Boxer", "Expert", "Partner", "Bipper", "107", "108", "206", "207", "208", "308", "508", "2008", "3008"]],
  ["Fiat", ["Ducato", "Scudo", "Doblò", "Fiorino", "Panda", "500"]],
  ["Nissan", ["Interstar", "Primastar", "Townstar", "Navara", "NV200", "NV250", "NV300", "NV400", "Qashqai", "Leaf"]],
  ["Toyota", ["Proace", "Hilux", "Hiace", "Yaris", "Aygo", "Corolla", "Prius", "RAV4", "Land Cruiser"]],
  ["Iveco", ["Daily", "Eurocargo", "Stralis", "S-Way"]],
  ["MAN", ["TGE", "TGX", "TGL", "TGM", "TGS"]],
  ["DAF", ["XF", "CF", "LF", "XG", "XD"]],
  ["Volvo", ["FH", "FM", "FL", "FE", "V40", "V50", "V60", "V70", "V90", "XC40", "XC60", "XC90"]],
  ["Škoda", ["Octavia", "Fabia", "Superb", "Enyaq"]],
  ["Audi", ["A1", "A3", "A4", "A5", "A6", "Q3", "Q5", "Q7", "e-tron"]],
  ["BMW", ["1 Serie", "3 Serie", "5 Serie", "X1", "X3", "X5", "i3"]],
  ["Tesla", ["Model 3", "Model S", "Model Y", "Model X"]],
  ["Kia", ["Picanto", "Rio", "Ceed", "Niro", "Sportage"]],
  ["Hyundai", ["i10", "i20", "i30", "Kona", "Tucson"]],
  ["Mitsubishi", ["L200", "Outlander", "Canter"]],
  ["Isuzu", ["D-Max", "N-Series"]],
  ["Maxus", ["Deliver 9", "eDeliver 3", "eDeliver 9"]],
];

function normalize(value: string) {
  return value.normalize("NFD").toLowerCase().replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

const modelNames = new Map<string, string>();
for (const [make, names] of models) {
  for (const name of names) {
    const label = make + " " + name;
    modelNames.set(normalize(label), label);
  }
}

const types: [RegExp, string][] = [
  [/\b(?:bestel ?bus(?:jes?|sen)?|bestel ?wagens?|bestel ?autos?|bedrijfs ?bus(?:jes?|sen)?)\b/, "Bestelwagen"],
  [/\b(?:bedrijfs ?(?:wagens?|autos?|voertuig(?:en)?)|bakwagens?|koelwagens?|servicewagens?)\b/, "Bedrijfswagen"],
  [/\b(?:personen ?(?:autos?|wagens?)|stationwagons?|hatchbacks?|sedans?|suvs?)\b/, "Personenauto"],
  [/\b(?:personen ?bus(?:jes?|sen)?|minibus(?:jes?|sen)?|touringcars?|autobus(?:sen)?)\b/, "Personenbus"],
  [/\b(?:vracht ?(?:wagens?|autos?)|opleggertrekkers?|scania [rpgsl] ?\d{3}|(?:daf (?:xf|cf|lf)|volvo (?:fh|fm|fl))\d+)\b/, "Vrachtwagen"],
  [/\bpick ?up(?: trucks?)?\b/, "Pick-up"],
];

// Exclude lots where the vehicle is a compatibility reference or a scale model.
const exclusions = [
  /\b(?:onderdelen|onderdeel|accessoires?|toebehoren|geschikt voor|passend op|t b v|tbv|onderdelenset|onderdelencatalogus|parts)\b/,
  /\b(?:\w*banden|\w*velgen|\w*wielen|wielset|wieldoppen|reservewiel|winterset|zomerset|bandenset|velgenset|band|velg)\b/,
  /\b(?:motorblok|versnellingsbak|koppeling|carrosseriedelen|katalysator|dynamo|distributieriem|\w*bumper|\w*spiegels?|\w*licht(?:en)?|\w*lamp(?:en)?|\w*portier(?:en)?|\w*deur(?:en)?|accus?|uitlaat|trekhaak|remmen|autostoel(?:en)?|matten|dakdragers?|imperiaal|\w*inrichting|laadvloer|grille|radiateur)\b/,
  /\b(?:schaal(?:model\w*)?|miniatuur\w*|speelgoed\w*|modelautos?|lego|playmobil|bruder|matchbox|hot wheels|die cast|rc|kinderauto|loopauto|1 (?:18|24|32|43|50|64|87))\b/,
  /\b(?:\w*gereedschap\w*|krik|autobrug|brugkrik|diagnose\w*|hefbrug|compressor|handleiding|brochure|sleutels?|werkplaats\w*|autohoes|lader|oprijplaten?)\b/,
  /\b(?:heftrucks?|pallettrucks?|reachtrucks?|pompwagens?|verreikers?|hoogwerkers?|graafmachines?|graafkraan|graafkranen|wielladers?|shovels?|minigravers?|tractor(?:en)?|aanhangers?|aanhangwagens?|trailers?|opleggers?|caravans?)\b/,
];

export function vehicleLotLabel(title: string): string | null {
  if (!title || title.length > 512) return null;
  const text = normalize(title)
    .replace(/\b(?:mercedes(?: benz)?|mb)\b/g, "mercedes benz")
    .replace(/\bvw\b/g, "volkswagen")
    .replace(/\be ?(sprinter|vito|transit|caddy|crafter|berlingo|expert|partner|jumper|jumpy|ducato|proace)\b/g, "$1");
  // An included accessory ("bus met dakdrager") is different from the lot itself.
  const subject = text.split(/\b(?:met|incl|inclusief|voorzien van)\b/, 1)[0].trim();
  if (!subject || exclusions.some(rule => rule.test(subject))) return null;
  if (/\b(?:truck met kraan|trekker met oplegger)\b/.test(text)) return "Vrachtwagen";

  // Match complete words, longest model first (e.g. Transit Custom before Transit).
  const words = subject.split(" ");
  for (let i = 0; i < words.length; i++) {
    for (let count = Math.min(4, words.length - i); count >= 2; count--) {
      const label = modelNames.get(words.slice(i, i + count).join(" "));
      if (label) return label;
    }
  }
  return types.find(([pattern]) => pattern.test(subject))?.[1] ?? null;
}
