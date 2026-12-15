import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { beginCall, endCall } from "@/lib/calls.functions";
import { liveCallsQuery, type Call } from "@/lib/calls";
import type { CallKind } from "@/lib/call-rules";
import { checkCallPermissions } from "@/lib/call-controls";
import { errorText } from "@/lib/zen";
import { CallOverlay } from "./CallOverlay";
import { connected } from "@/lib/offline";

interface Controls {
  active: boolean;
  busy: boolean;
  start: (conversationId: string, kind: CallKind) => Promise<void>;
}
const CallContext = createContext<Controls | null>(null);
export function useCalls() {
  const controls = useContext(CallContext);
  if (!controls) throw new Error("CallProvider is required");
  return controls;
}

export function CallProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const qc = useQueryClient();
  const begin = useServerFn(beginCall);
  const end = useServerFn(endCall);
  const { data: call } = useQuery({ ...liveCallsQuery(userId), refetchInterval: 3000, refetchIntervalInBackground: true });
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const previous = useRef<Call | null>(null);
  const refresh = useCallback(async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["live-calls", userId] }), qc.invalidateQueries({ queryKey: ["call-history", userId] })]);
  }, [qc, userId]);

  useEffect(() => {
    let subscribed = false;
    const channel = supabase.channel(`calls:${userId}`, { config: { private: true } })
      .on("broadcast", { event: "changed" }, () => void refresh())
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          const state = qc.getQueryState(["live-calls", userId]);
          if (subscribed || (state && Date.now() - state.dataUpdatedAt > 10000 && state.fetchStatus !== "fetching")) void refresh();
          subscribed = true;
        }
      });
    const visible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", visible);
    return () => { void supabase.removeChannel(channel); document.removeEventListener("visibilitychange", visible); window.removeEventListener("online", visible); };
  }, [qc, refresh, userId]);

  useEffect(() => {
    if (previous.current && call === null) {
      const old = previous.current;
      void supabase.from("calls").select("status").eq("id", old.id).maybeSingle().then(({ data }) => {
        toast.info(data?.status === "missed" ? "Chamada não atendida" : data?.status === "rejected" ? "Chamada recusada" : data?.status === "cancelled" ? "Chamada cancelada" : "Chamada terminada");
      });
      void qc.invalidateQueries({ queryKey: ["call-history", userId] });
    }
    previous.current = call ?? null;
  }, [call, qc, userId]);

  useEffect(() => {
    if (!call || call.status !== "accepted") return;
    const ping = () => { void supabase.rpc("ping_call", { p_call: call.id }).then(({ error }) => { if (error) void refresh(); }); };
    ping();
    const timer = window.setInterval(ping, 15000);
    return () => window.clearInterval(timer);
  }, [call?.id, call?.status, refresh]);

  const run = async (action: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try { await action(); } catch (error) { toast.error(errorText(error)); }
    finally { locked.current = false; setBusy(false); }
  };
  const start = async (conversationId: string, kind: CallKind) => {
    if (!connected()) { toast.info("É necessária uma ligação à internet para realizar chamadas."); return; }
    if (call) { toast.info("Já está numa chamada."); return; }
    await run(async () => {
      await checkCallPermissions(kind === "video");
      const result = await begin({ data: { conversationId, kind } });
      qc.setQueryData(["live-calls", userId], result);
      await refresh();
    });
  };
  const answer = async (accept: boolean) => {
    if (!call) return;
    await run(async () => {
      if (accept) await checkCallPermissions(call.kind === "video");
      const result = await supabase.rpc("respond_call", { p_call: call.id, p_accept: accept });
      if (result.error) throw result.error;
      qc.setQueryData(["live-calls", userId], accept ? result.data : null);
      await refresh();
    });
  };
  const finish = async () => {
    if (!call) return;
    await run(async () => { await end({ data: { callId: call.id } }); qc.setQueryData(["live-calls", userId], null); await refresh(); });
  };

  return <CallContext.Provider value={{ active: Boolean(call), busy, start }}>{children}{call && <CallOverlay key={call.id} call={call} userId={userId} busy={busy} answer={answer} finish={finish} />}</CallContext.Provider>;
}