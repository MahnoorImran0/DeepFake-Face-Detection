// frontend/app/admin/page.tsx
import { getSessionUserFromCookies } from "@/lib/auth";
import { redirect } from "next/navigation";
import AdminDashboard from "@/components/AdminDashboard";

export default async function AdminPage() {
  const user = await getSessionUserFromCookies();
  if (!user || user.role !== "admin") {
    redirect("/home");
  }

  return <AdminDashboard />;
}