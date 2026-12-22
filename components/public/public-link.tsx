"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

// The browser applies Permissions-Policy to the document, not a client-side navigation.
// Enter and leave the camera-enabled document with a full navigation.
export function PublicLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  const pathname = usePathname();
  if (href === "/auto-aanmelden" || pathname === "/auto-aanmelden") {
    return <a href={href} {...props} />;
  }
  return <Link href={href} {...props} />;
}
