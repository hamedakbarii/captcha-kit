import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CaptchaKit — کپچای سبک برای وب",
  description:
    "یک وب‌کامپوننت کپچا بدون وابستگی: متن، ریاضی و انتخاب تصویر؛ همراه با SDK تایپ‌شده و پروکسی سمت سرور.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
