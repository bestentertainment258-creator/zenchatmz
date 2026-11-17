import { useState } from "react";
import { FileText, Download, Loader2, X } from "lucide-react";
import { useFileUrl } from "@/lib/zen";
import { formatBytes } from "@/lib/chat";
import type { Tables } from "@/integrations/supabase/types";

type Attachment = Tables<"message_attachments">;

export function AttachmentView({ a, kind }: { a: Attachment; kind: string }) {
  const url = useFileUrl("chat-media", a.storage_path);
  const [open, setOpen] = useState(false);

  if (kind === "image") {
    return (
      <>
        <button type="button" onClick={() => url && setOpen(true)} className="block overflow-hidden rounded-xl">
          {url ? (
            <img src={url} alt={a.file_name} className="max-h-80 w-full min-w-48 object-cover" loading="lazy" />
          ) : (
            <MediaPlaceholder />
          )}
        </button>
        {open && url && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy/95 p-4" onClick={() => setOpen(false)}>
            <button aria-label="Fechar" className="absolute right-4 top-4 rounded-full p-2 text-navy-foreground hover:bg-navy-foreground/10">
              <X />
            </button>
            <img src={url} alt={a.file_name} className="max-h-full max-w-full rounded-lg object-contain" />
          </div>
        )}
      </>
    );
  }
  if (kind === "video") {
    return url ? (
      <video src={url} controls playsInline preload="metadata" className="max-h-80 w-full min-w-48 rounded-xl bg-navy" />
    ) : (
      <MediaPlaceholder />
    );
  }
  if (kind === "audio") {
    return url ? (
      <audio src={url} controls preload="metadata" className="h-10 w-64 max-w-full" />
    ) : (
      <div className="flex h-10 w-64 items-center justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>
    );
  }
  return (
    <a
      href={url ?? undefined}
      download={a.file_name}
      target="_blank"
      rel="noreferrer"
      className="flex min-w-56 items-center gap-3 rounded-xl bg-foreground/5 p-3"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-brand text-primary-foreground">
        <FileText className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{a.file_name}</span>
        <span className="block text-xs opacity-70">{formatBytes(a.size_bytes)}</span>
      </span>
      {url ? <Download className="h-4 w-4 opacity-70" /> : <Loader2 className="h-4 w-4 animate-spin" />}
    </a>
  );
}

function MediaPlaceholder() {
  return (
    <div className="flex h-48 w-56 items-center justify-center rounded-xl bg-foreground/10">
      <Loader2 className="h-5 w-5 animate-spin opacity-60" />
    </div>
  );
}
