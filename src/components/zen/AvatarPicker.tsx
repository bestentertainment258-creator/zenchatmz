import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ZenAvatar } from "./Avatar";
import { fileExt } from "@/lib/zen";

/** Uploads a profile photo to the user's private avatar folder and returns its storage path. */
export function AvatarPicker({
  userId,
  path,
  name,
  onChange,
}: {
  userId: string;
  path: string | null;
  name: string;
  onChange: (path: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Escolha uma imagem.");
    if (file.size > 5 * 1024 * 1024) return toast.error("A fotografia deve ter no máximo 5 MB.");
    setBusy(true);
    const newPath = `${userId}/${Date.now()}.${fileExt(file.name)}`;
    const { error } = await supabase.storage.from("avatars").upload(newPath, file, { contentType: file.type, upsert: false });
    setBusy(false);
    if (error) return toast.error(error.message);
    onChange(newPath);
  };
  return (
    <button type="button" onClick={() => ref.current?.click()} className="relative mx-auto block" aria-label="Escolher fotografia de perfil">
      <div className="ring-moment">
        <div className="rounded-full bg-background p-1">
          <ZenAvatar path={path} name={name || "?"} className="h-28 w-28" />
        </div>
      </div>
      <span className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-background bg-gradient-brand text-primary-foreground">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
      </span>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </button>
  );
}
