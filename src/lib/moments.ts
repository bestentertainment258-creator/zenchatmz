import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Moment, Profile } from "./zen";
import { connected, cachedValue } from "./offline";
import { activeMoment } from "./offline-rules";

export const MOMENT_BACKGROUNDS: { id: string; css: string }[] = [
  { id: "roxo", css: "linear-gradient(135deg,#7025F5,#087BF5)" },
  { id: "violeta", css: "linear-gradient(160deg,#4B16D9,#090D27)" },
  { id: "azul", css: "linear-gradient(135deg,#087BF5,#3FB8F5)" },
  { id: "laranja", css: "linear-gradient(135deg,#F2711C,#FFB23F)" },
  { id: "verde", css: "linear-gradient(135deg,#1FAA59,#2EC4A6)" },
  { id: "rosa", css: "linear-gradient(135deg,#E8487F,#E36BD0)" },
];

export function backgroundCss(id: string) {
  return (MOMENT_BACKGROUNDS.find((b) => b.id === id) ?? MOMENT_BACKGROUNDS[0]!).css;
}

export interface AuthorGroup {
  author: Profile | undefined;
  authorId: string;
  moments: Moment[];
  allSeen: boolean;
  latestAt: string;
}

export interface MomentsFeed {
  mine: Moment[];
  others: AuthorGroup[];
  seen: Set<string>;
  viewCounts: Map<string, number>;
}

export const momentsQuery = (myId: string | undefined) =>
  queryOptions({
    queryKey: ["moments", myId],
    enabled: !!myId,
    networkMode: "always",
    queryFn: async (): Promise<MomentsFeed> => {
      if (!connected()) {
        const saved = await cachedValue<MomentsFeed>(["moments", myId], { mine: [], others: [], seen: new Set(), viewCounts: new Map() });
        return { ...saved, mine: saved.mine.filter((m) => activeMoment(m)), others: saved.others.map((g) => ({ ...g, moments: g.moments.filter((m) => activeMoment(m)) })).filter((g) => g.moments.length > 0) };
      }
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase.from("moments").select("*").gt("expires_at", nowIso).order("created_at", { ascending: true });
      if (error) throw error;
      const moments = (data ?? []) as Moment[];
      const mine = moments.filter((m) => m.author_id === myId);
      const others = moments.filter((m) => m.author_id !== myId);
      const ids = moments.map((m) => m.id);
      const authorIds = [...new Set(others.map((m) => m.author_id))];
      const [profilesRes, viewsRes] = await Promise.all([
        authorIds.length ? supabase.from("profiles").select("*").in("id", authorIds) : Promise.resolve({ data: [] as Profile[], error: null }),
        ids.length ? supabase.from("moment_views").select("moment_id, viewer_id").in("moment_id", ids) : Promise.resolve({ data: [] as { moment_id: string; viewer_id: string }[], error: null }),
      ]);
      const profiles = new Map(((profilesRes.data ?? []) as Profile[]).map((p) => [p.id, p]));
      const views = viewsRes.data ?? [];
      const seen = new Set(views.filter((v) => v.viewer_id === myId).map((v) => v.moment_id));
      const viewCounts = new Map<string, number>();
      for (const v of views) if (v.viewer_id !== myId) viewCounts.set(v.moment_id, (viewCounts.get(v.moment_id) ?? 0) + 1);

      const groups = new Map<string, AuthorGroup>();
      for (const m of others) {
        const g = groups.get(m.author_id) ?? { author: profiles.get(m.author_id), authorId: m.author_id, moments: [], allSeen: true, latestAt: m.created_at };
        g.moments.push(m);
        if (!seen.has(m.id)) g.allSeen = false;
        g.latestAt = m.created_at;
        groups.set(m.author_id, g);
      }
      const list = [...groups.values()].filter((g) => g.author).sort((a, b) => b.latestAt.localeCompare(a.latestAt));
      return { mine, others: list, seen, viewCounts };
    },
  });

export function useMomentsLive() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`moments-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "moments" }, () => qc.invalidateQueries({ queryKey: ["moments"] }))
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);
}

export interface Viewer {
  viewer_id: string;
  viewed_at: string;
  profile: Profile | undefined;
  emoji: string | undefined;
}

/** Only the author can read this list (enforced by the backend). */
export async function fetchViewers(momentId: string): Promise<Viewer[]> {
  const [viewsRes, reactRes] = await Promise.all([
    supabase.from("moment_views").select("viewer_id, viewed_at").eq("moment_id", momentId).order("viewed_at", { ascending: false }),
    supabase.from("moment_reactions").select("user_id, emoji").eq("moment_id", momentId),
  ]);
  if (viewsRes.error) throw viewsRes.error;
  const views = viewsRes.data ?? [];
  const ids = views.map((v) => v.viewer_id);
  const profRes = ids.length ? await supabase.from("profiles").select("*").in("id", ids) : { data: [] as Profile[] };
  const profiles = new Map(((profRes.data ?? []) as Profile[]).map((p) => [p.id, p]));
  const reactions = new Map((reactRes.data ?? []).map((r) => [r.user_id, r.emoji]));
  return views.map((v) => ({ ...v, profile: profiles.get(v.viewer_id), emoji: reactions.get(v.viewer_id) }));
}
