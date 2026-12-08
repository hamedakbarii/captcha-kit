import { apiFetch, type AuthData } from "@/lib/api";
import { failure, withSession } from "@/lib/session";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return failure("درخواست نامعتبر است.", 400);
  }

  const email = (body.email ?? "").trim();
  const password = body.password ?? "";
  if (!email || !password) return failure("ایمیل و رمز عبور الزامی است.", 400);

  const result = await apiFetch<AuthData>("/api/auth/login", { body: { loginName: email, password } });
  if (!result.ok) {
    return failure(result.status === 401 ? "ایمیل یا رمز عبور نادرست است." : (result.error ?? "ورود ناموفق بود."), result.status);
  }

  const token = result.data?.accessToken;
  if (!token) return failure("پاسخ سرور توکن دسترسی نداشت.", 502);

  return withSession(token, email);
}
