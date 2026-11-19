import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fileExt } from "./zen";

export interface GroupMember {
  user_id: string;
  role: string;
  joined_at: string;
  full_name: string;
  avatar_url: string | null;
}

export const conversationInfoQuery = (id: string) =>
  queryOptions({
    queryKey: ["conversation-info", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, is_group, title, description, avatar_url, only_admins_send, only_admins_edit, created_by")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const groupMembersQuery = (id: string, enabled = true) =>
  queryOptions({
    queryKey: ["group-members", id],
    enabled,
    queryFn: async (): Promise<GroupMember[]> => {
      const { data, error } = await supabase.rpc("group_members", { conv: id });
      if (error) throw error;
      return (data ?? []) as GroupMember[];
    },
  });

export async function createGroup(title: string, description: string, members: string[]) {
  const { data, error } = await supabase.rpc("create_group", { p_title: title, p_description: description, p_members: members });
  if (error) throw error;
  return data as string;
}

/** Uploads a group photo into the group's own media folder (members only) and returns its path. */
export async function uploadGroupPhoto(conv: string, file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma imagem.");
  if (file.size > 5 * 1024 * 1024) throw new Error("A fotografia deve ter no máximo 5 MB.");
  const path = `${conv}/grupo-${Date.now()}.${fileExt(file.name)}`;
  const { error } = await supabase.storage.from("chat-media").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function updateGroupInfo(conv: string, title: string, description: string, avatar: string | null) {
  // A null photo clears it; the generated type marks the argument as required text.
  const { error } = await supabase.rpc("update_group_info", { conv, p_title: title, p_description: description, p_avatar: avatar as string });
  if (error) throw error;
}
