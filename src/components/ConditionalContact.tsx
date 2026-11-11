/* ============================================================
   components/ConditionalContact.tsx
   ============================================================ */
"use client";

import { usePathname } from "next/navigation";
import Contact from "@/components/Contact";

// Routes where the footer/contact section should be hidden
const HIDE_ON_ROUTES = ["/"];

export default function ConditionalContact() {
  const pathname = usePathname();

  if (HIDE_ON_ROUTES.includes(pathname)) {
    return null;
  }

  return <Contact />;
}