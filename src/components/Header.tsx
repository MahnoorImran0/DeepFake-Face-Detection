"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeJson } from "@/lib/safeJson";
import styles from "@/styles/header.module.css";

interface SessionUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
}

export default function Header() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? safeJson(res) : null))
      .then((data) => setUser(data?.user ?? null))
      .catch(() => setUser(null));
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
  };

  return (
    <header className={styles.header}>
      <div className={styles.headerLeft}>
        <Image
          className={styles.logo}
          src="/assets/image1.jfif"
          alt="DeepFake Face Detection logo"
          width={50}
          height={50}
        />
        <p className={styles.headerText}>DeepFake Face Detection</p>
      </div>

      <nav className={styles.buttonGroup}>
        <Link href="/home" className={styles.navLink}>
          HOME
        </Link>
        <Link href="/dashboard" className={styles.navLink}>
          DASHBOARD
        </Link>
        <Link href="/about" className={styles.navLink}>
          ABOUT
        </Link>
        {user?.role === "admin" && (
          <Link href="/admin" className={styles.navLink}>
            ADMIN
          </Link>
        )}
        {user ? (
          <button type="button" className={styles.navLink} onClick={handleLogout}>
            LOGOUT
          </button>
        ) : (
          <Link href="/" className={styles.navLink}>
            LOGIN
          </Link>
        )}
      </nav>
    </header>
  );
}
