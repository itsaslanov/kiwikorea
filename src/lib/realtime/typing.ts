import { REALTIME } from "@/constants/realtime";

// Turns key presses into a few "typing" signals: true at most once per throttle window while typing,
// false once the person pauses (idle), sends, clears the box or leaves. Browser only, no SDK dependency.
export class TypingSender {
  private typing = false;
  private lastSentAt = 0;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly send: (typing: boolean) => void,
    private readonly throttleMs: number = REALTIME.typingThrottleMs,
    private readonly idleMs: number = REALTIME.typingIdleMs,
  ) {}

  /** A key press in the composer. */
  input() {
    const now = Date.now();
    if (!this.typing || now - this.lastSentAt >= this.throttleMs) {
      this.typing = true;
      this.lastSentAt = now;
      this.send(true);
    }
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.stop(), this.idleMs);
  }

  /** Sent, cleared, blurred or unmounted: tell the other side right away (once). */
  stop() {
    clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
    if (!this.typing) return;
    this.typing = false;
    this.send(false);
  }
}
