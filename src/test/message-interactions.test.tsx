import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMessageGestures } from "@/hooks/use-message-gestures";
import { messagePermissions, receiptState } from "@/lib/message-actions";
import { MessageBubble } from "@/components/zen/chat/MessageBubble";
import type { Message } from "@/lib/zen";
vi.mock("@/components/zen/chat/Attachments", () => ({ AttachmentView: () => <button>Ver foto</button> }));
class TestPointerEvent extends MouseEvent {
  pointerId: number; isPrimary: boolean;
  constructor(type: string, init: MouseEventInit & { pointerId?: number; isPrimary?: boolean } = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.isPrimary = init.isPrimary ?? true; }
}
const message: Message = { id: "m1", conversation_id: "chat", sender_id: "me", kind: "text", body: "Olá", created_at: "2026-12-14T05:00:00Z", reply_to_id: null, deleted_at: null, edited_at: null, forwarded: false, message_attachments: [], message_reactions: [] };
const menu = vi.fn(), reactions = vi.fn(), reply = vi.fn();
function Harness({ disabled = false }: { disabled?: boolean }) {
  const { handlers } = useMessageGestures({ disabled, onMenu: menu, onReactions: reactions, onReply: reply });
  return <div data-testid="message" {...handlers}>Olá<button>Ver foto</button></div>;
}
const down = (el: HTMLElement, x = 20, y = 20) => fireEvent.pointerDown(el, { pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y });
const move = (el: HTMLElement, x: number, y: number) => fireEvent.pointerMove(el, { pointerId: 1, isPrimary: true, clientX: x, clientY: y });
const up = (el: HTMLElement, x = 20, y = 20) => fireEvent.pointerUp(el, { pointerId: 1, isPrimary: true, clientX: x, clientY: y });
beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); vi.stubGlobal("PointerEvent", TestPointerEvent); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe("Message gestures", () => {
  it("single tap does not open any action or change message state", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); up(el); act(() => vi.advanceTimersByTime(600)); expect(menu).not.toHaveBeenCalled(); expect(reactions).not.toHaveBeenCalled(); expect(reply).not.toHaveBeenCalled(); });
  it("double tap within 300ms opens reactions only", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); up(el); act(() => vi.advanceTimersByTime(200)); down(el); up(el); expect(reactions).toHaveBeenCalledTimes(1); expect(menu).not.toHaveBeenCalled(); expect(reply).not.toHaveBeenCalled(); });
  it("two slower taps are not a double tap", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); up(el); act(() => vi.advanceTimersByTime(301)); down(el); up(el); expect(reactions).not.toHaveBeenCalled(); });
  it("a 500ms hold opens the contextual menu once", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); act(() => vi.advanceTimersByTime(500)); up(el); expect(menu).toHaveBeenCalledTimes(1); expect(reactions).not.toHaveBeenCalled(); });
  it("a right swipe of 64px replies without opening a menu", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); move(el, 84, 22); act(() => vi.advanceTimersByTime(600)); up(el, 84, 22); expect(reply).toHaveBeenCalledTimes(1); expect(menu).not.toHaveBeenCalled(); expect(reactions).not.toHaveBeenCalled(); });
  it("a short swipe does not reply", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); move(el, 65, 22); up(el, 65, 22); expect(reply).not.toHaveBeenCalled(); });
  it("vertical scrolling cancels all gestures even when followed by horizontal movement", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); move(el, 23, 80); move(el, 110, 80); act(() => vi.advanceTimersByTime(600)); up(el, 110, 80); expect(menu).not.toHaveBeenCalled(); expect(reply).not.toHaveBeenCalled(); expect(reactions).not.toHaveBeenCalled(); });
  it("left swipes do not trigger replies", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el, 100); move(el, 20, 20); up(el); expect(reply).not.toHaveBeenCalled(); });
  it("cancelled touches do not open a menu", () => { render(<Harness />); const el = screen.getByTestId("message"); down(el); fireEvent.pointerCancel(el); act(() => vi.advanceTimersByTime(600)); expect(menu).not.toHaveBeenCalled(); });
  it("right-click opens the same menu", () => { render(<Harness />); fireEvent.contextMenu(screen.getByTestId("message")); expect(menu).toHaveBeenCalledTimes(1); });
  it("media controls keep their existing tap behavior", () => { render(<Harness />); const el = screen.getByRole("button"); down(el); act(() => vi.advanceTimersByTime(600)); up(el); expect(menu).not.toHaveBeenCalled(); });
  it("deleted and pending messages cannot trigger gestures", () => { render(<Harness disabled />); const el = screen.getByTestId("message"); down(el); act(() => vi.advanceTimersByTime(600)); up(el); fireEvent.contextMenu(el); expect(menu).not.toHaveBeenCalled(); });
  it("the real bubble persists the selected double-tap reaction through its action callback", () => {
    const react = vi.fn(); render(<MessageBubble msg={message} mine tick="sent" myId="me" replyTo={undefined} replyName="" onOpenActions={menu} onReact={react} onJumpTo={vi.fn()} onReply={reply} />);
    const el = screen.getByRole("group"); down(el); up(el); down(el); up(el);
    fireEvent.click(screen.getByRole("button", { name: "Reagir ❤️" }));
    expect(react).toHaveBeenCalledWith(message, "❤️"); expect(menu).not.toHaveBeenCalled();
  });
  it("touching the quoted message navigates to the original without opening a menu", () => {
    const jump = vi.fn(); render(<MessageBubble msg={message} mine tick="sent" myId="me" replyTo={{ ...message, id: "original" }} replyName="Você" onOpenActions={menu} onReact={vi.fn()} onJumpTo={jump} />);
    const el = screen.getByRole("link"); down(el); up(el); fireEvent.click(el); expect(jump).toHaveBeenCalledWith("original"); expect(menu).not.toHaveBeenCalled();
  });
});
describe("Message action permissions", () => {
  it("only the sender can edit a text message", () => { expect(messagePermissions(message, "me").edit).toBe(true); expect(messagePermissions(message, "peer").edit).toBe(false); });
  it("non-text messages cannot be edited", () => { expect(messagePermissions({ ...message, kind: "image" }, "me").edit).toBe(false); });
  it("only the sender can delete for everyone", () => { expect(messagePermissions(message, "me").delete).toBe(true); expect(messagePermissions(message, "peer").delete).toBe(false); });
  it("deleted messages cannot be edited, deleted or reacted to", () => { expect(messagePermissions({ ...message, deleted_at: "2026-12-14T05:01:00Z" }, "me")).toEqual({ interact: false, edit: false, delete: false }); });
  it("pending messages cannot run database actions", () => { expect(messagePermissions(message, "me", true).interact).toBe(false); });
  it("delivery is shown only when the delivery watermark reaches the message", () => { expect(receiptState(message.created_at, { last_delivered_at: "2026-12-14T05:00:01Z", last_read_at: null })).toBe("delivered"); expect(receiptState(message.created_at, { last_delivered_at: "2026-12-14T04:59:59Z", last_read_at: null })).toBe("sent"); });
  it("read information respects unavailable/disabled receipts", () => { expect(receiptState(message.created_at, { last_delivered_at: message.created_at, last_read_at: null })).toBe("delivered"); expect(receiptState(message.created_at, { last_delivered_at: message.created_at, last_read_at: message.created_at })).toBe("read"); });
});
