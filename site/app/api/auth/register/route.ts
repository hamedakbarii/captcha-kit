import { apiFetch, type AuthData } from "@/lib/api";
import { failure, withSession } from "@/lib/session";

type Body = {
  personName?: string;
  companyName?: string;
  email?: string;
  password?: string;
};

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return failure("درخواست نامعتبر است.", 400);
  }

  const personName = (body.personName ?? "").trim();
  const companyName = (body.companyName ?? "").trim();
  const email = (body.email ?? "").trim();
  const password = body.password ?? "";

  if (!personName || !email || !password) {
    return failure("نام، ایمیل و رمز عبور الزامی است.", 400);
  }
  if (password.length < 12) {
    return failure("رمز عبور باید حداقل ۱۲ کاراکتر باشد.", 400);
  }

  const result = await apiFetch<AuthData>("/api/tenant/auth/register", {
    body: {
      personName,
      email,
      password,
      ...(companyName ? { companyName } : {}),
    },
  });

  if (!result.ok) return failure(result.error ?? "ثبت‌نام ناموفق بود.", result.status);

  const token = result.data?.accessToken;
  if (!token) return failure("پاسخ سرور توکن دسترسی نداشت.", 502);

  return withSession(token, email);
}
