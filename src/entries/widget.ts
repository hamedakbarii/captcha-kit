import { defineElement } from '../element/captcha-kit'

export { CaptchaKitElement, defineElement } from '../element/captcha-kit'
export type { CaptchaState, CaptchaSolvedDetail, CaptchaErrorDetail } from '../element/captcha-kit'
export { dictionaries, en, fa } from '../element/i18n'
export type { CaptchaLang, CaptchaStrings } from '../element/i18n'

// Registers <captcha-kit> on import; harmless on the server.
defineElement()
