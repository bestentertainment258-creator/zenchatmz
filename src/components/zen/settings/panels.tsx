import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AvatarPicker } from "@/components/zen/AvatarPicker";
import { ZenAvatar } from "@/components/zen/Avatar";
import { PhoneInput } from "@/components/zen/PhoneInput";
import { Field, inputClass } from "@/components/zen/Field";
import { Panel, ToggleRow, Note } from "./Panel";
import { useMe, errorText, type Settings } from "@/lib/zen";
import { DEFAULT_COUNTRY, normalizePhone } from "@/lib/phone";
import { validateAge, validatePassword, validateUsername } from "@/lib/validation";
import { THEMES, applyTheme, type ThemeId } from "@/lib/theme";
import { unblockUser } from "@/lib/block";
import { cn } from "@/lib/utils";

export interface PanelProps {
  open: boolean;
  onClose: () => void;
}

type Me = NonNullable<ReturnType<typeof useMe>["data"]>;

function useSaveSettings() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  return async (patch: Partial<Pick<Settings, "theme" | "dark_mode" | "show_online" | "read_receipts" | "contact_sync_enabled">>) => {
    if (!me) return;
    const prev = qc.getQueryData<Me>(["me"]);
    if (prev?.settings) qc.setQueryData<Me>(["me"], { ...prev, settings: { ...prev.settings, ...patch } });
    const { error } = await supabase.from("user_settings").update(patch).eq("user_id", me.user.id);
    if (error) {
      if (prev) qc.setQueryData<Me>(["me"], prev);
      toast.error(errorText(error));
    }
  };
}

/* ---------- Perfil público ---------- */
export function ProfilePanel({ open, onClose }: PanelProps) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && me?.profile) {
      setName(me.profile.full_name);
      setAvatar(me.profile.avatar_url);
      setUsername(me.profile.username ?? "");
      setBio(me.profile.bio);
      setCity(me.profile.city);
      setError(null);
    }
    // Fill the form only when the panel opens, so a background refresh never wipes what the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!me?.profile) return null;
  const oldAvatar = me.profile.avatar_url;

  const save = async () => {
    setError(null);
    if (name.trim().length < 2) return setError("Indique o nome completo.");
    if (!avatar) return setError("A fotografia de perfil é obrigatória.");
    const u = username.trim().toLowerCase();
    if (u) {
      const uErr = validateUsername(u);
      if (uErr) return setError(uErr);
    }
    if (city.trim().length < 2) return setError("Indique a cidade.");
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name.trim(), avatar_url: avatar, username: u || null, bio: bio.trim(), city: city.trim() })
      .eq("id", me.user.id);
    setBusy(false);
    if (error) return setError(error.code === "23505" ? "Este nome de utilizador já está a ser usado." : errorText(error));
    if (oldAvatar && oldAvatar !== avatar) void supabase.storage.from("avatars").remove([oldAvatar]);
    await qc.invalidateQueries({ queryKey: ["me"] });
    qc.invalidateQueries({ queryKey: ["profile", me.user.id] });
    toast.success("Perfil atualizado.");
    onClose();
  };

  return (
    <Panel open={open} onClose={onClose} title="Editar perfil">
      <div className="space-y-4">
        <AvatarPicker userId={me.user.id} path={avatar} name={name} onChange={setAvatar} />
        <Field label="Nome completo">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Nome de utilizador" hint="Opcional. Outras pessoas podem encontrá-lo por este nome.">
          <div className="flex h-12 items-center rounded-2xl border border-input bg-surface px-4 focus-within:ring-2 focus-within:ring-ring">
            <span className="text-muted-foreground">@</span>
            <input
              className="h-full w-full bg-transparent pl-1 text-[15px] outline-none"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
              maxLength={24}
              autoCapitalize="none"
            />
          </div>
        </Field>
        <Field label="Bio" hint={`${bio.length}/200`}>
          <textarea
            className={cn(inputClass, "h-24 resize-none py-3")}
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, 200))}
            placeholder="Fale um pouco sobre si…"
          />
        </Field>
        <Field label="Cidade">
          <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} />
        </Field>
        {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button variant="brand" size="xl" className="w-full" onClick={save} disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Guardar
        </Button>
      </div>
    </Panel>
  );
}

