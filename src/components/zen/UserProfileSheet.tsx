import { MapPin, Ban, ShieldCheck } from "lucide-react";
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
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center px-6 pb-8 pt-4 text-center">
          <ZenAvatar path={profile?.avatar_url} name={name} className="h-28 w-28" />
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
    </Drawer>
  );
}
