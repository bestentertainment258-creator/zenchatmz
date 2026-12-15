import { supabase } from "@/integrations/supabase/client";
import { connected } from "./offline";
import { offlinePath } from "./offline-rules";

/** Cache keys contain only the account, bucket and path, never signed access tokens. */
export async function offlineMedia(bucket: "avatars" | "chat-media" | "moments", path: string): Promise<Blob | string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Sessão necessária.");
  const key = new URL(`/__zen_media/${bucket}/${encodeURIComponent(path)}`, window.location.origin).href;
  const cache = typeof caches !== "undefined" ? await caches.open(`zen-private-media-${id}`).catch(() => null) : null;
  const cached = await cache?.match(key);
  if (!connected()) {
    if (cached) return cached.blob();
    throw new Error("Este ficheiro não está guardado neste dispositivo.");
  }
  if (cached) return cached.blob();
  const signed = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  if (signed.error) throw signed.error;
  // Other pages keep their existing behavior and do not acquire offline media.
  if (!cache || !offlinePath(window.location.pathname)) return signed.data.signedUrl;
  try {
    const estimate = await navigator.storage?.estimate();
    if (estimate?.quota && estimate.quota - (estimate.usage ?? 0) < 30 * 1024 * 1024) return signed.data.signedUrl;
    const response = await fetch(signed.data.signedUrl);
    if (!response.ok || Number(response.headers.get("content-length")) > 20 * 1024 * 1024) return signed.data.signedUrl;
    const blob = await response.blob();
    if (blob.size > 20 * 1024 * 1024) return signed.data.signedUrl;
    // Store a clean response: drop headers and the response URL carrying the signature.
    await cache.put(key, new Response(blob, { headers: { "Content-Type": blob.type } }));
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - 60))) await cache.delete(old);
    return blob;
  } catch { return signed.data.signedUrl; }
}