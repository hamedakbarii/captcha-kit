import { CaptchaError } from './errors'
import { readPath, resolveFields, type FieldMap } from './fields'
import type { CaptchaKind, Challenge, ImageOption } from './types'

export interface NormalizeOptions {
  fields?: Partial<FieldMap>
}

function asText(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value.trim() === '' ? undefined : value
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }
  return undefined
}

function asTimestamp(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    const milliseconds = value < 1e12 ? value * 1000 : value
    const date = new Date(milliseconds)
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
  }
  const text = asText(value)
  if (!text) return undefined
  const parsed = Date.parse(text)
  return Number.isNaN(parsed) ? undefined : new Date(parsed).toISOString()
}

/** Lifetime in seconds (`expiresIn: 120`) converted to an absolute ISO timestamp. */
function asExpiryFromSeconds(value: unknown): string | undefined {
  const seconds =
    typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined
  return new Date(Date.now() + seconds * 1000).toISOString()
}

/**
 * Maps a raw `data` payload onto a `Challenge`.
 *
 * Throws `CONTRACT_MISMATCH` listing the offending fields instead of rendering
 * an empty captcha. Only required fields are reported: `image` and `expiresAt`
 * stay optional.
 */
export function readChallenge(kind: CaptchaKind, data: unknown, options: NormalizeOptions = {}): Challenge {
  if (data === null || typeof data !== 'object') {
    throw new CaptchaError('CONTRACT_MISMATCH', 'Captcha challenge payload is not an object.', {
      fields: ['data'],
    })
  }

  const fields = resolveFields(options.fields)
  const missing: string[] = []

  /** Required field: records the key when no path is configured. */
  const required = (key: keyof FieldMap): unknown => {
    const path = fields[key]
    if (!path) {
      missing.push(key)
      return undefined
    }
    return readPath(data, path)
  }

  /** Optional field: silently undefined when unconfigured. */
  const optional = (key: keyof FieldMap): unknown => {
    const path = fields[key]
    return path ? readPath(data, path) : undefined
  }

  const fail: () => never = () => {
    const unique = [...new Set(missing)]
    throw new CaptchaError(
      'CONTRACT_MISMATCH',
      `Cannot read the captcha challenge (missing: ${unique.join(', ')}). Configure \`fields\`; the API does not document the shape of \`data\`.`,
      { fields: unique },
    )
  }

  const sessionId = asText(required('sessionId'))
  const expiresAt = asTimestamp(optional('expiresAt')) ?? asExpiryFromSeconds(optional('expiresIn'))
  if (!sessionId) fail()

  if (kind === 'math') {
    const question = asText(required('prompt'))
    if (!question) {
      if (fields.prompt) missing.push('prompt: empty value')
      fail()
    }
    return { kind: 'math', sessionId, expiresAt, raw: data, question }
  }

  if (kind === 'text') {
    const prompt = asText(optional('prompt'))
    const imageDataUrl = asText(optional('image'))
    if (!prompt && !imageDataUrl) {
      missing.push(fields.prompt || fields.image ? 'prompt|image: empty value' : 'prompt|image')
      fail()
    }
    return { kind: 'text', sessionId, expiresAt, raw: data, prompt, imageDataUrl }
  }

  const optionsValue = required('options')
  if (!Array.isArray(optionsValue) || optionsValue.length === 0) {
    if (fields.options) missing.push('options: empty value')
    fail()
  }

  const mapped: ImageOption[] = []
  for (const [index, item] of optionsValue.entries()) {
    if (typeof item === 'string' && item !== '') {
      mapped.push({ token: item })
      continue
    }
    const tokenPath = fields.optionToken
    const token = asText(readPath(item, tokenPath))
    if (!token) {
      missing.push(tokenPath ? `options[${index}].optionToken` : 'optionToken')
      fail()
    }
    const imageUrl = asText(fields.image ? readPath(item, fields.image) : undefined)
    mapped.push(imageUrl ? { token, imageUrl } : { token })
  }

  return {
    kind: 'image',
    sessionId,
    expiresAt,
    raw: data,
    options: mapped,
    prompt: asText(optional('prompt')),
  }
}
