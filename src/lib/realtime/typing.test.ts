import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TypingSender } from "./typing";

describe("TypingSender", () => {
  let sent: boolean[];
  let sender: TypingSender;

  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    sender = new TypingSender((typing) => sent.push(typing), 3_000, 5_000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends 'typing' on the first key press", () => {
    sender.input();
    expect(sent).toEqual([true]);
  });

  it("sends 'typing' at most once per throttle window while keys keep coming", () => {
    for (let i = 0; i < 10; i++) {
      sender.input();
      vi.advanceTimersByTime(250); // 2.5 s of steady typing
    }
    expect(sent).toEqual([true]);
    vi.advanceTimersByTime(500); // now past 3 s
    sender.input();
    expect(sent).toEqual([true, true]);
  });

  it("sends 'stopped' once after a pause", () => {
    sender.input();
    vi.advanceTimersByTime(4_999);
    expect(sent).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(sent).toEqual([true, false]);
    vi.advanceTimersByTime(10_000);
    expect(sent).toEqual([true, false]);
  });

  it("each key press pushes the pause back", () => {
    sender.input();
    vi.advanceTimersByTime(4_000);
    sender.input();
    vi.advanceTimersByTime(4_000);
    expect(sent).toEqual([true, true]);
    vi.advanceTimersByTime(1_000);
    expect(sent).toEqual([true, true, false]);
  });

  it("stop() sends 'stopped' right away, only if typing, and cancels the pause timer", () => {
    sender.stop();
    expect(sent).toEqual([]);
    sender.input();
    sender.stop();
    sender.stop();
    vi.advanceTimersByTime(10_000);
    expect(sent).toEqual([true, false]);
  });

  it("typing again after stopping sends 'typing' at once (no throttle)", () => {
    sender.input();
    sender.stop();
    sender.input();
    expect(sent).toEqual([true, false, true]);
  });
});
