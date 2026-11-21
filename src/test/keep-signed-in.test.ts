import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));

import { applyPendingKeepChoice, rememberKeepChoice } from "@/lib/session-pref";

describe("'Manter sessão iniciada' with the email link", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("unchecked: the tab that opens the link ends the session when the app closes", () => {
    rememberKeepChoice(false);
    applyPendingKeepChoice(true);
    expect(localStorage.getItem("zen_no_persist")).toBe("1");
    expect(sessionStorage.getItem("zen_session_alive")).toBe("1");
  });

  it("checked: the session is kept", () => {
    rememberKeepChoice(true);
    applyPendingKeepChoice(true);
    expect(localStorage.getItem("zen_no_persist")).toBeNull();
  });

  it("does nothing until a session exists", () => {
    rememberKeepChoice(false);
    applyPendingKeepChoice(false);
    expect(localStorage.getItem("zen_no_persist")).toBeNull();
    expect(localStorage.getItem("zen_pending_keep")).toBe("0");
  });
});
