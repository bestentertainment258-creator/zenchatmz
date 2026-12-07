import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Call = Tables<"calls">;

export const liveCallsQuery = (userId: string) => queryOptions({
  queryKey: ["live-calls", userId],
  queryFn: async () => {
    const expiry = await supabase.rpc("expire_my_calls");
    if (expiry.error) throw expiry.error;
    const { data, error } = await supabase.from("calls").select("*").or(`caller_id.eq.${userId},callee_id.eq.${userId}`).in("status", ["ringing", "accepted"]).order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    return data[0] ?? null;
  },
});

export const callHistoryQuery = (userId: string) => queryOptions({
  queryKey: ["call-history", userId],
  queryFn: async () => {
    await supabase.rpc("expire_my_calls");
    const { data, error } = await supabase.from("calls").select("*").or(`caller_id.eq.${userId},callee_id.eq.${userId}`).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return data;
  },
});