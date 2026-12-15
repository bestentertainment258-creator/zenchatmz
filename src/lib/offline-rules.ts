export function offlinePath(path: string) {
  return ["/conversas", "/momentos", "/chamadas"].includes(path) || /^\/conversa\/[^/]+$/.test(path);
}
const KEYS = new Set(["conversations", "messages", "membership", "conv-members", "conversation-info", "group-members", "message-pins", "peers", "blocked", "profile", "moments", "call-history"]);
export function offlineQueryKey(key: readonly unknown[]) { return typeof key[0] === "string" && KEYS.has(key[0]); }
export function activeMoment<T extends { expires_at: string }>(moment: T, now = Date.now()) { return Date.parse(moment.expires_at) > now; }
/** Stable IDs make a replay after a lost response safe; never silently replace content. */
export function isConfirmedReplay(code: string | undefined) { return code === "23505"; }