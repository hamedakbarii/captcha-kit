# captcha-kit

SDK فریم‌ورک‌مستقل برای CaptchaKit: یک کلاینت تایپ‌شده + وب‌کامپوننت `<captcha-kit>` (`text` / `math` / `image`).
بدون React/Vue/Angular، بدون وابستگی runtime، خروجی ESM + CJS + `d.ts`.

```html
<captcha-kit type="math" lang="fa"></captcha-kit>
```

## نصب و ساخت

```bash
npm install
npm run build     # dist/ : index, core, widget  (esm + cjs + d.ts)
npm run typecheck
```

## انتشار روی npm

```bash
npm login                    # یک‌بار
npm pack --dry-run           # دیدن فهرست فایل‌ها (فقط dist + README + package.json)
npm publish                    # prepublishOnly خودکار typecheck و build می‌کند
```

- نام `captcha-kit` در رجیستری آزاد است؛ اگر 403 گرفتید، در `package.json` نام را به یک scope مثل `@username/captcha-kit` تغییر دهید (`publishConfig.access` از قبل `public` است).
- تگ `latest` با `0.1.0` ست می‌شود. برای نسخه‌ی بعدی: `npm version patch|minor` سپس `npm publish`.
- خروجی تاربول ~80KB است (esm + cjs + d.ts + sourcemap)؛ بدون وابستگی runtime.

سه entry:

| مسیر | محتوا |
|---|---|
| `captcha-kit` | همه‌چیز + ثبت خودکار `<captcha-kit>` |
| `captcha-kit/core` | بدون DOM و بدون side effect (برای درخت‌تکانی) |
| `captcha-kit/widget` | فقط عنصر + ثبت آن |

## شروع سریع (توصیه‌شده: پروکسی سمت سرور)

کلید تنانت نباید در مرورگر باشد. یک مسیر روی بک‌اند خودت بساز که کلید را اضافه کند:

```js
// server: POST /ck/challenge  (Express، Hono، Next route و … یکسان است)
app.post('/ck/challenge', async (req, res) => {
  const upstream = await fetch(`${process.env.CAPTCHA_API}/api/captcha/math`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-CaptchaKit-Api-Key': process.env.CAPTCHA_API_KEY, // فقط سمت سرور
    },
    body: '{}', // بدون body، API پاسخ 411 می‌دهد
  })
  const envelope = await upstream.json()
  res.status(upstream.status).json(envelope.data) // فقط data به مرورگر می‌رود
})
```

```js
import 'captcha-kit'

const captcha = document.querySelector('captcha-kit')
captcha.fields = { sessionId: 'sessionId', prompt: 'question' }
captcha.transport = {
  create: () => fetch('/ck/challenge', { method: 'POST' }).then((r) => r.json()),
  verify: ({ sessionId, code, selectedOptionTokens }) =>
    fetch('/ck/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, code, selectedOptionTokens }),
    }).then((r) => r.json()), // باید { success: boolean, message?: string } برگرداند
}

captcha.addEventListener('captcha-solved', (event) => {
  submitForm(event.detail.sessionId) // توکن/نتیجه را به بک‌اند بفرست
})
```

## حالت مستقیم (فقط توسعه یا کلید محدود به دامنه)

```js
import { createHttpTransport } from 'captcha-kit/core'

captcha.transport = createHttpTransport({
  baseUrl: 'http://apicaptchakit.runasp.net',
  apiKey: import.meta.env.VITE_CAPTCHA_KEY, // هرچه در مرورگر است برای کاربر قابل خواندن است
})
```

- در صفحه‌ی `https:` با `baseUrl` غیر HTTPS، خطای `INSECURE_ENDPOINT` پیش از درخواست برگردانده می‌شود (مرورگر در غیر این صورت درخواست را بی‌صدا بلاک می‌کند).
- تصویر گزینه‌های نوع `image` با هدر کلید محافظت می‌شود و `<img>` نمی‌تواند هدر بفرستد؛ در حالت مستقیم از `loadImage` (fetch + object URL) استفاده می‌شود، در حالت پروکسی از `imageUrl`.

