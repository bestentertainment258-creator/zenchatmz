import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, Mic, Smile, X, Image as ImageIcon, FileText, Trash2, Pencil, Reply, Square, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { EMOJIS, formatDuration } from "@/lib/chat";
import { previewText } from "@/lib/conversations";
import type { Message } from "@/lib/zen";

export interface ComposerProps {
  disabled?: boolean | undefined;
  replyTo: Message | null;
  replyName: string;
  editing: Message | null;
  onCancelContext: () => void;
  onSendText: (text: string) => Promise<void>;
  onSendFiles: (files: File[]) => void;
  onSendVoice: (blob: Blob, seconds: number) => void;
  onTyping: (stop?: boolean) => void;
  onJumpTo?: (id: string) => void;
}

export function Composer(p: ComposerProps) {
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [attachMenu, setAttachMenu] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const mediaRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const rec = useVoiceRecorder();

  useEffect(() => {
    if (p.editing) {
      setText(p.editing.body);
      taRef.current?.focus();
    }
  }, [p.editing]);

  useEffect(() => {
    if (p.replyTo) taRef.current?.focus();
  }, [p.replyTo]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }, [text]);

  const submit = async () => {
    const t = text.trim();
    if (!t) return;
    if (t.length > 4000) {
      toast.error("A mensagem é demasiado longa (máximo 4000 caracteres).");
      return;
    }
    setText("");
    setEmoji(false);
    p.onTyping(true);
    try {
      await p.onSendText(t);
    } catch {
      setText(t);
    }
  };

  const pickFiles = (list: FileList | null) => {
    setAttachMenu(false);
    if (list?.length) p.onSendFiles([...list]);
  };

  if (p.disabled) return null;

  if (rec.state !== "idle") {
    return (
      <div className="flex items-center gap-3 border-t bg-surface px-3 py-3 pb-safe">
        <button type="button" aria-label="Cancelar gravação" onClick={rec.cancel} className="flex h-11 w-11 items-center justify-center rounded-full text-destructive hover:bg-destructive/10">
          <Trash2 className="h-5 w-5" />
        </button>
        <div className="flex flex-1 items-center gap-2 text-sm font-medium">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" />
          A gravar… {formatDuration(rec.seconds)}
        </div>
        <button
          type="button"
          aria-label="Enviar mensagem de voz"
          onClick={async () => {
            const r = await rec.stop();
            if (r && r.seconds >= 1) p.onSendVoice(r.blob, r.seconds);
            else toast.info("Mensagem de voz demasiado curta.");
          }}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground shadow-brand"
        >
          {rec.state === "stopping" ? <Square className="h-4 w-4" /> : <Send className="h-5 w-5" />}
        </button>
      </div>
    );
  }

  const context = p.editing ?? p.replyTo;

  return (
    <div className="border-t bg-surface pb-safe">
      {context && (
        <div className="flex items-center gap-3 border-b px-4 py-2">
          {p.editing ? <Pencil className="h-4 w-4 text-primary" /> : <Reply className="h-4 w-4 text-primary" />}
          <Button variant="ghost" disabled={!!p.editing} onClick={() => p.replyTo && p.onJumpTo?.(p.replyTo.id)} className="h-auto min-w-0 flex-1 flex-col items-start gap-0 whitespace-normal rounded-none border-l-4 border-primary pl-2 text-left text-sm disabled:opacity-100" aria-label="Ver mensagem original">
            <div className="font-semibold text-primary">{p.editing ? "Editar mensagem" : p.replyName}</div>
            <div className="w-full truncate text-muted-foreground">{previewText(context.kind, context.body, !!context.deleted_at)}</div>
          </Button>
          <button
            type="button"
            aria-label="Cancelar"
            onClick={() => {
              if (p.editing) setText("");
              p.onCancelContext();
            }}
            className="rounded-full p-1.5 hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {emoji && (
        <div className="grid max-h-48 grid-cols-8 gap-1 overflow-y-auto border-b p-2 no-scrollbar">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              className="rounded-lg p-1.5 text-2xl hover:bg-muted"
              onClick={() => {
                setText((t) => t + e);
                taRef.current?.focus();
              }}
            >
              {e}
            </button>
          ))}
        </div>
      )}

      {attachMenu && (
        <div className="flex gap-3 border-b px-4 py-3">
          <AttachOption icon={<ImageIcon />} label="Foto ou vídeo" onClick={() => mediaRef.current?.click()} />
          <AttachOption icon={<FileText />} label="Documento" onClick={() => docRef.current?.click()} />
          <AttachOption icon={<Camera />} label="Câmara" onClick={() => cameraRef.current?.click()} />
        </div>
      )}

      <div className="flex items-end gap-2 px-2 py-2">
        <button
          type="button"
          aria-label="Emojis"
          onClick={() => {
            setEmoji((v) => !v);
            setAttachMenu(false);
          }}
          className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted", emoji && "text-primary")}
        >
          <Smile className="h-5 w-5" />
        </button>
        {!p.editing && (
          <button
            type="button"
            aria-label="Anexar"
            onClick={() => {
              setAttachMenu((v) => !v);
              setEmoji(false);
            }}
            className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted", attachMenu && "text-primary")}
          >
            <Paperclip className="h-5 w-5" />
          </button>
        )}
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value) p.onTyping();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder="Mensagem"
          aria-label="Mensagem"
          className="max-h-36 min-h-11 min-w-0 flex-1 resize-none rounded-3xl bg-muted px-4 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring"
        />
        {text.trim() || p.editing ? (
          <button
            type="button"
            aria-label={p.editing ? "Guardar" : "Enviar"}
            onClick={() => void submit()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground shadow-brand active:scale-95"
          >
            <Send className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Gravar mensagem de voz"
            onClick={() => void rec.start()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground shadow-brand active:scale-95"
          >
            <Mic className="h-5 w-5" />
          </button>
        )}
      </div>
      <input ref={mediaRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }} />
      <input ref={docRef} type="file" multiple className="hidden" onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

function AttachOption({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" type="button" onClick={onClick} className="flex h-auto flex-col items-center gap-1.5 text-xs font-medium">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-brand text-primary-foreground shadow-brand [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
      {label}
    </Button>
  );
}

type RecState = "idle" | "recording" | "stopping";

function useVoiceRecorder() {
  const [state, setState] = useState<RecState>("idle");
  const [seconds, setSeconds] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const cleanup = () => {
    clearInterval(timer.current);
    recRef.current?.stream.getTracks().forEach((t) => t.stop());
    recRef.current = null;
    setState("idle");
    setSeconds(0);
  };

  useEffect(() => () => cleanup(), []);

  const start = async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Este dispositivo não permite gravar áudio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/aac"].find((m) => MediaRecorder.isTypeSupported(m));
      const r = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.start(250);
      recRef.current = r;
      startedAt.current = Date.now();
      setState("recording");
      timer.current = setInterval(() => setSeconds((Date.now() - startedAt.current) / 1000), 250);
    } catch {
      toast.error("Permita o acesso ao microfone para gravar mensagens de voz.");
    }
  };

  const stop = () =>
    new Promise<{ blob: Blob; seconds: number } | null>((resolve) => {
      const r = recRef.current;
      if (!r) return resolve(null);
      setState("stopping");
      const secs = (Date.now() - startedAt.current) / 1000;
      r.onstop = () => {
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        cleanup();
        resolve({ blob, seconds: Math.round(secs) });
      };
      r.stop();
    });

  const cancel = () => {
    const r = recRef.current;
    if (r) {
      r.onstop = null;
      if (r.state !== "inactive") r.stop();
    }
    cleanup();
  };

  return { state, seconds, start, stop, cancel };
}
