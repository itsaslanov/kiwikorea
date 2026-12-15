import { describe, expect, it } from "vitest";
import { describeUserAgent, isMobileUserAgent } from "./user-agent";

const UA = {
  chromeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  samsung:
    "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
  kakao:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.0",
};

describe("describeUserAgent", () => {
  it("names common browsers and systems", () => {
    expect(describeUserAgent(UA.chromeWindows)).toBe("Chrome on Windows");
    expect(describeUserAgent(UA.safariIphone)).toBe("Safari on iPhone");
  });
  it("checks Edge, Samsung and KakaoTalk before Chrome/Safari", () => {
    expect(describeUserAgent(UA.edgeWindows)).toBe("Edge on Windows");
    expect(describeUserAgent(UA.samsung)).toBe("Samsung Internet on Android");
    expect(describeUserAgent(UA.kakao)).toBe("KakaoTalk on iPhone");
  });
  it("handles missing or unknown agents", () => {
    expect(describeUserAgent(null)).toBe("Unknown device");
    expect(describeUserAgent("curl/8.0")).toBe("Unknown device");
  });
});

describe("isMobileUserAgent", () => {
  it("tells phones from computers", () => {
    expect(isMobileUserAgent(UA.safariIphone)).toBe(true);
    expect(isMobileUserAgent(UA.samsung)).toBe(true);
    expect(isMobileUserAgent(UA.chromeWindows)).toBe(false);
    expect(isMobileUserAgent(undefined)).toBe(false);
  });
});
