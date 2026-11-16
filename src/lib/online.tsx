import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

const OnlineCtx = createContext<Set<string>>(new Set());

/** Joins the shared presence room so others can see who is online right now. */
export function OnlineProvider({ userId, visible, children }: { userId: string; visible: boolean; children: ReactNode }) {
  const [online, setOnline] = useState<Set<string>>(new Set());
  useEffect(() => {
    const channel = supabase.channel("zen-online", { config: { presence: { key: userId } } });
    channel
      .on("presence", { event: "sync" }, () => {
        setOnline(new Set(Object.keys(channel.presenceState())));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && visible) channel.track({ at: Date.now() });
      });
    const beat = () => supabase.rpc("touch_last_seen").then(() => undefined);
    beat();
    supabase.rpc("mark_delivered").then(() => undefined);
    const t = setInterval(beat, 60_000);
    return () => {
      clearInterval(t);
      beat();
      supabase.removeChannel(channel);
    };
  }, [userId, visible]);
  return <OnlineCtx.Provider value={online}>{children}</OnlineCtx.Provider>;
}

export function useIsOnline(id: string | null | undefined) {
  const set = useContext(OnlineCtx);
  return !!id && set.has(id);
}
