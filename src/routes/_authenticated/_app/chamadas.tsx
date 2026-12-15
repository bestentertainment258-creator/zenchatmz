import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Phone, Video, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/zen/PageHeader";
import { Button } from "@/components/ui/button";
import { ZenAvatar } from "@/components/zen/Avatar";
import { callHistoryQuery } from "@/lib/calls";
import { callDuration } from "@/lib/call-rules";
import { formatCallDuration } from "@/lib/call-controls";
import { useCalls } from "@/components/zen/calls/CallProvider";

export const Route = createFileRoute("/_authenticated/_app/chamadas")({
  loader: ({ context }) => context.queryClient.ensureQueryData(callHistoryQuery(context.user.id)),
  head: () => ({ meta: [{ title: "Chamadas — ZenChat" }, { name: "description", content: "Chamadas de voz e vídeo no ZenChat." }, { property: "og:title", content: "Chamadas — ZenChat" }, { property: "og:description", content: "Chamadas de voz e vídeo no ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CallsPage,
  errorComponent: () => <p className="p-6 text-sm text-muted-foreground">Não foi possível carregar o histórico de chamadas.</p>,
  notFoundComponent: () => <p className="p-6 text-sm text-muted-foreground">Histórico indisponível.</p>,
});

function CallsPage() {
  const { user } = Route.useRouteContext();
  const { data: history } = useSuspenseQuery(callHistoryQuery(user.id));
  const controls = useCalls();
  return (
    <div>
      <PageHeader title="Chamadas" />
      <div className="-mt-3 rounded-t-3xl bg-background px-4 pb-8 pt-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Recentes</h2><Button asChild variant="soft"><Link to="/nova-conversa"><Phone />Nova chamada</Link></Button></div>
        {!history.length && <p className="py-14 text-center text-sm text-muted-foreground">Ainda não tem chamadas.</p>}
        <ul className="divide-y">
          {history.map((call) => {
            const incoming = call.callee_id === user.id;
            const missed = call.status === "missed" || call.status === "rejected";
            const label = call.status === "missed" ? "Não atendida" : call.status === "rejected" ? "Recusada" : call.status === "cancelled" ? "Cancelada" : call.status === "ringing" ? "A chamar" : call.status === "accepted" ? "Em curso" : formatCallDuration(callDuration(call.accepted_at, call.ended_at, Date.now()));
            const name = call.peer?.full_name || "Utilizador ZenChat";
            return <li key={call.id} className="flex items-center gap-3 py-4">
              <ZenAvatar path={call.peer?.avatar_url} name={name} className="h-11 w-11 shrink-0" />
              <Link to="/conversa/$id" params={{ id: call.conversation_id }} className="min-w-0 flex-1"><div className="truncate font-semibold">{name}</div><div className={missed ? "flex flex-wrap items-center gap-1 text-xs text-destructive" : "flex flex-wrap items-center gap-1 text-xs text-muted-foreground"}>{incoming ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}<span>{incoming ? "Recebida" : "Efetuada"} · {label}</span></div><time className="text-xs text-muted-foreground" dateTime={call.created_at}>{new Date(call.created_at).toLocaleString("pt-MZ", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</time></Link>
              <Button variant="ghost" size="icon-lg" title={call.kind === "video" ? "Voltar a fazer videochamada" : "Voltar a ligar"} aria-label={call.kind === "video" ? "Voltar a fazer videochamada" : "Voltar a ligar"} disabled={controls.active || controls.busy} onClick={() => void controls.start(call.conversation_id, call.kind === "video" ? "video" : "voice")}>{call.kind === "video" ? <Video className="text-primary" /> : <Phone className="text-primary" />}</Button>
            </li>;
          })}
        </ul>
      </div>
    </div>
  );
}
