import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MoreVertical, Reply, Copy, Forward, Pencil, Trash2, Loader2, BellOff, Bell, Archive, ArchiveRestore, Ban, ShieldCheck, User, ChevronDown, Phone, Video } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useProfile, errorText, randomId, type Message } from "@/lib/zen";
import { useIsOnline } from "@/lib/online";
import { dayLabel, lastSeen } from "@/lib/time";
import {
  historyQuery,
  peersQuery,
  membershipQuery,
  blockedByMeQuery,
  useConversationLive,
  useTyping,
  tickFor,
  kindForFile,
  sendFile,
  forwardMessage,
  markRead,
  QUICK_REACTIONS,
} from "@/lib/chat";
import { blockUser, unblockUser } from "@/lib/block";
import { ZenAvatar } from "@/components/zen/Avatar";
import { MessageBubble } from "@/components/zen/chat/MessageBubble";
import { Composer } from "@/components/zen/chat/Composer";
import { ForwardSheet } from "@/components/zen/chat/ForwardSheet";
import { UserProfileSheet } from "@/components/zen/UserProfileSheet";
import { Button } from "@/components/ui/button";
import { useChatViewport } from "@/hooks/use-chat-viewport";
import { isAtChatBottom, shouldFollowMessages } from "@/lib/chat-scroll";
import { useCalls } from "@/components/zen/calls/CallProvider";
import { canStartPrivateCall } from "@/lib/call-controls";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/_app/conversa/$id")({
  head: () => ({ meta: [{ title: "Conversa — ZenChat" }, { name: "description", content: "Conversa privada no ZenChat." }, { property: "og:title", content: "Conversa — ZenChat" }, { property: "og:description", content: "Conversa privada no ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ChatPage,
});

interface Pending {
  id: string;
  body: string;
  created_at: string;
  reply_to_id: string | null;
}

function ChatPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const myId = me?.user.id ?? "";
  const viewportRef = useChatViewport();
  const calls = useCalls();

  const { data: members } = useQuery({
    queryKey: ["conv-members", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("conversation_members").select("user_id").eq("conversation_id", id);
      if (error) throw error;
      return data.map((d) => d.user_id);
    },
  });
  const otherId = members?.find((u) => u !== myId) ?? null;
  const { data: other } = useProfile(otherId);
  const { data: history, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } = useInfiniteQuery(historyQuery(id));
  const messages = useMemo(() => history?.pages.flat().reverse(), [history]);
  const { data: peers } = useQuery(peersQuery(id));
  const { data: membership } = useQuery(membershipQuery(id, me?.user.id));
  const { data: blockedByMe } = useQuery(blockedByMeQuery(otherId));
  const online = useIsOnline(otherId);
  const { typingIds, notify } = useTyping(id, me?.user.id);
  useConversationLive(id);

  const [pending, setPending] = useState<Pending[]>([]);
  const [uploads, setUploads] = useState(0);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [actionMsg, setActionMsg] = useState<Message | null>(null);
  const [forwardMsg, setForwardMsg] = useState<Message | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<Message | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [blockConfirm, setBlockConfirm] = useState(false);

  const name = other?.full_name || "Utilizador ZenChat";
  const byId = useMemo(() => new Map((messages ?? []).map((m) => [m.id, m])), [messages]);
  const visiblePending = pending.filter((p) => !byId.has(p.id));
  const status = typingIds.length ? "a escrever…" : online ? "online" : lastSeen(other?.last_seen_at);
  const nameOf = (uid: string) => (uid === myId ? "Você" : name);

  // Mark as read while the chat is open.
  const count = messages?.length ?? 0;
  useEffect(() => {
    if (!myId) return;
    const run = () => {
      if (document.visibilityState !== "visible") return;
      markRead(id, myId).then(() => qc.invalidateQueries({ queryKey: ["conversations"] }));
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => document.removeEventListener("visibilitychange", run);
  }, [id, myId, count, qc]);

  // Track the position before new content changes the scroll height.
  const scroller = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const atBottom = useRef(true);
  const forceBottom = useRef(false);
  const lastMessage = useRef<string | undefined>(undefined);
  const prependAnchor = useRef<{ height: number; top: number } | null>(null);
  const [below, setBelow] = useState(false);
  const [newBelow, setNewBelow] = useState(false);
  const latestId = messages?.at(-1)?.id;
  const scrollToLatest = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    atBottom.current = true;
    setBelow(false);
    setNewBelow(false);
  }, []);

  useLayoutEffect(() => {
    first.current = true;
    atBottom.current = true;
    lastMessage.current = undefined;
    prependAnchor.current = null;
    setBelow(false);
    setNewBelow(false);
  }, [id]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || isLoading) return;
    if (prependAnchor.current && !isFetchingNextPage && !forceBottom.current) {
      el.scrollTop = prependAnchor.current.top + el.scrollHeight - prependAnchor.current.height;
      prependAnchor.current = null;
    } else if (shouldFollowMessages(first.current, atBottom.current, forceBottom.current)) {
      scrollToLatest();
      first.current = false;
      forceBottom.current = false;
    } else if (latestId !== lastMessage.current) {
      setBelow(true);
      setNewBelow(true);
    }
    lastMessage.current = latestId;
  }, [id, messages, latestId, isLoading, isFetchingNextPage, visiblePending.length, uploads, typingIds.length, scrollToLatest]);

  const loadOlder = () => {
    const el = scroller.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;
    prependAnchor.current = { height: el.scrollHeight, top: el.scrollTop };
    void fetchNextPage();
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    const content = contentRef.current;
    if (!el || !content) return;
    // Images, voice players, expanding composer and keyboard resize after rendering.
    const observer = new ResizeObserver(() => {
      if (atBottom.current) scrollToLatest();
    });
    observer.observe(el);
    observer.observe(content);
    return () => observer.disconnect();
  }, [scrollToLatest]);

  const refresh = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["messages", id] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  }, [id, qc]);

  const handleSendText = async (text: string) => {
    if (editing) {
      const target = editing;
      setEditing(null);
      const { error } = await supabase.from("messages").update({ body: text }).eq("id", target.id);
      if (error) {
        toast.error(errorText(error));
        throw error;
      }
      refresh();
      return;
    }
    const p: Pending = { id: randomId(), body: text, created_at: new Date().toISOString(), reply_to_id: replyTo?.id ?? null };
    forceBottom.current = true;
    setPending((x) => [...x, p]);
    setReplyTo(null);
    const { error } = await supabase
      .from("messages")
      .insert({ id: p.id, conversation_id: id, sender_id: myId, kind: "text", body: text, reply_to_id: p.reply_to_id });
    if (error) {
      setPending((x) => x.filter((y) => y.id !== p.id));
      toast.error(error.code === "42501" ? "Não é possível enviar mensagens nesta conversa." : errorText(error));
      throw error;
    }
    await qc.invalidateQueries({ queryKey: ["messages", id] });
    setPending((x) => x.filter((y) => y.id !== p.id));
    qc.invalidateQueries({ queryKey: ["conversations"] });
  };

  const upload = async (file: Blob, fileName: string, kind: ReturnType<typeof kindForFile>, durationSeconds?: number) => {
    forceBottom.current = true;
    setUploads((n) => n + 1);
    const reply = replyTo?.id ?? null;
    setReplyTo(null);
    try {
      await sendFile({ conversationId: id, senderId: myId, file, fileName, kind, replyToId: reply, durationSeconds });
      forceBottom.current = true;
      await qc.invalidateQueries({ queryKey: ["messages", id] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setUploads((n) => n - 1);
    }
  };

  const react = async (m: Message, emoji: string) => {
    setActionMsg(null);
    const mine = m.message_reactions.find((r) => r.user_id === myId);
    const res =
      mine?.emoji === emoji
        ? await supabase.from("message_reactions").delete().eq("message_id", m.id).eq("user_id", myId)
        : await supabase.from("message_reactions").upsert({ message_id: m.id, user_id: myId, emoji });
    if (res.error) toast.error(errorText(res.error));
    else qc.invalidateQueries({ queryKey: ["messages", id] });
  };

  const doDelete = async () => {
    const m = deleteMsg;
    setDeleteMsg(null);
    if (!m) return;
    const { error } = await supabase.from("messages").update({ deleted_at: new Date().toISOString() }).eq("id", m.id);
    if (error) toast.error(errorText(error));
    else refresh();
  };

  const setMembership = async (patch: { muted?: boolean; archived?: boolean }, okText: string) => {
    const { error } = await supabase.from("conversation_members").update(patch).eq("conversation_id", id).eq("user_id", myId);
    if (error) {
      toast.error(errorText(error));
      return;
    }
    toast.success(okText);
    qc.invalidateQueries({ queryKey: ["membership", id] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  };

  const toggleBlock = async () => {
    if (!otherId) return;
    try {
      if (blockedByMe) {
        await unblockUser(myId, otherId);
        toast.success("Utilizador desbloqueado");
      } else {
        await blockUser(myId, otherId);
        toast.success("Utilizador bloqueado");
      }
      setBlockConfirm(false);
      setProfileOpen(false);
      qc.invalidateQueries({ queryKey: ["blocked", otherId] });
      qc.invalidateQueries({ queryKey: ["profile", otherId] });
      qc.invalidateQueries({ queryKey: ["blocked-list"] });
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const jumpTo = (mid: string) => {
    const el = document.getElementById(`m-${mid}`);
    const parent = scroller.current;
    if (el && parent) {
      atBottom.current = false;
      parent.scrollTo({ top: parent.scrollTop + el.getBoundingClientRect().top - parent.getBoundingClientRect().top - parent.clientHeight / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
    el?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 900 });
  };

  let lastDay = "";
  return (
    <div ref={viewportRef} className="chat-viewport mx-auto flex max-w-2xl flex-col bg-chat-wall">
      <header className="z-20 shrink-0 bg-gradient-night pt-safe text-navy-foreground">
        <div className="flex h-16 items-center gap-1 px-2">
          <Link to="/conversas" aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-navy-foreground/10">
            <ChevronLeft />
          </Link>
          <button type="button" onClick={() => setProfileOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <ZenAvatar path={other?.avatar_url} name={name} online={online} className="h-10 w-10" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{name}</span>
              <span className="block truncate text-xs text-navy-foreground/70">{blockedByMe ? "Bloqueado" : status}</span>
            </span>
          </button>
          <Button variant="ghost" size="icon" title="Chamada de voz" aria-label="Chamada de voz" disabled={calls.busy || !canStartPrivateCall(members?.length ?? 0, Boolean(blockedByMe), calls.active)} className="shrink-0 rounded-full text-navy-foreground hover:bg-navy-foreground/10" onClick={() => void calls.start(id, "voice")}><Phone /></Button>
          <Button variant="ghost" size="icon" title="Videochamada" aria-label="Videochamada" disabled={calls.busy || !canStartPrivateCall(members?.length ?? 0, Boolean(blockedByMe), calls.active)} className="shrink-0 rounded-full text-navy-foreground hover:bg-navy-foreground/10" onClick={() => void calls.start(id, "video")}><Video /></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="Mais opções" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-navy-foreground/10">
                <MoreVertical className="h-5 w-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                <User /> Ver perfil
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setMembership({ muted: !membership?.muted }, membership?.muted ? "Notificações reativadas" : "Conversa silenciada")}>
                {membership?.muted ? <Bell /> : <BellOff />} {membership?.muted ? "Reativar som" : "Silenciar"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setMembership({ archived: !membership?.archived }, membership?.archived ? "Conversa desarquivada" : "Conversa arquivada")}>
                {membership?.archived ? <ArchiveRestore /> : <Archive />} {membership?.archived ? "Desarquivar" : "Arquivar"}
              </DropdownMenuItem>
              {otherId && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onSelect={() => (blockedByMe ? toggleBlock() : setBlockConfirm(true))}>
                    {blockedByMe ? <ShieldCheck /> : <Ban />} {blockedByMe ? "Desbloquear" : "Bloquear"}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
      <div ref={scroller} role="region" aria-label="Mensagens da conversa" onScroll={() => {
        const el = scroller.current;
        if (!el) return;
        atBottom.current = isAtChatBottom(el.scrollTop, el.scrollHeight, el.clientHeight);
        setBelow(!atBottom.current);
        if (atBottom.current) setNewBelow(false);
        if (el.scrollTop < 80 && !first.current && !isFetchNextPageError) loadOlder();
      }} className="h-full overflow-y-auto overscroll-contain py-3">
        <div ref={contentRef}>
        {hasNextPage && <div className="flex justify-center pb-2"><Button variant="ghost" size="sm" disabled={isFetchingNextPage} onClick={loadOlder}>{isFetchingNextPage ? <Loader2 className="animate-spin" /> : isFetchNextPageError ? "Tentar carregar novamente" : "Mensagens anteriores"}</Button></div>}
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : !count && !visiblePending.length ? (
          <div className="mx-auto mt-10 max-w-xs rounded-2xl bg-surface/80 px-5 py-4 text-center text-sm text-muted-foreground shadow-card">
            Diga olá a {name.split(" ")[0]} 👋
          </div>
        ) : null}
        {(messages ?? []).map((m) => {
          const day = dayLabel(m.created_at);
          const showDay = day !== lastDay;
          lastDay = day;
          const reply = m.reply_to_id ? byId.get(m.reply_to_id) : undefined;
          return (
            <Fragment key={m.id}>
              {showDay && <DaySep label={day} />}
              <MessageBubble
                msg={m}
                mine={m.sender_id === myId}
                tick={tickFor(m, peers ?? [])}
                replyTo={reply}
                replyName={reply ? nameOf(reply.sender_id) : ""}
                myId={myId}
                onOpenActions={setActionMsg}
                onReact={react}
                onJumpTo={jumpTo}
              />
            </Fragment>
          );
        })}
        {visiblePending.map((p) => {
          const reply = p.reply_to_id ? byId.get(p.reply_to_id) : undefined;
          const fake = { id: p.id, body: p.body, created_at: p.created_at, kind: "text", sender_id: myId, conversation_id: id, deleted_at: null, edited_at: null, forwarded: false, reply_to_id: p.reply_to_id, message_attachments: [], message_reactions: [] } satisfies Message;
          return (
            <MessageBubble key={p.id} msg={fake} mine tick="pending" replyTo={reply} replyName={reply ? nameOf(reply.sender_id) : ""} myId={myId} onOpenActions={() => undefined} onReact={() => undefined} onJumpTo={jumpTo} />
          );
        })}
        {uploads > 0 && (
          <div className="flex justify-end px-3">
            <div className="flex items-center gap-2 rounded-2xl rounded-br-md bg-bubble-out px-4 py-3 text-sm text-bubble-out-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> A enviar {uploads > 1 ? `${uploads} ficheiros` : "ficheiro"}…
            </div>
          </div>
        )}
        {typingIds.length > 0 && (
          <div className="px-3 pt-1">
            <div className="inline-flex gap-1 rounded-2xl rounded-bl-md bg-bubble-in px-4 py-3 shadow-sm" aria-label="A escrever">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-2 w-2 animate-typing rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </div>
        )}
        </div>
      </div>
      {below && <Button variant="secondary" size="icon-lg" aria-label={newBelow ? "Novas mensagens — ir para o final" : "Ir para as mensagens mais recentes"} title="Mensagens mais recentes" onClick={scrollToLatest} className="absolute bottom-3 right-4 z-10 rounded-full border shadow-card"><ChevronDown />{newBelow && <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-primary" />}</Button>}
      </div>

      <footer className="z-20 shrink-0" aria-label="Campo de mensagem">
      {blockedByMe ? (
        <button type="button" onClick={toggleBlock} className="border-t bg-surface px-4 py-4 pb-safe text-center text-sm">
          Bloqueou este utilizador. <span className="font-semibold text-primary">Toque para desbloquear.</span>
        </button>
      ) : (
        <Composer
          replyTo={replyTo}
          replyName={replyTo ? nameOf(replyTo.sender_id) : ""}
          editing={editing}
          onCancelContext={() => {
            setReplyTo(null);
            setEditing(null);
          }}
          onSendText={handleSendText}
          onSendFiles={(files) => files.forEach((f) => void upload(f, f.name, kindForFile(f)))}
          onSendVoice={(blob, seconds) => {
            const ext = blob.type.includes("mp4") || blob.type.includes("aac") ? "m4a" : "webm";
            void upload(blob, `voz-${Date.now()}.${ext}`, "audio", seconds);
          }}
          onTyping={notify}
        />
      )}
      </footer>

      <Drawer open={!!actionMsg} onOpenChange={(v) => !v && setActionMsg(null)}>
        <DrawerContent className="mx-auto max-w-2xl">
          <DrawerTitle className="sr-only">Opções da mensagem</DrawerTitle>
          {actionMsg && (
            <div className="pb-safe">
              <div className="flex justify-around px-4 py-4">
                {QUICK_REACTIONS.map((e) => (
                  <button key={e} type="button" onClick={() => react(actionMsg, e)} className="rounded-full p-2 text-3xl transition hover:scale-110 hover:bg-muted">
                    {e}
                  </button>
                ))}
              </div>
              <div className="border-t py-2">
                <ActionItem icon={<Reply />} label="Responder" onClick={() => { setEditing(null); setReplyTo(actionMsg); setActionMsg(null); }} />
                {actionMsg.kind === "text" && (
                  <ActionItem
                    icon={<Copy />}
                    label="Copiar"
                    onClick={() => {
                      navigator.clipboard?.writeText(actionMsg.body).then(() => toast.success("Copiado"));
                      setActionMsg(null);
                    }}
                  />
                )}
                <ActionItem icon={<Forward />} label="Encaminhar" onClick={() => { setForwardMsg(actionMsg); setActionMsg(null); }} />
                {actionMsg.sender_id === myId && actionMsg.kind === "text" && (
                  <ActionItem icon={<Pencil />} label="Editar" onClick={() => { setReplyTo(null); setEditing(actionMsg); setActionMsg(null); }} />
                )}
                {actionMsg.sender_id === myId && (
                  <ActionItem icon={<Trash2 />} label="Apagar para todos" danger onClick={() => { setDeleteMsg(actionMsg); setActionMsg(null); }} />
                )}
              </div>
            </div>
          )}
        </DrawerContent>
      </Drawer>

      <ForwardSheet
        open={!!forwardMsg}
        onOpenChange={(v) => !v && setForwardMsg(null)}
        excludeId={id}
        onSend={async (ids) => {
          if (!forwardMsg) return;
          try {
            await forwardMessage(forwardMsg, ids, myId);
            toast.success(ids.length > 1 ? "Mensagem encaminhada para as conversas" : "Mensagem encaminhada");
            qc.invalidateQueries({ queryKey: ["conversations"] });
          } catch (e) {
            toast.error(errorText(e));
            throw e;
          }
        }}
      />

      <UserProfileSheet
        open={profileOpen}
        onOpenChange={setProfileOpen}
        profile={other}
        blocked={!!blockedByMe}
        status={blockedByMe ? undefined : status}
        onToggleBlock={() => (blockedByMe ? toggleBlock() : setBlockConfirm(true))}
      />

      <AlertDialog open={!!deleteMsg} onOpenChange={(v) => !v && setDeleteMsg(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar mensagem?</AlertDialogTitle>
            <AlertDialogDescription>A mensagem será apagada para todos nesta conversa.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Apagar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={blockConfirm} onOpenChange={setBlockConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Deixam de poder trocar mensagens e de ver os Momentos um do outro. Pode desbloquear quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={toggleBlock} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Bloquear</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DaySep({ label }: { label: string }) {
  return (
    <div className="my-3 flex justify-center">
      <span className="rounded-full bg-surface/90 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">{label}</span>
    </div>
  );
}

function ActionItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-4 px-6 py-3.5 text-left text-[15px] hover:bg-muted [&_svg]:h-5 [&_svg]:w-5 ${danger ? "text-destructive" : ""}`}>
      {icon}
      {label}
    </button>
  );
}
