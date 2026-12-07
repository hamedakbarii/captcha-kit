export * from './entries/core'
export { CaptchaKitElement, defineElement } from './element/captcha-kit'
export type { CaptchaState, CaptchaSolvedDetail, CaptchaErrorDetail } from './element/captcha-kit'
export { dictionaries, en, fa } from './element/i18n'
export type { CaptchaLang, CaptchaStrings } from './element/i18n'

import { defineElement } from './element/captcha-kit'

// `import 'captcha-kit'` is enough to use <captcha-kit>.
defineElement()
