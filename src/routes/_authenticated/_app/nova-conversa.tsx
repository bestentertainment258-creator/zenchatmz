import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronLeft, Search, UserSearch, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ZenAvatar } from "@/components/zen/Avatar";
import { EmptyState } from "@/components/zen/PageHeader";
import { useMe, errorText, type Profile } from "@/lib/zen";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/_app/nova-conversa")({
  head: () => ({ meta: [{ title: "Nova conversa — ZenChat" }, { name: "description", content: "Encontre pessoas no ZenChat." }, { property: "og:title", content: "Nova conversa — ZenChat" }, { property: "og:description", content: "Encontre pessoas no ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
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

  const sentinel = useRef<HTMLDivElement>(null);
  const { data, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["user-search", me?.user.id, term],
    enabled: !!me?.user.id,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (!me?.user.id) return [];
      let query = supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, city")
        .neq("id", me.user.id)
        .order("full_name")
        .order("id")
        .range(pageParam, pageParam + 99);
      if (term) query = query.or(`full_name.ilike.%${term}%,username.ilike.%${term.toLowerCase()}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data as Pick<Profile, "id" | "full_name" | "username" | "avatar_url" | "city">[];
    },
    getNextPageParam: (last, pages) => last.length === 100 ? pages.length * 100 : undefined,
  });
  const users = data?.pages.flat() ?? [];
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    }, { rootMargin: "300px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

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
      {isPending ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : isError ? (
        <div className="py-10 text-center"><p className="mb-3 text-sm text-muted-foreground">Não foi possível carregar os utilizadores.</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></div>
      ) : users.length === 0 ? (
        <EmptyState icon={<UserSearch />} title={term ? "Ninguém encontrado" : "Ainda não há outros utilizadores"} text={term ? "Verifique o nome ou o username." : "Os utilizadores aparecem aqui quando estiverem disponíveis."} />
      ) : (
        <ul className="py-2">
          {users.map((p) => (
            <li key={p.id}>
              <Button variant="ghost" onClick={() => open(p.id)} disabled={!!opening} className="flex h-auto w-full justify-start gap-4 rounded-none px-5 py-3 text-left hover:bg-muted">
                <ZenAvatar path={p.avatar_url} name={p.full_name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.full_name || "Utilizador ZenChat"}</div>
                  <div className="truncate text-sm text-muted-foreground">
                    {p.username ? `@${p.username}` : ""}
                    {p.username && p.city ? " · " : ""}
                    {p.city}
                  </div>
                </div>
                {opening === p.id && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div ref={sentinel} className="flex justify-center py-3">
        {hasNextPage && <Button variant="ghost" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>{isFetchingNextPage ? <Loader2 className="animate-spin" /> : "Carregar mais"}</Button>}
      </div>
    </div>
  );
}
