import { Check, CheckCheck, Clock, Forward, Ban, Loader2, Reply, Pin } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { useMessageGestures } from "@/hooks/use-message-gestures";
import { MESSAGE_REACTIONS } from "@/lib/message-actions";
import { cn } from "@/lib/utils";
import { bubbleTime } from "@/lib/time";
import { previewText } from "@/lib/conversations";
import type { Message } from "@/lib/zen";
import type { Tick } from "@/lib/chat";
import { AttachmentView } from "./Attachments";

export function MessageBubble({
  msg,
  mine,
  tick,
  replyTo,
  replyName,
  myId,
  onOpenActions,
  onReact,
  onJumpTo,
  senderName,
  onReply,
  pinned = false,
}: {
  msg: Message;
  mine: boolean;
  tick: Tick;
  replyTo: Message | undefined;
  replyName: string;
  myId: string;
  onOpenActions: (m: Message) => void;
  onReact: (m: Message, emoji: string) => void;
  onJumpTo: (id: string) => void;
  senderName?: string | undefined;
  onReply?: (m: Message) => void;
  pinned?: boolean;
}) {
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const gestures = useMessageGestures({
    disabled: !!msg.deleted_at || msg.kind === "system" || tick === "pending",
    onMenu: () => { setReactionsOpen(false); onOpenActions(msg); },
    onReactions: () => setReactionsOpen(true),
    onReply: () => { setReactionsOpen(false); onReply?.(msg); },
  });
  if (msg.kind === "system") {
    return (
      <div id={`m-${msg.id}`} className="my-2 flex justify-center px-6">
        <span className="rounded-full bg-surface/90 px-3 py-1 text-center text-xs text-muted-foreground shadow-sm">{msg.body}</span>
      </div>
    );
  }
  const deleted = !!msg.deleted_at;
  const att = msg.message_attachments;
  const media = msg.kind === "image" || msg.kind === "video";
  const counts = new Map<string, number>();
  for (const r of msg.message_reactions) counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
  const myReaction = msg.message_reactions.find((r) => r.user_id === myId)?.emoji;
  const caption = msg.kind === "file" ? "" : msg.body;

  return (
    <div id={`m-${msg.id}`} className={cn("flex px-3", mine ? "justify-end" : "justify-start", counts.size ? "mb-5" : "mb-1")}>
      <div className="relative min-w-0 max-w-[82%]">
        {gestures.offset > 0 && <span className="absolute inset-y-0 -left-9 flex items-center text-primary" aria-hidden="true"><Reply className="h-5 w-5" /></span>}
        <Popover open={reactionsOpen && !deleted} onOpenChange={setReactionsOpen}>
        <PopoverAnchor asChild>
        <div
          role="group"
          tabIndex={deleted ? -1 : 0}
          aria-label={mine ? "Mensagem enviada" : "Mensagem recebida"}
          {...gestures.handlers}
          style={{ transform: `translateX(${gestures.offset}px)` }}
          className={cn(
            "block w-full touch-pan-y rounded-2xl text-left shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-transform",
            media && !deleted ? "p-1" : "px-3 py-2",
            mine ? "rounded-br-md bg-bubble-out text-bubble-out-foreground" : "rounded-bl-md bg-bubble-in text-bubble-in-foreground",
          )}
        >
          {senderName && !mine && (
            <span className={cn("mb-0.5 block truncate text-xs font-semibold text-primary", media && "px-2 pt-1")}>{senderName}</span>
          )}
          {msg.forwarded && !deleted && (
            <span className={cn("mb-0.5 flex items-center gap-1 text-[11px] italic opacity-75", media && "px-2 pt-1")}>
              <Forward className="h-3 w-3" /> Encaminhada
            </span>
          )}
          {replyTo && !deleted && (
            <span
              role="link"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onJumpTo(replyTo.id); } }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onJumpTo(replyTo.id);
              }}
              className={cn(
                "mb-1 block rounded-lg border-l-4 px-2 py-1 text-xs",
                mine ? "border-bubble-out-foreground/70 bg-bubble-out-foreground/15" : "border-primary bg-primary/10",
              )}
            >
              <span className="block font-semibold">{replyName}</span>
              <span className="line-clamp-2 opacity-80">{previewText(replyTo.kind, replyTo.body, !!replyTo.deleted_at)}</span>
            </span>
          )}
          {deleted ? (
            <span className="flex items-center gap-1.5 text-sm italic opacity-70">
              <Ban className="h-3.5 w-3.5" /> Mensagem apagada
            </span>
          ) : (
            <>
              {msg.kind !== "text" &&
                (att.length ? (
                  att.map((a) => <AttachmentView key={a.id} a={a} kind={msg.kind} />)
                ) : (
                  <span className="flex items-center gap-2 px-2 py-3 text-sm opacity-80">
                    <Loader2 className="h-4 w-4 animate-spin" /> A carregar…
                  </span>
                ))}
              {caption && (
                <span className={cn("block whitespace-pre-wrap break-words text-[15px] leading-snug", media && "px-2 pt-1")}>{caption}</span>
              )}
            </>
          )}
          <span className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10.5px] opacity-70", media && !deleted && "px-2 pb-1")}>
            {pinned && !deleted && <Pin className="h-3 w-3" aria-label="Mensagem fixada" />}
            {msg.edited_at && !deleted && <span>editada</span>}
            {bubbleTime(msg.created_at)}
            {mine && !deleted && <TickIcon tick={tick} />}
          </span>
        </div>
        </PopoverAnchor>
        <PopoverContent side="top" sideOffset={8} collisionPadding={12} className="flex w-auto gap-0.5 rounded-full bg-surface p-1.5 shadow-card" onOpenAutoFocus={(e) => e.preventDefault()}>
          {MESSAGE_REACTIONS.map((emoji) => <Button key={emoji} variant="ghost" size="icon" aria-label={`Reagir ${emoji}`} aria-pressed={myReaction === emoji} className="rounded-full text-2xl" onClick={() => { setReactionsOpen(false); onReact(msg, emoji); }}>{emoji}</Button>)}
        </PopoverContent>
        </Popover>
        {counts.size > 0 && (
          <div className={cn("absolute -bottom-4 flex gap-0.5", mine ? "right-2" : "left-2")}>
            {[...counts.entries()].map(([emoji, n]) => (
              <Button
                variant="ghost"
                key={emoji}
                type="button"
                onClick={() => onReact(msg, emoji)}
                className={cn(
                  "flex h-auto items-center gap-0.5 rounded-full border bg-surface px-1.5 py-0.5 text-xs shadow-sm",
                  myReaction === emoji && "border-primary",
                )}
              >
                {emoji}
                {n > 1 && <span className="text-[10px] text-muted-foreground">{n}</span>}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TickIcon({ tick }: { tick: Tick }) {
  if (tick === "pending") return <Clock className="h-3.5 w-3.5" aria-label="A enviar" />;
  if (tick === "sent") return <Check className="h-3.5 w-3.5" aria-label="Enviada" />;
  if (tick === "delivered") return <CheckCheck className="h-3.5 w-3.5" aria-label="Entregue" />;
  return <CheckCheck className="h-3.5 w-3.5 text-online" strokeWidth={2.75} aria-label="Lida" />;
}
