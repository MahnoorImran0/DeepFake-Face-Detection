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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? safeJson(res) : null))
      .then((data) => setUser(data?.user ?? null))
      .catch(() => setUser(null));
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMenuOpen(false);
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
          unoptimized
        />
        <p className={styles.headerText}>DeepFake Face Detection</p>
      </div>

      <button
        type="button"
        className={styles.menuBtn}
        onClick={() => setMenuOpen((o) => !o)}
        aria-label="Toggle navigation menu"
        aria-expanded={menuOpen}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {menuOpen ? (
            <>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </>
          ) : (
            <>
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </>
          )}
        </svg>
      </button>

      <nav className={`${styles.buttonGroup} ${menuOpen ? styles.buttonGroupOpen : ""}`}>
        <Link href="/home" className={styles.navLink} onClick={() => setMenuOpen(false)}>
          HOME
        </Link>
        <Link href="/dashboard" className={styles.navLink} onClick={() => setMenuOpen(false)}>
          DASHBOARD
        </Link>
        <Link href="/about" className={styles.navLink} onClick={() => setMenuOpen(false)}>
          ABOUT
        </Link>
        {user?.role === "admin" && (
          <Link href="/admin" className={styles.navLink} onClick={() => setMenuOpen(false)}>
            ADMIN
          </Link>
        )}
        {user ? (
          <button type="button" className={styles.navLink} onClick={handleLogout}>
            LOGOUT
          </button>
        ) : (
          <Link href="/" className={styles.navLink} onClick={() => setMenuOpen(false)}>
            LOGIN
          </Link>
        )}
      </nav>
    </header>
  );
}
