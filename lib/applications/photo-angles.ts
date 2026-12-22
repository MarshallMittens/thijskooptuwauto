export const photoAngles = [
  { title: "Schuin linksvoor", name: "Schuin van voren (linksvoor)", hint: "Hele auto en leesbaar kenteken", image: "front-left" },
  { title: "Schuin rechtsachter", name: "Schuin van achteren (rechtsachter)", hint: "Hele auto en leesbaar kenteken", image: "rear-right" },
  { title: "Interieur", name: "Interieur door open deur", hint: "Stoelen en binnenkant duidelijk zichtbaar", image: "interior" },
  { title: "Dashboard", name: "Dashboard", hint: "Overzicht van stuur en dashboard", image: "dashboard" },
  { title: "Kilometerstand", name: "Kilometerstand en tellers", hint: "Maak de kilometerstand goed leesbaar. Zorg dat de motor draait.", image: "instruments" },
  { title: "Schade van dichtbij", name: "Schade van dichtbij", hint: "Optioneel · voeg ook extra schadefoto’s toe", image: "damage-close-up" },
] as const;

export const DAMAGE = photoAngles.length - 1;
export const anglePrefix = (index: number) => `hoek-${index + 1}-`;

export function photoAngle(photo: Pick<File, "name">) {
  return photoAngles.findIndex((_, index) => photo.name.startsWith(anglePrefix(index)));
}

export function nextCameraAngle(photos: Pick<File, "name">[]) {
  const taken = new Set(photos.map(photoAngle));
  for (let index = 0; index < DAMAGE; index++) {
    if (!taken.has(index)) return index;
  }
  return DAMAGE;
}

// Gallery filenames must not accidentally occupy a guided camera slot.
export function galleryPhoto(file: File) {
  return photoAngle(file) === -1
    ? file
    : new File([file], "extra-" + file.name, { type: file.type, lastModified: file.lastModified });
}
