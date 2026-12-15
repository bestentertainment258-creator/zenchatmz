import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Message } from "@/lib/zen";

const state = vi.hoisted(() => ({ messages: [] as Message[], conversation: "chat-a" }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options, useParams: () => ({ id: state.conversation }) }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: () => ({ data: [] }),
  useInfiniteQuery: () => ({ data: { pages: [[...state.messages].reverse()] }, isLoading: false, hasNextPage: false }),
}));
vi.mock("@/lib/zen", () => ({
  useMe: () => ({ data: { user: { id: "me" } } }),
  useProfile: () => ({ data: { full_name: "Contacto" } }),
  randomId: () => "outgoing",
  errorText: String,
}));
vi.mock("@/lib/chat", () => ({
  historyQuery: vi.fn(), peersQuery: vi.fn(), membershipQuery: vi.fn(), blockedByMeQuery: vi.fn(),
  useConversationLive: vi.fn(), useTyping: () => ({ typingIds: [], notify: vi.fn() }),
  tickFor: () => "sent", kindForFile: () => "file", sendFile: vi.fn(), forwardMessage: vi.fn(),
  markRead: () => Promise.resolve(), QUICK_REACTIONS: [],
}));
vi.mock("@/lib/online", () => ({ useIsOnline: () => false }));
vi.mock("@/lib/block", () => ({ blockUser: vi.fn(), unblockUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert: () => Promise.resolve({ error: null }) }) } }));
vi.mock("@/components/zen/calls/CallProvider", () => ({ useCalls: () => ({ busy: false, active: null, start: vi.fn() }) }));
vi.mock("@/lib/offline", () => ({ enqueueText: () => Promise.resolve(), flushTexts: () => Promise.resolve(), pendingTexts: () => Promise.resolve([]), OFFLINE_EVENT: "zen-offline-changed" }));
vi.mock("@/components/zen/OfflineStatus", () => ({ useConnection: () => ({ online: true, syncing: false }), OfflineStatus: () => null }));
vi.mock("@/components/zen/chat/MessageInfo", () => ({ MessageInfo: () => null }));
vi.mock("@/components/zen/Avatar", () => ({ ZenAvatar: () => null }));
vi.mock("@/components/zen/chat/MessageBubble", () => ({ MessageBubble: () => <div /> }));
vi.mock("@/components/zen/chat/ForwardSheet", () => ({ ForwardSheet: () => null }));
vi.mock("@/components/zen/UserProfileSheet", () => ({ UserProfileSheet: () => null }));
vi.mock("@/components/zen/chat/Composer", () => ({ Composer: ({ onSendText }: { onSendText: (text: string) => Promise<void> }) => <button onClick={() => void onSendText("Olá")}>Enviar teste</button> }));

import { Route } from "@/routes/_authenticated/_app/conversa.$id";

function message(id: string): Message {
  return { id, conversation_id: "chat-a", sender_id: "peer", kind: "text", body: "Olá", created_at: "2026-12-01T00:00:00Z", reply_to_id: null, deleted_at: null, edited_at: null, forwarded: false, message_attachments: [], message_reactions: [] };
}

describe("Chat message position", () => {
  beforeEach(() => {
    state.messages = Array.from({ length: 30 }, (_, i) => message(String(i)));
    state.conversation = "chat-a";
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => state.messages.length * 100 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 600 });
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  const openPage = () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing chat page");
    return { Page, view: render(<Page />) };
  };

  it("opens on the latest messages", () => {
    openPage();
    expect(screen.getByRole("region").scrollTop).toBe(3000);
  });

  it("does not move history reading when a message arrives, then jumps on request", () => {
    const { Page, view } = openPage();
    const scroller = screen.getByRole("region");
    scroller.scrollTop = 400;
    fireEvent.scroll(scroller);
    state.messages = [...state.messages, message("incoming")];
    view.rerender(<Page />);
    expect(scroller.scrollTop).toBe(400);
    fireEvent.click(screen.getByRole("button", { name: "Novas mensagens — ir para o final" }));
    expect(scroller.scrollTop).toBe(3100);
  });

  it("follows incoming messages while at the bottom", () => {
    const { Page, view } = openPage();
    state.messages = [...state.messages, message("incoming")];
    view.rerender(<Page />);
    expect(screen.getByRole("region").scrollTop).toBe(3100);
  });

  it("sending a message returns from history to the newest message", async () => {
    openPage();
    const scroller = screen.getByRole("region");
    scroller.scrollTop = 400;
    fireEvent.scroll(scroller);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enviar teste" })); });
    expect(scroller.scrollTop).toBe(3000);
  });

  it("resets to the newest messages when switching conversations", () => {
    const { Page, view } = openPage();
    const scroller = screen.getByRole("region");
    scroller.scrollTop = 400;
    fireEvent.scroll(scroller);
    state.conversation = "chat-b";
    state.messages = Array.from({ length: 40 }, (_, i) => message(String(i)));
    view.rerender(<Page />);
    expect(scroller.scrollTop).toBe(4000);
  });
});