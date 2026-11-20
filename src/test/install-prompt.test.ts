import { describe, expect, it } from "vitest";
import { getDeferredPrompt, waitForInstallPrompt } from "@/lib/install";

describe("Android install button", () => {
  it("picks up an install prompt that the browser fires after the button is pressed", async () => {
    const pending = waitForInstallPrompt(1000);
    const ev = Object.assign(new Event("beforeinstallprompt"), {
      prompt: async () => {},
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    });
    window.dispatchEvent(ev);
    expect(await pending).toBe(ev);
  });

  it("uses an install prompt captured before the app loaded", () => {
    const early = new Event("beforeinstallprompt");
    (window as unknown as { __zenInstallPrompt: Event }).__zenInstallPrompt = early;
    window.dispatchEvent(new Event("zen-install-ready"));
    expect(getDeferredPrompt()).toBe(early);
  });
});
