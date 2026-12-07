export type CaptchaKind = 'text' | 'math' | 'image'

/**
 * Envelope returned by every CaptchaKit endpoint:
 * `{ message, errors, statusCode, data }`.
 *
 * `data` has no documented schema in the API specification, so it stays `unknown`
 * and is mapped by `readChallenge()`.
 */
export interface ApiEnvelope<T = unknown> {
  message: string | null
  errors: string[] | null
  statusCode: number
  data: T
}

export interface ChallengeBase {
  /** Session id used later by the verify call. */
  readonly sessionId: string
  readonly kind: CaptchaKind
  /** ISO timestamp, only when the API exposes an expiry. */
  readonly expiresAt?: string
  /** Untouched payload, for debugging and custom integrations. */
  readonly raw: unknown
}

export interface TextChallenge extends ChallengeBase {
  readonly kind: 'text'
  readonly prompt?: string
  /** Data URL or absolute URL of the challenge image, when the API returns one. */
  readonly imageDataUrl?: string
}

export interface MathChallenge extends ChallengeBase {
  readonly kind: 'math'
  readonly question?: string
}

export interface ImageOption {
  readonly token: string
  readonly imageUrl?: string
}

export interface ImageChallenge extends ChallengeBase {
  readonly kind: 'image'
  readonly prompt?: string
  readonly options: readonly ImageOption[]
  /** Multi-select challenges are not documented; defaults to single selection. */
  readonly multiple?: boolean
}

export type Challenge = TextChallenge | MathChallenge | ImageChallenge

export interface VerifyResult {
  readonly success: boolean
  readonly message?: string
}

export interface CreateInput {
  readonly kind: CaptchaKind
}

export interface VerifyInput {
  readonly sessionId: string
  /** For `text` and `math`. */
  readonly code?: string
  /** For `image`. */
  readonly selectedOptionTokens?: readonly string[]
}

/**
 * Transport used by the widget. The default recommendation is a server-side
 * proxy (BFF) so the tenant API key never reaches the browser.
 */
export interface CaptchaTransport {
  /** Returns the raw `data` payload of a new challenge. */
  create(input: CreateInput, signal?: AbortSignal): Promise<unknown>
  verify(input: VerifyInput, signal?: AbortSignal): Promise<VerifyResult>
  /**
   * Direct image URL, usable when the image endpoint needs no credentials
   * (typically a proxy that forwards the key server-side).
   */
  imageUrl?(sessionId: string, optionToken: string): string
  /**
   * Fetch an option image and return an object URL. Use it when the image
   * endpoint requires the API key, because `<img src>` cannot send headers.
   */
  loadImage?(sessionId: string, optionToken: string, signal?: AbortSignal): Promise<string>
}
