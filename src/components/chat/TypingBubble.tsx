import { cn } from "@/lib/cn";

// "Typing…" in the thread: an incoming bubble (same box as the other person's messages) with three waving dots,
// sitting where their next message will appear, so the real message takes its place. Purely visual: the
// screen-reader announcement is a separate live region in ChatRoomView. Still under reduced motion.
const DOT_DELAYS_MS = [0, 160, 320];

export function TypingBubble({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("self-start motion-safe:animate-rise-in", className)}>
      {/* h-11 = a one-line message bubble, so nothing shifts when the message replaces it. */}
      <div className="flex h-11 items-center gap-1 rounded-md border border-line bg-card px-4">
        {DOT_DELAYS_MS.map((delay) => (
          <span
            key={delay}
            className="size-1.5 rounded-full bg-muted opacity-60 motion-safe:animate-typing-dot"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
