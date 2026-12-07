# Captcha Kit — طرح معماری و اجرا

> وضعیت: فاز ۰ (تحلیل) — هیچ کدی از پکیج نوشته نشده است.
> مبنا: `swagger.json` (OAS 3.0.4، `CaptchaKit.SampleApi` v1.0) + پروب‌های زنده روی `http://apicaptchakit.runasp.net`.

## ۱. تصمیم‌های بسته‌شده

| # | تصمیم | نتیجه در معماری |
|---|---|---|
| D1 | قرارداد `data` **مشروط** است (تا رسیدن یک نمونه‌ی واقعی) | یک لایه‌ی نرمال‌سازی مرکزی + خطای صریح `CONTRACT_MISMATCH`؛ هیچ فیلدی حدس زده نمی‌شود |
| D2 | کلید API **سمت سرور** (پروکسی/BFF) | حالت پیش‌فرض پکیج از یک `transport` قابل‌تزریق استفاده می‌کند؛ مرورگر هیچ کلیدی نمی‌بیند |
| D3 | پکیج framework-agnostic | TypeScript + Fetch + Custom Element؛ بدون React/Vue/Angular، صفر وابستگی runtime |
| D4 | MVP بدون Shadow DOM | پیشوند کلاس `ck-`، استایل با CSS Variables، سازگاری با Tailwind/سایت میزبان |

## ۲. واقعیت‌های قطعی API

| مورد | مقدار |
|---|---|
| Base URL | `http://apicaptchakit.runasp.net` (فقط HTTP؛ پورت ۴۴۳ در handshake ریست می‌شود) |
| احراز هویت ایجاد چالش | هدر `X-CaptchaKit-Api-Key` |
| Envelope | `{ message: string \| null, errors: string[] \| null, statusCode: number, data: unknown }` |
| خطای بدون کلید | `401` + `{"message":null,"errors":["A valid, active tenant API key is required."],"statusCode":401,"data":null}` |
| CORS | `Access-Control-Allow-Origin: *`، preflight مجاز به `x-captchakit-api-key, content-type` |
| Verify متن/Math | `POST /api/captcha/verify` با `{sessionId, code}` → **بدون** کلید؛ شکست = `200` با `data:{success:false, message}` (نه خطای HTTP) |
| Verify تصویر | `POST /api/captcha/image-challenge/verify` با `{sessionId, selectedOptionTokens: string[]}` → **با** کلید |
| تصویر گزینه | `GET /api/captcha/image-challenge/{sessionId}/images/{optionToken}` → باینری، نیازمند کلید |
| Refresh/Expiry | endpoint اختصاصی ندارد → refresh = ساخت چالش جدید |
| `data` ایجاد چالش | در spec بدون schema (`{}`) و بدنه‌ی درخواست مستند نشده |

مسیرهای مدیریتی (`/api/auth/*`, `/api/tenant/*`, `/api/admin/*`) خارج از دامنه‌ی این پکیج هستند.

## ۳. مدل داده (قرارداد مشروط)

```ts
export type CaptchaKind = "text" | "math" | "image";

export interface ChallengeBase {
  readonly sessionId: string;
  readonly kind: CaptchaKind;
  /** فقط اگر API فیلد انقضا بدهد؛ در غیر این صورت undefined */
  readonly expiresAt?: string;
  /** payload خام، برای دیباگ و برای پیاده‌سازی‌های سفارشی */
  readonly raw: unknown;
}

export interface TextChallenge extends ChallengeBase {
  readonly kind: "text";
  /** متن یا تصویر چالش؛ هرکدام که API بدهد */
  readonly prompt?: string;
  readonly imageDataUrl?: string;
}

export interface MathChallenge extends ChallengeBase {
  readonly kind: "math";
  readonly question?: string;
}

export interface ImageOption {
  readonly token: string;
  readonly imageUrl: string;
}

export interface ImageChallenge extends ChallengeBase {
  readonly kind: "image";
  readonly prompt?: string;
  readonly options: readonly ImageOption[];
  /** انتخاب چندگانه؟ نام فیلد در API مستند نیست → پیش‌فرض تکی */
  readonly multiple?: boolean;
}
```

### ۳.۱ نگاشت فیلدها در یک نقطه

```ts
// src/core/fields.ts — تنها جایی که نام فیلدهای data نوشته می‌شود
export interface FieldMap {
  sessionId: string;
  prompt: string;
  image: string;
  options: string;
  optionToken: string;
  expiresAt: string;
}

// TODO(contract): بعد از اولین نمونه‌ی واقعی پر می‌شود. عمداً خالی است.
export const DEFAULT_FIELDS: Partial<FieldMap> = {};
```

