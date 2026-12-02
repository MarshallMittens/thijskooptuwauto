import { redirect } from "next/navigation";

export const metadata = { robots: { index: false, follow: false } };

// Old bookmarks and emails lead to personal support, not to registration.
export default function SellerPortalPage() {
  redirect("/contact");
}
