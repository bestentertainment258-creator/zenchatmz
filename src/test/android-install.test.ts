import { describe, expect, it } from "vitest";
import { chromeIntentUrl, detectAndroidBrowser } from "@/lib/install";
import { swBlockedReason } from "@/lib/sw-register";

const CHROME = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.210 Mobile Safari/537.36";
const WEBVIEW = "Mozilla/5.0 (Linux; Android 12; SM-A125F Build/SP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0 Mobile Safari/537.36";
const FACEBOOK = CHROME + " [FB_IAB/FB4A;FBAV/440.0.0.0;]";
const SAMSUNG = "Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0 Mobile Safari/537.36";

describe("Android browser detection", () => {
  it("treats Chrome as Chrome", () => expect(detectAndroidBrowser(CHROME)).toBe("chrome"));
  it("treats WhatsApp/app web views as in-app", () => expect(detectAndroidBrowser(WEBVIEW)).toBe("inapp"));
  it("treats Facebook's browser as in-app", () => expect(detectAndroidBrowser(FACEBOOK)).toBe("inapp"));
  it("treats Samsung Internet as Samsung", () => expect(detectAndroidBrowser(SAMSUNG)).toBe("samsung"));
});

describe("open in Chrome link", () => {
  it("reopens the same address in Chrome", () => {
    const url = chromeIntentUrl("https://zenchatmz.lovable.app/auth?x=1");
    expect(url.startsWith("intent://zenchatmz.lovable.app/auth?x=1#Intent;scheme=https;package=com.android.chrome;")).toBe(true);
    expect(url).toContain("S.browser_fallback_url=https%3A%2F%2Fzenchatmz.lovable.app%2Fauth%3Fx%3D1");
  });
});

describe("service worker registration guard", () => {
  const base = { prod: true, inIframe: false, search: "" };
  it("registers on the published app", () => expect(swBlockedReason({ ...base, hostname: "zenchatmz.lovable.app" })).toBeNull());
  it("never registers in the editor preview", () =>
    expect(swBlockedReason({ ...base, hostname: "id-preview--d794a6f0-beef-4299-aa97-cbe8a4236a43.lovable.app" })).toBe("preview"));
  it("never registers inside an iframe", () => expect(swBlockedReason({ ...base, inIframe: true, hostname: "zenchatmz.lovable.app" })).toBe("iframe"));
  it("never registers in development", () => expect(swBlockedReason({ ...base, prod: false, hostname: "zenchatmz.lovable.app" })).toBe("dev"));
  it("honours ?sw=off", () => expect(swBlockedReason({ ...base, search: "?sw=off", hostname: "zenchatmz.lovable.app" })).toBe("kill-switch"));
});
