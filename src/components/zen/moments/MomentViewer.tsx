import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X, Eye, Trash2, Send, Loader2, MoreVertical, Ban } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ZenAvatar } from "@/components/zen/Avatar";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { backgroundCss, fetchViewers } from "@/lib/moments";
import { relativeShort, viewTime } from "@/lib/time";
import { errorText, useFileUrl, type Moment, type Profile } from "@/lib/zen";
import { QUICK_REACTIONS } from "@/lib/chat";
import { blockUser } from "@/lib/block";
import { cn } from "@/lib/utils";
import { connected } from "@/lib/offline";

const IMAGE_MS = 6000;

export function MomentViewer({
  moments,
  author,
  myId,
  startIndex,
  viewCounts,
  onClose,
  onFinished,
}: {
  moments: Moment[];
  author: Profile | null | undefined;
  myId: string;
  startIndex: number;
  viewCounts: Map<string, number>;
  onClose: () => void;
  onFinished: () => void;
}) {
  const qc = useQueryClient();
  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(IMAGE_MS);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [myReaction, setMyReaction] = useState<string | null>(null);
  const moment = moments[index];
  const mine = moment?.author_id === myId;
  const mediaUrl = useFileUrl("moments", moment?.kind !== "text" ? moment?.media_path : null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hold = paused || viewersOpen || confirmDelete || !!reply || sending || (moment?.kind !== "text" && !mediaUrl);

  const next = useCallback(() => {
    if (index < moments.length - 1) setIndex((i) => i + 1);
    else onFinished();
  }, [index, moments.length, onFinished]);
  const prev = () => setIndex((i) => Math.max(0, i - 1));

  // Reset per moment; record a view for other people's Momentos (once per person, enforced by backend).
  useEffect(() => {
    setProgress(0);
    setDuration(IMAGE_MS);
    setMyReaction(null);
    if (!moment || mine || !connected()) return;
    supabase.rpc("record_moment_view", { p_moment: moment.id }).then(() => qc.invalidateQueries({ queryKey: ["moments"] }));
    supabase
      .from("moment_reactions")
      .select("emoji")
      .eq("moment_id", moment.id)
      .eq("user_id", myId)
      .maybeSingle()
      .then(({ data }) => setMyReaction(data?.emoji ?? null));
  }, [moment?.id, mine, myId, qc]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (hold) {
      videoRef.current?.pause();
      return undefined;
    }
    videoRef.current?.play().catch(() => undefined);
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      setProgress((p) => {
        const np = p + dt / duration;
        if (np >= 1) {
          queueMicrotask(next);
          return 1;
        }
        return np;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hold, duration, next, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, onClose]);

  if (!moment) return null;
  const name = mine ? "O meu Momento" : author?.full_name || "Utilizador ZenChat";

  const react = async (emoji: string) => {
    if (!connected()) { toast.info("Ligue-se à internet para reagir ao Momento."); return; }
    const same = myReaction === emoji;
    const res = same
      ? await supabase.from("moment_reactions").delete().eq("moment_id", moment.id).eq("user_id", myId)
      : await supabase.from("moment_reactions").upsert({ moment_id: moment.id, user_id: myId, emoji });
    if (res.error) {
      toast.error(errorText(res.error));
      return;
    }
    setMyReaction(same ? null : emoji);
    if (!same) toast.success(`Reagiu com ${emoji}`);
  };

  const sendReply = async () => {
    if (!connected()) { toast.info("Ligue-se à internet para responder ao Momento."); return; }
    const text = reply.trim();
    if (!text) return;
    setSending(true);
    try {
      const { data: conv, error } = await supabase.rpc("get_or_create_dm", { other: moment.author_id });
      if (error) throw error;
      const snippet = moment.kind === "text" ? moment.text_content : moment.caption || (moment.kind === "image" ? "📷 Foto" : "🎬 Vídeo");
      const body = `↩️ Respondeu ao seu Momento: “${snippet.slice(0, 80)}${snippet.length > 80 ? "…" : ""}”\n\n${text}`;
      const ins = await supabase.from("messages").insert({ conversation_id: conv as string, sender_id: myId, kind: "text", body });
      if (ins.error) throw ins.error;
      setReply("");
      toast.success("Resposta enviada em conversa privada");
      qc.invalidateQueries({ queryKey: ["conversations"] });
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSending(false);
    }
  };

  const doDelete = async () => {
    const { error } = await supabase.from("moments").delete().eq("id", moment.id);
    if (error) {
      toast.error(errorText(error));
      return;
    }
    if (moment.media_path) await supabase.storage.from("moments").remove([moment.media_path]);
    toast.success("Momento apagado");
    qc.invalidateQueries({ queryKey: ["moments"] });
    onClose();
  };

  const doBlock = async () => {
    try {
      await blockUser(myId, moment.author_id);
      toast.success("Utilizador bloqueado");
      qc.invalidateQueries({ queryKey: ["moments"] });
      qc.invalidateQueries({ queryKey: ["blocked-list"] });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-navy" role="dialog" aria-label="Momento">
      <div className="relative flex h-full w-full max-w-md flex-col text-navy-foreground">
        {/* progress */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3 pt-safe">
          {moments.map((m, i) => (
            <div key={m.id} className="mt-2 h-[3px] flex-1 overflow-hidden rounded-full bg-navy-foreground/30">
              <div className="h-full bg-navy-foreground" style={{ width: `${i < index ? 100 : i === index ? progress * 100 : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-3 px-3 pt-safe">
          <div className="mt-6 flex flex-1 items-center gap-3">
            <ZenAvatar path={author?.avatar_url} name={author?.full_name} className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{name}</div>
              <div className="text-xs opacity-75">{relativeShort(moment.created_at)}</div>
            </div>
          </div>
          {!mine && (
            <DropdownMenu onOpenChange={setPaused}>
              <DropdownMenuTrigger asChild>
                <button aria-label="Mais opções" className="mt-6 rounded-full p-2 hover:bg-navy-foreground/10">
                  <MoreVertical className="h-5 w-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="text-destructive" onSelect={doBlock}>
                  <Ban /> Bloquear {author?.full_name?.split(" ")[0]}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <button aria-label="Fechar" onClick={onClose} className="mt-6 rounded-full p-2 hover:bg-navy-foreground/10">
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* content */}
        <div
          className="relative flex flex-1 items-center justify-center overflow-hidden"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        >
          {moment.kind === "text" ? (
            <div className="flex h-full w-full items-center justify-center p-8" style={{ background: backgroundCss(moment.background) }}>
              <p className="whitespace-pre-wrap break-words text-center font-display text-2xl font-semibold leading-snug sm:text-3xl">{moment.text_content}</p>
            </div>
          ) : !mediaUrl ? (
            <Loader2 className="h-8 w-8 animate-spin" />
          ) : moment.kind === "image" ? (
            <img src={mediaUrl} alt={moment.caption} className="max-h-full w-full object-contain" />
          ) : (
            <video
              ref={videoRef}
              src={mediaUrl}
              playsInline
              autoPlay
              className="max-h-full w-full object-contain"
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setDuration(Math.min(d, 60) * 1000);
              }}
            />
          )}
          <button aria-label="Anterior" className="absolute inset-y-0 left-0 w-1/3" onClick={prev} />
          <button aria-label="Seguinte" className="absolute inset-y-0 right-0 w-1/3" onClick={next} />
          {moment.caption && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 px-6 text-center">
              <span className="inline-block rounded-2xl bg-navy/60 px-4 py-2 text-[15px] backdrop-blur">{moment.caption}</span>
            </div>
          )}
        </div>

        {/* footer */}
        <div className="z-20 px-4 pb-safe pt-3">
          {mine ? (
            <div className="flex items-center justify-between pb-4">
              <button type="button" onClick={() => setViewersOpen(true)} className="flex items-center gap-2 rounded-full bg-navy-foreground/10 px-4 py-2 text-sm font-medium">
                <Eye className="h-4 w-4" /> {viewCounts.get(moment.id) ?? 0} {(viewCounts.get(moment.id) ?? 0) === 1 ? "visualização" : "visualizações"}
              </button>
              <button type="button" aria-label="Apagar Momento" onClick={() => setConfirmDelete(true)} className="rounded-full bg-navy-foreground/10 p-2.5">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-3 pb-4">
              <div className="flex justify-center gap-2">
                {QUICK_REACTIONS.map((e) => (
                  <button key={e} type="button" onClick={() => react(e)} className={cn("rounded-full p-1.5 text-2xl transition hover:scale-110", myReaction === e && "bg-navy-foreground/20")}>
                    {e}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendReply()}
                  placeholder="Responder em privado…"
                  maxLength={1000}
                  className="h-11 flex-1 rounded-full border border-navy-foreground/30 bg-navy-foreground/10 px-4 text-sm outline-none placeholder:text-navy-foreground/60"
                />
                <button type="button" aria-label="Enviar resposta" disabled={!reply.trim() || sending} onClick={sendReply} className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-brand disabled:opacity-50">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {mine && <ViewersSheet momentId={moment.id} open={viewersOpen} onOpenChange={setViewersOpen} />}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar este Momento?</AlertDialogTitle>
            <AlertDialogDescription>Deixa de estar visível para todos imediatamente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Apagar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ViewersSheet({ momentId, open, onOpenChange }: { momentId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data, isLoading } = useQuery({ queryKey: ["moment-viewers", momentId], queryFn: () => fetchViewers(momentId), enabled: open });
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[80dvh] max-w-md">
        <DrawerTitle className="px-5 pt-4 text-lg font-bold">
          Visto por {data ? data.length : ""}
        </DrawerTitle>
        <ul className="flex-1 overflow-y-auto py-2 pb-safe">
          {isLoading && (
            <li className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </li>
          )}
          {data?.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Ainda ninguém viu este Momento.</li>}
          {data?.map((v) => (
            <li key={v.viewer_id} className="flex items-center gap-4 px-5 py-2.5">
              <ZenAvatar path={v.profile?.avatar_url} name={v.profile?.full_name} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{v.profile?.full_name || "Utilizador ZenChat"}</div>
                <div className="text-xs text-muted-foreground">{viewTime(v.viewed_at)}</div>
              </div>
              {v.emoji && <span className="text-xl">{v.emoji}</span>}
            </li>
          ))}
        </ul>
      </DrawerContent>
    </Drawer>
  );
}
