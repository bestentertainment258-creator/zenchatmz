import { describe, expect, it, vi, afterEach } from "vitest";
import { canStartPrivateCall, checkCallPermissions, formatCallDuration } from "@/lib/call-controls";

afterEach(() => vi.unstubAllGlobals());
describe("Call controls", () => {
  it("allows calls only in a two-person conversation", () => {
    expect(canStartPrivateCall(2, false, false)).toBe(true);
    expect(canStartPrivateCall(3, false, false)).toBe(false);
    expect(canStartPrivateCall(0, false, false)).toBe(false);
  });
  it("does not allow calling a blocked contact", () => {
    expect(canStartPrivateCall(2, true, false)).toBe(false);
  });
  it("does not start a second active call", () => {
    expect(canStartPrivateCall(2, false, true)).toBe(false);
  });
  it("shows ninety seconds as one minute thirty seconds", () => {
    expect(formatCallDuration(90)).toBe("01:30");
  });
  it("requests audio only for voice and releases the permission check track", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    await checkCallPermissions(false);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true, video: false });
    expect(stop).toHaveBeenCalledOnce();
  });
  it("requests camera and microphone for video", async () => {
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [] });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    await checkCallPermissions(true);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true, video: true });
  });
  it("stops the call flow when permissions are refused", async () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new Error("denied")) } });
    await expect(checkCallPermissions(true)).rejects.toThrow();
  });
});