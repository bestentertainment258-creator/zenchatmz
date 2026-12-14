import { useEffect, useRef, useState, type PointerEvent } from "react";

export const MESSAGE_GESTURES = { hold: 500, doubleTap: 300, tolerance: 12, swipe: 64, maxSwipe: 88 };
export function classifyMessageMovement(dx: number, dy: number) {
  if (Math.abs(dy) > MESSAGE_GESTURES.tolerance && Math.abs(dy) >= Math.abs(dx)) return "scroll";
  if (Math.abs(dx) > MESSAGE_GESTURES.tolerance && Math.abs(dx) > Math.abs(dy) * 1.5) return dx > 0 ? "reply" : "cancel";
  return Math.hypot(dx, dy) > MESSAGE_GESTURES.tolerance ? "cancel" : "tap";
}

export function useMessageGestures({ disabled, onMenu, onReactions, onReply }: {
  disabled: boolean; onMenu: () => void; onReactions: () => void; onReply: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const active = useRef<{ id: number; x: number; y: number; mode: string; held: boolean; distance: number } | null>(null);
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (disabled) { clearTimeout(timer.current); active.current = null; setOffset(0); } }, [disabled]);
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (disabled || e.button !== 0) return;
    if (!e.isPrimary || active.current) { stop(); active.current = null; lastTap.current = null; setOffset(0); return; }
    if (e.target instanceof Element && e.target.closest("button,a,video,audio,input")) return;
    active.current = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: "tap", held: false, distance: 0 };
    timer.current = setTimeout(() => {
      const gesture = active.current;
      if (gesture?.mode === "tap") { gesture.held = true; lastTap.current = null; onMenu(); }
    }, MESSAGE_GESTURES.hold);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const g = active.current;
    if (!g || g.id !== e.pointerId || g.held || g.mode === "scroll" || g.mode === "cancel") return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    const mode = classifyMessageMovement(dx, dy);
    if (mode !== "tap") { stop(); lastTap.current = null; g.mode = mode; }
    if (g.mode === "reply") { g.distance = Math.max(0, dx); setOffset(Math.min(MESSAGE_GESTURES.maxSwipe, g.distance)); }
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    stop();
    const g = active.current;
    active.current = null; setOffset(0);
    if (!g || g.id !== e.pointerId || g.held) return;
    if (g.mode === "reply") { if (g.distance >= MESSAGE_GESTURES.swipe) onReply(); return; }
    if (g.mode !== "tap") return;
    const now = Date.now(), previous = lastTap.current;
    if (previous && now - previous.at <= MESSAGE_GESTURES.doubleTap && Math.hypot(e.clientX - previous.x, e.clientY - previous.y) <= 24) {
      lastTap.current = null; onReactions();
    } else lastTap.current = { at: now, x: e.clientX, y: e.clientY };
  };
  return { offset, handlers: { onPointerDown, onPointerMove, onPointerUp,
    onPointerCancel: () => { stop(); active.current = null; lastTap.current = null; setOffset(0); },
    onContextMenu: (e: React.MouseEvent) => { if (!disabled) { e.preventDefault(); stop(); if (!active.current?.held) onMenu(); if (active.current) active.current.held = true; lastTap.current = null; } },
    onKeyDown: (e: React.KeyboardEvent) => { if (!disabled && (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))) { e.preventDefault(); onMenu(); } },
  } };
}
