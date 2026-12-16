import type { Metadata } from "next";
import { getAccessContext } from "@/lib/auth/dal";
import { DealerActivityHeartbeat } from "@/components/dealer/activity-heartbeat";

export const metadata: Metadata = {
  robots: { index: false, follow: false, noarchive: true },
};

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  const context=await getAccessContext();
  const track=Boolean(context && (!context.isStaff || context.canUseDealerPortal));
  return <div className="portal-workspace">{track && <DealerActivityHeartbeat />}{children}</div>;
}
