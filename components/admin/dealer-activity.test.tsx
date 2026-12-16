import {describe,it,expect}from"vitest";
import {renderToStaticMarkup}from"react-dom/server";
import {DealerActivityProvider,DealerActivityCell}from"./dealer-activity";
const id="10000000-0000-4000-8000-000000000001";
describe("beheerweergave dealeractiviteit",()=>{
 it("toont online en datum zonder accountidentiteiten",()=>{const html=renderToStaticMarkup(<DealerActivityProvider initial={[{company_id:id,last_seen_at:"2026-12-16T12:30:00Z",is_online:true}]} unavailable={false}><DealerActivityCell companyId={id}/></DealerActivityProvider>);expect(html).toContain("Online");expect(html).toContain('dateTime="2026-12-16T12:30:00Z"');});
 it("meldt ontbrekende historie eerlijk",()=>{const html=renderToStaticMarkup(<DealerActivityProvider initial={[]} unavailable={false}><DealerActivityCell companyId={id}/></DealerActivityProvider>);expect(html).toContain("Nog geen activiteit gemeten");expect(html).toContain("Offline");});
 it("verwisselt een fout niet met offline",()=>{const html=renderToStaticMarkup(<DealerActivityProvider initial={[]} unavailable={true}><DealerActivityCell companyId={id}/></DealerActivityProvider>);expect(html).toContain("Status onbekend");expect(html).not.toContain("Offline");});
});