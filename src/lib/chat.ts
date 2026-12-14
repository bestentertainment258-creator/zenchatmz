import { infiniteQueryOptions, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fileExt, randomId, type Message } from "./zen";

export type MessageKind = "text" | "image" | "video" | "file" | "audio";
export type Tick = "pending" | "sent" | "delivered" | "read";

type HistoryCursor = { created_at: string; id: string } | null;
export const historyQuery = (conversationId: string) => infiniteQueryOptions({
  queryKey: ["messages", conversationId, "history"],
  initialPageParam: null as HistoryCursor,
  queryFn: async ({ pageParam }): Promise<Message[]> => {
    let query = supabase.from("messages")
      .select("*, message_attachments(*), message_reactions(*)")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);
    if (pageParam) query = query.or(`created_at.lt.${pageParam.created_at},and(created_at.eq.${pageParam.created_at},id.lt.${pageParam.id})`);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as Message[];
  },
  getNextPageParam: (last): HistoryCursor | undefined => {
    const oldest = last.at(-1);
    return last.length === 100 && oldest ? { created_at: oldest.created_at, id: oldest.id } : undefined;
  },
});

export const messagesQuery = (conversationId: string) =>
  queryOptions({
    queryKey: ["messages", conversationId],
    queryFn: async (): Promise<Message[]> => {
      const { data, error } = await supabase
        .from("messages")
        .select("*, message_attachments(*), message_reactions(*)")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return ((data ?? []) as Message[]).reverse();
    },
  });

export const peersQuery = (conversationId: string) =>
  queryOptions({
    queryKey: ["peers", conversationId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("conversation_peers", { conv: conversationId });
      if (error) throw error;
      return data ?? [];
    },
  });

export const membershipQuery = (conversationId: string, userId: string | undefined) =>
  queryOptions({
    queryKey: ["membership", conversationId, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversation_members")
        .select("*")
        .eq("conversation_id", conversationId)
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const blockedByMeQuery = (otherId: string | null | undefined) =>
  queryOptions({
    queryKey: ["blocked", otherId],
    enabled: !!otherId,
    queryFn: async () => {
      const { data } = await supabase.from("blocked_users").select("blocked_id").eq("blocked_id", otherId!).maybeSingle();
      return !!data;
    },
  });

/** Live updates for one open conversation: new/edited messages, reactions, and read state. */
export function useConversationLive(conversationId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ["messages", conversationId] });
      void qc.invalidateQueries({ queryKey: ["message-pins", conversationId] });
      void qc.invalidateQueries({ queryKey: ["peers", conversationId] });
      void qc.invalidateQueries({ queryKey: ["membership", conversationId] });
      void qc.invalidateQueries({ queryKey: ["conversations"] });
    };
    const scheduleRefresh = () => { clearTimeout(retry); retry = setTimeout(refresh, 150); };
    const channel = supabase
      .channel(`chat:${conversationId}`, { config: { private: true } })
      .on("broadcast", { event: "changed" }, scheduleRefresh)
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        const cached = qc.getQueryState(["messages", conversationId, "history"]);
        if (subscribed || (cached?.fetchStatus !== "fetching" && Date.now() - (cached?.dataUpdatedAt ?? 0) > 10_000)) scheduleRefresh();
        subscribed = true;
      });
    const onFocus = () => { if (document.visibilityState === "visible") scheduleRefresh(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", onFocus);
      supabase.removeChannel(channel);
    };
  }, [conversationId, qc]);
}

/** Typing indicator over a broadcast channel (nothing is stored). */
export function useTyping(conversationId: string, userId: string | undefined) {
  const [typing, setTyping] = useState<Record<string, number>>({});
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`typing-${conversationId}`, { config: { broadcast: { self: false } } });
    channel
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const p = payload as { user_id?: string; stop?: boolean };
        if (!p.user_id || p.user_id === userId) return;
        setTyping((t) => {
          const next = { ...t };
          if (p.stop) delete next[p.user_id!];
          else next[p.user_id!] = Date.now();
          return next;
        });
      })
      .subscribe();
    channelRef.current = channel;
    const sweep = setInterval(() => {
      setTyping((t) => {
        const now = Date.now();
        const entries = Object.entries(t).filter(([, at]) => now - at < 4000);
        return entries.length === Object.keys(t).length ? t : Object.fromEntries(entries);
      });
    }, 1000);
    return () => {
      clearInterval(sweep);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [conversationId, userId]);

  const notify = useCallback(
    (stop = false) => {
      const now = Date.now();
      if (!stop && now - lastSent.current < 2000) return;
      lastSent.current = stop ? 0 : now;
      channelRef.current?.send({ type: "broadcast", event: "typing", payload: { user_id: userId, stop } });
    },
    [userId],
  );

  return { typingIds: Object.keys(typing), notify };
}