/* ---------- Informação privada ---------- */
export function PrivatePanel({ open, onClose }: PanelProps) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [country, setCountry] = useState<CountryCode>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && me?.private) {
      const parsed = me.private.phone ? parsePhoneNumberFromString(me.private.phone) : undefined;
      setCountry(parsed?.country ?? DEFAULT_COUNTRY);
      setPhone(parsed ? String(parsed.nationalNumber) : "");
      setAge(me.private.age != null ? String(me.private.age) : "");
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!me) return null;

  const save = async () => {
    setError(null);
    const e164 = normalizePhone(phone, country);
    if (!e164) return setError("Número de celular inválido para o país escolhido.");
    const ageN = Number(age);
    const ageErr = validateAge(ageN);
    if (ageErr) return setError(ageErr);
    setBusy(true);
    const { error } = await supabase.from("profile_private").update({ phone: e164, age: ageN }).eq("user_id", me.user.id);
    setBusy(false);
    if (error) return setError(errorText(error));
    await qc.invalidateQueries({ queryKey: ["me"] });
    toast.success("Informação privada atualizada.");
    onClose();
  };

  return (
    <Panel open={open} onClose={onClose} title="Informação privada">
      <div className="space-y-4">
        <Note>
          <span className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Estes dados nunca são mostrados a outras pessoas.
          </span>
        </Note>
        <Field label="Email">
          <input className={cn(inputClass, "text-muted-foreground")} value={me.private?.email ?? me.user.email ?? ""} readOnly />
        </Field>
        <Field label="Número de celular">
          <PhoneInput country={country} onCountry={setCountry} value={phone} onChange={setPhone} />
        </Field>
        <Field label="Idade">
          <input className={inputClass} type="number" inputMode="numeric" min={13} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
        </Field>
        {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button variant="brand" size="xl" className="w-full" onClick={save} disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Guardar
        </Button>
      </div>
    </Panel>
  );
}

