import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false, noarchive: true },
};

export default function DealerLayout({ children }: { children: React.ReactNode }) {
  return <div className="portal-workspace">{children}</div>;
}
