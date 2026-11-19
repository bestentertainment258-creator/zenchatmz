import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Search, UserSearch, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ZenAvatar } from "@/components/zen/Avatar";
import { EmptyState } from "@/components/zen/PageHeader";
import { useMe, errorText, type Profile } from "@/lib/zen";

export const Route = createFileRoute("/_authenticated/_app/nova-conversa")({
  head: () => ({ meta: [{ title: "Nova conversa — ZenChat" }, { name: "description", content: "Encontre pessoas no ZenChat." }] }),
  component: NewConversation,
});

export async function openDirectChat(otherId: string) {
  const { data, error } = await supabase.rpc("get_or_create_dm", { other: otherId });
  if (error) throw error;
  return data as string;
}

function NewConversation() {
  const navigate = useNavigate();
  const { data: me } = useMe();
  const [q, setQ] = useState("");
  const [opening, setOpening] = useState<string | null>(null);
  const term = q.trim().replace(/[%,()]/g, "");

  const { data, isFetching } = useQuery({
    queryKey: ["user-search", term],
    enabled: term.length >= 2,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, city")
        .eq("onboarded", true)
        .neq("id", me!.user.id)
        .or(`full_name.ilike.%${term}%,username.ilike.%${term.toLowerCase()}%`)
        .limit(20);
      if (error) throw error;
      return data as Pick<Profile, "id" | "full_name" | "username" | "avatar_url" | "city">[];
    },
  });

  const open = async (id: string) => {
    setOpening(id);
    try {
      const conv = await openDirectChat(id);
      navigate({ to: "/conversa/$id", params: { id: conv } });
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setOpening(null);
    }
  };

  return (
    <div>
      <header className="sticky top-0 z-20 bg-gradient-night pt-safe text-navy-foreground">
        <div className="flex h-16 items-center gap-2 px-3">
          <Link to="/conversas" aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-navy-foreground/10">
            <ChevronLeft />
          </Link>
          <h1 className="text-xl font-bold">Nova conversa</h1>
        </div>
        <div className="px-4 pb-4">
          <label className="flex h-11 items-center gap-2 rounded-2xl bg-navy-foreground/10 px-4">
            <Search className="h-4 w-4 opacity-70" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nome ou @username"
              className="w-full bg-transparent text-sm text-navy-foreground outline-none placeholder:text-navy-foreground/60"
            />
          </label>
        </div>
      </header>
      <Link to="/novo-grupo" className="flex items-center gap-4 border-b px-5 py-3.5 hover:bg-muted">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground">
          <Users className="h-5 w-5" />
        </span>
        <span className="font-semibold">Novo grupo</span>
      </Link>
      {term.length < 2 ? (
        <EmptyState icon={<UserSearch />} title="Procure pessoas" text="Escreva pelo menos 2 letras do nome ou do username de quem procura." />
      ) : isFetching && !data ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (data ?? []).length === 0 ? (
        <EmptyState icon={<UserSearch />} title="Ninguém encontrado" text="Verifique o nome ou peça o username à pessoa." />
      ) : (
        <ul className="py-2">
          {data!.map((p) => (
            <li key={p.id}>
              <button onClick={() => open(p.id)} disabled={!!opening} className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-muted">
                <ZenAvatar path={p.avatar_url} name={p.full_name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.full_name}</div>
                  <div className="truncate text-sm text-muted-foreground">
                    {p.username ? `@${p.username}` : ""}
                    {p.username && p.city ? " · " : ""}
                    {p.city}
                  </div>
                </div>
                {opening === p.id && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
