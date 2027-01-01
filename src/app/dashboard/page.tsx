import { redirect } from "next/navigation";
import { getSessionUserFromCookies } from "@/lib/auth";
import UploadForm from "@/components/UploadForm";
import DetectionHistoryTable from "@/components/DetectionHistoryTable";
import styles from "@/styles/dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
const user = await getSessionUserFromCookies();

if (!user || !user.emailVerified) {
redirect("/");
}

return ( <main className={styles.wrapper}> <h1 className={styles.title}>Detection Dashboard</h1>

  <div className={styles.grid}>
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>New Detection</h2>
      <UploadForm />
    </section>

    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>History</h2>
      <DetectionHistoryTable />
    </section>
  </div>
</main>

);
}
