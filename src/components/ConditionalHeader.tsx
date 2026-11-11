/* ============================================================
   components/ConditionalHeader.tsx
   ============================================================ */
"use client";

import { usePathname } from "next/navigation";
import Header from "@/components/Header";

// Routes where the header should be hidden
const HIDE_ON_ROUTES = ["/"];

export default function ConditionalHeader() {
  const pathname = usePathname();

  if (HIDE_ON_ROUTES.includes(pathname)) {
    return null;
  }

  return <Header />;
}