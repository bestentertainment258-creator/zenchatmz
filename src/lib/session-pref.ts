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

export async function enforceSessionPreference() {
  try {
    if (localStorage.getItem(NO_PERSIST) && !sessionStorage.getItem(ALIVE)) {
      localStorage.removeItem(NO_PERSIST);
      await supabase.auth.signOut();
    }
    sessionStorage.setItem(ALIVE, "1");
  } catch {
    /* ignore */
  }
}