## گرفتن API key (رجیستر تنانت)

```http
# ۱) ثبت تنانت (رمز حداقل ۱۲ کاراکتر)
POST /api/tenant/auth/register
{ "companyName": "…", "personName": "…", "email": "…", "password": "…" }
# → data: { accessToken, tokenType: "Bearer", expiresAt, userType: "Tenant" }

# ۲) ساخت API key با همان JWT (expiresAt اجباری است و باید در آینده باشد)
POST /api/tenant/tokens
Authorization: Bearer <accessToken>
{ "name": "web", "expiresAt": "2027-01-06T00:00:00Z" }
# → data: { tokenId, name, apiKey: "ck_…", createdAt, expiresAt }
```

apiKey همان هدر X-CaptchaKit-Api-Key است و نباید به مرورگر برود.

## نگاشت قرارداد (fields)

DEFAULT_FIELDS با نام‌های واقعی API پر شده است (از پاسخ‌های واقعی سرویس نمونه):

| نوع | پاسخ data | نگاشت |
|---|---|---|
| text | `{ sessionId, image: "data:image/png;base64,…", expiresIn: 120 }` | sessionId + image (Widget تصویر را نشان می‌دهد) |
| math | `{ sessionId, question: "2 + 3 = ?", expiresIn: 120 }` | sessionId + prompt ← question |
| image | `{ sessionId, options: [...] }` | options / optionToken هنوز ست نشده (سرویس ۴۰۹ می‌دهد) |

expiresIn (ثانیه) خودکار به expiresAt مطلق تبدیل می‌شود. مسیرها می‌توانند تودرتو باشند (challenge.question) و برای دیپلوی دیگر قابل بازنویسی‌اند:

```js
captcha.fields = { prompt: 'challenge.question', options: 'data.items', optionToken: 'id' }
```

اگر فیلد لازم پیدا نشود، به‌جای کپچای خالی، رویداد captcha-error با کد CONTRACT_MISMATCH و فهرست فیلدهای گم‌شده می‌آید.

## API عنصر

| نوع | نام | توضیح |
|---|---|---|
| attribute | `type` | `text` \| `math` \| `image` (پیش‌فرض `text`) |
| attribute | `lang` | `fa` \| `en` (پیش‌فرض `en`) |
| attribute | `theme` | `light` \| `dark` \| `auto` |
| property | `transport` | `{ create, verify, imageUrl?, loadImage? }` |
| property | `fields` | نگاشت فیلدهای `data` |
| property | `strings` | بازنویسی متن‌ها |
| method | `reset()` | پاک‌کردن پاسخ و بازگشت به `idle` |
| method | `refresh()` | دریافت چالش جدید |
| event | `captcha-solved` | `{ sessionId, result }` |
| event | `captcha-error` | `{ code, message, status?, fields?, sessionId? }` |
| event | `captcha-refresh` | رزرو شده؛ refresh از طریق متد/دکمه انجام می‌شود |

همه‌ی رویدادها `bubbles` و `composed` هستند. یک چالش فقط یک‌بار `captcha-solved` می‌دهد و verify هم‌زمان دوم با `VERIFY_IN_FLIGHT` رد می‌شود (ضد submit تکراری).

کدهای خطا: `NETWORK`, `INSECURE_ENDPOINT`, `UNAUTHORIZED`, `RATE_LIMITED`, `SERVER`, `BAD_RESPONSE`, `CONTRACT_MISMATCH`, `VERIFY_FAILED`, `VERIFY_IN_FLIGHT`, `IMAGE_LOAD_FAILED`, `NOT_CONFIGURED`, `ABORTED`.

## تم

توکن‌ها را روی هر والدی بگذار؛ همه با fallback خوانده می‌شوند:

```css
.checkout {
  --ck-color-primary: #0ea5e9;
  --ck-color-surface: #ffffff;
  --ck-color-text: #0f172a;
  --ck-color-border: #cbd5e1;
  --ck-color-error: #dc2626;
  --ck-color-success: #16a34a;
  --ck-radius: 12px;
  --ck-gap: 10px;
  --ck-font: 'Vazirmatn', system-ui, sans-serif;
}
```