/* ---------- Segurança ---------- */
export function SecurityPanel({ open, onClose }: PanelProps) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPw("");
      setPw2("");
      setError(null);
    }
  }, [open]);

  const save = async () => {
    setError(null);
    const err = validatePassword(pw);
    if (err) return setError(err);
    if (pw !== pw2) return setError("As palavras-passe não coincidem.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setError(errorText(error));
    toast.success("Palavra-passe alterada.");
    onClose();
  };

  return (
    <Panel open={open} onClose={onClose} title="Segurança">
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Altere a palavra-passe da sua conta. Use pelo menos 8 caracteres, com letras e números.</p>
        <Field label="Nova palavra-passe">
          <input className={inputClass} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Confirmar palavra-passe">
          <input className={inputClass} type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
        {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button variant="brand" size="xl" className="w-full" onClick={save} disabled={busy || !pw}>
          {busy && <Loader2 className="animate-spin" />} Alterar palavra-passe
        </Button>
      </div>
    </Panel>
  );
}

/* ---------- Aparência ---------- */
export function AppearancePanel({ open, onClose }: PanelProps) {
  const { data: me } = useMe();
  const saveSettings = useSaveSettings();
  if (!me?.settings) return null;
  const theme = me.settings.theme as ThemeId;
  const dark = me.settings.dark_mode;

  const set = (next: { theme?: ThemeId; dark?: boolean }) => {
    const t = next.theme ?? theme;
    const d = next.dark ?? dark;
    applyTheme({ theme: t, dark: d });
    void saveSettings({ theme: t, dark_mode: d });
  };

  return (
    <Panel open={open} onClose={onClose} title="Tema e aparência">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {THEMES.map((t) => (
          <button
            key={t.id}
            onClick={() => set({ theme: t.id })}
            className={cn(
              "relative rounded-2xl border-2 p-2 text-left transition",
              theme === t.id ? "border-primary" : "border-transparent bg-muted",
            )}
            aria-pressed={theme === t.id}
          >
            <span className="block h-16 rounded-xl" style={{ background: t.swatch }} />
            <span className="mt-2 block px-1 text-sm font-medium">{t.label}</span>
            {theme === t.id && (
              <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-background text-primary">
                <Check className="h-4 w-4" />
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="mt-4 border-t pt-2">
        <ToggleRow
          label="Modo escuro"
          text={theme === "escuro" ? "O tema Modo Escuro já usa cores escuras." : "Cores escuras, mais confortáveis à noite."}
          checked={dark || theme === "escuro"}
          disabled={theme === "escuro"}
          onChange={(v) => set({ dark: v })}
        />
      </div>
    </Panel>
  );
}

/* ---------- Privacidade ---------- */
export function PrivacyPanel({ open, onClose }: PanelProps) {
  const { data: me } = useMe();
  const saveSettings = useSaveSettings();
  if (!me?.settings) return null;
  return (
    <Panel open={open} onClose={onClose} title="Privacidade">
      <div className="divide-y">
        <ToggleRow
          label="Mostrar quando estou online"
          text="Se desligar, os outros não veem que está online nem quando esteve pela última vez."
          checked={me.settings.show_online}
          onChange={(v) => void saveSettings({ show_online: v })}
        />
        <ToggleRow
          label="Confirmações de leitura"
          text="Se desligar, não envia nem recebe o estado “lido”."
          checked={me.settings.read_receipts}
          onChange={(v) => void saveSettings({ read_receipts: v })}
        />
      </div>
      <div className="mt-4">
        <Note>O seu email, número de celular e idade são sempre privados. Os Momentos são visíveis a todos os utilizadores do ZenChat, exceto a quem bloqueou.</Note>
      </div>
    </Panel>
  );
}

/* ---------- Notificações ---------- */
const notifQuery = (userId: string) => ({
  queryKey: ["notif-prefs", userId],
  queryFn: async () => {
    const { data, error } = await supabase.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data;
  },
});

type NotifKey = "messages" | "groups" | "moments" | "calls";

export function NotificationsPanel({ open, onClose }: PanelProps) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const userId = me?.user.id ?? "";
  const { data: prefs } = useQuery({ ...notifQuery(userId), enabled: open && !!userId });

  const toggle = async (key: NotifKey, value: boolean) => {
    const qk = ["notif-prefs", userId];
    const prev = qc.getQueryData<typeof prefs>(qk);
    if (prev) qc.setQueryData(qk, { ...prev, [key]: value });
    const patch: Partial<Record<NotifKey, boolean>> = { [key]: value };
    const { error } = await supabase.from("notification_preferences").update(patch).eq("user_id", userId);
    if (error) {
      qc.setQueryData(qk, prev);
      toast.error(errorText(error));
    }
  };

  const rows: { key: NotifKey; label: string }[] = [
    { key: "messages", label: "Mensagens" },
    { key: "groups", label: "Grupos" },
    { key: "moments", label: "Momentos" },
    { key: "calls", label: "Chamadas" },
  ];

  return (
    <Panel open={open} onClose={onClose} title="Notificações">
      {!prefs ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <>
          <div className="divide-y">
            {rows.map((r) => (
              <ToggleRow key={r.key} label={r.label} checked={prefs[r.key]} onChange={(v) => void toggle(r.key, v)} />
            ))}
          </div>
          <div className="mt-4">
            <Note>As suas escolhas ficam guardadas. Os avisos no telemóvel com a aplicação fechada ainda não estão disponíveis.</Note>
          </div>
        </>
      )}
    </Panel>
  );
}

/* ---------- Utilizadores bloqueados ---------- */
export function BlockedPanel({ open, onClose }: PanelProps) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: list } = useQuery({
    queryKey: ["blocked-list"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_blocked_users");
      if (error) throw error;
      return data ?? [];
    },
  });

  const unblock = async (id: string) => {
    if (!me) return;
    setBusyId(id);
    try {
      await unblockUser(me.user.id, id);
      toast.success("Utilizador desbloqueado.");
      qc.invalidateQueries({ queryKey: ["blocked-list"] });
      qc.invalidateQueries({ queryKey: ["blocked", id] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["moments"] });
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Panel open={open} onClose={onClose} title="Utilizadores bloqueados">
      {!list ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      ) : list.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Não bloqueou ninguém.</p>
      ) : (
        <ul className="divide-y">
          {list.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-3">
              <ZenAvatar path={u.avatar_url} name={u.full_name} className="h-11 w-11" />
              <span className="min-w-0 flex-1 truncate font-medium">{u.full_name || "Utilizador"}</span>
              <Button variant="outline" size="sm" onClick={() => unblock(u.id)} disabled={busyId === u.id}>
                {busyId === u.id && <Loader2 className="animate-spin" />} Desbloquear
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Quem está bloqueado não lhe pode enviar mensagens nem ver os seus Momentos, e vice-versa.</p>
    </Panel>
  );
}

/* ---------- Contactos sincronizados ---------- */
export function ContactsPanel({ open, onClose }: PanelProps) {
  return (
    <Panel open={open} onClose={onClose} title="Contactos sincronizados">
      <Note>
        A sincronização dos contactos do telemóvel ainda não está disponível. Quando estiver, só será feita com a sua autorização. Por agora,
        encontre pessoas pelo nome ou nome de utilizador em “Nova conversa”.
      </Note>
    </Panel>
  );
}

/* ---------- Idioma ---------- */
export function LanguagePanel({ open, onClose }: PanelProps) {
  return (
    <Panel open={open} onClose={onClose} title="Idioma">
      <div className="flex items-center justify-between rounded-2xl border-2 border-primary px-4 py-3">
        <span className="font-medium">Português</span>
        <Check className="h-5 w-5 text-primary" />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">De momento o ZenChat está disponível apenas em português.</p>
    </Panel>
  );
}

/* ---------- Armazenamento ---------- */
export function StoragePanel({ open, onClose }: PanelProps) {
  const qc = useQueryClient();
  const [usage, setUsage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      navigator.storage.estimate().then((e) => setUsage(`${((e.usage ?? 0) / (1024 * 1024)).toFixed(1)} MB`)).catch(() => setUsage(null));
    }
  }, [open]);

  const clear = async () => {
    qc.removeQueries({ queryKey: ["file-url"] });
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      /* ignore */
    }
    toast.success("Ficheiros temporários limpos.");
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      setUsage(`${((e.usage ?? 0) / (1024 * 1024)).toFixed(1)} MB`);
    }
  };

  return (
    <Panel open={open} onClose={onClose} title="Armazenamento">
      <div className="rounded-2xl bg-muted p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Espaço usado neste dispositivo</p>
        <p className="mt-1 text-2xl font-bold">{usage ?? "—"}</p>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">As suas mensagens e ficheiros ficam guardados na sua conta. Limpar os ficheiros temporários não apaga nada da conta.</p>
      <Button variant="outline" size="lg" className="mt-4 w-full" onClick={clear}>
        Limpar ficheiros temporários
      </Button>
    </Panel>
  );
}

