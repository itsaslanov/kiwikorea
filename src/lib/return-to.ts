// Where to go after login. Only relative paths like "/listings/new" are allowed,
// never "//evil.com" or "https://…" (prevents open redirects).
// Browsers read "\" as "/" and drop tabs and newlines inside URLs, so "/\evil.com" and
// "/<tab>/evil.com" would also turn into "//evil.com": backslashes and control characters are refused.
export function safeReturnTo(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return /[\\\x00-\x1f\x7f]/.test(value) ? fallback : value;
}

// Pages that send guests to /login (keep in sync with the matcher in src/proxy.ts, which must stay a literal).
const LOGIN_REQUIRED = [/^\/chat(\/|$)/, /^\/reviews\//, /^\/me(\/|$)/, /^\/admin(\/|$)/, /^\/admin-verify$/, /^\/listings\/new$/, /^\/listings\/[^/]+\/edit$/, /^\/onboarding$/, /^\/account\/restore$/];

/** Sign-in "Back": the page that sent the user here, unless it needs login (it would bounce straight back to /login). */
export function backFromLogin(next: string | null | undefined) {
  const href = safeReturnTo(next);
  const path = href.split(/[?#]/)[0];
  return LOGIN_REQUIRED.some((re) => re.test(path)) ? "/" : href;
}
