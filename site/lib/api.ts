export const API_BASE = (process.env.CAPTCHA_API_URL ?? "http://apicaptchakit.runasp.net").replace(/\/+$/, "");

export type Envelope<T> = {
  message: string | null;
  errors: string[] | null;
  statusCode: number;
  data: T;
};

export type ApiResult<T> = {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
};

export type AuthData = {
  accessToken?: string;
  tokenType?: string;
  expiresAt?: string;
  userType?: string;
};

export type TokenData = {
  tokenId?: string;
  name?: string;
  apiKey?: string;
  createdAt?: string;
  expiresAt?: string;
};

function envelopeMessage(envelope: Envelope<unknown> | null, fallback: string): string {
  const first = envelope?.errors?.find((item) => item.trim() !== "");
  return first ?? envelope?.message ?? fallback;
}

/** Calls the CaptchaKit API from the server only; the browser never sees the upstream URL's key. */
export async function apiFetch<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json", ...init.headers };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (init.token) headers.Authorization = `Bearer ${init.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: "ارتباط با سرور کپچا برقرار نشد. اتصال شبکه یا مقدار CAPTCHA_API_URL را بررسی کن.",
    };
  }

  const text = await response.text().catch(() => "");
  let envelope: Envelope<T> | null = null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object") envelope = parsed as Envelope<T>;
  } catch {
    envelope = null;
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data: null,
      error: envelopeMessage(envelope, `درخواست ناموفق بود (HTTP ${response.status}).`),
    };
  }
  if (!envelope) {
    return { ok: false, status: response.status, data: null, error: "پاسخ سرور یک envelope JSON معتبر نبود." };
  }
  return { ok: true, status: response.status, data: (envelope.data ?? null) as T | null };
}
