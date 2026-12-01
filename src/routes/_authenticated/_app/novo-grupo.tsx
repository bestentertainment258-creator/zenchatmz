import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/zen/Field";
import { MemberPicker, type PickedUser } from "@/components/zen/groups/MemberPicker";
import { createGroup } from "@/lib/groups";
import { useMe, errorText } from "@/lib/zen";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/novo-grupo")({
  head: () => ({ meta: [{ title: "Novo grupo — ZenChat" }, { name: "description", content: "Crie um grupo no ZenChat." }, { property: "og:title", content: "Novo grupo — ZenChat" }, { property: "og:description", content: "Crie um grupo no ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: NewGroup,
});

function NewGroup() {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [members, setMembers] = useState<PickedUser[]>([]);
  const [busy, setBusy] = useState(false);

  if (!me) return null;

  const create = async () => {
    if (!title.trim()) {
      toast.error("Dê um nome ao grupo.");
      return;
    }
    if (!members.length) {
      toast.error("Adicione pelo menos uma pessoa.");
      return;
    }
    setBusy(true);
    try {
      const id = await createGroup(title.trim(), description.trim(), members.map((m) => m.id));
      qc.invalidateQueries({ queryKey: ["conversations"] });
      toast.success("Grupo criado.");
      navigate({ to: "/conversa/$id", params: { id }, replace: true });
    } catch (e) {
      toast.error(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div>
      <header className="sticky top-0 z-20 bg-gradient-night pt-safe text-navy-foreground">
        <div className="flex h-16 items-center gap-2 px-3">
          <Link to="/nova-conversa" aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-navy-foreground/10">
            <ChevronLeft />
          </Link>
          <h1 className="text-xl font-bold">Novo grupo</h1>
        </div>
      </header>
      <div className="space-y-5 px-5 py-5">
        <Field label="Nome do grupo" hint={`${title.length}/60`}>
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 60))} placeholder="Ex.: Família" />
        </Field>
        <Field label="Descrição (opcional)" hint={`${description.length}/300`}>
          <textarea
            className={cn(inputClass, "h-20 resize-none py-3")}
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 300))}
            placeholder="Sobre o que é este grupo?"
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Participantes {members.length > 0 && `(${members.length})`}
          </span>
          <MemberPicker myId={me.user.id} selected={members} onChange={setMembers} />
        </div>
        <p className="text-xs text-muted-foreground">Pode adicionar a fotografia do grupo depois de o criar.</p>
        <Button variant="brand" size="xl" className="w-full" onClick={create} disabled={busy || !title.trim() || !members.length}>
          {busy && <Loader2 className="animate-spin" />} Criar grupo
        </Button>
      </div>
    </div>
  );
}
