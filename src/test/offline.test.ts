import "fake-indexeddb/auto";
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { deserialize, serialize } from "node:v8";
const api = vi.hoisted(() => ({ id: "account-a", online: true, insert: vi.fn(), existing: vi.fn(), verified: true }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: api.id, email_confirmed_at: "2026-01-01" } } } }),
    getUser: async () => ({ data: { user: api.verified ? { id: api.id } : null }, error: null }),
  },
  from: () => ({ insert: api.insert, select: () => ({ eq: () => ({ maybeSingle: api.existing }) }) }),
} }));
import { restoreOffline, trackOffline, finishLocalWrites, forgetOffline, enqueueText, flushTexts, pendingTexts, offlineSession } from "@/lib/offline";
import { localRecords, saveRecord, queuedTexts } from "@/lib/offline-store";
import { activeMoment, offlinePath, offlineQueryKey } from "@/lib/offline-rules";

const message = { id: "stable-id", account: "account-a", conversation_id: "chat", body: "Olá offline", created_at: "2026-12-15T00:00:00Z", reply_to_id: null };
function client() { return new QueryClient({ defaultOptions: { queries: { retry: false } } }); }
beforeEach(async () => {
  if (!globalThis.structuredClone) vi.stubGlobal("structuredClone", (value: unknown) => deserialize(serialize(value)));
  await forgetOffline();
  api.id = "account-a"; api.online = true; api.verified = true;
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => api.online });
  window.history.replaceState({}, "", "/conversas");
  api.insert.mockReset().mockResolvedValue({ error: null }); api.existing.mockReset();
});
afterEach(async () => { await forgetOffline(); });

describe("Offline scope and expiry", () => {
  it("prepares only the requested sections and chat detail", () => {
    for (const path of ["/conversas", "/momentos", "/chamadas", "/conversa/chat"]) expect(offlinePath(path)).toBe(true);
    for (const path of ["/definicoes", "/auth", "/nova-conversa", "/perfil-inicial", "/~oauth", "/conversa/chat/other"]) expect(offlinePath(path)).toBe(false);
    expect(offlineQueryKey(["private-info"])).toBe(false);
    expect(offlineQueryKey(["live-calls"])).toBe(false);
    expect(offlineQueryKey(["file-url"])).toBe(false);
  });
  it("never treats expired Momentos as current", () => {
    expect(activeMoment({ expires_at: "2026-12-15T01:00:00Z" }, Date.parse("2026-12-15T01:00:00Z"))).toBe(false);
    expect(activeMoment({ expires_at: "2026-12-15T01:00:01Z" }, Date.parse("2026-12-15T01:00:00Z"))).toBe(true);
  });
});
describe("Local data privacy", () => {
  it("persists history and Set/Map values, without credentials or private account fields", async () => {
    const qc = client(); await restoreOffline(qc); const stop = trackOffline(qc);
    qc.setQueryData(["me"], { user: { id: api.id, email: "private", token: "secret" }, profile: { onboarded: true }, private: { phone: "private" }, settings: { theme: "roxo" } });
    qc.setQueryData(["moments", api.id], { mine: [], others: [], seen: new Set(["seen"]), viewCounts: new Map([["moment", 2]]) });
    await finishLocalWrites(); stop();
    const rows = await localRecords();
    expect(JSON.stringify(rows)).not.toContain("secret"); expect(JSON.stringify(rows)).not.toContain("private");
    api.online = false; const reloaded = client(); await restoreOffline(reloaded);
    expect(reloaded.getQueryData(["moments", api.id])).toEqual({ mine: [], others: [], seen: new Set(["seen"]), viewCounts: new Map([["moment", 2]]) });
    expect((await offlineSession("/conversas"))?.id).toBe(api.id);
    expect(await offlineSession("/definicoes")).toBeNull();
  });
  it("isolates accounts and clears local data and pending texts on sign-out", async () => {
    const qc = client(); await restoreOffline(qc); await enqueueText(message);
    await saveRecord({ key: 'account-a:["conversations"]', account: "account-a", value: ["private chat"], savedAt: Date.now() });
    api.id = "account-b"; await restoreOffline(qc);
    expect(qc.getQueryData(["conversations"])).toBeUndefined(); expect(await queuedTexts(api.id)).toEqual([]);
    await expect(enqueueText(message)).rejects.toThrow("Inicie sessão");
    await forgetOffline(); expect(await localRecords()).toEqual([]); expect(await queuedTexts("account-a")).toEqual([]);
  });
});
describe("Text outbox", () => {
  it("keeps text after offline reload and sends it once after reconnecting", async () => {
    const qc = client(); await restoreOffline(qc); api.online = false;
    await enqueueText(message); await flushTexts(qc);
    expect(api.insert).not.toHaveBeenCalled();
    const reloaded = client(); await restoreOffline(reloaded);
    expect(await pendingTexts(api.id)).toEqual([message]);
    api.online = true; await Promise.all([flushTexts(reloaded), flushTexts(reloaded)]);
    expect(api.insert).toHaveBeenCalledTimes(1); expect(api.insert.mock.calls[0]?.[0].id).toBe("stable-id");
    expect(await pendingTexts(api.id)).toEqual([]);
  });
  it("retains a lost response, retries the same ID, and checks the authoritative duplicate", async () => {
    const qc = client(); await restoreOffline(qc); await enqueueText(message);
    api.insert.mockResolvedValueOnce({ error: { code: "network" } }); await flushTexts(qc);
    expect(await pendingTexts(api.id)).toHaveLength(1);
    api.insert.mockResolvedValueOnce({ error: { code: "23505" } });
    api.existing.mockResolvedValue({ error: null, data: { id: message.id, sender_id: api.id, conversation_id: "chat", body: message.body } });
    await flushTexts(qc); expect(await pendingTexts(api.id)).toEqual([]);
    expect(api.insert.mock.calls.map((args) => args[0].id)).toEqual(["stable-id", "stable-id"]);
  });
  it("does not replay for an unverified online session", async () => {
    const qc = client(); await restoreOffline(qc); await enqueueText(message); api.verified = false;
    await flushTexts(qc); expect(api.insert).not.toHaveBeenCalled(); expect(await pendingTexts(api.id)).toHaveLength(1);
  });
  it("retains permission failures as failed, never as sent", async () => {
    const qc = client(); await restoreOffline(qc); await enqueueText(message);
    api.insert.mockResolvedValue({ error: { code: "42501" } }); await flushTexts(qc); await flushTexts(qc);
    expect((await pendingTexts(api.id))[0]?.failure).toContain("Verifique o acesso"); expect(api.insert).toHaveBeenCalledTimes(1);
  });
});