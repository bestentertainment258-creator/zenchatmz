import { useEffect, useRef, useState } from "react";
import type { Room, Track as LiveTrack } from "livekit-client";
import { useServerFn } from "@tanstack/react-start";
import { Mic, MicOff, Video, VideoOff, Volume2, SwitchCamera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { joinCall } from "@/lib/calls.functions";
import type { Call } from "@/lib/calls";
import { Button } from "@/components/ui/button";

export function CallMedia({ call, onFailure }: { call: Call; onFailure: () => void }) {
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
        room.on(RoomEvent.TrackSubscribed, (track) => attach(track));
        room.on(RoomEvent.LocalTrackPublished, (publication) => { if (publication.track) attach(publication.track, true); });
        room.on(RoomEvent.TrackUnsubscribed, (track) => { track.detach().forEach((element) => element.remove()); attached.delete(track); });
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

  const control = async (action: (room: Room) => Promise<unknown>) => {
    const room = roomRef.current;
    if (!room || busy || !connected) return;
    setBusy(true);
    try { await action(room); } catch { toast.error("Não foi possível alterar este controlo. Verifique as permissões do dispositivo."); }
    finally { setBusy(false); }
  };

  return <div className="flex min-h-0 flex-1 flex-col gap-3">
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-navy-foreground/5">
      <div ref={remote} data-call-remote className="absolute inset-0 [&_audio]:hidden" />
      {call.kind === "video" && <div ref={local} data-call-local className="absolute bottom-3 right-3 h-32 w-24 overflow-hidden rounded-lg border border-navy-foreground/30 bg-navy" />}
      <div className="absolute left-3 top-3 rounded-md bg-navy/80 px-3 py-1 text-xs" role="status">
        {!connected ? <span className="inline-flex items-center gap-2"><Loader2 className="h-3 w-3 animate-spin" />A ligar…</span> : reconnecting ? "A restabelecer ligação…" : weak ? "Ligação fraca — qualidade reduzida" : "Ligação estabelecida"}
      </div>
    </div>
    {playback && <Button variant="night" onClick={() => void control(async (room) => { await room.startAudio(); setPlayback(!room.canPlaybackAudio); })}><Volume2 />Ativar som</Button>}
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button variant="night" size="icon-lg" disabled={!connected || busy} aria-label={mic ? "Silenciar microfone" : "Ativar microfone"} title={mic ? "Silenciar microfone" : "Ativar microfone"} aria-pressed={!mic} onClick={() => void control(async (room) => { await room.localParticipant.setMicrophoneEnabled(!mic); setMic(!mic); })}>{mic ? <Mic /> : <MicOff />}</Button>
      {call.kind === "video" && <>
        <Button variant="night" size="icon-lg" disabled={!connected || busy} aria-label={camera ? "Desligar câmara" : "Ligar câmara"} title={camera ? "Desligar câmara" : "Ligar câmara"} aria-pressed={camera} onClick={() => void control(async (room) => { await room.localParticipant.setCameraEnabled(!camera); setCamera(!camera); })}>{camera ? <Video /> : <VideoOff />}</Button>
        <Button variant="night" size="icon-lg" disabled={!connected || busy || !camera} aria-label="Trocar câmara" title="Trocar câmara" onClick={() => void control(async (room) => { const { Track } = await import("livekit-client"); const track = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack; if (track) await track.restartTrack({ facingMode: track.mediaStreamTrack.getSettings().facingMode === "environment" ? "user" : "environment" }); })}><SwitchCamera /></Button>
      </>}
      {outputs.length > 1 && <select aria-label="Saída de som" className="max-w-48 rounded-md border border-navy-foreground/30 bg-navy px-2 py-2 text-sm text-navy-foreground" value={output} onChange={(event) => { const id = event.target.value; void control(async (room) => { await room.switchActiveDevice("audiooutput", id); setOutput(id); }); }}>{outputs.map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Saída ${index + 1}`}</option>)}</select>}
    </div>
  </div>;
}