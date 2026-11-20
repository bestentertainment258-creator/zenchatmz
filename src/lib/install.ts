/** Install-gate helpers. ZenChat must run as an installed app (PWA) before anything else. */

export type Platform = "android" | "ios" | "desktop" | "other";

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  const isIpadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || isIpadOS) return "ios";
  if (/android/i.test(ua)) return "android";
  if (/windows|macintosh|linux|cros/i.test(ua)) return "desktop";
  return "other";
}

export function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return detectPlatform() === "ios" && /safari/i.test(ua) && !/crios|fxios|edgios|opios|gsa\//i.test(ua);
}

/** True when the page is running as an installed app (home screen / app window). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches
  );
}

/**
 * Lovable editor preview and local development run inside an iframe or on preview hosts,
 * where installing is impossible. The gate is skipped only there; the published app always gates.
 */
export function isDevPreview(): boolean {
  if (typeof window === "undefined") return false;
  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }
  const host = window.location.hostname.toLowerCase();
  const firstLabel = host.split(".")[0] ?? "";
  const previewLabel = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(firstLabel);
  const previewDomain = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host) && previewLabel;
  const lovableProject = host === "lovableproject.com" || host.endsWith(".lovableproject.com") || host.endsWith(".lovableproject-dev.com");
  const devHost = /-dev\.lovable\.app$/.test(host) && host.startsWith("project--");
  const local = host === "localhost" || host === "127.0.0.1";
  return inIframe || previewDomain || lovableProject || devHost || local;
}

export type AndroidBrowser = "chrome" | "samsung" | "inapp" | "other";

/**
 * Which Android browser is showing the page. Links opened from WhatsApp, Facebook, Instagram, etc.
 * run inside an app web view that can never install a web app — those must be sent to Chrome.
 */
export function detectAndroidBrowser(ua: string = typeof navigator === "undefined" ? "" : navigator.userAgent): AndroidBrowser {
  if (/; wv\)|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|Twitter|GSA\//i.test(ua)) return "inapp";
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/OPR\/|Opera|Firefox|FxiOS|UCBrowser|MiuiBrowser|HeyTapBrowser|YaBrowser|EdgA\/|DuckDuckGo|Brave/i.test(ua)) return "other";
  if (/Chrome\/\d+/i.test(ua)) return "chrome";
  return "other";
}

/** Android intent link that reopens the current address in Google Chrome (falls back to the same page). */
export function chromeIntentUrl(href: string): string {
  const url = new URL(href);
  return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

/** Paths reachable from email links outside the installed app (iOS opens those in Safari). */
export const INSTALL_EXEMPT_PATHS = ["/reset-password", "/email-confirmado"];

// ---- beforeinstallprompt capture (Android / Chromium) ----
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type PromptWindow = Window & { __zenInstallPrompt?: BeforeInstallPromptEvent | null };

/**
 * Chrome fires `beforeinstallprompt` once, often before the app's JavaScript has loaded.
 * This inline script runs first in <head> and keeps the event so the install button can use it later.
 */
export const INSTALL_BOOT_SCRIPT = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__zenInstallPrompt=e;window.dispatchEvent(new Event('zen-install-ready'))});`;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const INSTALLED_KEY = "zen_installed_at";

if (typeof window !== "undefined") {
  const w = window as PromptWindow;
  if (w.__zenInstallPrompt) deferredPrompt = w.__zenInstallPrompt;
  window.addEventListener("zen-install-ready", () => {
    deferredPrompt = w.__zenInstallPrompt ?? null;
    listeners.forEach((l) => l());
  });
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    try {
      localStorage.setItem(INSTALLED_KEY, new Date().toISOString());
    } catch {
      /* ignore */
    }
    listeners.forEach((l) => l());
  });
}

export function getDeferredPrompt() {
  if (!deferredPrompt && typeof window !== "undefined") {
    deferredPrompt = (window as PromptWindow).__zenInstallPrompt ?? null;
  }
  return deferredPrompt;
}
export function clearDeferredPrompt() {
  deferredPrompt = null;
  if (typeof window !== "undefined") (window as PromptWindow).__zenInstallPrompt = null;
}

/** Resolves with the install prompt if the browser offers one within `ms`, otherwise null. */
export function waitForInstallPrompt(ms: number): Promise<BeforeInstallPromptEvent | null> {
  const now = getDeferredPrompt();
  if (now) return Promise.resolve(now);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      off();
      resolve(getDeferredPrompt());
    }, ms);
    const off = onInstallStateChange(() => {
      const p = getDeferredPrompt();
      if (!p) return;
      clearTimeout(timer);
      off();
      resolve(p);
    });
  });
}
export function onInstallStateChange(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
export function wasInstalledFromThisBrowser(): boolean {
  try {
    return !!localStorage.getItem(INSTALLED_KEY);
  } catch {
    return false;
  }
}

/** Chromium can report whether this PWA is already installed (needs related_applications in the manifest). */
export async function detectInstalledRelatedApp(): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
  if (!nav.getInstalledRelatedApps) return false;
  try {
    const apps = await nav.getInstalledRelatedApps();
    return apps.length > 0;
  } catch {
    return false;
  }
}
