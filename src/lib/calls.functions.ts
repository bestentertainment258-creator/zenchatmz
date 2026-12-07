import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canJoinCall } from "./call-rules";

const callInput = z.object({ callId: z.string().uuid() });

export const callServiceStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ configured: Boolean(process.env['LIVEKIT_URL'] && process.env['LIVEKIT_API_KEY'] && process.env['LIVEKIT_API_SECRET']) }));

export const beginCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ conversationId: z.string().uuid(), kind: z.enum(["voice", "video"]) }).parse(input))
  .handler(async ({ data, context }) => {
    if (!process.env['LIVEKIT_URL'] || !process.env['LIVEKIT_API_KEY'] || !process.env['LIVEKIT_API_SECRET']) {
      throw new Error("O serviço de chamadas ainda não está configurado.");
    }
    const result = await context.supabase.rpc("start_call", { p_conversation: data.conversationId, p_kind: data.kind });
    if (result.error) throw new Error(result.error.message);
    return result.data;
  });

export const joinCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => callInput.parse(input))
  .handler(async ({ data, context }) => {
    await context.supabase.rpc("expire_my_calls");
    const { data: call, error } = await context.supabase.from("calls").select("*").eq("id", data.callId).maybeSingle();
    if (error || !call || !canJoinCall(call, context.userId)) throw new Error("Não tem acesso a esta chamada.");
    const [member, blocked, confirmed] = await Promise.all([
      context.supabase.rpc("is_member", { conv: call.conversation_id, uid: context.userId }),
      context.supabase.rpc("is_blocked_between", { a: call.caller_id, b: call.callee_id }),
      context.supabase.rpc("email_confirmed"),
    ]);
    if (member.error || blocked.error || confirmed.error || !member.data || blocked.data || !confirmed.data) throw new Error("Chamada indisponível.");
    const url = process.env['LIVEKIT_URL'];
    const key = process.env['LIVEKIT_API_KEY'];
    const secret = process.env['LIVEKIT_API_SECRET'];
    if (!url || !key || !secret) throw new Error("O serviço de chamadas ainda não está configurado.");
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "wss:") throw new Error("O serviço de chamadas necessita de uma ligação segura.");
    const { SignJWT } = await import("jose");
    const token = await new SignJWT({ video: { roomJoin: true, room: `zen-call-${call.id}`, canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: call.kind === "voice" ? ["microphone"] : ["microphone", "camera"] } })
      .setProtectedHeader({ alg: "HS256" }).setIssuer(key).setSubject(context.userId).setIssuedAt().setExpirationTime("5m")
      .sign(new TextEncoder().encode(secret));
    return { url: parsedUrl.toString(), token };
  });

export const endCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => callInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: call, error } = await context.supabase.rpc("finish_call", { p_call: data.callId });
    if (error || !call) throw new Error(error?.message ?? "Chamada indisponível.");
    const url = process.env['LIVEKIT_URL'];
    const key = process.env['LIVEKIT_API_KEY'];
    const secret = process.env['LIVEKIT_API_SECRET'];
    if (url && key && secret) {
      const { SignJWT } = await import("jose");
      const room = `zen-call-${call.id}`;
      const token = await new SignJWT({ video: { roomCreate: true, room } }).setProtectedHeader({ alg: "HS256" }).setIssuer(key).setIssuedAt().setExpirationTime("1m").sign(new TextEncoder().encode(secret));
      const endpoint = new URL(url);
      endpoint.protocol = "https:";
      endpoint.pathname = "/twirp/livekit.RoomService/DeleteRoom";
      try {
        const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ room }), signal: AbortSignal.timeout(8000) });
        if (!response.ok && response.status !== 404) console.error("Call room cleanup failed", response.status, await response.text());
      } catch { console.error("Call room cleanup unavailable"); }
    }
    return call;
  });