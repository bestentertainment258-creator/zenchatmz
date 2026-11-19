import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ZenAvatar } from "@/components/zen/Avatar";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/zen";

export type PickedUser = Pick<Profile, "id" | "full_name" | "username" | "avatar_url">;

/** Search people by name or @username and pick several of them. */
export function MemberPicker({
  myId,
  exclude = [],
  selected,
  onChange,
}: {
  myId: string;
  exclude?: string[];
  selected: PickedUser[];
  onChange: (users: PickedUser[]) => void;
}) {
  const [q, setQ] = useState("");
  const term = q.trim().replace(/[%,()]/g, "");
  const { data, isFetching } = useQuery({
    queryKey: ["user-search", term],
    enabled: term.length >= 2,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .eq("onboarded", true)
        .neq("id", myId)
        .or(`full_name.ilike.%${term}%,username.ilike.%${term.toLowerCase()}%`)
        .limit(20);
      if (error) throw error;
      return data as PickedUser[];
    },
  });
  const isSel = (id: string) => selected.some((u) => u.id === id);
  const toggle = (u: PickedUser) => onChange(isSel(u.id) ? selected.filter((x) => x.id !== u.id) : [...selected, u]);
  const results = (data ?? []).filter((u) => !exclude.includes(u.id));

  return (
    <div>
      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {selected.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => toggle(u)}
              className="flex items-center gap-1.5 rounded-full bg-accent py-1 pl-1 pr-2.5 text-sm text-accent-foreground"
              aria-label={`Remover ${u.full_name}`}
            >
              <ZenAvatar path={u.avatar_url} name={u.full_name} className="h-6 w-6" />
              <span className="max-w-32 truncate">{u.full_name}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      )}
      <label className="flex h-11 items-center gap-2 rounded-2xl border border-input bg-surface px-4 focus-within:ring-2 focus-within:ring-ring">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Procurar por nome ou @username"
          className="w-full bg-transparent text-sm outline-none"
        />
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </label>
      {term.length >= 2 && (
        <ul className="mt-2">
          {results.length === 0 && !isFetching ? (
            <li className="py-6 text-center text-sm text-muted-foreground">Ninguém encontrado.</li>
          ) : (
            results.map((u) => (
              <li key={u.id}>
                <button type="button" onClick={() => toggle(u)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-muted">
                  <ZenAvatar path={u.avatar_url} name={u.full_name} className="h-11 w-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{u.full_name}</span>
                    {u.username && <span className="block truncate text-xs text-muted-foreground">@{u.username}</span>}
                  </span>
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full border-2",
                      isSel(u.id) ? "border-primary bg-primary text-primary-foreground" : "border-input",
                    )}
                  >
                    {isSel(u.id) && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
