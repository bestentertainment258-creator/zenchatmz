import { useEffect, useRef, useState } from "react";
import { Maximize2, Minus, Phone, PhoneOff, Video, Signal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ZenAvatar } from "@/components/zen/Avatar";
import { useProfile } from "@/lib/zen";
import type { Call } from "@/lib/calls";
import { callDuration } from "@/lib/call-rules";
import { formatCallDuration } from "@/lib/call-controls";
import { CallMedia } from "./CallMedia";
import { ZenMark } from "@/components/zen/Logo";
import { useCallPresentation } from "@/hooks/use-call-presentation";

export function CallOverlay({ call, userId, busy, answer, finish }: { call: Call; userId: string; busy: boolean; answer: (accept: boolean) => Promise<void>; finish: () => Promise<void> }) {
  const incoming = call.callee_id === userId && call.status === "ringing";
  const { data: peer } = useProfile(call.caller_id === userId ? call.callee_id : call.caller_id);
  const [minimized, setMinimized] = useState(false);
  const [now, setNow] = useState(Date.now());
  const stage = useRef<HTMLElement>(null);
  const accepted = call.status === "accepted";
  const presentation = useCallPresentation(accepted && call.kind === "video" && !minimized);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const label = incoming ? (call.kind === "video" ? "Videochamada recebida" : "Chamada de voz recebida") : call.status === "ringing" ? "A chamar…" : formatCallDuration(callDuration(call.accepted_at, null, now));
  const name = peer?.full_name || "Utilizador ZenChat";

  return <>
    {minimized && <div className="fixed inset-x-3 top-3 z-[70] mx-auto flex max-w-xl items-center gap-3 rounded-lg bg-navy p-3 text-navy-foreground shadow-card" role="status">
      <Phone className="h-5 w-5 shrink-0 text-online" /><div className="min-w-0 flex-1"><div className="truncate font-semibold">{name}</div><div className="text-xs">{label}</div></div>
      <Button variant="night" size="icon" aria-label="Expandir chamada" title="Expandir chamada" onClick={() => setMinimized(false)}><Maximize2 /></Button>
      <Button variant="destructive" size="icon" disabled={busy} aria-label="Terminar chamada" title="Terminar chamada" onClick={() => void finish()}><PhoneOff /></Button>
    </div>}
    <section ref={stage} role="dialog" aria-modal={!minimized} aria-label={incoming ? "Chamada recebida" : "Chamada em curso"} className={minimized ? "fixed left-0 top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none" : "zen-call-stage fixed inset-0 z-[60] overflow-hidden text-navy-foreground"} inert={minimized} onPointerDown={presentation.wake} onPointerMove={presentation.wake} onKeyDown={presentation.wake}>
      <div className="zen-call-atmosphere absolute inset-0" />
      {accepted && <CallMedia call={call} onFailure={() => void finish()} finish={finish} ending={busy} stage={stage} presentation={presentation} />}
      <header className="zen-call-header zen-call-chrome" data-visible={presentation.visible} onFocusCapture={() => presentation.hold(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) presentation.hold(false); }}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <span className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold"><ZenMark className="h-9 w-9 shrink-0" />ZenChat</span>
          {!incoming && <Button variant="night" size="icon-lg" className="zen-call-glass shrink-0" aria-label="Minimizar chamada" title="Minimizar chamada" onClick={() => setMinimized(true)}><Minus /></Button>}
        </div>
        {accepted && <div className="mt-5 flex min-w-0 items-center gap-3"><ZenAvatar path={peer?.avatar_url} name={name} className="h-12 w-12 ring-2 ring-navy-foreground/30" /><div className="min-w-0"><h2 className="truncate font-display text-xl font-semibold">{name}</h2><p className="mt-1 flex items-center gap-2 text-sm text-navy-foreground/80"><span className="h-2 w-2 shrink-0 rounded-full bg-online" />{call.kind === "video" ? "Videochamada" : "Chamada de voz"}<span aria-hidden="true">·</span><span className="tabular-nums">{label}</span></p></div></div>}
      </header>
      {(!accepted || call.kind === "voice") && <div className="zen-call-identity absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
        <div className="zen-call-portrait"><ZenAvatar path={peer?.avatar_url} name={name} className="h-36 w-36 sm:h-44 sm:w-44" /></div>
        <h2 className="mt-8 max-w-full break-words font-display text-3xl font-semibold">{name}</h2>
        <p className="mt-3 flex items-center gap-2 text-sm text-navy-foreground/70">{call.kind === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}{accepted ? "Chamada de voz" : label}</p>
        {accepted ? <div className="mt-5 font-display text-2xl tabular-nums">{label}</div> : <div className="zen-call-wave mt-7 flex h-6 items-center gap-1.5" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} />)}</div>}
        {incoming && <span className="mt-6 text-xs text-navy-foreground/60">{call.kind === "video" ? "Videochamada recebida" : "Chamada recebida"}</span>}
      </div>}
      {!accepted && <footer className="zen-call-ringing-footer">
        <div className="mb-7 flex items-center justify-center gap-2 text-xs text-navy-foreground/60"><Signal className="h-4 w-4" />{incoming ? "A aguardar resposta" : "A ligar ao contacto"}</div>
        <div className="flex justify-center gap-16">
          <div className="text-center"><Button variant="destructive" size="icon-lg" className="zen-call-end h-16 w-16 [&_svg]:size-7" aria-label={incoming ? "Recusar chamada" : "Terminar chamada"} title={incoming ? "Recusar chamada" : "Terminar chamada"} disabled={busy} onClick={() => void (incoming ? answer(false) : finish())}><PhoneOff /></Button><p className="mt-3 text-sm text-navy-foreground/80">{incoming ? "Recusar" : "Terminar"}</p></div>
          {incoming && <div className="text-center"><Button variant="brand" size="icon-lg" className="zen-call-answer h-16 w-16 [&_svg]:size-7" aria-label="Atender chamada" title="Atender chamada" disabled={busy} onClick={() => void answer(true)}>{call.kind === "video" ? <Video /> : <Phone />}</Button><p className="mt-3 text-sm text-navy-foreground/80">Atender</p></div>}
        </div>
      </footer>}
    </section>
  </>;
}