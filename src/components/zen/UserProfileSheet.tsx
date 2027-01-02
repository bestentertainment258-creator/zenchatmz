import { useState } from "react";
import { MapPin, Ban, ShieldCheck, X } from "lucide-react";
import { useFileUrl } from "@/lib/zen";
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { ZenAvatar } from "./Avatar";
import type { Profile } from "@/lib/zen";

/** Public profile only: name, photo, username, city, bio. Email, phone and age are never shown. */
export function UserProfileSheet({
  open,
  onOpenChange,
  profile,
  blocked,
  onToggleBlock,
  status,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  profile: Profile | null | undefined;
  blocked: boolean;
  onToggleBlock: () => void;
  status?: string | undefined;
}) {
  const name = profile?.full_name || "Utilizador ZenChat";
  const [photoOpen, setPhotoOpen] = useState(false);
  const photoUrl = useFileUrl("avatars", profile?.avatar_url);
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center px-6 pb-8 pt-4 text-center">
          <button type="button" aria-label="Abrir foto do perfil em ecrã inteiro" onClick={() => photoUrl && setPhotoOpen(true)} className="rounded-full outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><ZenAvatar path={profile?.avatar_url} name={name} className="h-28 w-28" /></button>
          <DrawerTitle className="mt-4 text-2xl font-bold">{name}</DrawerTitle>
          <DrawerDescription className="mt-1 text-sm text-muted-foreground">
            {profile?.username ? `@${profile.username}` : status || ""}
          </DrawerDescription>
          {profile?.username && status && <p className="mt-0.5 text-xs text-muted-foreground">{status}</p>}
          {profile?.city && (
            <p className="mt-3 flex items-center gap-1 text-sm">
              <MapPin className="h-4 w-4 text-primary" /> {profile.city}
            </p>
          )}
          {profile?.bio && <p className="mt-4 max-w-sm whitespace-pre-wrap text-sm">{profile.bio}</p>}
          <Button variant={blocked ? "soft" : "outline"} className="mt-6 w-full max-w-xs rounded-2xl text-destructive" onClick={onToggleBlock}>
            {blocked ? <ShieldCheck /> : <Ban />}
            {blocked ? "Desbloquear" : "Bloquear"}
          </Button>
        </div>
      </DrawerContent>
      {photoOpen && photoUrl && <div role="dialog" aria-modal="true" aria-label={`Foto de perfil de ${name}`} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4" onClick={() => setPhotoOpen(false)}><button type="button" aria-label="Fechar foto" className="absolute right-4 top-6 rounded-full bg-white/10 p-3 text-white"><X /></button><img src={photoUrl} alt={`Foto de perfil de ${name}`} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} /></div>}
    </Drawer>
  );
}
