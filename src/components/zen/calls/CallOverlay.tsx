import { useEffect, useState } from "react";
import { Maximize2, Minus, Phone, PhoneOff, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ZenAvatar } from "@/components/zen/Avatar";
import { useProfile } from "@/lib/zen";
import type { Call } from "@/lib/calls";
import { callDuration } from "@/lib/call-rules";
import { formatCallDuration } from "@/lib/call-controls";
import { CallMedia } from "./CallMedia";

export function CallOverlay({ call, userId, busy, answer, finish }: { call: Call; userId: string; busy: boolean; answer: (accept: boolean) => Promise<void>; finish: () => Promise<void> }) {
  const incoming = call.callee_id === userId && call.status === "ringing";
  const { data: peer } = useProfile(call.caller_id === userId ? call.callee_id : call.caller_id);
  const [minimized, setMinimized] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const label = incoming ? (call.kind === "video" ? "Videochamada recebida" : "Chamada de voz recebida") : call.status === "ringing" ? "A chamar…" : formatCallDuration(callDuration(call.accepted_at, null, now));
  const name = peer?.full_name || "Utilizador ZenChat";

  return <>
    {minimized && <div className="fixed inset-x-3 top-3 z-[70] mx-auto flex max-w-xl items-center gap-3 rounded-lg bg-navy p-3 text-navy-foreground shadow-card" role="status">
      <Phone className="h-5 w-5 shrink-0 text-online" /><div className="min-w-0 flex-1"><div className="truncate font-semibold">{name}</div><div className="text-xs">{label}</div></div>
      <Button variant="night" size="icon" aria-label="Expandir chamada" title="Expandir chamada" onClick={() => setMinimized(false)}><Maximize2 /></Button>
      <Button variant="destructive" size="icon" disabled={busy} aria-label="Terminar chamada" title="Terminar chamada" onClick={() => void finish()}><PhoneOff /></Button>
    </div>}
    <section role="dialog" aria-modal={!minimized} aria-label={incoming ? "Chamada recebida" : "Chamada em curso"} className={minimized ? "fixed left-0 top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none" : "fixed inset-0 z-[60] flex flex-col bg-gradient-night text-navy-foreground pt-safe pb-safe"} inert={minimized}>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-4 p-5">
        <div className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-sm">{call.kind === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}ZenChat</span>
          {!incoming && <Button variant="night" size="icon" aria-label="Minimizar chamada" title="Minimizar chamada" onClick={() => setMinimized(true)}><Minus /></Button>}
        </div>
        <div className="shrink-0 text-center"><ZenAvatar path={peer?.avatar_url} name={name} className="mx-auto h-20 w-20" /><h2 className="mt-3 break-words text-xl font-semibold">{name}</h2><p className="mt-1 text-sm text-navy-foreground/70" aria-live="polite">{label}</p></div>
        {call.status === "accepted" ? <CallMedia call={call} onFailure={() => void finish()} /> : <div className="flex-1" />}
        <div className="flex shrink-0 justify-center gap-10 pb-4">
          <div className="text-center"><Button variant="destructive" size="icon-lg" className="h-14 w-14" aria-label={incoming ? "Recusar chamada" : "Terminar chamada"} title={incoming ? "Recusar chamada" : "Terminar chamada"} disabled={busy} onClick={() => void (incoming ? answer(false) : finish())}><PhoneOff /></Button><p className="mt-2 text-xs">{incoming ? "Recusar" : "Terminar"}</p></div>
          {incoming && <div className="text-center"><Button variant="brand" size="icon-lg" className="h-14 w-14" aria-label="Atender chamada" title="Atender chamada" disabled={busy} onClick={() => void answer(true)}><Phone /></Button><p className="mt-2 text-xs">Atender</p></div>}
        </div>
      </div>
    </section>
  </>;
}