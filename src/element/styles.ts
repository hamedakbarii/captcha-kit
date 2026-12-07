export const STYLE_ID = 'captcha-kit-styles'

/**
 * Global styles for the custom element (no Shadow DOM in the MVP).
 * Every selector is `ck-` prefixed and every design token is read with a
 * fallback, so hosts can theme by setting `--ck-*` on any ancestor.
 */
export const STYLES = `
:where(.ck-root) {
  display: block;
  max-width: 100%;
  box-sizing: border-box;
  padding: var(--ck-padding, 12px);
  font-family: var(--ck-font, system-ui, -apple-system, "Segoe UI", sans-serif);
  color: var(--ck-color-text, #111827);
  background: var(--ck-color-surface, #ffffff);
  border: 1px solid var(--ck-color-border, #d1d5db);
  border-radius: var(--ck-radius, 10px);
}
:where(.ck-root *),
:where(.ck-root *::before),
:where(.ck-root *::after) { box-sizing: border-box; }
:where(.ck-root[data-theme="dark"]) {
  --ck-color-text: #e5e7eb;
  --ck-color-surface: #111827;
  --ck-color-field: #1f2937;
  --ck-color-border: #374151;
  --ck-color-muted: #9ca3af;
}
:where(.ck-header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: var(--ck-gap, 8px);
}
:where(.ck-label) {
  font-size: 13px;
  font-weight: 600;
  color: var(--ck-color-muted, #6b7280);
}
:where(.ck-body) { display: flex; flex-direction: column; gap: var(--ck-gap, 8px); }
:where(.ck-prompt) {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
:where(.ck-image) {
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: calc(var(--ck-radius, 10px) - 4px);
  background: var(--ck-color-surface, #ffffff);
}
:where(.ck-row) { display: flex; flex-wrap: wrap; gap: 8px; }
:where(.ck-input) {
  flex: 1 1 8rem;
  min-width: 0;
  padding: 8px 10px;
  font: inherit;
  color: inherit;
  background: var(--ck-color-field, #ffffff);
  border: 1px solid var(--ck-color-border, #d1d5db);
  border-radius: 8px;
}
:where(.ck-input[aria-invalid="true"]) { border-color: var(--ck-color-error, #dc2626); }
:where(.ck-submit) {
  padding: 8px 14px;
  font: inherit;
  font-weight: 600;
  color: var(--ck-on-primary, #ffffff);
  background: var(--ck-color-primary, #2563eb);
  border: 0;
  border-radius: 8px;
  cursor: pointer;
}
:where(.ck-submit:disabled),
:where(.ck-refresh:disabled) { opacity: 0.55; cursor: progress; }
:where(.ck-refresh) {
  appearance: none;
  padding: 4px 6px;
  font: inherit;
  font-size: 16px;
  line-height: 1;
  color: var(--ck-color-primary, #2563eb);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}
:where(.ck-options) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
  gap: var(--ck-gap, 8px);
}
:where(.ck-option) {
  padding: 0;
  overflow: hidden;
  line-height: 0;
  background: var(--ck-color-field, #ffffff);
  border: 2px solid var(--ck-color-border, #d1d5db);
  border-radius: 8px;
  cursor: pointer;
}
:where(.ck-option[aria-checked="true"]) {
  border-color: var(--ck-color-primary, #2563eb);
  box-shadow: inset 0 0 0 1px var(--ck-color-primary, #2563eb);
}
:where(.ck-option:disabled) { opacity: 0.6; cursor: progress; }
:where(.ck-option img) { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; }
:where(.ck-refresh:focus-visible),
:where(.ck-submit:focus-visible),
:where(.ck-option:focus-visible),
:where(.ck-input:focus-visible) {
  outline: 2px solid var(--ck-color-primary, #2563eb);
  outline-offset: 2px;
}
:where(.ck-status) {
  min-height: 1.2em;
  margin: 0;
  font-size: 13px;
  color: var(--ck-color-muted, #6b7280);
}
:where(.ck-status[data-tone="error"]) { color: var(--ck-color-error, #dc2626); }
:where(.ck-status[data-tone="success"]) { color: var(--ck-color-success, #16a34a); }
:where(.ck-loading) { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--ck-color-muted, #6b7280); }
:where(.ck-spinner) {
  width: 18px;
  height: 18px;
  border: 2px solid var(--ck-color-border, #d1d5db);
  border-top-color: var(--ck-color-primary, #2563eb);
  border-radius: 50%;
  animation: ck-spin 0.7s linear infinite;
}
@keyframes ck-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  :where(.ck-spinner) { animation-duration: 2.4s; }
}
`
