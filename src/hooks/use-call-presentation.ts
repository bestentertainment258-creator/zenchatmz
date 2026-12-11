import { useCallback, useEffect, useRef, useState } from "react";
import { CALL_CONTROLS_IDLE_MS } from "@/lib/call-presentation";

export function useCallPresentation(autoHide: boolean) {
  const [visible, setVisible] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const wake = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setVisible(true);
    if (autoHide && !held.current) timer.current = setTimeout(() => setVisible(false), CALL_CONTROLS_IDLE_MS);
  }, [autoHide]);
  const hold = useCallback((value: boolean) => { held.current = value; wake(); }, [wake]);
  useEffect(() => {
    wake();
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [wake]);
  return { visible, wake, hold };
}