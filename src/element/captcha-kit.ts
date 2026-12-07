import { CaptchaError, isCaptchaError, type CaptchaErrorCode } from '../core/errors'
import { readChallenge } from '../core/normalize'
import type { FieldMap } from '../core/fields'
import type { CaptchaKind, CaptchaTransport, Challenge, ImageChallenge, ImageOption, VerifyInput, VerifyResult } from '../core/types'
import { dictionaries, type CaptchaLang, type CaptchaStrings } from './i18n'
import { STYLES, STYLE_ID } from './styles'

export type CaptchaState = 'idle' | 'loading' | 'ready' | 'verifying' | 'solved' | 'error' | 'expired'

export interface CaptchaSolvedDetail {
  sessionId: string
  result: VerifyResult
}

export interface CaptchaErrorDetail {
  code: CaptchaErrorCode
  message: string
  status?: number
  fields?: readonly string[]
  sessionId?: string
}

type FocusTarget = { kind: 'input' } | { kind: 'option'; token: string }

// Keeps `import` SSR-safe: the class body only needs HTMLElement when a browser
// actually defines the element.
const HTMLElementBase: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * `<captcha-kit>` — framework-agnostic captcha widget (no Shadow DOM in the
 * MVP, every class is `ck-` prefixed).
 */
export class CaptchaKitElement extends HTMLElementBase {
  static readonly tagName = 'captcha-kit'

  static get observedAttributes(): string[] {
    return ['type', 'lang', 'theme']
  }

  #transport: CaptchaTransport | undefined = undefined
  #fields: Partial<FieldMap> | undefined = undefined
  #strings: Partial<CaptchaStrings> | undefined = undefined
  #state: CaptchaState = 'idle'
  #challenge: Challenge | undefined = undefined
  #answer = ''
  #selected = new Set<string>()
  #message: string | undefined = undefined
  #tone: 'muted' | 'error' | 'success' = 'muted'
  #objectUrls: string[] = []
  #loadController: AbortController | undefined = undefined
  #verifyController: AbortController | undefined = undefined
  #verifyInFlight = false
  #solvedSession: string | undefined = undefined
  #root: HTMLDivElement | undefined = undefined
  #input: HTMLInputElement | undefined = undefined
  #optionButtons = new Map<string, HTMLButtonElement>()

  // ---- public configuration -------------------------------------------------

  get transport(): CaptchaTransport | undefined {
    return this.#transport
  }

  set transport(value: CaptchaTransport | undefined) {
    this.#transport = value
    if (!value) {
      this.reset()
      return
    }
    if (this.isConnected) void this.#load()
  }

  get fields(): Partial<FieldMap> | undefined {
    return this.#fields
  }

