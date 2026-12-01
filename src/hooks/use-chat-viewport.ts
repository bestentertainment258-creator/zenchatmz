import { useLayoutEffect, useRef } from "react";

/** Follow the visible viewport, including keyboards that do not resize 100dvh. */
export function useChatViewport() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      el.style.setProperty("--chat-height", `${viewport?.height ?? window.innerHeight}px`);
      el.style.setProperty("--chat-top", `${viewport?.offsetTop ?? 0}px`);
      el.dataset['keyboard'] = String((viewport?.height ?? window.innerHeight) < window.innerHeight - 100);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return ref;
}