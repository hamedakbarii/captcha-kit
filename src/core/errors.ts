export type CaptchaErrorCode =
  | 'NETWORK'
  | 'INSECURE_ENDPOINT'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'SERVER'
  | 'BAD_RESPONSE'
  | 'CONTRACT_MISMATCH'
  | 'VERIFY_FAILED'
  | 'VERIFY_IN_FLIGHT'
  | 'IMAGE_LOAD_FAILED'
  | 'NOT_CONFIGURED'
  | 'ABORTED'

export interface CaptchaErrorInit {
  cause?: unknown
  status?: number
  fields?: readonly string[]
}

export class CaptchaError extends Error {
  readonly code: CaptchaErrorCode
  readonly status: number | undefined
  readonly fields: readonly string[] | undefined

  constructor(code: CaptchaErrorCode, message: string, init: CaptchaErrorInit = {}) {
    super(message)
    this.name = 'CaptchaError'
    this.code = code
    this.status = init.status
    this.fields = init.fields
    if (init.cause !== undefined) {
      ;(this as { cause?: unknown }).cause = init.cause
    }
  }
}

export function isCaptchaError(error: unknown): error is CaptchaError {
  return error instanceof CaptchaError
}

export function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const name = (error as { name?: unknown }).name
  return name === 'AbortError' || name === 'TimeoutError'
}