  set fields(value: Partial<FieldMap> | undefined) {
    this.#fields = value
    if (this.isConnected && this.#transport) void this.#load()
  }

  get strings(): Partial<CaptchaStrings> | undefined {
    return this.#strings
  }

  set strings(value: Partial<CaptchaStrings> | undefined) {
    this.#strings = value
    if (this.isConnected) this.#render()
  }

  get state(): CaptchaState {
    return this.#state
  }

  get challenge(): Challenge | undefined {
    return this.#challenge
  }

  get type(): CaptchaKind {
    const value = this.getAttribute('type')
    return value === 'math' || value === 'image' ? value : 'text'
  }

  set type(value: CaptchaKind) {
    this.setAttribute('type', value)
  }

  override get lang(): CaptchaLang {
    return this.getAttribute('lang') === 'fa' ? 'fa' : 'en'
  }

  override set lang(value: CaptchaLang) {
    this.setAttribute('lang', value)
  }

  get theme(): 'light' | 'dark' | 'auto' {
    const value = this.getAttribute('theme')
    return value === 'dark' || value === 'auto' ? value : 'light'
  }

  set theme(value: 'light' | 'dark' | 'auto') {
    this.setAttribute('theme', value)
  }

  // ---- public methods -------------------------------------------------------

  reset(): void {
    this.#abortAll()
    this.#revokeImages()
    this.#challenge = undefined
    this.#answer = ''
    this.#selected.clear()
    this.#message = undefined
    this.#tone = 'muted'
    this.#solvedSession = undefined
    this.#setState('idle')
  }

  refresh(): void {
    void this.#load()
  }

  // ---- lifecycle ------------------------------------------------------------

  connectedCallback(): void {
    this.#injectStyles()
    this.#render()
    if (this.#transport && this.#state === 'idle') void this.#load()
  }

  disconnectedCallback(): void {
    this.#abortAll()
    this.#revokeImages()
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return
    if (name === 'type') {
      if (!this.isConnected) return
      this.reset()
      if (this.#transport) void this.#load()
      return
    }
    if (this.isConnected) this.#render()
  }

  // ---- loading --------------------------------------------------------------

  async #load(): Promise<void> {
    const transport = this.#transport
    if (!transport) {
      this.#fail(new CaptchaError('NOT_CONFIGURED', 'Set element.transport before loading a captcha.'))
      return
    }

    const hadFocus = this.contains(document.activeElement)
    this.#abortAll()
    this.#revokeImages()
    this.#challenge = undefined
    this.#answer = ''
    this.#selected.clear()
    this.#message = undefined
    this.#tone = 'muted'
    this.#solvedSession = undefined

    const controller = new AbortController()
    this.#loadController = controller
    this.#setState('loading')

    try {
      const raw = await transport.create({ kind: this.type }, controller.signal)
      if (controller.signal.aborted) return
      const challenge = readChallenge(this.type, raw, this.#fields ? { fields: this.#fields } : {})
      const resolved = await this.#withImages(challenge, controller.signal)
      if (controller.signal.aborted) return
      this.#challenge = resolved
      this.#setState('ready')
      if (hadFocus) this.#input?.focus({ preventScroll: true })
    } catch (error) {
      if (controller.signal.aborted || (isCaptchaError(error) && error.code === 'ABORTED')) return
      this.#fail(error)
    } finally {
      if (this.#loadController === controller) this.#loadController = undefined
    }
  }

  async #withImages(challenge: Challenge, signal: AbortSignal): Promise<Challenge> {
    if (challenge.kind !== 'image') return challenge
    const transport = this.#transport
    if (!transport) return challenge

    const options: ImageOption[] = []
    for (const option of challenge.options) {
      let url = option.imageUrl
      if (!url && typeof transport.loadImage === 'function') {
        try {
          url = await transport.loadImage(challenge.sessionId, option.token, signal)
          this.#objectUrls.push(url)
        } catch (error) {
          if (signal.aborted) throw error
          url = typeof transport.imageUrl === 'function' ? transport.imageUrl(challenge.sessionId, option.token) : undefined
        }
      }
      if (!url && typeof transport.imageUrl === 'function') {
        url = transport.imageUrl(challenge.sessionId, option.token)
      }
      options.push(url ? { token: option.token, imageUrl: url } : { token: option.token })
    }
    return { ...challenge, options }
  }

  // ---- verification ---------------------------------------------------------

  #submit(): void {
    const challenge = this.#challenge
    if (!challenge) return
    if (this.#verifyInFlight) {
      this.#emit('captcha-error', {
        code: 'VERIFY_IN_FLIGHT',
        message: 'Verification is already in progress.',
        sessionId: challenge.sessionId,
      } satisfies CaptchaErrorDetail)
      return
    }
    if (this.#solvedSession === challenge.sessionId) return
    if (challenge.expiresAt && Date.parse(challenge.expiresAt) <= Date.now()) {
      this.#message = this.#t().expired
      this.#tone = 'error'
      this.#setState('expired')
      this.#emit('captcha-error', {
        code: 'VERIFY_FAILED',
        message: this.#message,
        sessionId: challenge.sessionId,
      } satisfies CaptchaErrorDetail)
      return
    }
    if (!this.#transport) {
      this.#fail(new CaptchaError('NOT_CONFIGURED', 'Set element.transport before verifying a captcha.'))
      return
    }

    let input: VerifyInput
    if (challenge.kind === 'image') {
      const tokens = [...this.#selected]
      if (tokens.length === 0) {
        this.#message = this.#t().selectImages
        this.#tone = 'error'
        this.#render()
        return
      }
      input = { sessionId: challenge.sessionId, selectedOptionTokens: tokens }
    } else {
      const code = this.#answer.trim()
      if (code === '') {
        this.#message = this.#t().placeholder
        this.#tone = 'error'
        this.#render()
        this.#input?.focus({ preventScroll: true })
        return
      }
      input = { sessionId: challenge.sessionId, code }
    }

    void this.#verify(input, challenge)
  }

  async #verify(input: VerifyInput, challenge: Challenge): Promise<void> {
    const transport = this.#transport
    if (!transport) return

    this.#verifyInFlight = true
    const controller = new AbortController()
    this.#verifyController = controller
    this.#message = undefined
    this.#tone = 'muted'
    this.#setState('verifying')