## i18n

```js
captcha.strings = { submit: 'بررسی', placeholder: 'کد را وارد کنید', refresh: 'تصویر تازه' }
```

کلیدهای موجود: `label`, `placeholder`, `submit`, `refresh`, `loading`, `solved`, `error`, `retry`, `selectImages`, `expired`.

## دسترس‌پذیری

`role="group"` + `aria-label`، ناحیه‌ی وضعیت با `aria-live="polite"`، `aria-invalid` روی پاسخ نامعتبر، گزینه‌های تصویر با `aria-pressed` و فوکوس‌پذیری، حفظ فوکوس بین رندرها، احترام به `prefers-reduced-motion`، عرض سیال تا ۱۰۰٪.

## فریم‌ورک‌ها

- **Vanilla:** `import 'captcha-kit'` و استفاده از تگ.
- **React:** `import 'captcha-kit'` یک‌بار در entry؛ سپس `<captcha-kit ref={...} />` و ست‌کردن `transport` در `useEffect`. تایپ‌ها: `declare global { namespace JSX { interface IntrinsicElements { 'captcha-kit': any } } }`.
- **Vue:** در `vite.config` تنظیم `isCustomElement: (tag) => tag === 'captcha-kit'`.
- **Angular:** `CUSTOM_ELEMENTS_SCHEMA` در ماژول/کامپوننت.

## امنیت

- اعتبارسنجی نهایی پاسخ کاربر باید در بک‌اند میزبان انجام شود؛ Widget فقط نتیجه را منتقل می‌کند.
- کلید API در مرورگر قرار نمی‌گیرد (حالت پیش‌فرض پروکسی).
- پاسخ کاربر فقط در حافظه‌ی عنصر می‌ماند و پس از verify پاک می‌شود؛ در `localStorage`/URL نوشته نمی‌شود.

## ساختار

```
src/core/      client (HTTP transport)، normalize (قرارداد)، fields، errors، types
src/element/   captcha-kit (Custom Element)، i18n، styles
src/entries/   core.ts (بدون side effect)، widget.ts (ثبت عنصر)
example/       نمونه‌ی مستقل با transport ساختگی
```

بعد از `npm run build` با یک سرور استاتیک باز کن:

```bash
npx serve .        # /example/  (ترنسپورت ساختگی)  و  /example/real.html  (API واقعی)
```

در `example/real.html` کلید `ck_…` را وارد می‌کنی و ویجت‌های `math` و `text` به API واقعی وصل می‌شوند (کلید فقط در `sessionStorage` همان تب می‌ماند).

## وضعیت و محدودیت‌های شناخته‌شده

- `text` و `math` با API واقعی انتها‌به‌انتها تست شده‌اند (چالش ← پاسخ ← verify ← رویداد `captcha-solved`).
- `image` تا وقتی تنانت هیچ دسته/تصویری در پنل ادمین ندارد `409` برمی‌گرداند؛ به همین دلیل `options`/`optionToken` هنوز در `DEFAULT_FIELDS` ست نشده و برای این نوع باید `fields` بدهی.
- سرویس نمونه فقط HTTP است (پورت ۴۴۳ در TLS handshake بسته می‌شود) → برای سایت HTTPS باید پروکسی یا دامنه‌ی TLS داشته باشی.
- `POST /api/captcha/math` بدون body پاسخ `411` می‌دهد؛ کلاینت همیشه بدنه‌ی JSON `{}` می‌فرستد.
- CORS سرویس `*` است، پس حالت مستقیم از مرورگر کار می‌کند؛ ولی کلید برای کاربر قابل خواندن می‌شود. در production پروکسی.
- مستند OpenAPI برای `ApiResponse.data` همچنان schema ندارد؛ اگر شکل پاسخ عوض شود، `CONTRACT_MISMATCH` خبر می‌دهد.
