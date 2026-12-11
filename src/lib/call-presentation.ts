export const CALL_CONTROLS_IDLE_MS = 5000;

/** Keep the local preview inside the usable call stage after dragging or rotation. */
export function clampCallPreview(x: number, y: number, stageWidth: number, stageHeight: number, width: number, height: number) {
  const margin = 16;
  return {
    x: Math.max(margin, Math.min(x, Math.max(margin, stageWidth - width - margin))),
    y: Math.max(margin, Math.min(y, Math.max(margin, stageHeight - height - margin))),
  };
}