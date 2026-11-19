import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "./zen";

export interface ConversationRow {
  conversation_id: string;
  is_group: boolean;
  title: string | null;
  other_user_id: string | null;
  archived: boolean;
  muted: boolean;
  last_message_at: string;
  last_body: string | null;
  last_kind: string | null;
  last_sender_id: string | null;
  last_deleted: boolean | null;
  unread_count: number;
  group_avatar: string | null;
  other?: Profile | null;
}

export const conversationsQuery = queryOptions({
  queryKey: ["conversations"],
  queryFn: async (): Promise<ConversationRow[]> => {
    const { data, error } = await supabase.rpc("my_conversations");
    if (error) throw error;
    const rows = (data ?? []) as ConversationRow[];
    const ids = [...new Set(rows.map((r) => r.other_user_id).filter(Boolean))] as string[];
    let profiles: Profile[] = [];
    if (ids.length) {
      const res = await supabase.from("profiles").select("*").in("id", ids);
      profiles = (res.data ?? []) as Profile[];
    }
    const byId = new Map(profiles.map((p) => [p.id, p]));
    return rows.map((r) => ({ ...r, unread_count: Number(r.unread_count), other: r.other_user_id ? byId.get(r.other_user_id) ?? null : null }));
  },
});

export function useConversations() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`conv-list-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        qc.invalidateQueries({ queryKey: ["conversations"] });
        supabase.rpc("mark_delivered").then(() => undefined);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () =>
        qc.invalidateQueries({ queryKey: ["conversations"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);
  return useQuery(conversationsQuery);
}

export function previewText(kind: string | null, body: string | null, deleted: boolean | null) {
  if (deleted) return "🚫 Mensagem apagada";
  switch (kind) {
    case "image":
      return "📷 Foto";
    case "video":
      return "🎬 Vídeo";
    case "file":
      return `📄 ${body || "Documento"}`;
    case "audio":
      return "🎤 Mensagem de voz";
    case "text":
    case "system":
      return body ?? "";
    default:
      return "Nova conversa";
  }
}