    try {
      const result = await transport.verify(input, controller.signal)
      if (controller.signal.aborted) return
      if (result.success) {
        this.#solvedSession = challenge.sessionId
        this.#answer = ''
        this.#selected.clear()
        this.#message = this.#t().solved
        this.#tone = 'success'
        this.#setState('solved')
        this.#emit('captcha-solved', { sessionId: challenge.sessionId, result } satisfies CaptchaSolvedDetail)
        return
      }
      this.#message = result.message ?? this.#t().error
      this.#tone = 'error'
      this.#setState('error')
      this.#emit('captcha-error', {
        code: 'VERIFY_FAILED',
        message: this.#message,
        sessionId: challenge.sessionId,
      } satisfies CaptchaErrorDetail)
    } catch (error) {
      if (controller.signal.aborted || (isCaptchaError(error) && error.code === 'ABORTED')) return
      this.#fail(error)
    } finally {
      this.#verifyInFlight = false
      if (this.#verifyController === controller) this.#verifyController = undefined
    }
  }

  #toggleOption(token: string): void {
    if (this.#verifyInFlight || this.#state === 'solved') return
    const multiple = this.#challenge?.kind === 'image' && this.#challenge.multiple === true
    if (!multiple) this.#selected.clear()
    if (this.#selected.has(token)) this.#selected.delete(token)
    else this.#selected.add(token)
    if (this.#tone === 'error') {
      this.#message = undefined
      this.#tone = 'muted'
    }
    this.#render()
    this.#optionButtons.get(token)?.focus({ preventScroll: true })
  }

  #fail(error: unknown): void {
    const captchaError = isCaptchaError(error) ? error : new CaptchaError('NETWORK', messageOf(error))
    this.#message = captchaError.message
    this.#tone = 'error'
    this.#setState('error')
    this.#emit('captcha-error', {
      code: captchaError.code,
      message: captchaError.message,
      status: captchaError.status,
      fields: captchaError.fields,
      sessionId: this.#challenge?.sessionId,
    } satisfies CaptchaErrorDetail)
  }

  // ---- rendering ------------------------------------------------------------

  #setState(next: CaptchaState): void {
    this.#state = next
    this.#render()
  }

  #t(): CaptchaStrings {
    const base = dictionaries[this.lang]
    return this.#strings ? { ...base, ...this.#strings } : base
  }

  #render(): void {
    if (typeof document === 'undefined') return
    const strings = this.#t()
    const root = this.#ensureRoot()
    const focus = this.#describeFocus()

    this.#input = undefined
    this.#optionButtons.clear()

    root.setAttribute('aria-label', strings.label)
    root.setAttribute('aria-busy', this.#state === 'loading' || this.#state === 'verifying' ? 'true' : 'false')
    root.dir = this.lang === 'fa' ? 'rtl' : 'ltr'
    this.#applyTheme(root)
    root.replaceChildren(this.#header(strings), this.#body(strings))
    this.#restoreFocus(focus)
  }

  #ensureRoot(): HTMLDivElement {
    if (!this.#root || !this.contains(this.#root)) {
      const root = make('div', 'ck-root')
      root.setAttribute('role', 'group')
      this.replaceChildren(root)
      this.#root = root
    }
    return this.#root
  }

  #header(strings: CaptchaStrings): HTMLElement {
    const header = make('div', 'ck-header')
    const label = make('span', 'ck-label')
    label.textContent = strings.label

    const refresh = make('button', 'ck-refresh')
    refresh.type = 'button'
    refresh.textContent = '⟳'
    refresh.title = strings.refresh
    refresh.setAttribute('aria-label', strings.refresh)
    refresh.disabled = this.#state === 'loading' || this.#state === 'verifying'
    refresh.addEventListener('click', () => this.refresh())

    header.append(label, refresh)
    return header
  }

  #body(strings: CaptchaStrings): HTMLElement {
    const body = make('div', 'ck-body')

    if (this.#state === 'loading') {
      const loading = make('div', 'ck-loading')
      const spinner = make('div', 'ck-spinner')
      spinner.setAttribute('aria-hidden', 'true')
      const text = make('span')
      text.textContent = strings.loading
      loading.append(spinner, text)
      body.append(loading)
    } else if (this.#challenge && this.#state !== 'solved') {
      body.append(...this.#challengeView(this.#challenge, strings))
    } else if (this.#state === 'error' || this.#state === 'expired') {
      const retry = make('button', 'ck-submit')
      retry.type = 'button'
      retry.textContent = strings.retry
      retry.addEventListener('click', () => this.refresh())
      body.append(retry)
    }

    const status = make('p', 'ck-status')
    status.setAttribute('role', 'status')
    status.setAttribute('aria-live', 'polite')
    status.dataset['tone'] = this.#tone
    status.textContent = this.#message ?? (this.#state === 'error' ? strings.error : '')
    body.append(status)

    return body
  }

  #challengeView(challenge: Challenge, strings: CaptchaStrings): Node[] {
    const nodes: Node[] = []

    if (challenge.kind === 'text') {
      if (challenge.prompt) {
        const prompt = make('p', 'ck-prompt')
        prompt.textContent = challenge.prompt
        nodes.push(prompt)
      }
      if (challenge.imageDataUrl) {
        const image = make('img', 'ck-image')
        image.src = challenge.imageDataUrl
        image.alt = strings.label
        image.decoding = 'async'
        nodes.push(image)
      }
    } else if (challenge.kind === 'math') {
      if (challenge.question) {
        const question = make('p', 'ck-prompt')
        question.textContent = challenge.question
        nodes.push(question)
      }
    } else {
      if (challenge.prompt) {
        const prompt = make('p', 'ck-prompt')
        prompt.textContent = challenge.prompt
        nodes.push(prompt)
      }
      nodes.push(this.#optionsView(challenge, strings))
    }

    const busy = this.#state === 'verifying' || this.#state === 'solved'

    if (challenge.kind === 'image') {
      nodes.push(this.#submitButton(strings, busy))
      return nodes
    }

    const row = make('div', 'ck-row')
    const input = make('input', 'ck-input')
    input.type = 'text'
    input.value = this.#answer
    input.autocomplete = 'off'
    input.spellcheck = false
    input.placeholder = strings.placeholder
    input.setAttribute('aria-label', strings.label)
    input.setAttribute('aria-invalid', this.#tone === 'error' && this.#state === 'error' ? 'true' : 'false')
    input.disabled = busy
    input.addEventListener('input', () => {
      this.#answer = input.value
    })
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        this.#submit()
      }
    })
    this.#input = input

    row.append(input, this.#submitButton(strings, busy))
    nodes.push(row)
    return nodes
  }

  #optionsView(challenge: ImageChallenge, strings: CaptchaStrings): HTMLElement {
    const grid = make('div', 'ck-options')
    grid.setAttribute('role', challenge.multiple === true ? 'group' : 'radiogroup')
    grid.setAttribute('aria-label', strings.selectImages)
    const busy = this.#state === 'verifying' || this.#state === 'solved'

    for (const [index, option] of challenge.options.entries()) {
      const button = make('button', 'ck-option')
      button.type = 'button'
      button.disabled = busy
      button.dataset['token'] = option.token
      button.setAttribute('role', challenge.multiple === true ? 'checkbox' : 'radio')
      button.setAttribute('aria-checked', this.#selected.has(option.token) ? 'true' : 'false')
      button.setAttribute('aria-label', `${strings.selectImages} ${index + 1}`)
      if (option.imageUrl) {
        const image = make('img')
        image.src = option.imageUrl
        image.alt = ''
        image.loading = 'lazy'
        image.decoding = 'async'
        button.append(image)
      }
      button.addEventListener('click', () => this.#toggleOption(option.token))
      this.#optionButtons.set(option.token, button)
      grid.append(button)
    }

    return grid
  }

  #submitButton(strings: CaptchaStrings, busy: boolean): HTMLButtonElement {
    const button = make('button', 'ck-submit')
    button.type = 'button'
    button.textContent = strings.submit
    button.disabled = busy
    button.addEventListener('click', () => this.#submit())
    return button
  }

  #applyTheme(root: HTMLElement): void {
    const theme = this.theme
    const resolved = theme === 'dark' || (theme === 'auto' && this.#prefersDark()) ? 'dark' : 'light'
    root.dataset['theme'] = resolved
  }

  #prefersDark(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
  }

  #describeFocus(): FocusTarget | undefined {
    const active = document.activeElement
    if (!active || !this.#root || !this.#root.contains(active)) return undefined
    if (active === this.#input) return { kind: 'input' }
    const token = (active as HTMLElement).dataset?.['token']
    return token ? { kind: 'option', token } : undefined
  }

  #restoreFocus(target: FocusTarget | undefined): void {
    if (!target) return
    if (target.kind === 'input') {
      this.#input?.focus({ preventScroll: true })
      return
    }
    this.#optionButtons.get(target.token)?.focus({ preventScroll: true })
  }

  #emit(type: string, detail: unknown): void {
    if (typeof CustomEvent === 'undefined') return
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }))
  }

  #injectStyles(): void {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return
    const style = make('style')
    style.id = STYLE_ID
    style.textContent = STYLES
    document.head.append(style)
  }

  #abortAll(): void {
    this.#loadController?.abort()
    this.#loadController = undefined
    this.#verifyController?.abort()
    this.#verifyController = undefined
    this.#verifyInFlight = false
  }

  #revokeImages(): void {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      for (const url of this.#objectUrls) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url)
      }
    }
    this.#objectUrls = []
  }
}

/** Registers `<captcha-kit>` once; a no-op during SSR. */
export function defineElement(tagName: string = CaptchaKitElement.tagName): void {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return
  if (customElements.get(tagName)) return
  customElements.define(tagName, CaptchaKitElement)
}
