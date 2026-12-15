import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, Pencil, Plus, CircleDot } from "lucide-react";
import { useMe, useFileUrl, type Moment } from "@/lib/zen";
import { momentsQuery, useMomentsLive, backgroundCss, type AuthorGroup } from "@/lib/moments";
import { relativeShort } from "@/lib/time";
import { ZenAvatar } from "@/components/zen/Avatar";
import { EmptyState, HeaderIconButton, PageHeader } from "@/components/zen/PageHeader";
import { MomentViewer } from "@/components/zen/moments/MomentViewer";
import { MomentComposer } from "@/components/zen/moments/MomentComposer";
import { cn } from "@/lib/utils";
import { activeMoment } from "@/lib/offline-rules";
import { useConnection } from "@/components/zen/OfflineStatus";

export const Route = createFileRoute("/_authenticated/_app/momentos")({
  head: () => ({ meta: [{ title: "Momentos — ZenChat" }, { name: "description", content: "Momentos de todos no ZenChat, durante 24 horas." }, { property: "og:title", content: "Momentos — ZenChat" }, { property: "og:description", content: "Momentos de todos no ZenChat, durante 24 horas." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: MomentsPage,
});

interface Viewing {
  authorId: string;
  index: number;
}

function MomentsPage() {
  const { data: me } = useMe();
  const myId = me?.user.id;
  const { data, isLoading } = useQuery(momentsQuery(myId));
  useMomentsLive();
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [composer, setComposer] = useState<"text" | "media" | null>(null);
  const connection = useConnection();
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);

  const mine = (data?.mine ?? []).filter((m) => activeMoment(m, now));
  const groups = (data?.others ?? []).map((g) => ({ ...g, moments: g.moments.filter((m) => activeMoment(m, now)) })).filter((g) => g.moments.length > 0);
  const unseen = groups.filter((g) => !g.allSeen);
  const seen = groups.filter((g) => g.allSeen);
  const order = [...unseen, ...seen];

  const open = (g: AuthorGroup) => {
    const firstUnseen = g.moments.findIndex((m) => !data?.seen.has(m.id));
    setViewing({ authorId: g.authorId, index: firstUnseen >= 0 ? firstUnseen : 0 });
  };

  const viewingMoments: Moment[] = viewing ? (viewing.authorId === myId ? mine : order.find((g) => g.authorId === viewing.authorId)?.moments ?? []) : [];
  const viewingAuthor = viewing ? (viewing.authorId === myId ? me?.profile : order.find((g) => g.authorId === viewing.authorId)?.author) : null;

  const nextAuthor = () => {
    if (!viewing || viewing.authorId === myId) return setViewing(null);
    const i = order.findIndex((g) => g.authorId === viewing.authorId);
    const n = order[i + 1];
    if (n) open(n);
    else setViewing(null);
  };

  return (
    <div>
      <PageHeader
        title="Momentos"
        actions={
          <>
            <HeaderIconButton label="Momento de texto" onClick={() => setComposer("text")}>
              <Pencil />
            </HeaderIconButton>
            <HeaderIconButton label="Momento com foto ou vídeo" onClick={() => setComposer("media")}>
              <Camera />
            </HeaderIconButton>
          </>
        }
      />
      <div className="-mt-3 rounded-t-3xl bg-background pt-4">
        <button
          type="button"
          onClick={() => (mine.length ? setViewing({ authorId: myId!, index: 0 }) : setComposer("media"))}
          className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-muted"
        >
          <div className="relative">
            <div className={mine.length ? "ring-moment" : ""}>
              <div className={mine.length ? "rounded-full bg-background p-0.5" : ""}>
                <ZenAvatar path={me?.profile?.avatar_url} name={me?.profile?.full_name} className="h-14 w-14" />
              </div>
            </div>
            {!mine.length && (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-gradient-brand text-primary-foreground">
                <Plus className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold">O meu Momento</div>
            <div className="text-sm text-muted-foreground">
              {mine.length
                ? `${mine.length} ${mine.length === 1 ? "Momento" : "Momentos"} · ${relativeShort(mine[mine.length - 1]!.created_at)}`
                : "Toque para partilhar um Momento"}
            </div>
          </div>
          {mine.length > 0 && (
            <span
              role="button"
              aria-label="Adicionar Momento"
              onClick={(e) => {
                e.stopPropagation();
                setComposer("media");
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground"
            >
              <Plus className="h-5 w-5" />
            </span>
          )}
        </button>

        {isLoading && connection.online ? (
          <div className="space-y-3 px-5 py-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-14 w-14 animate-pulse rounded-full bg-muted" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : order.length === 0 ? (
          <EmptyState
            icon={<CircleDot />}
             title={connection.online ? "Ainda sem Momentos" : "Sem Momentos guardados"}
            text="Quando alguém no ZenChat partilhar um Momento, aparece aqui durante 24 horas."
          />
        ) : (
          <>
            {unseen.length > 0 && <SectionTitle>Recentes</SectionTitle>}
            <ul>{unseen.map((g) => <AuthorRow key={g.authorId} g={g} onOpen={() => open(g)} />)}</ul>
            {seen.length > 0 && <SectionTitle>Vistos</SectionTitle>}
            <ul>{seen.map((g) => <AuthorRow key={g.authorId} g={g} onOpen={() => open(g)} />)}</ul>
          </>
        )}
      </div>

      {viewing && myId && viewingMoments.length > 0 && (
        <MomentViewer
          key={viewing.authorId}
          moments={viewingMoments}
          author={viewingAuthor}
          myId={myId}
          startIndex={Math.min(viewing.index, viewingMoments.length - 1)}
          viewCounts={data?.viewCounts ?? new Map()}
          onClose={() => setViewing(null)}
          onFinished={nextAuthor}
        />
      )}
      {composer && myId && <MomentComposer myId={myId} initialMode={composer} onClose={() => setComposer(null)} />}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="px-5 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</h2>;
}

function AuthorRow({ g, onOpen }: { g: AuthorGroup; onOpen: () => void }) {
  const last = g.moments[g.moments.length - 1]!;
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 px-5 py-2.5 text-left hover:bg-muted">
        <div className={g.allSeen ? "ring-moment-seen" : "ring-moment"}>
          <div className="rounded-full bg-background p-0.5">
            <ZenAvatar path={g.author?.avatar_url} name={g.author?.full_name} className="h-14 w-14" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className={cn("truncate", g.allSeen ? "font-medium" : "font-semibold")}>{g.author?.full_name}</div>
          <div className="text-sm text-muted-foreground">
            {relativeShort(last.created_at)}
            {g.moments.length > 1 ? ` · ${g.moments.length} Momentos` : ""}
          </div>
        </div>
        <MomentThumb m={last} />
      </button>
    </li>
  );
}

function MomentThumb({ m }: { m: Moment }) {
  const url = useFileUrl("moments", m.kind === "image" ? m.media_path : null);
  if (m.kind === "text")
    return (
      <span className="flex h-12 w-9 items-center justify-center overflow-hidden rounded-lg p-1 text-[7px] font-semibold leading-tight text-primary-foreground" style={{ background: backgroundCss(m.background) }}>
        <span className="line-clamp-4 text-center">{m.text_content}</span>
      </span>
    );
  if (m.kind === "image" && url) return <img src={url} alt="" className="h-12 w-9 rounded-lg object-cover" />;
  return <span className="flex h-12 w-9 items-center justify-center rounded-lg bg-navy text-navy-foreground"><Camera className="h-4 w-4" /></span>;
}
