import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { connected, cachedValue } from "./offline";

export type Call = Tables<"calls">;

export const liveCallsQuery = (userId: string) => queryOptions({
  queryKey: ["live-calls", userId],
  queryFn: async () => {
    if (!connected()) return null;
    const expiry = await supabase.rpc("expire_my_calls");
    if (expiry.error) throw expiry.error;
    const { data, error } = await supabase.from("calls").select("*").or(`caller_id.eq.${userId},callee_id.eq.${userId}`).in("status", ["ringing", "accepted"]).order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    return data[0] ?? null;
  },
});

export const callHistoryQuery = (userId: string) => queryOptions({
  queryKey: ["call-history", userId],
  networkMode: "always",
  queryFn: async () => {
    if (!connected()) return cachedValue<CallHistory>(["call-history", userId], []);
    const expiry = await supabase.rpc("expire_my_calls");
    if (expiry.error) throw expiry.error;
    const { data, error } = await supabase.from("calls").select("*").or(`caller_id.eq.${userId},callee_id.eq.${userId}`).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    const ids = [...new Set(data.flatMap((call) => [call.caller_id, call.callee_id]))];
    const profiles = ids.length ? await supabase.from("profiles").select("id,full_name,avatar_url").in("id", ids) : { data: [], error: null };
    if (profiles.error) throw profiles.error;
    const byId = new Map(profiles.data?.map((profile) => [profile.id, profile]));
    return data.map((call) => ({ ...call, peer: byId.get(call.caller_id === userId ? call.callee_id : call.caller_id) ?? null }));
  },
});
type CallHistory = (Call & { peer: { id: string; full_name: string; avatar_url: string | null } | null })[];