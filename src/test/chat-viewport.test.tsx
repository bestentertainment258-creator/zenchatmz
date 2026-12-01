import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useChatViewport } from "@/hooks/use-chat-viewport";

afterEach(() => vi.unstubAllGlobals());

it("fits the chat to the visible viewport when the mobile keyboard opens and closes", () => {
  const viewport = new EventTarget() as EventTarget & { height: number; offsetTop: number };
  viewport.height = 800;
  viewport.offsetTop = 0;
  vi.stubGlobal("visualViewport", viewport);
  const el = document.createElement("div");
  const { result } = renderHook(() => useChatViewport());
  result.current.current = el;
  act(() => {
    viewport.height = 480;
    viewport.offsetTop = 12;
    viewport.dispatchEvent(new Event("resize"));
  });
  expect(el.style.getPropertyValue("--chat-height")).toBe("480px");
  expect(el.style.getPropertyValue("--chat-top")).toBe("12px");
  act(() => {
    viewport.height = 800;
    viewport.offsetTop = 0;
    viewport.dispatchEvent(new Event("resize"));
  });
  expect(el.style.getPropertyValue("--chat-height")).toBe("800px");
  expect(el.style.getPropertyValue("--chat-top")).toBe("0px");
});