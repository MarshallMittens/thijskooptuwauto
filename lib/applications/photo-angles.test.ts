import { describe, expect, it } from "vitest";
import { anglePrefix, DAMAGE, galleryPhoto, nextCameraAngle, photoAngle } from "./photo-angles";

describe("guided photo slots", () => {
  const shot = (index: number) => ({ name: anglePrefix(index) + "auto.jpg" });

  it("finds the first gap and ignores extra photos", () => {
    expect(nextCameraAngle([])).toBe(0);
    expect(nextCameraAngle([shot(0), shot(2), shot(0), shot(DAMAGE), { name: "extra.jpg" }])).toBe(1);
    expect(nextCameraAngle([shot(2), shot(1), shot(0), shot(4)])).toBe(3);
  });

  it("leaves damage optional and repeatable after all five angles", () => {
    const standard = [0, 1, 2, 3, 4].map(shot);
    expect(nextCameraAngle(standard)).toBe(DAMAGE);
    expect(nextCameraAngle([...standard, shot(DAMAGE), shot(DAMAGE)])).toBe(DAMAGE);
  });

  it("prevents a gallery filename from filling or replacing a camera slot", () => {
    const file = new File(["photo"], "hoek-1-front-left.jpg", { type: "image/jpeg", lastModified: 1 });
    const extra = galleryPhoto(file);
    expect(photoAngle(extra)).toBe(-1);
    expect(galleryPhoto(extra)).toBe(extra);
    expect([extra.size, extra.type, extra.lastModified]).toEqual([5, "image/jpeg", 1]);
    expect(photoAngle({ name: "hoek-10-dummy.jpg" })).toBe(-1);
  });
});
