import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useEffect, useState } from "react";
import { offlineMedia } from "./offline-media";

export type Profile = Tables<"profiles">;
export type PrivateInfo = Tables<"profile_private">;
export type Settings = Tables<"user_settings">;
export type Message = Tables<"messages"> & {
  message_attachments: Tables<"message_attachments">[];
  message_reactions: Tables<"message_reactions">[];
};
export type Moment = Tables<"moments">;

export async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return null;
    const [profile, priv, settings] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("profile_private").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
    ]);
    if (profile.error) throw profile.error;
    return {
      user,
      profile: profile.data as Profile | null,
      private: priv.data as PrivateInfo | null,
      settings: settings.data as Settings | null,
    };
  },
  staleTime: 30_000,
});

export function useMe() {
  return useQuery(meQuery);
}

export const profileQuery = (id: string | null | undefined) =>
  queryOptions({
    queryKey: ["profile", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
    staleTime: 60_000,
  });

export function useProfile(id: string | null | undefined) {
  return useQuery(profileQuery(id));
}

/** Signed URL for a private file; cached ~50 min (links last 1 h). */
export function useFileUrl(bucket: "avatars" | "chat-media" | "moments", path: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ["file-url", bucket, path],
    enabled: !!path,
    staleTime: 50 * 60_000,
    gcTime: 55 * 60_000,
    networkMode: "always",
    retry: false,
    queryFn: () => offlineMedia(bucket, path!),
  });
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!data) { setUrl(undefined); return; }
    if (typeof data === "string") { setUrl(data); return; }
    const objectUrl = URL.createObjectURL(data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [data]);
  return url;
}

export function initials(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

export function errorText(e: unknown): string {
  if (!e) return "Ocorreu um erro";
  if (typeof e === "string") return e;
  if (typeof e === "object" && e && "message" in e) return String((e as { message: unknown }).message);
  return "Ocorreu um erro";
}

export function fileExt(name: string) {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name);
  return m ? m[1]!.toLowerCase() : "bin";
}

export function randomId() {
  return crypto.randomUUID();
}
