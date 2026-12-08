"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./dashboard.module.css";

type Created = {
  apiKey: string;
  name: string;
  expiresAt: string;
  tokenId: string | null;
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

export default function KeyPanel({ apiBase }: { apiBase: string }) {
  const router = useRouter();
  const [name, setName] = useState("web");
  const [created, setCreated] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState<"key" | "code" | null>(null);

  const snippet = created
    ? `import 'captcha-kit'
import { createHttpTransport } from 'captcha-kit/core'

const captcha = document.querySelector('captcha-kit')

captcha.transport = createHttpTransport({
  baseUrl: '${apiBase}',
  apiKey: '${created.apiKey}',
})

captcha.addEventListener('captcha-solved', (event) => {
  const { sessionId, result } = event.detail
  // result.success === true → فرم را بفرست
})`
    : "";

  async function copy(value: string, kind: "key" | "code") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setError("کپی‌کردن ممکن نشد؛ متن را دستی انتخاب کن.");
    }
  }

  async function createKey(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload = (await response.json().catch(() => ({}))) as Partial<Created> & { error?: string };
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok || !payload.apiKey) {
        setError(payload.error ?? "ساخت کلید ناموفق بود.");
        return;
      }
      setCreated({
        apiKey: payload.apiKey,
        name: payload.name ?? name,
        expiresAt: payload.expiresAt ?? "",
        tokenId: payload.tokenId ?? null,
      });
    } catch {
      setError("ارتباط با سرور سایت برقرار نشد.");
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  return (
    <div className={styles.grid}>
      <section className="card">
        <h2 className={styles.cardTitle}>ساخت کلید تازه</h2>
        <p className="muted">نام کلید برای خودت است تا بعداً بفهمی مربوط به کدام پروژه است.</p>
        <form onSubmit={createKey}>
          <label className="field">
            <span>نام کلید</span>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              required
            />
          </label>
          {error ? <div className="alert alert-error">{error}</div> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "در حال ساخت…" : "ساخت کلید"}
          </button>
        </form>
        <p className={styles.note}>
          هر کلید به‌طور پیش‌فرض یک سال اعتبار دارد و به ترافیک همین تنانت وصل است. کلید را در
          کد سمت سرور یا در حالت مستقیم داخل مرورگر بگذار — حالت دوم برای توسعه است.
        </p>
        <button className={`btn btn-sm ${styles.logout}`} type="button" onClick={logout}>
          خروج از حساب
        </button>
      </section>

      <section className="card">
        <h2 className={styles.cardTitle}>کلید و قطعه‌کد</h2>
        {!created ? (
          <p className="muted">بعد از ساخت کلید، اینجا با قطعه‌کد آماده ظاهر می‌شود.</p>
        ) : (
          <>
            <div className="alert alert-ok">
              کلید «{created.name}» ساخته شد. همین حالا کپی کن — دوباره نمایش داده نمی‌شود.
            </div>
            <div className={styles.keyRow}>
              <code className={styles.key} dir="ltr">
                {created.apiKey}
              </code>
              <button className="btn btn-sm" type="button" onClick={() => copy(created.apiKey, "key")}>
                {copied === "key" ? "کپی شد" : "کپی"}
              </button>
            </div>
            {created.expiresAt ? (
              <p className={styles.meta}>اعتبار تا {formatDate(created.expiresAt)}</p>
            ) : null}
            <div className={styles.codeHead}>
              <span>قطعه‌کد آماده (کلید داخلش هست)</span>
              <button className="btn btn-sm" type="button" onClick={() => copy(snippet, "code")}>
                {copied === "code" ? "کپی شد" : "کپی کد"}
              </button>
            </div>
            <pre className="code">{snippet}</pre>
          </>
        )}
      </section>
    </div>
  );
}
