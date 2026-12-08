"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "../auth.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "ورود ناموفق بود.");
        return;
      }
      router.replace("/dashboard");
    } catch {
      setError("ارتباط با سرور سایت برقرار نشد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link href="/" className={styles.brand}>
          <span className={styles.logo}>◆</span> CaptchaKit
        </Link>
        <div className={`card ${styles.card}`}>
          <h1>ورود به حساب</h1>
          <p className="muted">برای دیدن و ساخت کلید API وارد شو.</p>
          <form onSubmit={submit}>
            <label className="field">
              <span>ایمیل</span>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                dir="ltr"
                required
              />
            </label>
            <label className="field">
              <span>رمز عبور</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                dir="ltr"
                required
              />
            </label>
            {error ? <div className="alert alert-error">{error}</div> : null}
            <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending}>
              {pending ? "در حال ورود…" : "ورود"}
            </button>
          </form>
          <p className={styles.switch}>
            حساب نداری؟ <Link href="/register">ثبت‌نام کن</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
