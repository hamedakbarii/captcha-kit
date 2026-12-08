import Link from "next/link";
import styles from "./page.module.css";

const clientSnippet = `import 'captcha-kit'
import { createHttpTransport } from 'captcha-kit/core'

const captcha = document.querySelector('captcha-kit')

captcha.transport = createHttpTransport({
  baseUrl: 'https://captcha.example.com',
  apiKey: 'ck_...',           // از پنل همین سایت
})

captcha.addEventListener('captcha-solved', (event) => {
  // event.detail = { sessionId, result: { success } }
})`;

const serverSnippet = `// server: POST /ck/challenge  (کلید فقط سمت سرور می‌ماند)
const upstream = await fetch(\`\${process.env.CAPTCHA_API_URL}/api/captcha/math\`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'X-CaptchaKit-Api-Key': process.env.CAPTCHA_API_KEY,
  },
  body: '{}',
})

const envelope = await upstream.json()
return envelope.data // فقط data به مرورگر می‌رود`;

const features = [
  {
    icon: "◈",
    title: "سه نوع چالش",
    text: "متن، حساب ریاضی و انتخاب تصویر؛ همه از یک قرارداد داده.",
  },
  {
    icon: "◉",
    title: "Web Component",
    text: "تگ <captcha-kit> بدون React؛ با React، Vue و Angular هم کار می‌کند.",
  },
  {
    icon: "∅",
    title: "صفر وابستگی",
    text: "خروجی ESM و CJS با تایپ‌های کامل و حجم تاربال زیر ۱۰۰ کیلوبایت.",
  },
  {
    icon: "⟲",
    title: "چرخه‌ی کامل",
    text: "ساخت چالش، verify، انقضا، تازه‌سازی و جلوگیری از ارسال تکراری.",
  },
  {
    icon: "⌘",
    title: "پروکسی سمت سرور",
    text: "کلید تنانت در مرورگر لو نمی‌رود؛ مسیر امن برای production آماده است.",
  },
  {
    icon: "✦",
    title: "فارسی و دسترس‌پذیر",
    text: "RTL، دو زبان، aria-live و فوکوس مدیریت‌شده برای صفحه‌خوان.",
  },
];

export default function Home() {
  return (
    <main>
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Link href="/" className={styles.brand}>
            <span className={styles.logo}>◆</span>
            CaptchaKit
          </Link>
          <nav className={styles.nav}>
            <a href="#features">امکانات</a>
            <a href="#start">شروع سریع</a>
            <a href="#key">دریافت کلید</a>
          </nav>
          <div className={styles.headerActions}>
            <Link href="/login" className="btn btn-sm">
              ورود
            </Link>
            <Link href="/register" className="btn btn-primary btn-sm">
              دریافت کلید
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          <div>
            <span className="badge">نسخه‌ی ۰٫۱٫۰ — SDK + Web Component</span>
            <h1 className={styles.heroTitle}>
              کپچای سبک، بدون <em>وابستگی</em> و بدون قفل فریم‌ورک
            </h1>
            <p className={styles.heroLead}>
              یک تگ HTML اضافه کن، چالش بگیر و پاسخ را سمت سرور خودت تأیید کن. کلید API را از
              همین‌جا بساز و در کامپوننت بگذار — بقیه‌اش با کتابخانه است.
            </p>
            <div className={styles.heroActions}>
              <Link href="/register" className="btn btn-primary">
                ساخت کلید API رایگان
              </Link>
              <a href="#start" className="btn">
                شروع سریع
              </a>
            </div>
            <div className={styles.chips}>
              <span className={styles.chip}>TypeScript</span>
              <span className={styles.chip}>ESM + CJS</span>
              <span className={styles.chip}>Custom Element</span>
              <span className={styles.chip}>i18n (fa/en)</span>
              <span className={styles.chip}>بدون React لازم</span>
            </div>
          </div>

          <div className={styles.heroCard}>
            <div className={styles.heroCardLabel}>در سه خط به صفحه اضافه می‌شود</div>
            <pre className="code">{`<captcha-kit type="math" lang="fa"></captcha-kit>

<script type="module">
  import 'captcha-kit'
</script>`}</pre>
          </div>
        </div>
      </section>

      <section id="features" className={styles.section}>
        <div className="container">
          <div className={styles.sectionHead}>
            <h2>هرچه برای گارد کردن یک فرم لازم داری</h2>
            <p>کوچک، تایپ‌شده و بدون شرط‌های پنهان — روی هر استکی می‌نشیند.</p>
          </div>
          <div className={styles.grid3}>
            {features.map((feature) => (
              <article key={feature.title} className={`card ${styles.feature}`}>
                <div className={styles.featureIcon}>{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="start" className={styles.section}>
        <div className="container">
          <div className={styles.sectionHead}>
            <h2>شروع سریع</h2>
            <p>نصب، سپس دو حالت: مستقیم با کلید، یا پروکسی امن سمت سرور.</p>
          </div>
          <div className={styles.twoCol}>
            <div>
              <div className={styles.codeHead}>
                <span>حالت مستقیم (توسعه)</span>
                <code>npm install captcha-kit</code>
              </div>
              <pre className="code">{clientSnippet}</pre>
            </div>
            <div>
              <div className={styles.codeHead}>
                <span>حالت پروکسی (توصیه‌شده)</span>
                <code>server route</code>
              </div>
              <pre className="code">{serverSnippet}</pre>
            </div>
          </div>
        </div>
      </section>

      <section id="key" className={styles.section}>
        <div className="container">
          <div className={styles.sectionHead}>
            <h2>کلید API در سه قدم</h2>
            <p>ثبت‌نام می‌کنی، کلید می‌سازی، در کد می‌گذاری. همین.</p>
          </div>
          <div className={styles.steps}>
            <div className={styles.step}>
              <span className={styles.stepNumber}>۱</span>
              <h3>حساب بساز</h3>
              <p>با ایمیل، نام و رمز حداقل ۱۲ کاراکتری ثبت‌نام کن؛ ورود خودکار انجام می‌شود.</p>
            </div>
            <div className={styles.step}>
              <span className={styles.stepNumber}>۲</span>
              <h3>کلید بساز</h3>
              <p>در پنل، یک نام برای کلید بگذار و آن را کپی کن؛ کلید فقط یک‌بار نمایش داده می‌شود.</p>
            </div>
            <div className={styles.step}>
              <span className={styles.stepNumber}>۳</span>
              <h3>در کد بگذار</h3>
              <p>قطعه‌کد آماده با کلید خودت را کپی کن و transport را به ویجت بده.</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <div className={styles.cta}>
          <h2>کلیدت را همین حالا بگیر</h2>
          <p>ثبت‌نام کمتر از یک دقیقه؛ بدون کارت بانکی، بدون تنظیمات.</p>
          <Link href="/register" className="btn btn-primary">
            شروع کن
          </Link>
        </div>
      </div>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <span>CaptchaKit — کپچای سبک برای وب</span>
          <span>
            <Link href="/login">ورود</Link> · <Link href="/register">ثبت‌نام</Link>
          </span>
        </div>
      </footer>
    </main>
  );
}
