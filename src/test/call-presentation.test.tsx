import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CALL_CONTROLS_IDLE_MS, clampCallPreview } from "@/lib/call-presentation";
import { useCallPresentation } from "@/hooks/use-call-presentation";
import { CallOverlay } from "@/components/zen/calls/CallOverlay";
import type { Call } from "@/lib/calls";

const media = vi.hoisted(() => ({
  mic: vi.fn().mockResolvedValue(undefined), camera: vi.fn().mockResolvedValue(undefined),
  disconnect: vi.fn().mockResolvedValue(undefined), switchOutput: vi.fn().mockResolvedValue(undefined),
  restart: vi.fn().mockResolvedValue(undefined), join: vi.fn().mockResolvedValue({ url: "wss://test.invalid", token: "test-only" }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/calls.functions", () => ({ joinCall: media.join }));
vi.mock("@/lib/zen", () => ({ useProfile: () => ({ data: { full_name: "Contacto de teste", avatar_url: null } }) }));
vi.mock("@/components/zen/Avatar", () => ({ ZenAvatar: () => <div /> }));
vi.mock("livekit-client", () => ({
  Room: class {
    localParticipant = { identity: "caller", setMicrophoneEnabled: media.mic, setCameraEnabled: media.camera,
      getTrackPublication: () => ({ videoTrack: { restartTrack: media.restart, mediaStreamTrack: { getSettings: () => ({ facingMode: "user" }) } } }) };
    remoteParticipants = new Map(); canPlaybackAudio = true;
    on() { return this; } connect() { return Promise.resolve(); } disconnect = media.disconnect;
    switchActiveDevice = media.switchOutput;
  },
  RoomEvent: {}, Track: { Kind: { Audio: "audio", Video: "video" }, Source: { Camera: "camera" } },
  ConnectionQuality: { Poor: "poor", Lost: "lost" },
}));

const call: Call = {
  id: "test-call", caller_id: "caller", callee_id: "callee", conversation_id: "conversation",
  kind: "video", status: "accepted", created_at: "2026-12-11T04:00:00Z", accepted_at: "2026-12-11T04:00:00Z",
  ended_at: null, expires_at: "2026-12-11T05:00:00Z", caller_ping: "2026-12-11T04:00:00Z", callee_ping: "2026-12-11T04:00:00Z",
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("Call presentation behaviour", () => {
  it("hides idle video controls and restores them on interaction", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useCallPresentation(true));
    act(() => vi.advanceTimersByTime(CALL_CONTROLS_IDLE_MS));
    expect(result.current.visible).toBe(false);
    act(() => result.current.wake());
    expect(result.current.visible).toBe(true);
  });
  it("keeps controls visible while focused or dragging", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useCallPresentation(true));
    act(() => result.current.hold(true));
    act(() => vi.advanceTimersByTime(CALL_CONTROLS_IDLE_MS * 2));
    expect(result.current.visible).toBe(true);
    act(() => result.current.hold(false));
    act(() => vi.advanceTimersByTime(CALL_CONTROLS_IDLE_MS));
    expect(result.current.visible).toBe(false);
  });
  it("never hides incoming or audio controls", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useCallPresentation(false));
    act(() => vi.advanceTimersByTime(CALL_CONTROLS_IDLE_MS * 2));
    expect(result.current.visible).toBe(true);
  });
  it("constrains the draggable preview to the screen and reclamps after rotation", () => {
    expect(clampCallPreview(-100, 1000, 390, 844, 104, 139)).toEqual({ x: 16, y: 689 });
    expect(clampCallPreview(700, 600, 844, 390, 104, 139)).toEqual({ x: 700, y: 235 });
  });
  it("accepts and rejects incoming calls through the existing callbacks", () => {
    const answer = vi.fn().mockResolvedValue(undefined);
    render(<CallOverlay call={{ ...call, status: "ringing", accepted_at: null }} userId="callee" busy={false} answer={answer} finish={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Atender chamada" }));
    expect(answer).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: "Recusar chamada" }));
    expect(answer).toHaveBeenLastCalledWith(false);
    expect(media.join).not.toHaveBeenCalled();
  });
  it("preserves microphone, camera, camera-switch and end-call actions", async () => {
    const finish = vi.fn().mockResolvedValue(undefined);
    render(<CallOverlay call={call} userId="caller" busy={false} answer={vi.fn()} finish={finish} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Silenciar microfone" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Silenciar microfone" }));
    await waitFor(() => expect(media.mic).toHaveBeenLastCalledWith(false));
    await waitFor(() => expect(screen.getByRole("button", { name: "Trocar câmara" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Trocar câmara" }));
    await waitFor(() => expect(media.restart).toHaveBeenCalledWith({ facingMode: "environment" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Desligar câmara" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Desligar câmara" }));
    await waitFor(() => expect(media.camera).toHaveBeenLastCalledWith(false));
    fireEvent.click(screen.getByRole("button", { name: "Terminar chamada" }));
    expect(finish).toHaveBeenCalledOnce();
  });
  it("keeps the connected room mounted through minimization and expansion", async () => {
    render(<CallOverlay call={call} userId="caller" busy={false} answer={vi.fn()} finish={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Silenciar microfone" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Minimizar chamada" }));
    expect(media.disconnect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Expandir chamada" }));
    expect(media.join).toHaveBeenCalledOnce();
    expect(media.disconnect).not.toHaveBeenCalled();
  });
  it("uses the browser fullscreen API without replacing the room", async () => {
    const fullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", { value: fullscreen, configurable: true });
    render(<CallOverlay call={call} userId="caller" busy={false} answer={vi.fn()} finish={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Ecrã inteiro" }));
    expect(fullscreen).toHaveBeenCalledOnce();
    await waitFor(() => expect(media.join).toHaveBeenCalledOnce());
    expect(media.disconnect).not.toHaveBeenCalled();
    Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
  });
});