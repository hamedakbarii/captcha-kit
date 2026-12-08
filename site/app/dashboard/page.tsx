import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { API_BASE } from "@/lib/api";
import { EMAIL_COOKIE, TOKEN_COOKIE } from "@/lib/session";
import KeyPanel from "./key-panel";
import styles from "./dashboard.module.css";

export default async function DashboardPage() {
  const store = await cookies();
  const token = store.get(TOKEN_COOKIE)?.value;
  if (!token) redirect("/login");

  const email = store.get(EMAIL_COOKIE)?.value ?? "";

  return (
    <main className={styles.page}>
      <div className="container">
        <header className={styles.header}>
          <Link href="/" className={styles.brand}>
            <span className={styles.logo}>◆</span> CaptchaKit
          </Link>
          <div className={styles.account}>
            <span className="muted" dir="ltr">
              {email}
            </span>
            <Link href="/" className="btn btn-sm">
              صفحه‌ی اصلی
            </Link>
          </div>
        </header>

        <h1 className={styles.title}>کلید API</h1>
        <p className={styles.lead}>
          یک کلید بساز و کپی کن. کلید <strong>فقط یک‌بار</strong> نمایش داده می‌شود؛ اگر گم شد
          کلید تازه بساز.
        </p>

        <KeyPanel apiBase={API_BASE} />
      </div>
    </main>
  );
}
