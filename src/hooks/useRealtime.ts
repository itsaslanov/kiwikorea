"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { REALTIME } from "@/constants/realtime";
import { isRealtimeConnected, onRealtimeConnectionChange, publishTyping, subscribeRoom, subscribeUser } from "@/lib/realtime/client";
import type { UserEvent } from "@/lib/realtime/protocol";
import { TypingSender } from "@/lib/realtime/typing";

// React bindings for src/lib/realtime/client.ts. Screens never touch the SDK directly.

/** True while the live connection is up (screens then poll only as a slow safety net). */
export function useRealtimeConnected() {
  return useSyncExternalStore(onRealtimeConnectionChange, isRealtimeConnected, () => false);
}

/** Polling timing: the screen's own while offline, the slow safety net while live updates arrive. */
export function usePollTiming(normal: { baseMs: number; maxMs: number }) {
  const connected = useRealtimeConnected();
  return connected ? { baseMs: REALTIME.fallbackPollMs, maxMs: Math.max(REALTIME.fallbackMaxPollMs, normal.maxMs) } : normal;
}

/** Events on my own channel (notifications, chat list, account status). The latest handler is always used. */
export function useUserEvents(handler: (event: UserEvent) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => subscribeUser((event) => latest.current(event)), []);
}

/**
 * An open chat: calls `onChange` when the room has something new (re-fetch it), and handles typing both ways.
 * Returns whether the other person is typing, plus `typed()` / `stoppedTyping()` for the composer.
 */
export function useChatRoomRealtime(roomId: string, otherUserId: string, onChange: () => void) {
  const [otherTyping, setOtherTyping] = useState(false);
  const latestOnChange = useRef(onChange);
  const sender = useRef<TypingSender | null>(null);

  useEffect(() => {
    latestOnChange.current = onChange;
  });

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      clearTimeout(hideTimer);
      setOtherTyping(false);
    };
    const unsubscribe = subscribeRoom(roomId, otherUserId, (event) => {
      if (event.type === "typing") {
        if (!event.typing) return hide();
        setOtherTyping(true);
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hide, REALTIME.typingTtlMs); // a lost "stopped" can't leave it on forever
        return;
      }
      if (event.type === "message" && event.senderId === otherUserId) hide();
      latestOnChange.current();
    });
    const typing = new TypingSender((value) => publishTyping(roomId, value));
    sender.current = typing;
    return () => {
      typing.stop();
      sender.current = null;
      clearTimeout(hideTimer);
      unsubscribe();
      setOtherTyping(false);
    };
  }, [roomId, otherUserId]);

  return {
    otherTyping,
    typed: () => sender.current?.input(),
    stoppedTyping: () => sender.current?.stop(),
  };
}