- مصرف‌کننده می‌تواند در `configure({ fields })` نگاشت خودش را بدهد؛ بنابراین بدون انتشار نسخه‌ی جدید هم قابل تطبیق است.
- `readChallenge()` اگر فیلد لازم را پیدا نکند، `CONTRACT_MISMATCH` با نام فیلدهای گمشده برمی‌گرداند و Widget به‌جای نمایش خالی، `captcha-error` می‌دهد. شکستِ loud، نه رندر خاموش.
- پاسخ verify از نوع زیر است (این بخش **تأییدشده** است):

```ts
export interface VerifyResult { success: boolean; message?: string }
```

## ۴. لایه‌ی انتقال (پروکسی‌محور)

```ts
export interface CreateInput { kind: CaptchaKind }

export interface VerifyInput {
  sessionId: string;
  /** برای text/math */
  code?: string;
  /** برای image */
  selectedOptionTokens?: string[];
}

export interface CaptchaTransport {
  create(input: CreateInput, signal?: AbortSignal): Promise<unknown>; // data خام
  verify(input: VerifyInput, signal?: AbortSignal): Promise<VerifyResult>;
  /** آدرس تصویر گزینه؛ در حالت پروکسی معمولاً از BFF */
  imageUrl?(sessionId: string, optionToken: string): string;
}
```

- **حالت پیش‌فرض (توصیه‌شده):** `transport` تزریق‌شده از برنامه‌ی میزبان؛ مثلاً `POST /api/captcha/challenge` روی بک‌اند خودش که کلید را نگه می‌دارد. پکیج هیچ فرضی درباره‌ی مسیر یا شکل پاسخ BFF نمی‌کند.
- **حالت مستقیم (فقط توسعه):** `createHttpTransport({ baseUrl, apiKey })` با هدر `X-CaptchaKit-Api-Key`؛ در مستندات «فقط localhost یا کلید محدود به دامنه» علامت‌گذاری می‌شود.
- **mixed content:** اگر صفحه `https:` باشد و `baseUrl` با `http:` شروع شود، قبل از درخواست خطای `INSECURE_ENDPOINT` با پیام روشن برمی‌گردد (نه شکست خاموش مرورگر).
- هر درخواست `AbortController` دارد؛ `reset()` و `disconnectedCallback()` درخواست در جریان را لغو می‌کنند.
- خطاها به کدهای ثابت نگاشت می‌شوند: `NETWORK`, `INSECURE_ENDPOINT`, `UNAUTHORIZED` (401)، `RATE_LIMITED` (429، در صورت مشاهده)، `SERVER` (5xx)، `CONTRACT_MISMATCH`, `VERIFY_FAILED`, `ABORTED`.

## ۵. سطح API عنصر

```html
<captcha-kit type="math" lang="fa" theme="light"></captcha-kit>
```

| نوع | نام | توضیح |
|---|---|---|
| attribute | `type` | `text` \| `math` \| `image` (پیش‌فرض `text`) |
| attribute | `lang` | `fa` \| `en` (بسته‌های i18n داخلی) |
| attribute | `theme` | `light` \| `dark` \| `auto` |
| property | `transport` | پیاده‌سازی `CaptchaTransport` (فقط JS) |
| property | `fields` | بازنویسی `FieldMap` |
| property | `strings` | بازنویسی متن‌ها |
| event | `captcha-solved` | `detail: { sessionId, result: VerifyResult }` |
| event | `captcha-error` | `detail: { code, message, cause? }` |
| event | `captcha-refresh` | `detail: { sessionId }` چالش قبلی |
| method | `reset()` | پاک‌کردن پاسخ، بازگشت به `idle` |
| method | `refresh()` | ساخت چالش جدید |

همه‌ی رویدادها `bubbles: true, composed: true`. `captcha-solved` هرگز دوبار برای یک چالش dispatch نمی‌شود (قفل روی `sessionId`) و درخواست verify هم‌زمان دوم رد می‌شود (`VERIFY_IN_FLIGHT`) تا submit تکراری ساخته نشود.

## ۶. وضعیت‌ها، تم، دسترس‌پذیری

