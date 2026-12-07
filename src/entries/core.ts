export { CaptchaError, isCaptchaError, isAbortError } from '../core/errors'
export type { CaptchaErrorCode, CaptchaErrorInit } from '../core/errors'

export { DEFAULT_FIELDS, resolveFields, readPath } from '../core/fields'
export type { FieldMap } from '../core/fields'

export { readChallenge } from '../core/normalize'
export type { NormalizeOptions } from '../core/normalize'

export { createHttpTransport, DEFAULT_PATHS } from '../core/client'
export type { HttpTransportOptions, EndpointPaths } from '../core/client'

export type {
  ApiEnvelope,
  CaptchaKind,
  CaptchaTransport,
  Challenge,
  ChallengeBase,
  CreateInput,
  ImageChallenge,
  ImageOption,
  MathChallenge,
  TextChallenge,
  VerifyInput,
  VerifyResult,
} from '../core/types'
