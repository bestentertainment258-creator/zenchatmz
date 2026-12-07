export type CallKind = "voice" | "video";
export interface CallAccess {
  caller_id: string;
  callee_id: string;
  status: string;
}

export function canJoinCall(call: CallAccess, userId: string) {
  return call.status === "accepted" && (call.caller_id === userId || call.callee_id === userId);
}

export function callDuration(acceptedAt: string | null, endedAt: string | null, now: number) {
  if (!acceptedAt) return 0;
  return Math.max(0, Math.floor(((endedAt ? Date.parse(endedAt) : now) - Date.parse(acceptedAt)) / 1000));
}

export function isWeakConnection(latencyMs: number, loss: number, jitterMs: number) {
  return latencyMs > 500 || loss > 0.05 || jitterMs > 50;
}