import { supabase } from "@/integrations/supabase/client";

const NO_PERSIST = "zen_no_persist";
const ALIVE = "zen_session_alive";

/** "Manter sessão iniciada" unchecked: the session ends when the app is closed. */
export function setKeepSignedIn(keep: boolean) {
  try {
    if (keep) localStorage.removeItem(NO_PERSIST);
    else localStorage.setItem(NO_PERSIST, "1");
    sessionStorage.setItem(ALIVE, "1");
  } catch {
    /* ignore */
  }
}

const PENDING_KEEP = "zen_pending_keep";

/**
 * Email-link sign-in finishes in whichever tab opens the link, so the "Manter sessão iniciada"
 * choice is parked here and applied by the tab that receives the session.
 */
export function rememberKeepChoice(keep: boolean) {
  try {
    localStorage.setItem(PENDING_KEEP, keep ? "1" : "0");
  } catch {
    /* ignore */
  }
}

/** Applies a parked choice once a session exists in this tab. */
export function applyPendingKeepChoice(hasSession: boolean) {
  try {
    const pending = localStorage.getItem(PENDING_KEEP);
    if (pending === null || !hasSession) return;
    localStorage.removeItem(PENDING_KEEP);
    setKeepSignedIn(pending === "1");
  } catch {
    /* ignore */
  }
}

export async function enforceSessionPreference() {
  try {
    const { data } = await supabase.auth.getSession();
    applyPendingKeepChoice(!!data.session);
    if (localStorage.getItem(NO_PERSIST) && !sessionStorage.getItem(ALIVE)) {
      localStorage.removeItem(NO_PERSIST);
      await supabase.auth.signOut();
    }
    sessionStorage.setItem(ALIVE, "1");
  } catch {
    /* ignore */
  }
}
