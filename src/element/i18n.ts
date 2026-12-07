export interface CaptchaStrings {
  label: string
  placeholder: string
  submit: string
  refresh: string
  loading: string
  solved: string
  error: string
  retry: string
  selectImages: string
  expired: string
}

export const en: CaptchaStrings = {
  label: 'Captcha',
  placeholder: 'Enter the answer',
  submit: 'Verify',
  refresh: 'New challenge',
  loading: 'Loading challenge…',
  solved: 'Verified',
  error: 'Verification failed',
  retry: 'Try again',
  selectImages: 'Select the matching images',
  expired: 'This challenge has expired',
}

export const fa: CaptchaStrings = {
  label: 'کپچا',
  placeholder: 'پاسخ را وارد کنید',
  submit: 'تأیید',
  refresh: 'چالش جدید',
  loading: 'در حال بارگذاری چالش…',
  solved: 'تأیید شد',
  error: 'تأیید ناموفق بود',
  retry: 'تلاش دوباره',
  selectImages: 'تصویرهای خواسته‌شده را انتخاب کنید',
  expired: 'این چالش منقضی شده است',
}

export const dictionaries = { en, fa } as const

export type CaptchaLang = keyof typeof dictionaries