/* ---------- Ajuda ---------- */
const FAQ = [
  { q: "Quem pode ver os meus Momentos?", a: "Todos os utilizadores do ZenChat com conta confirmada, exceto quem bloqueou. Cada Momento desaparece após 24 horas." },
  { q: "Quem vê o meu email, celular e idade?", a: "Ninguém. Estes dados são sempre privados." },
  { q: "O que significam os vistos?", a: "Um visto: enviada. Dois vistos: entregue. Dois vistos coloridos: lida (se ambos tiverem as confirmações de leitura ligadas)." },
  { q: "Como bloqueio alguém?", a: "Abra a conversa, toque no menu (⋮) e escolha “Bloquear”. Também pode bloquear a partir de um Momento." },
  { q: "Esqueci-me da palavra-passe.", a: "No ecrã de entrada, toque em “Esqueci-me da palavra-passe” e siga o link que recebe por email." },
];

export function HelpPanel({ open, onClose }: PanelProps) {
  return (
    <Panel open={open} onClose={onClose} title="Ajuda">
      <div className="space-y-3">
        {FAQ.map((f) => (
          <details key={f.q} className="group rounded-2xl bg-muted px-4 py-3">
            <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">ZenChat — Mais do que mensagens…</p>
    </Panel>
  );
}
