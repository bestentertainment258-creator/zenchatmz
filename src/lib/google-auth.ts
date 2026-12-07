import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberKeepChoice, applyPendingKeepChoice } from "@/lib/session-pref";

/** Called directly from a click so the managed preview popup stays user-initiated. */
export async function signInWithGoogle() {
  const resultPromise = lovable.auth.signInWithOAuth("google", {
    redirect_uri: window.location.origin,
    extraParams: { prompt: "select_account" },
  });
  rememberKeepChoice(true);
  const result = await resultPromise;
  if (result.error) throw result.error;
  if (result.redirected) return false;
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Não foi possível confirmar a sessão Google. Tente novamente.");
  applyPendingKeepChoice(true);
  return true;
}