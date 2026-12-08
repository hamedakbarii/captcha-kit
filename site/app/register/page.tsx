"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "../auth.module.css";

export default function RegisterPage() {
  const router = useRouter();
  const [personName, setPersonName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 12) {
      setError("رمز عبور باید حداقل ۱۲ کاراکتر باشد.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ personName, companyName, email, password }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "ثبت‌نام ناموفق بود.");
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
          <h1>ساخت حساب</h1>
          <p className="muted">بعد از ثبت‌نام، بلافاصله می‌توانی کلید API بسازی.</p>
          <form onSubmit={submit}>
            <label className="field">
              <span>نام و نام خانوادگی</span>
              <input
                className="input"
                value={personName}
                onChange={(event) => setPersonName(event.target.value)}
                autoComplete="name"
                required
              />
            </label>
            <label className="field">
              <span>نام شرکت (اختیاری)</span>
              <input
                className="input"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                autoComplete="organization"
              />
            </label>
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
              <span>رمز عبور (حداقل ۱۲ کاراکتر)</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                dir="ltr"
                minLength={12}
                required
              />
            </label>
            {error ? <div className="alert alert-error">{error}</div> : null}
            <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending}>
              {pending ? "در حال ساخت حساب…" : "ثبت‌نام"}
            </button>
          </form>
          <p className={styles.switch}>
            قبلاً ثبت‌نام کرده‌ای؟ <Link href="/login">وارد شو</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
