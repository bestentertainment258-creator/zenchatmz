import { useEffect, useRef, useState, type RefObject, type PointerEvent } from "react";
import type { Room, Track as LiveTrack } from "livekit-client";
import { useServerFn } from "@tanstack/react-start";
import { Mic, MicOff, Video, VideoOff, Volume2, SwitchCamera, Loader2, PhoneOff, Maximize, Minimize, Signal, Move } from "lucide-react";
import { toast } from "sonner";
import { joinCall } from "@/lib/calls.functions";
import type { Call } from "@/lib/calls";
import { Button } from "@/components/ui/button";
import { clampCallPreview } from "@/lib/call-presentation";
import type { useCallPresentation } from "@/hooks/use-call-presentation";

export function CallMedia({ call, onFailure, finish, ending, stage, presentation }: { call: Call; onFailure: () => void; finish: () => Promise<void>; ending: boolean; stage: RefObject<HTMLElement | null>; presentation: ReturnType<typeof useCallPresentation> }) {
  const join = useServerFn(joinCall);
  const roomRef = useRef<Room | null>(null);
  const remote = useRef<HTMLDivElement>(null);
  const local = useRef<HTMLDivElement>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [weak, setWeak] = useState(false);
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(call.kind === "video");
  const [busy, setBusy] = useState(false);
  const [playback, setPlayback] = useState(false);
  const [outputs, setOutputs] = useState<MediaDeviceInfo[]>([]);
  const [output, setOutput] = useState("default");
  const [fullScreen, setFullScreen] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const failureRef = useRef(onFailure);
  failureRef.current = onFailure;

  useEffect(() => {
    let disposed = false;
    let room: Room | undefined;
    const attached = new Set<LiveTrack>();
    const connect = async () => {
      try {
        const credentials = await join({ data: { callId: call.id } });
        const { Room: LiveRoom, RoomEvent, Track, ConnectionQuality } = await import("livekit-client");
        if (disposed) return;
        room = new LiveRoom({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: { width: 640, height: 360, frameRate: 24 } }, publishDefaults: { simulcast: true } });
        roomRef.current = room;
        const attach = (track: LiveTrack, self = false) => {
          const target = self ? local.current : remote.current;
          if (!target || (self && track.kind === Track.Kind.Audio)) return;
          attached.add(track);
          const element = track.attach();
          if (element instanceof HTMLVideoElement) {
            element.playsInline = true;
            element.className = "h-full w-full object-cover";
            element.muted = self;
          }
          target.append(element);
        };
        room.on(RoomEvent.TrackSubscribed, (track) => { attach(track); if (track.kind === Track.Kind.Video) setRemoteVideo(true); });
        room.on(RoomEvent.LocalTrackPublished, (publication) => { if (publication.track) attach(publication.track, true); });
        room.on(RoomEvent.TrackUnsubscribed, (track) => { track.detach().forEach((element) => element.remove()); attached.delete(track); if (track.kind === Track.Kind.Video) setRemoteVideo(false); });
        room.on(RoomEvent.TrackMuted, (publication, participant) => { if (participant !== room?.localParticipant && publication.kind === Track.Kind.Video) setRemoteVideo(false); });
        room.on(RoomEvent.TrackUnmuted, (publication, participant) => { if (participant !== room?.localParticipant && publication.kind === Track.Kind.Video) setRemoteVideo(true); });
        room.on(RoomEvent.LocalTrackUnpublished, (publication) => { publication.track?.detach().forEach((element) => element.remove()); });
        room.on(RoomEvent.Reconnecting, () => setReconnecting(true));
        room.on(RoomEvent.Reconnected, () => setReconnecting(false));
        room.on(RoomEvent.AudioPlaybackStatusChanged, () => setPlayback(room?.canPlaybackAudio === false));
        room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
          if (participant.identity === room?.localParticipant.identity) {
            const poor = quality === ConnectionQuality.Poor || quality === ConnectionQuality.Lost;
            setWeak(poor);
            // Adaptive streaming and simulcast reduce video load without stopping audio.
            if (poor) room?.remoteParticipants.forEach((peer) => peer.videoTrackPublications.forEach((publication) => publication.setVideoQuality(0)));
          }
        });
        room.on(RoomEvent.Disconnected, () => {
          if (!disposed) { toast.error("A chamada foi desligada."); failureRef.current(); }
        });
        await room.connect(credentials.url, credentials.token);
        if (disposed) { await room.disconnect(); return; }
        await room.localParticipant.setMicrophoneEnabled(true);
        if (call.kind === "video") await room.localParticipant.setCameraEnabled(true);
        if (disposed) { await room.disconnect(); return; }
        setConnected(true);
        setPlayback(!room.canPlaybackAudio);
        if (typeof HTMLMediaElement.prototype.setSinkId === "function") {
          setOutputs((await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === "audiooutput"));
        }
      } catch {
        if (!disposed) {
          toast.error("Não foi possível ligar a chamada. Verifique a internet e as permissões do microfone e da câmara.");
          failureRef.current();
        }
      }
    };
    void connect();
    return () => {
      disposed = true;
      roomRef.current = null;
      attached.forEach((track) => track.detach().forEach((element) => element.remove()));
      void room?.disconnect();
    };
  }, [call.id, call.kind, join]);

  useEffect(() => {
    const changed = () => setFullScreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", changed);
    return () => { document.removeEventListener("fullscreenchange", changed); };
  }, []);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const resize = new ResizeObserver(() => {
      const box = preview.current;
      if (box) setPosition((old) => old ? clampCallPreview(old.x, old.y, element.clientWidth, element.clientHeight, box.offsetWidth, box.offsetHeight) : null);
    });
    resize.observe(element);
    return () => resize.disconnect();
  }, [stage]);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const parent = stage.current?.getBoundingClientRect();
    if (!parent) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, left: box.left - parent.left, top: box.top - parent.top };
    presentation.hold(true);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    const element = stage.current;
    if (!current || !element) return;
    setPosition(clampCallPreview(current.left + event.clientX - current.x, current.top + event.clientY - current.y, element.clientWidth, element.clientHeight, event.currentTarget.offsetWidth, event.currentTarget.offsetHeight));
  };
  const stopDrag = () => { drag.current = null; presentation.hold(false); };

  const toggleFullScreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (stage.current?.requestFullscreen) await stage.current.requestFullscreen();
      else {
        const video = remote.current?.querySelector("video");
        if (video && "webkitEnterFullscreen" in video && typeof video.webkitEnterFullscreen === "function") video.webkitEnterFullscreen();
        else toast.info("O navegador já apresenta a chamada em todo o espaço disponível; não permite ocultar as barras do sistema.");
      }
    } catch { toast.info("Este navegador não permite o modo de ecrã inteiro nesta janela."); }
  };

  const control = async (action: (room: Room) => Promise<unknown>) => {
    const room = roomRef.current;
    if (!room || busy || !connected) return;
    setBusy(true);
    try { await action(room); } catch { toast.error("Não foi possível alterar este controlo. Verifique as permissões do dispositivo."); }
    finally { setBusy(false); }
  };

  return <>
    <div ref={remote} data-call-remote className="absolute inset-0 [&_audio]:hidden [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
    {call.kind === "video" && !remoteVideo && <div className="absolute inset-0 flex items-center justify-center text-navy-foreground/60"><span className="zen-call-glass inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm"><VideoOff className="h-4 w-4" />{connected ? "A aguardar vídeo do contacto" : "A ligar ao contacto…"}</span></div>}
    {call.kind === "video" && <div ref={preview} className="zen-call-preview absolute z-10 overflow-hidden bg-navy" style={position ? { left: position.x, top: position.y, right: "auto" } : undefined} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag} tabIndex={0} role="group" aria-label="O seu vídeo; reposicionar com as teclas de direção" onKeyDown={(event) => {
      const shifts: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
      const shift = shifts[event.key]; const element = stage.current; const box = preview.current;
      if (!shift || !element || !box) return;
      event.preventDefault();
      setPosition(clampCallPreview(box.offsetLeft + shift[0], box.offsetTop + shift[1], element.clientWidth, element.clientHeight, box.offsetWidth, box.offsetHeight));
    }}>
      <div ref={local} data-call-local className={camera ? "absolute inset-0 [&_video]:-scale-x-100" : "absolute inset-0 invisible"} />
      {!camera && <div className="absolute inset-0 flex items-center justify-center"><VideoOff className="h-7 w-7 text-navy-foreground/50" /></div>}
      <span className="zen-call-preview-label absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2 text-xs">Eu<Move className="h-3 w-3" /></span>
    </div>}
    <footer className="zen-call-footer zen-call-chrome" data-visible={presentation.visible || playback || reconnecting} onFocusCapture={() => presentation.hold(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) presentation.hold(false); }}>
      <div className="mb-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
        <div className="zen-call-glass flex items-center gap-2 rounded-full px-3 py-2 text-xs" role="status">{!connected ? <Loader2 className="h-4 w-4 animate-spin" /> : <Signal className={weak || reconnecting ? "h-4 w-4 text-navy-foreground/70" : "h-4 w-4 text-online"} />}{!connected ? "A ligar…" : reconnecting ? "A restabelecer ligação…" : weak ? "Ligação fraca — qualidade reduzida" : "Ligação estabelecida"}</div>
        {playback && <Button variant="night" className="zen-call-glass rounded-full" onClick={() => void control(async (room) => { await room.startAudio(); setPlayback(!room.canPlaybackAudio); })}><Volume2 />Ativar som</Button>}
      </div>
      <div className="zen-call-controls" role="group" aria-label="Controlos da chamada">
        <div className="zen-call-control"><Button variant="night" size="icon-lg" className="zen-call-tool" disabled={!connected || busy} aria-label={mic ? "Silenciar microfone" : "Ativar microfone"} title={mic ? "Silenciar microfone" : "Ativar microfone"} aria-pressed={!mic} onClick={() => void control(async (room) => { await room.localParticipant.setMicrophoneEnabled(!mic); setMic(!mic); })}>{mic ? <Mic /> : <MicOff />}</Button><span>Microfone</span></div>
        {call.kind === "video" && <div className="zen-call-control"><Button variant="night" size="icon-lg" className="zen-call-tool" disabled={!connected || busy} aria-label={camera ? "Desligar câmara" : "Ligar câmara"} title={camera ? "Desligar câmara" : "Ligar câmara"} aria-pressed={!camera} onClick={() => void control(async (room) => { await room.localParticipant.setCameraEnabled(!camera); setCamera(!camera); })}>{camera ? <Video /> : <VideoOff />}</Button><span>Câmara</span></div>}
        <div className="zen-call-control"><Button variant="destructive" size="icon-lg" className="zen-call-tool zen-call-end" disabled={ending} aria-label="Terminar chamada" title="Terminar chamada" onClick={() => void finish()}><PhoneOff /></Button><span>Terminar</span></div>
        <div className="zen-call-control"><Button variant="night" size="icon-lg" className="zen-call-tool" disabled={!connected || busy} aria-label="Altifalante" title="Altifalante" aria-pressed={output !== "default"} onClick={() => {
          const alternative = outputs.find((device) => device.deviceId !== "default" && device.deviceId !== "communications");
          if (alternative) void control(async (room) => { const id = output === "default" ? alternative.deviceId : "default"; await room.switchActiveDevice("audiooutput", id); setOutput(id); });
          else toast.info("Este navegador gere o altifalante automaticamente. Pode alterar a saída de som nos controlos do dispositivo.");
        }}><Volume2 /></Button><span>Altifalante</span></div>
        {call.kind === "video" && <div className="zen-call-control"><Button variant="night" size="icon-lg" className="zen-call-tool" disabled={!connected || busy || !camera} aria-label="Trocar câmara" title="Trocar câmara" onClick={() => void control(async (room) => { const { Track } = await import("livekit-client"); const track = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack; if (track) await track.restartTrack({ facingMode: track.mediaStreamTrack.getSettings().facingMode === "environment" ? "user" : "environment" }); })}><SwitchCamera /></Button><span>Alternar</span></div>}
        <div className="zen-call-control"><Button variant="night" size="icon-lg" className="zen-call-tool" aria-label={fullScreen ? "Sair do ecrã inteiro" : "Ecrã inteiro"} title={fullScreen ? "Sair do ecrã inteiro" : "Ecrã inteiro"} aria-pressed={fullScreen} onClick={() => void toggleFullScreen()}>{fullScreen ? <Minimize /> : <Maximize />}</Button><span>Ecrã inteiro</span></div>
      </div>
      {outputs.length > 1 && <select aria-label="Saída de som" className="zen-call-output mt-3 max-w-full rounded-md border border-navy-foreground/30 bg-navy px-3 py-2 text-xs text-navy-foreground" value={output} onChange={(event) => { const id = event.target.value; void control(async (room) => { await room.switchActiveDevice("audiooutput", id); setOutput(id); }); }}>{outputs.map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Saída ${index + 1}`}</option>)}</select>}
    </footer>
  </>;
}