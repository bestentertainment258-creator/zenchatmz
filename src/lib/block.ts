import { supabase } from "@/integrations/supabase/client";

export async function blockUser(me: string, other: string) {
  const { error } = await supabase.from("blocked_users").insert({ blocker_id: me, blocked_id: other });
  if (error && error.code !== "23505") throw error;
}

export async function unblockUser(me: string, other: string) {
  const { error } = await supabase.from("blocked_users").delete().eq("blocker_id", me).eq("blocked_id", other);
  if (error) throw error;
}
