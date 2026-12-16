import {beforeEach,afterEach,describe,it,expect,vi}from"vitest";
const mocks=vi.hoisted(()=>({rpc:vi.fn(),cleanup:undefined as undefined|(()=>void)}));
vi.mock("react",()=>({useEffect:(callback:()=>()=>void)=>{mocks.cleanup=callback();}}));
vi.mock("@/lib/supabase/browser",()=>({createClient:()=>({rpc:mocks.rpc})}));
import{DealerActivityHeartbeat}from"./activity-heartbeat";
describe("dealer heartbeat",()=>{
 let doc:EventTarget&{visibilityState:string},win:EventTarget;
 beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(0);mocks.rpc.mockReset().mockResolvedValue({error:null});doc=Object.assign(new EventTarget(),{visibilityState:"visible"});win=new EventTarget();vi.stubGlobal("document",doc);vi.stubGlobal("window",win);});
 afterEach(()=>{mocks.cleanup?.();vi.useRealTimers();vi.unstubAllGlobals();});
 it("registreert direct en schrijft bij veel interactie maximaal eens per 30 seconden",async()=>{DealerActivityHeartbeat();await vi.advanceTimersByTimeAsync(0);expect(mocks.rpc).toHaveBeenCalledWith("record_dealer_activity");for(let i=0;i<10;i++)win.dispatchEvent(new Event("pointerdown"));expect(mocks.rpc).toHaveBeenCalledTimes(1);await vi.advanceTimersByTimeAsync(30000);expect(mocks.rpc).toHaveBeenCalledTimes(2);});
 it("registreert niets bij een verborgen tabblad en hervat bij terugkeer",async()=>{doc.visibilityState="hidden";DealerActivityHeartbeat();await vi.advanceTimersByTimeAsync(60000);expect(mocks.rpc).not.toHaveBeenCalled();doc.visibilityState="visible";doc.dispatchEvent(new Event("visibilitychange"));await vi.advanceTimersByTimeAsync(0);expect(mocks.rpc).toHaveBeenCalledTimes(1);});
 it("stopt bij inactiviteit en hervat bij nieuwe interactie",async()=>{DealerActivityHeartbeat();await vi.advanceTimersByTimeAsync(300000);const n=mocks.rpc.mock.calls.length;await vi.advanceTimersByTimeAsync(120000);expect(mocks.rpc).toHaveBeenCalledTimes(n);win.dispatchEvent(new Event("keydown"));await vi.advanceTimersByTimeAsync(0);expect(mocks.rpc).toHaveBeenCalledTimes(n+1);});
 it("verwijdert timers en listeners bij verlaten portaal",async()=>{DealerActivityHeartbeat();await vi.advanceTimersByTimeAsync(0);mocks.cleanup?.();await vi.advanceTimersByTimeAsync(60000);win.dispatchEvent(new Event("pointerdown"));expect(mocks.rpc).toHaveBeenCalledTimes(1);});
});