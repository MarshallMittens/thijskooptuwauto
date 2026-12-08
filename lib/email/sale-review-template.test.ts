import { describe, expect, it } from "vitest";
import { buildSaleReviewEmail } from "./sale-review-template";

describe("neutral review request email", () => {
  it("uses the supplied direct review link in the button and text without incentives", () => {
    const link = "https://g.page/r/example/review";
    const message = buildSaleReviewEmail({ fullName: "Anne", reviewUrl: link }, "https://www.thijskooptuwauto.nl");
    expect(message.subject).toContain("deel uw ervaring");
    expect(message.text).toContain("Beste Anne,");
    expect(message.text).toContain(link);
    expect(message.html).toContain('href="' + link + '"');
    expect(message.html).toContain("eerlijke Google-review");
    expect(message.html).toContain("eenmalig verzoek");
    expect(message.text).not.toContain("5 sterren");
    expect(message.html).not.toContain("korting");
  });

  it("escapes customer names and uses a generic greeting for test delivery", () => {
    const link = "https://g.page/r/test/review";
    expect(buildSaleReviewEmail({ fullName: "", reviewUrl: link }, "https://www.thijskooptuwauto.nl").text)
      .toContain("Beste klant,");
    const html = buildSaleReviewEmail({ fullName: '<script>alert("x")</script>', reviewUrl: link }, "https://www.thijskooptuwauto.nl").html;
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });
});
