import { type QueryClient, type Query } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { offlinePath, offlineQueryKey, isConfirmedReplay } from "./offline-rules";
import { clearLocalData, localRecords, readRecord, saveRecord, queuedTexts, saveQueuedText, removeQueuedText, type QueuedText } from "./offline-store";

export const connected = () => typeof navigator === "undefined" || navigator.onLine;
export const OFFLINE_EVENT = "zen-offline-changed";
export const notifyOffline = () => window.dispatchEvent(new Event(OFFLINE_EVENT));
let account: string | null = null;
let generation = 0;
let flushing: Promise<void> | null = null;
let synchronizing = false;
export const isSynchronizing = () => synchronizing;
export async function cachedValue<T>(key: readonly unknown[], fallback: T): Promise<T> {
  if (!account) return fallback;
  return (await readRecord(account, JSON.stringify(key)))?.value as T ?? fallback;
}
/** Restore only the current session's replicas, before protected routes load. */
export async function restoreOffline(qc: QueryClient) {
  if (typeof window === "undefined") return;
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id ?? null;
  if (account && account !== id) qc.clear();
  account = id;
  if (!id) return;
  try {
    const records = await localRecords();
    for (const record of records) {
      if (record.account !== id) continue;
      const key = JSON.parse(record.key.slice(id.length + 1)) as unknown[];
      if (key[0] === "me") {
        // Identity comes from the existing auth session, never our replica.
        const value = record.value as { profile: unknown; settings: unknown };
        if (!qc.getQueryData(key)) qc.setQueryData(key, { ...value, user: data.session?.user, private: null }, { updatedAt: record.savedAt });
      } else if (offlineQueryKey(key) && !qc.getQueryData(key)) qc.setQueryData(key, record.value, { updatedAt: record.savedAt });
    }
  } catch { /* Storage can be unavailable in private browsing; online still works. */ }
}
export async function offlineSession(path: string) {
  if (connected() || !offlinePath(path)) return null;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user.email_confirmed_at) return null;
  const record = await readRecord(session.user.id, JSON.stringify(["me"])).catch(() => undefined);
  const value = record?.value as { profile?: { onboarded?: boolean } } | undefined;
  return value?.profile?.onboarded ? session.user : null;
}
export function trackOffline(qc: QueryClient) {
  const persist = (query: Query) => {
    if (!connected() || !account || query.state.status !== "success") return;
    const key = query.queryKey;
    const value = query.state.data;
    if (!offlineQueryKey(key) && key[0] !== "me") return;
    if (key[0] !== "me" && !offlinePath(window.location.pathname)) return;
    const ownGeneration = generation;
    const id = account;
    let safeValue = value;
    if (key[0] === "me") {
      const me = value as { user?: { id: string }; profile?: unknown; settings?: { theme?: string; dark_mode?: boolean; show_online?: boolean } } | null;
      if (!me || me.user?.id !== id) return;
      safeValue = { profile: me.profile, settings: { theme: me.settings?.theme, dark_mode: me.settings?.dark_mode, show_online: me.settings?.show_online } };
    }
    // Serialize writes and clearing so a late write cannot resurrect another account's data.
    writes = writes.catch(() => undefined).then(async () => {
      if (generation !== ownGeneration || account !== id) return;
      await saveRecord({ key: `${id}:${JSON.stringify(key)}`, account: id, value: safeValue, savedAt: query.state.dataUpdatedAt });
    });
  };
  for (const query of qc.getQueryCache().getAll()) persist(query);
  const unsubscribe = qc.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "success") persist(event.query);
  });
  return unsubscribe;
}
let writes: Promise<unknown> = Promise.resolve();
export async function forgetOffline() {
  generation++;
  account = null;
  await writes.catch(() => undefined);
  await clearLocalData().catch(() => undefined);
  notifyOffline();
}
export async function enqueueText(message: QueuedText) {
  if (account !== message.account) throw new Error("Inicie sessão antes de guardar mensagens.");
  try { await saveQueuedText(message); }
  catch { throw new Error("Não foi possível guardar a mensagem neste dispositivo. Liberte espaço e tente novamente."); }
  notifyOffline();
}
export async function finishLocalWrites() { await writes; }
export async function pendingTexts(id: string) { return queuedTexts(id).catch(() => []); }
export function flushTexts(qc: QueryClient): Promise<void> {
  if (flushing) return flushing;
  flushing = flush(qc).finally(() => { flushing = null; synchronizing = false; notifyOffline(); });
  return flushing;
}
async function flush(qc: QueryClient) {
  if (!connected() || !account) return;
  const id = account;
  // Every replay revalidates online authentication. Tokens are never in the queue.
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== id || account !== id) return;
  const messages = await pendingTexts(id);
  if (!messages.length) return;
  synchronizing = true; notifyOffline();
  for (const message of messages) {
    if (!connected() || account !== id) break;
    if (message.failure) continue;
    const result = await supabase.from("messages").insert({ id: message.id, conversation_id: message.conversation_id, sender_id: id, kind: "text", body: message.body, reply_to_id: message.reply_to_id });
    if (result.error) {
      if (isConfirmedReplay(result.error.code)) {
        const existing = await supabase.from("messages").select("id,sender_id,conversation_id,body").eq("id", message.id).maybeSingle();
        if (existing.error || existing.data?.sender_id !== id || existing.data.conversation_id !== message.conversation_id || existing.data.body !== message.body) break;
      } else if (["42501", "23503", "23514", "P0001"].includes(result.error.code)) {
        await saveQueuedText({ ...message, failure: "Não foi possível enviar. Verifique o acesso à conversa." });
        notifyOffline(); continue;
      } else break;
    }
    // Refresh while the pending bubble is still visible, then remove it (no disappearing text).
    await qc.invalidateQueries({ queryKey: ["messages", message.conversation_id] });
    await qc.invalidateQueries({ queryKey: ["conversations"] });
    await removeQueuedText(message.id);
    notifyOffline();
  }
}