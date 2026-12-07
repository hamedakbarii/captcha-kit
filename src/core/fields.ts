/**
 * Mapping between the captcha challenge model and the fields of the API's
 * `data` payload.
 *
 * Defaults come from real responses of the sample API:
 *
 * - `POST /api/captcha`              → `{ sessionId, image, expiresIn }` (base64 PNG)
 * - `POST /api/captcha/math`         → `{ sessionId, question, expiresIn }`
 * - `POST /api/captcha/image-challenge` → `{ sessionId, options, … }` (not observable
 *   until a tenant has image categories, so `options`/`optionToken` stay unset)
 *
 * The published OpenAPI document still declares `ApiResponse.data` with no schema,
 * so the mapping is configurable at runtime (`configure({ fields })` /
 * `element.fields = {...}`) for other deployments. Values may be dot paths.
 */
export interface FieldMap {
  sessionId: string
  prompt: string
  image: string
  options: string
  /** Field name inside each entry of `options` when entries are objects. */
  optionToken: string
  /** Challenge lifetime in seconds, converted to `expiresAt`. */
  expiresIn: string
  expiresAt: string
}

export const DEFAULT_FIELDS: Partial<FieldMap> = {
  sessionId: 'sessionId',
  prompt: 'question',
  image: 'image',
  expiresIn: 'expiresIn',
  // TODO(contract): set once a tenant with image categories returns a real
  // `/api/captcha/image-challenge` payload (`options` / `optionToken`).
}

export function resolveFields(overrides?: Partial<FieldMap>): Partial<FieldMap> {
  if (!overrides) return { ...DEFAULT_FIELDS }
  return { ...DEFAULT_FIELDS, ...overrides }
}

export function readPath(source: unknown, path: string | undefined): unknown {
  if (!path) return undefined
  let current: unknown = source
  for (const key of path.split('.')) {
    if (current === null || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[key]
  }
  return current
}
