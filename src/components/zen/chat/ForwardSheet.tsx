import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, Send } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { ZenAvatar } from "@/components/zen/Avatar";
import { conversationsQuery } from "@/lib/conversations";
import { cn } from "@/lib/utils";

export function ForwardSheet({
  open,
  onOpenChange,
  excludeId,
  onSend,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  excludeId: string;
  onSend: (ids: string[]) => Promise<void>;
}) {
  const { data } = useQuery({ ...conversationsQuery, enabled: open });
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const rows = (data ?? []).filter((r) => r.conversation_id !== excludeId);
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Drawer open={open} onOpenChange={(v) => { if (!v) setSel([]); onOpenChange(v); }}>
      <DrawerContent className="mx-auto max-h-[85dvh] max-w-2xl">
        <DrawerTitle className="px-5 pt-4 text-lg font-bold">Encaminhar para…</DrawerTitle>
        <ul className="flex-1 overflow-y-auto py-2">
          {rows.length === 0 && <li className="px-5 py-6 text-sm text-muted-foreground">Não tem outras conversas.</li>}
          {rows.map((r) => {
            const name = r.other?.full_name || r.title || "Utilizador ZenChat";
            const on = sel.includes(r.conversation_id);
            return (
              <li key={r.conversation_id}>
                <button type="button" onClick={() => toggle(r.conversation_id)} className="flex w-full items-center gap-4 px-5 py-2.5 text-left hover:bg-muted">
                  {r.is_group ? (
                    <ZenAvatar bucket="chat-media" path={r.group_avatar} name={name} className="h-11 w-11" />
                  ) : (
                    <ZenAvatar path={r.other?.avatar_url} name={name} className="h-11 w-11" />
                  )}
                  <span className="flex-1 truncate font-medium">{name}</span>
                  <span className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                    {on && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="border-t p-4 pb-safe">
          <Button
            variant="brand"
            size="xl"
            className="w-full"
            disabled={!sel.length || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSend(sel);
                setSel([]);
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? <Loader2 className="animate-spin" /> : <Send />}
            Encaminhar{sel.length ? ` (${sel.length})` : ""}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
