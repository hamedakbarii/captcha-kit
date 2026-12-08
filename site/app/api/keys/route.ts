import { cookies } from "next/headers";
import { apiFetch, type TokenData } from "@/lib/api";
import { TOKEN_COOKIE, failure } from "@/lib/session";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const store = await cookies();
  const token = store.get(TOKEN_COOKIE)?.value;
  if (!token) return failure("برای ساخت کلید ابتدا وارد شو.", 401);

  let body: { name?: string };
  try {
    body = (await request.json()) as { name?: string };
  } catch {
    return failure("درخواست نامعتبر است.", 400);
  }

  const name = (body.name ?? "").trim() || "web";
  if (name.length > 100) return failure("نام کلید حداکثر ۱۰۰ کاراکتر است.", 400);

  // The upstream requires a future expiresAt; default to one year.
  const expiresAt = new Date(Date.now() + ONE_YEAR_MS).toISOString();
  const result = await apiFetch<TokenData>("/api/tenant/tokens", {
    body: { name, expiresAt },
    token,
  });

  if (!result.ok) {
    if (result.status === 401 || result.status === 403) {
      return failure("نشست منقضی شده است. دوباره وارد شو.", 401);
    }
    return failure(result.error ?? "ساخت کلید ناموفق بود.", result.status);
  }

  const apiKey = result.data?.apiKey;
  if (!apiKey) return failure("پاسخ سرور کلید API نداشت.", 502);

  return Response.json({
    apiKey,
    name: result.data?.name ?? name,
    tokenId: result.data?.tokenId ?? null,
    createdAt: result.data?.createdAt ?? new Date().toISOString(),
    expiresAt: result.data?.expiresAt ?? expiresAt,
  });
}
