import type { Message } from "./zen";
export function messagePermissions(message: Pick<Message, "sender_id" | "kind" | "deleted_at">, myId: string, pending = false) {
  const available = !pending && !message.deleted_at && message.kind !== "system";
  return { interact: available, edit: available && message.sender_id === myId && message.kind === "text", delete: available && message.sender_id === myId };
}
export function receiptState(createdAt: string, peer: { last_delivered_at: string | null; last_read_at: string | null }) {
  const sent = new Date(createdAt).getTime();
  if (peer.last_read_at && new Date(peer.last_read_at).getTime() >= sent) return "read";
  if (peer.last_delivered_at && new Date(peer.last_delivered_at).getTime() >= sent) return "delivered";
  return "sent";
}
export const MESSAGE_REACTIONS = ["❤️", "😂", "😮", "😢", "🙏", "👍"];
