import { describe, expect, it } from "vitest";
import { isAtChatBottom, shouldFollowMessages } from "@/lib/chat-scroll";

describe("Chat scrolling", () => {
  it("opens a conversation at its newest message", () => {
    expect(shouldFollowMessages(true, false, false)).toBe(true);
  });
  it("follows incoming messages when already at the bottom", () => {
    expect(shouldFollowMessages(false, true, false)).toBe(true);
  });
  it("preserves position when reading old messages", () => {
    expect(shouldFollowMessages(false, false, false)).toBe(false);
    expect(isAtChatBottom(200, 2000, 600)).toBe(false);
  });
  it("jumps to the sent message even from old history", () => {
    expect(shouldFollowMessages(false, false, true)).toBe(true);
  });
  it("recognizes the bottom before incoming content changes its height", () => {
    expect(isAtChatBottom(1400, 2000, 600)).toBe(true);
    expect(isAtChatBottom(1400, 2200, 600)).toBe(false);
  });
});