export function tickFor(msg: Pick<Message, "created_at">, peers: { last_delivered_at: string | null; last_read_at: string | null }[]): Tick {
  if (!peers.length) return "sent";
  const t = new Date(msg.created_at).getTime();
  if (peers.every((p) => p.last_read_at && new Date(p.last_read_at).getTime() >= t)) return "read";
  if (peers.every((p) => p.last_delivered_at && new Date(p.last_delivered_at).getTime() >= t)) return "delivered";
  return "sent";
}

export function kindForFile(file: File): MessageKind {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return "file";
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export async function sendText(conversationId: string, senderId: string, body: string, replyToId: string | null) {
  const { error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, sender_id: senderId, kind: "text", body, reply_to_id: replyToId });
  if (error) throw error;
}

export async function sendFile(opts: {
  conversationId: string;
  senderId: string;
  file: Blob;
  fileName: string;
  kind: MessageKind;
  caption?: string | undefined;
  replyToId?: string | null | undefined;
  durationSeconds?: number | undefined;
}) {
  if (opts.file.size > MAX_FILE_BYTES) throw new Error("O ficheiro deve ter no máximo 50 MB.");
  const path = `${opts.conversationId}/${randomId()}.${fileExt(opts.fileName)}`;
  const mime = opts.file.type || "application/octet-stream";
  const up = await supabase.storage.from("chat-media").upload(path, opts.file, { contentType: mime, upsert: false });
  if (up.error) throw up.error;
  const msgId = randomId();
  const body = opts.kind === "file" ? opts.fileName : (opts.caption ?? "");
  const ins = await supabase.from("messages").insert({
    id: msgId,
    conversation_id: opts.conversationId,
    sender_id: opts.senderId,
    kind: opts.kind,
    body,
    reply_to_id: opts.replyToId ?? null,
  });
  if (ins.error) throw ins.error;
  const att = await supabase.from("message_attachments").insert({
    message_id: msgId,
    storage_path: path,
    file_name: opts.fileName,
    mime_type: mime,
    size_bytes: opts.file.size,
    duration_seconds: opts.durationSeconds ?? null,
  });
  if (att.error) throw att.error;
}

/** Re-sends a message into other conversations; files are copied so each chat keeps its own copy. */
export async function forwardMessage(msg: Message, targetIds: string[], senderId: string) {
  for (const conv of targetIds) {
    const msgId = randomId();
    const ins = await supabase
      .from("messages")
      .insert({ id: msgId, conversation_id: conv, sender_id: senderId, kind: msg.kind, body: msg.body, forwarded: true });
    if (ins.error) throw ins.error;
    for (const a of msg.message_attachments) {
      const newPath = `${conv}/${randomId()}.${fileExt(a.file_name || a.storage_path)}`;
      const cp = await supabase.storage.from("chat-media").copy(a.storage_path, newPath);
      if (cp.error) throw cp.error;
      const att = await supabase.from("message_attachments").insert({
        message_id: msgId,
        storage_path: newPath,
        file_name: a.file_name,
        mime_type: a.mime_type,
        size_bytes: a.size_bytes,
        duration_seconds: a.duration_seconds,
      });
      if (att.error) throw att.error;
    }
  }
}

export async function markRead(conversationId: string, userId: string) {
  await supabase
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString(), last_delivered_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDuration(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
export const EMOJIS = [
  "😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","😉","😍","🥰","😘","😋","😜","🤪","😎","🤩",
  "🥳","😏","😌","😔","😢","😭","😤","😡","🤯","😳","🥺","😱","🤔","🤫","🙄","😴","🤗","🤝","👍","👎",
  "👏","🙌","🙏","💪","👋","✌️","🤞","👌","❤️","🧡","💛","💚","💙","💜","🖤","💔","💯","🔥","✨","🎉",
  "🎂","🌹","🌍","☀️","🌙","⭐","⚽","🎵","📷","💡","✅","❌","🇲🇿",
];
