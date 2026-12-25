// Realtime (Ably) settings. Sockets only carry signals ("something changed in room X", "typing"), never message text:
// screens load the content through the existing server actions. Polling keeps running as a slow safety net.

export const REALTIME = {
  /** Token lifetime. Ably renews it before expiry through our server, which re-checks the session each time. */
  tokenTtlMs: 30 * 60_000,
  /** Chat rooms one token may cover (normally just the open chat). */
  maxRooms: 5,
  /** While the socket is connected, polling only catches what a dropped signal might miss. */
  fallbackPollMs: 30_000,
  fallbackMaxPollMs: 120_000,
  /** After the last screen stops listening (e.g. leaving the app shell), close the connection after this pause. */
  idleCloseMs: 3_000,
  /** Typing: send "typing" at most this often while keys are pressed… */
  typingThrottleMs: 3_000,
  /** …send "stopped" after this long without a key press… */
  typingIdleMs: 5_000,
  /** …and the other side hides the indicator if nothing arrives for this long (a lost "stopped"). */
  typingTtlMs: 7_000,
} as const;
