import { describe, expect, it } from "vitest";
import { canJoinCall, callDuration, isWeakConnection } from "@/lib/call-rules";

describe("Private calls", () => {
  const call = { caller_id: "alice", callee_id: "bob", status: "accepted" };
  it("only the two participants can join", () => {
    expect(canJoinCall(call, "alice")).toBe(true);
    expect(canJoinCall(call, "bob")).toBe(true);
    expect(canJoinCall(call, "stranger")).toBe(false);
  });
  it("cannot join before acceptance or after ending", () => {
    expect(canJoinCall({ ...call, status: "ringing" }, "alice")).toBe(false);
    expect(canJoinCall({ ...call, status: "ended" }, "alice")).toBe(false);
  });
  it("records duration from acceptance to ending, not ringing", () => {
    expect(callDuration(null, null, Date.parse("2026-12-07T05:20:00Z"))).toBe(0);
    expect(callDuration("2026-12-07T05:20:00Z", "2026-12-07T05:21:30Z", 0)).toBe(90);
  });
  it("flags weak networks so video can yield to audio", () => {
    expect(isWeakConnection(100, 0.01, 10)).toBe(false);
    expect(isWeakConnection(600, 0.01, 10)).toBe(true);
    expect(isWeakConnection(100, 0.1, 10)).toBe(true);
    expect(isWeakConnection(100, 0.01, 60)).toBe(true);
  });
});