import {describe,it,expect} from "vitest";
import {shouldReportDealerActivity,DEALER_ACTIVITY_IDLE_MS} from "./activity";
describe("zichtbare dealeractiviteit",()=>{
 it("registreert zichtbare recente interactie",()=>expect(shouldReportDealerActivity(true,100,150)).toBe(true));
 it("negeert verborgen tabbladen",()=>expect(shouldReportDealerActivity(false,100,150)).toBe(false));
 it("stopt na vijf minuten zonder interactie",()=>expect(shouldReportDealerActivity(true,100,100+DEALER_ACTIVITY_IDLE_MS)).toBe(false));
 it("weigert een ongeldige toekomstige interactietijd",()=>expect(shouldReportDealerActivity(true,200,100)).toBe(false));
});