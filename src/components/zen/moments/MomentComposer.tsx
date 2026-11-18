import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X, Type, Image as ImageIcon, Loader2, Send, Smile } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MOMENT_BACKGROUNDS, backgroundCss } from "@/lib/moments";
import { EMOJIS, MAX_FILE_BYTES } from "@/lib/chat";
import { errorText, fileExt, randomId } from "@/lib/zen";
import { cn } from "@/lib/utils";

type Mode = "text" | "media";

export function MomentComposer({ myId, initialMode, onClose }: { myId: string; initialMode: Mode; onClose: () => void }) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [text, setText] = useState("");
  const [bg, setBg] = useState(MOMENT_BACKGROUNDS[0]!.id);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialMode === "media") fileRef.current?.click();
  }, [initialMode]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const pick = (f: File | undefined): void => {
    if (!f) return;
    if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) {
      toast.error("Escolha uma fotografia ou um vídeo.");
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      toast.error("O ficheiro deve ter no máximo 50 MB.");
      return;
    }
    setFile(f);
    setMode("media");
  };

  const publish = async () => {
    setBusy(true);
    try {
      if (mode === "text") {
        if (!text.trim()) throw new Error("Escreva algo para publicar.");
        const { error } = await supabase.from("moments").insert({ author_id: myId, kind: "text", text_content: text.trim(), background: bg });
        if (error) throw error;
      } else {
        if (!file) throw new Error("Escolha uma fotografia ou um vídeo.");
        const path = `${myId}/${randomId()}.${fileExt(file.name)}`;
        const up = await supabase.storage.from("moments").upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw up.error;
        const { error } = await supabase.from("moments").insert({
          author_id: myId,
          kind: file.type.startsWith("video/") ? "video" : "image",
          media_path: path,
          caption: caption.trim(),
        });
        if (error) {
          await supabase.storage.from("moments").remove([path]);
          throw error;
        }
      }
      toast.success("Momento publicado. Fica visível durante 24 horas.");
      qc.invalidateQueries({ queryKey: ["moments"] });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const addEmoji = (e: string) => (mode === "text" ? setText((t) => (t + e).slice(0, 700)) : setCaption((c) => (c + e).slice(0, 300)));

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-navy" role="dialog" aria-label="Novo Momento">
      <div className="relative flex h-full w-full max-w-md flex-col text-navy-foreground">
        <div className="flex items-center justify-between px-3 pt-safe">
          <button aria-label="Fechar" onClick={onClose} className="mt-2 rounded-full p-2 hover:bg-navy-foreground/10">
            <X className="h-6 w-6" />
          </button>
          <div className="mt-2 flex rounded-full bg-navy-foreground/10 p-1 text-sm font-medium">
            <button onClick={() => setMode("text")} className={cn("flex items-center gap-1.5 rounded-full px-4 py-1.5", mode === "text" && "bg-gradient-brand")}>
              <Type className="h-4 w-4" /> Texto
            </button>
            <button
              onClick={() => (file ? setMode("media") : fileRef.current?.click())}
              className={cn("flex items-center gap-1.5 rounded-full px-4 py-1.5", mode === "media" && "bg-gradient-brand")}
            >
              <ImageIcon className="h-4 w-4" /> Foto/Vídeo
            </button>
          </div>
          <button aria-label="Emojis" onClick={() => setEmoji((v) => !v)} className={cn("mt-2 rounded-full p-2 hover:bg-navy-foreground/10", emoji && "bg-navy-foreground/15")}>
            <Smile className="h-6 w-6" />
          </button>
        </div>

        <div className="relative m-3 flex flex-1 items-center justify-center overflow-hidden rounded-3xl" style={mode === "text" ? { background: backgroundCss(bg) } : undefined}>
          {mode === "text" ? (
            <textarea
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 700))}
              placeholder="Escreva um Momento…"
              className="h-full w-full resize-none bg-transparent p-8 text-center font-display text-2xl font-semibold leading-snug outline-none placeholder:text-navy-foreground/60"
              style={{ paddingTop: "30%" }}
            />
          ) : preview && file ? (
            file.type.startsWith("video/") ? (
              <video src={preview} controls playsInline className="max-h-full w-full object-contain" />
            ) : (
              <img src={preview} alt="Pré-visualização" className="max-h-full w-full object-contain" />
            )
          ) : (
            <button onClick={() => fileRef.current?.click()} className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-navy-foreground/30 px-10 py-12 text-sm">
              <ImageIcon className="h-10 w-10" />
              Escolher fotografia ou vídeo
            </button>
          )}
          {mode === "text" && <span className="absolute bottom-3 right-4 text-xs opacity-70">{text.length}/700</span>}
        </div>

        {emoji && (
          <div className="mx-3 grid max-h-40 grid-cols-9 gap-1 overflow-y-auto rounded-2xl bg-navy-foreground/10 p-2 no-scrollbar">
            {EMOJIS.map((e) => (
              <button key={e} onClick={() => addEmoji(e)} className="rounded-lg p-1 text-2xl hover:bg-navy-foreground/10">
                {e}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-3 px-4 pb-safe pt-2">
          {mode === "text" ? (
            <div className="flex justify-center gap-2.5">
              {MOMENT_BACKGROUNDS.map((b) => (
                <button
                  key={b.id}
                  aria-label={`Fundo ${b.id}`}
                  onClick={() => setBg(b.id)}
                  className={cn("h-8 w-8 rounded-full border-2 transition", bg === b.id ? "scale-110 border-navy-foreground" : "border-transparent")}
                  style={{ background: b.css }}
                />
              ))}
            </div>
          ) : (
            file && (
              <input
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, 300))}
                placeholder="Adicionar legenda…"
                className="h-11 w-full rounded-full border border-navy-foreground/30 bg-navy-foreground/10 px-4 text-sm outline-none placeholder:text-navy-foreground/60"
              />
            )
          )}
          <button
            onClick={publish}
            disabled={busy || (mode === "text" ? !text.trim() : !file)}
            className="mb-4 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-brand font-semibold shadow-brand disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            Publicar Momento
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
    </div>
  );
}