- ماشین حالت: `idle → loading → ready → verifying → solved | error | expired`.
- `expired`: فقط اگر API زمان انقضا بدهد؛ وگرنه پس از شکست verify با پیام منقضی، یا با `reset()` دستی.
- تم: `--ck-color-primary`, `--ck-color-surface`, `--ck-color-border`, `--ck-color-text`, `--ck-color-error`, `--ck-radius`, `--ck-gap`, `--ck-font`. `prefers-color-scheme` برای `theme=auto`.
- a11y: `role="group"` + `aria-label`، `aria-live="polite"` برای وضعیت، `aria-invalid` روی ورودی نامعتبر، گزینه‌های تصویر به‌صورت `role="radio"`/`checkbox` با پیمایش کلید جهت‌دار، فوکوس روی ورودی پس از `refresh()`، `prefers-reduced-motion`.
- حداکثر عرض ۱۰۰٪، بدون اندازه‌ی ثابت پیکسلی، تصویرها با `aspect-ratio` و `object-fit: contain`.
- پاسخ کاربر فقط در حافظه‌ی عنصر می‌ماند؛ در attribute، localStorage یا URL نوشته نمی‌شود و بعد از verify پاک می‌شود.

## ۷. ساختار پکیج و بیلد

```
src/
  index.ts            # exportها + تعریف عنصر (با گارد مرورگر)
  core/
    client.ts         # createHttpTransport
    fields.ts         # FieldMap + DEFAULT_FIELDS
    normalize.ts      # readChallenge
    errors.ts         # CaptchaError + کدها
    types.ts
  element/
    captcha-kit.ts    # HTMLElement
    i18n.ts
    styles.ts         # رشته‌ی CSS با --ck-*
  entries/
    core.ts           # بدون side effect (برای درخت‌تکانی)
    widget.ts         # defineElement()
```

- `tsup` با دو entry و `dts: true`؛ `sideEffects: ["**/widget.*", "**/index.*"]` تا `core` واقعاً tree-shakable بماند.
- خروجی ESM (+ CJS برای سازگاری قدیمی)، `types` برای هر دو مسیر.
- تعریف عنصر: `if (typeof window !== "undefined" && !customElements.get("captcha-kit")) customElements.define(...)` → SSR-safe و idempotent.
- صفر وابستگی runtime؛ فقط `devDependencies` (typescript، tsup، vitest، happy-dom).

## ۸. فازهای اجرا و معیار پذیرش

| فاز | کار | معیار پذیرش |
|---|---|---|
| ۱ | اسکلت پکیج + `types.ts` + `errors.ts` | `tsc --noEmit` و `tsup` بدون خطا؛ خروجی `.d.ts` |
| ۲ | `normalize.ts` + `fields.ts` + تست‌های fixture-محور | با fixture واقعی هر سه نوع، چالش درست ساخته شود؛ با fixture ناقص، `CONTRACT_MISMATCH` |
| ۳ | `createHttpTransport` + حالت پروکسی | 401 → `UNAUTHORIZED`، abort → `ABORTED`، https/http → `INSECURE_ENDPOINT` |
| ۴ | عنصر: ماشین حالت، رویدادها، متدها، i18n، تم | سه نوع کپچا رندر و حل شوند؛ verify تکراری مسدود شود |
| ۵ | a11y + مستندات مصرف‌کننده (Vanilla/React/Vue/Angular) + نمونه‌ی BFF | چک‌لیست دسترس‌پذیری؛ نمونه‌ی پروکسی حداقل ۲۰ خط |

## ۹. مجهول‌های باز و روش بستن

| # | مجهول | اثر | روش بستن |
|---|---|---|---|
| O1 | نام فیلدهای `data` برای text/math/image | `DEFAULT_FIELDS` خالی است؛ بدون `fields` سفارشی، حل خودکار ممکن نیست | یک نمونه JSON واقعی از سه endpoint |
| O2 | آیا `POST /api/captcha/math` بدنه می‌خواهد؟ (بدون body → `411`) | ممکن است ورودی سطح دشواری داشته باشد | همان نمونه، با `-d '{}'` |
| O3 | وجود فیلد انقضا و مقدار `multiple` برای تصویر | حالت `expired` و انتخاب چندگانه | همان نمونه |
| O4 | HTTPS سرویس | روی سایت HTTPS، حالت مستقیم غیرقابل استفاده | TLS روی دامنه، یا پروکسی (D2 این را پوشش می‌دهد) |
| O5 | رفتار 429/سهمیه | کد خطای `RATE_LIMITED` بدون تأیید | تست با مصرف سهمیه (نیاز به اجازه) |

## ۱۰. خارج از دامنه‌ی این پکیج

- نگهداری و چرخش کلید، محدودسازی دامنه، سهمیه و لاگ سمت سرور.
- اعتبارسنجی نهایی پاسخ کاربر (باید در بک‌اند میزبان انجام شود؛ پکیج فقط نتیجه را منتقل می‌کند).
- پنل مدیریت و مدیریت تصاویر/دسته‌ها.
