// Email login code limits.
export const EMAIL_CODE = {
  length: 6,
  expiresInSeconds: 10 * 60,
  maxAttempts: 5,
  /** Codes per email address per window (src/lib/auth-email-limit.ts). */
  maxSendsPerEmail: 3,
  /** Codes per IP per window (Better Auth limiter). Looser than per email: people share IPs (Wi-Fi, carrier NAT). */
  maxSendsPerIp: 10,
  /** Local testing only (`npm run dev`): many test accounts share one IP. */
  devMaxSendsPerIp: 20,
  sendWindowSeconds: 10 * 60,
  /** "Resend code in 0:24" countdown on the code screen (M15 / D14). */
  resendCooldownSeconds: 30,
  /** Resend dashboard template (alias) for the login code email. Variables: CODE. */
  resendTemplateId: "verification-code",
} as const;

/** Admin step-up (/admin-verify): a fresh email code per session before /admin and every admin action. */
export const ADMIN_VERIFY = {
  validHours: 12,
  codeMinutes: 10,
  maxAttempts: 5,
  /** Minimum gap between two codes for the same session. */
  resendSeconds: 60,
} as const;

export const ADMIN_VERIFY_COPY = {
  title: "Confirm it's you",
  intro: (email: string) => `Admin pages need a fresh code every ${ADMIN_VERIFY.validHours} hours. We'll send a 6-digit code to ${email}.`,
  sentTo: (email: string) => `We sent a 6-digit code to ${email}. It works for ${ADMIN_VERIFY.codeMinutes} minutes.`,
  send: "Send code",
  sending: "Sending…",
  resend: "Send a new code",
  verify: "Verify",
  verifying: "Verifying…",
  emailSubject: (code: string, site: string) => `${code} is your ${site} admin code`,
  errors: {
    notAdmin: "This account can't open admin pages.",
    wait: (s: number) => `Wait ${s} seconds before asking for a new code.`,
    sendFailed: "We couldn't send the code. Try again in a minute.",
    expired: "This code has expired. Send a new one.",
    wrong: (left: number) => (left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong codes. Send a new one."),
    format: "Enter the 6-digit code.",
  },
} as const;

/** sessionStorage key that carries the email from /login to /login/code (kept out of the URL for privacy). */
export const LOGIN_EMAIL_STORAGE_KEY = "login-email";

/** Social sign-in providers (Better Auth ids). Which ones are on: src/lib/social-providers.ts. */
export type SocialProvider = "kakao" | "google";

export const AUTH_COPY = {
  welcome: (name: string) => `Welcome to ${name}`,
  // Figma text is cut off after "across Kor…"; ending assumed.
  intro: "Buy and sell secondhand with people across Korea.",
  kakao: "Continue with Kakao",
  google: "Continue with Google",
  socialSoon: "More sign-in options are coming soon.",
  socialOff: "Not available yet",
  redirecting: "Opening…",
  or: "or",
  email: "Email",
  emailPlaceholder: "you@example.com",
  emailInvalid: "Enter a valid email address",
  continueEmail: "Continue with email",
  sending: "Sending…",
  // Figma text is cut off after "Terms of Servi…"; ending assumed.
  terms: "By continuing, you agree to our Terms of Service and Privacy Policy.",
  checkEmail: "Check your email",
  sentTo: (email: string) => `We sent a ${EMAIL_CODE.length}-digit code to ${email}`,
  resendIn: (s: number) => `Resend code in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`,
  resend: "Resend code",
  resent: "New code sent",
  changeEmail: "Change email",
  verify: "Verify",
  verifying: "Verifying…",
  back: "Back",
  signedInAs: (email: string) => `Signed in as ${email}`,
  continue: "Continue",
  signOut: "Sign out",
  errors: {
    INVALID_OTP: "That code isn't right. Check the email and try again.",
    OTP_EXPIRED: "This code has expired. Send a new one.",
    TOO_MANY_ATTEMPTS: "Too many wrong tries. Send a new code.",
    rateLimited: "Too many codes requested. Try again in a few minutes.",
    sendFailed: "We couldn't send the code. Try again.",
    generic: "Something went wrong. Try again.",
  },
  // Kakao / Google come back to /login?error=<code> (Better Auth OAuth callback codes) when something fails.
  socialErrors: {
    email_not_found: "Your Kakao or Google account didn't share an email address. Allow email access and try again, or use the email code.",
    email_not_verified: "That account's email isn't verified. Verify it there first, or use the email code.",
    access_denied: "Sign-in was cancelled.",
    generic: "We couldn't sign you in with that account. Try again, or use the email code.",
  } as Record<string, string>,
} as const;

/** Link Kakao to sell (Figma M17 / D16) + the Verification row in settings (M18 / D17). */
export const LINK_KAKAO_COPY = {
  title: "Link Kakao to start selling",
  // Figma text is cut off after "We nev…"; ending assumed.
  intro: (name: string) => `It keeps ${name} safe from fake accounts. We never post anything or message your friends.`,
  benefits: [
    "Get a Verified badge on your listings",
    "One account per person, fewer scams",
    // Figma: "We only receive your Kakao ID". Kakao login also needs the email + nickname consent items.
    "We only receive your Kakao ID, email and nickname",
  ],
  link: "Link with Kakao",
  notNow: "Not now",
  redirecting: "Opening Kakao…",
  /** Server answer when someone without a linked Kakao account tries to post a listing or upload its photos. */
  requiredToSell: "Link your Kakao account to start selling (Settings → Verification).",
  errors: {
    account_already_linked_to_different_user: "This Kakao account is already linked to another account. Use a different Kakao account.",
    generic: "We couldn't link your Kakao account. Try again.",
  } as Record<string, string>,
} as const;
