import { CaptchaError, isAbortError } from './errors'
import type { ApiEnvelope, CaptchaTransport } from './types'

export interface EndpointPaths {
  createText: string
  createMath: string
  createImage: string
  verifyText: string
  verifyImage: string
  image: (sessionId: string, optionToken: string) => string
}

export const DEFAULT_PATHS: EndpointPaths = {
  createText: '/api/captcha',
  createMath: '/api/captcha/math',
  createImage: '/api/captcha/image-challenge',
  verifyText: '/api/captcha/verify',
  verifyImage: '/api/captcha/image-challenge/verify',
  image: (sessionId, optionToken) =>
    `/api/captcha/image-challenge/${encodeURIComponent(sessionId)}/images/${encodeURIComponent(optionToken)}`,
}

export interface HttpTransportOptions {
  /** API origin, or a relative base such as `/captcha-proxy` for proxy mode. */
  baseUrl: string
  /**
   * Tenant API key. Only for local development or a domain-restricted key:
   * anything shipped to the browser is readable by users.
   */
  apiKey?: string
  apiKeyHeader?: string
  fetch?: typeof fetch
  headers?: Record<string, string>
  credentials?: RequestCredentials
  paths?: Partial<EndpointPaths>
}

const DEFAULT_API_KEY_HEADER = 'X-CaptchaKit-Api-Key'

function parseEnvelope(text: string): ApiEnvelope<unknown> | undefined {
  if (!text) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!parsed || typeof parsed !== 'object') return undefined
  const record = parsed as Record<string, unknown>
  const errors = Array.isArray(record['errors'])
    ? record['errors'].filter((item): item is string => typeof item === 'string')
    : null
  return {
    message: typeof record['message'] === 'string' ? record['message'] : null,
    errors,
    statusCode: typeof record['statusCode'] === 'number' ? record['statusCode'] : 0,
    data: record['data'] ?? null,
  }
}

function envelopeMessage(envelope: ApiEnvelope<unknown> | undefined): string | undefined {
  if (!envelope) return undefined
  const firstError = envelope.errors?.find((item) => item.trim() !== '')
  if (firstError) return firstError
  return envelope.message ?? undefined
}

/**
 * Direct HTTP transport for the CaptchaKit API.
 *
 * Requests always carry a JSON body: `POST /api/captcha/math` answers
 * `411 Length Required` without one.
 */
