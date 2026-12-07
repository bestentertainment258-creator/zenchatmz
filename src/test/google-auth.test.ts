import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ oauth: vi.fn(), getUser: vi.fn() }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: mocks.oauth } } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser } } }));
import { signInWithGoogle } from "@/lib/google-auth";

describe("Google account sign-in", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("opens Google's account chooser with a public same-origin return", async () => {
    mocks.oauth.mockResolvedValue({ redirected: true });
    const pending = signInWithGoogle();
    expect(mocks.oauth).toHaveBeenCalledWith("google", {
      redirect_uri: window.location.origin,
      extraParams: { prompt: "select_account" },
    });
    expect(await pending).toBe(false);
  });

  it("keeps the verified Google session when the app is reopened", async () => {
    localStorage.setItem("zen_no_persist", "1");
    mocks.oauth.mockResolvedValue({ redirected: false });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "google-user" } }, error: null });
    expect(await signInWithGoogle()).toBe(true);
    expect(localStorage.getItem("zen_no_persist")).toBeNull();
    expect(localStorage.getItem("zen_pending_keep")).toBeNull();
    expect(sessionStorage.getItem("zen_session_alive")).toBe("1");
  });

  it("does not enter the app before OAuth completes its redirect", async () => {
    mocks.oauth.mockResolvedValue({ redirected: true });
    expect(await signInWithGoogle()).toBe(false);
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(localStorage.getItem("zen_pending_keep")).toBe("1");
  });

  it("rejects an OAuth result with no validated user", async () => {
    mocks.oauth.mockResolvedValue({ redirected: false });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(signInWithGoogle()).rejects.toThrow("Não foi possível confirmar");
  });

  it("reports provider failure without entering the app", async () => {
    mocks.oauth.mockResolvedValue({ error: new Error("cancelled") });
    await expect(signInWithGoogle()).rejects.toThrow("cancelled");
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
});