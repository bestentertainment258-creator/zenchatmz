import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, Archive, MessageCirclePlus, BellOff, X, MessagesSquare, ChevronLeft } from "lucide-react";
import { useConversations, previewText } from "@/lib/conversations";
import { useMe } from "@/lib/zen";
import { useIsOnline } from "@/lib/online";
import { chatListTime } from "@/lib/time";
import { ZenAvatar } from "@/components/zen/Avatar";
import { EmptyState, HeaderIconButton, PageHeader } from "@/components/zen/PageHeader";
import { Button } from "@/components/ui/button";
import type { ConversationRow } from "@/lib/conversations";

export const Route = createFileRoute("/_authenticated/_app/conversas")({
  head: () => ({ meta: [{ title: "Conversas — ZenChat" }, { name: "description", content: "As suas conversas no ZenChat." }, { property: "og:title", content: "Conversas — ZenChat" }, { property: "og:description", content: "As suas conversas no ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ConversationsPage,
});

function ConversationsPage() {
  const { data, isLoading } = useConversations();
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const rows = useMemo(() => {
    const list = (data ?? []).filter((r) => r.archived === showArchived);
    const term = q.trim().toLowerCase();
    return term ? list.filter((r) => (r.other?.full_name ?? r.title ?? "").toLowerCase().includes(term)) : list;
  }, [data, q, showArchived]);
  const archivedCount = (data ?? []).filter((r) => r.archived).length;

  return (
    <div>
      <PageHeader
        title={showArchived ? "Arquivadas" : "ZenChat"}
        actions={
          <>
            {showArchived ? (
              <HeaderIconButton label="Voltar" onClick={() => setShowArchived(false)}>
                <ChevronLeft />
              </HeaderIconButton>
            ) : null}
            <HeaderIconButton label="Pesquisar" onClick={() => setSearching((s) => !s)}>
              {searching ? <X /> : <Search />}
            </HeaderIconButton>
          </>
        }
      >
        {searching && (
          <div className="px-4 pb-3">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Pesquisar conversas…"
              className="h-11 w-full rounded-2xl bg-navy-foreground/10 px-4 text-sm text-navy-foreground outline-none placeholder:text-navy-foreground/60"
            />
          </div>
        )}
      </PageHeader>

      <div className="-mt-3 rounded-t-3xl bg-background pt-3">
        {!showArchived && archivedCount > 0 && (
          <button onClick={() => setShowArchived(true)} className="flex w-full items-center gap-4 px-5 py-3 text-left text-sm font-medium hover:bg-muted">
            <span className="flex h-12 w-12 items-center justify-center text-primary">
              <Archive className="h-5 w-5" />
            </span>
            Arquivadas
            <span className="ml-auto text-xs text-muted-foreground">{archivedCount}</span>
          </button>
        )}

        {isLoading ? (
          <ListSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<MessagesSquare />}
            title={showArchived ? "Sem conversas arquivadas" : q ? "Nada encontrado" : "Ainda sem conversas"}
            text={showArchived ? "As conversas que arquivar aparecem aqui." : "Encontre pessoas no ZenChat e comece a conversar."}
            action={
              !showArchived && !q ? (
                <Button variant="brand" size="xl" asChild>
                  <Link to="/nova-conversa">Nova conversa</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul>
            {rows.map((r) => (
              <ConversationItem key={r.conversation_id} row={r} />
            ))}
          </ul>
        )}
      </div>

      <Link
        to="/nova-conversa"
        aria-label="Nova conversa"
        className="fixed bottom-24 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-brand text-primary-foreground shadow-brand transition active:scale-95 md:right-[calc(50%-20rem)]"
      >
        <MessageCirclePlus className="h-6 w-6" />
      </Link>
    </div>
  );
}

function ConversationItem({ row }: { row: ConversationRow }) {
  const { data: me } = useMe();
  const online = useIsOnline(row.other_user_id);
  const name = row.other?.full_name || row.title || "Utilizador ZenChat";
  const mine = row.last_sender_id === me?.user.id;
  return (
    <li>
      <Link
        to="/conversa/$id"
        params={{ id: row.conversation_id }}
        className="flex items-center gap-4 px-5 py-3 transition hover:bg-muted active:bg-muted"
      >
        {row.is_group ? (
          <ZenAvatar bucket="chat-media" path={row.group_avatar} name={name} />
        ) : (
          <ZenAvatar path={row.other?.avatar_url} name={name} online={online} />
        )}
        <div className="min-w-0 flex-1 border-b border-border/60 pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold">{name}</span>
            <span className={row.unread_count > 0 ? "text-xs font-semibold text-primary" : "text-xs text-muted-foreground"}>
              {chatListTime(row.last_message_at)}
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <span className="truncate text-sm text-muted-foreground">
              {mine && row.last_kind && row.last_kind !== "system" ? "Você: " : ""}
              {previewText(row.last_kind, row.last_body, row.last_deleted)}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              {row.muted && <BellOff className="h-3.5 w-3.5 text-muted-foreground" />}
              {row.unread_count > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-brand px-1.5 text-[11px] font-bold text-primary-foreground">
                  {row.unread_count}
                </span>
              )}
            </span>
          </div>
        </div>
      </Link>
    </li>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-1 px-5 py-2">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex items-center gap-4 py-2">
          <div className="h-12 w-12 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
          </div>
        </li>
      ))}
    </ul>
  );
}