export function createHttpTransport(options: HttpTransportOptions): CaptchaTransport {
  const baseUrl = options.baseUrl.trim().replace(/\/+$/, '')
  if (!baseUrl) throw new CaptchaError('BAD_RESPONSE', 'createHttpTransport: baseUrl is required.')

  const fetchFn: typeof fetch = options.fetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : (undefined as never))
  if (typeof fetchFn !== 'function') {
    throw new CaptchaError('NETWORK', 'Global fetch is unavailable; pass options.fetch.')
  }

  const paths: EndpointPaths = { ...DEFAULT_PATHS, ...options.paths }
  const apiKeyHeader = options.apiKeyHeader ?? DEFAULT_API_KEY_HEADER
  const credentials = options.credentials ?? 'same-origin'

  const toUrl = (path: string): string => {
    if (/^https?:\/\//i.test(path)) return path
    return `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`
  }

  const assertSecure = (): void => {
    if (typeof location === 'undefined') return
    if (location.protocol !== 'https:') return
    if (!/^http:\/\//i.test(baseUrl)) return
    throw new CaptchaError(
      'INSECURE_ENDPOINT',
      `The captcha endpoint "${baseUrl}" is not HTTPS while the page is, so the browser would block the request. Use HTTPS or a server-side proxy.`,
    )
  }

  const buildHeaders = (accept: string): Record<string, string> => {
    const headers: Record<string, string> = { Accept: accept, ...options.headers }
    if (options.apiKey) headers[apiKeyHeader] = options.apiKey
    return headers
  }

  const send = async (path: string, payload: unknown, signal?: AbortSignal): Promise<ApiEnvelope<unknown>> => {
    assertSecure()
    const headers = buildHeaders('application/json')
    headers['Content-Type'] = 'application/json'

    let response: Response
    try {
      response = await fetchFn(toUrl(path), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload ?? {}),
        credentials,
        signal,
      })
    } catch (error) {
      if (isAbortError(error)) throw new CaptchaError('ABORTED', 'Captcha request aborted.', { cause: error })
      throw new CaptchaError('NETWORK', 'Network request to the captcha API failed.', { cause: error })
    }

    const text = await response.text().catch(() => '')
    const envelope = parseEnvelope(text)

    if (response.status === 401 || response.status === 403) {
      throw new CaptchaError('UNAUTHORIZED', envelopeMessage(envelope) ?? 'A valid, active tenant API key is required.', {
        status: response.status,
      })
    }
    if (response.status === 429) {
      throw new CaptchaError('RATE_LIMITED', envelopeMessage(envelope) ?? 'Captcha quota exceeded.', {
        status: response.status,
      })
    }
    if (!response.ok) {
      throw new CaptchaError(
        response.status >= 500 ? 'SERVER' : 'BAD_RESPONSE',
        envelopeMessage(envelope) ?? `Captcha API responded with HTTP ${response.status}.`,
        { status: response.status },
      )
    }
    if (!envelope) {
      throw new CaptchaError('BAD_RESPONSE', 'Captcha API response is not a JSON envelope.', {
        status: response.status,
      })
    }
    return envelope
  }

  return {
    async create(input, signal) {
      const path =
        input.kind === 'math' ? paths.createMath : input.kind === 'image' ? paths.createImage : paths.createText
      const envelope = await send(path, {}, signal)
      if (envelope.data === null || envelope.data === undefined) {
        throw new CaptchaError(
          'BAD_RESPONSE',
          envelopeMessage(envelope) ?? 'Captcha API returned no challenge data.',
        )
      }
      return envelope.data
    },

    async verify(input, signal) {
      const usesImage = Array.isArray(input.selectedOptionTokens)
      const envelope = usesImage
        ? await send(
            paths.verifyImage,
            { sessionId: input.sessionId, selectedOptionTokens: [...(input.selectedOptionTokens ?? [])] },
            signal,
          )
        : await send(paths.verifyText, { sessionId: input.sessionId, code: input.code ?? '' }, signal)

      const payload = envelope.data
      if (payload && typeof payload === 'object') {
        const record = payload as Record<string, unknown>
        if (typeof record['success'] === 'boolean') {
          const message = typeof record['message'] === 'string' && record['message'] !== '' ? record['message'] : undefined
          return message ? { success: record['success'], message } : { success: record['success'] }
        }
      }
      if (payload === null || payload === undefined) {
        const message = envelopeMessage(envelope)
        return message ? { success: false, message } : { success: false }
      }
      throw new CaptchaError('BAD_RESPONSE', 'Captcha verify response has no boolean "success" field.')
    },

    imageUrl(sessionId, optionToken) {
      return toUrl(paths.image(sessionId, optionToken))
    },

    async loadImage(sessionId, optionToken, signal) {
      assertSecure()
      let response: Response
      try {
        response = await fetchFn(toUrl(paths.image(sessionId, optionToken)), {
          headers: buildHeaders('image/*'),
          credentials,
          signal,
        })
      } catch (error) {
        if (isAbortError(error)) throw new CaptchaError('ABORTED', 'Option image request aborted.', { cause: error })
        throw new CaptchaError('IMAGE_LOAD_FAILED', 'Could not load a captcha option image.', { cause: error })
      }
      if (!response.ok) {
        throw new CaptchaError('IMAGE_LOAD_FAILED', `Could not load a captcha option image (HTTP ${response.status}).`, {
          status: response.status,
        })
      }
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        throw new CaptchaError('IMAGE_LOAD_FAILED', 'URL.createObjectURL is unavailable in this environment.')
      }
      return URL.createObjectURL(await response.blob())
    },
  }
}
