import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  ChevronRight,
  Contact,
  HardDrive,
  HelpCircle,
  Languages,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Palette,
  ShieldCheck,
  Trash2,
  UserCircle,
  UserX,
  KeyRound,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/zen/PageHeader";
import { ZenAvatar } from "@/components/zen/Avatar";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  AppearancePanel,
  BlockedPanel,
  ContactsPanel,
  HelpPanel,
  LanguagePanel,
  NotificationsPanel,
  PrivacyPanel,
  PrivatePanel,
  ProfilePanel,
  SecurityPanel,
  StoragePanel,
} from "@/components/zen/settings/panels";
import { useMe, errorText } from "@/lib/zen";
import { THEMES } from "@/lib/theme";
import { deleteMyAccount } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/_app/definicoes")({
  head: () => ({
    meta: [
      { title: "Definições — ZenChat" },
      { name: "description", content: "Perfil, privacidade, tema, notificações e conta no ZenChat." },
      { property: "og:title", content: "Definições — ZenChat" },
      { property: "og:description", content: "Perfil, privacidade, tema, notificações e conta no ZenChat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

type PanelId = "perfil" | "privado" | "seguranca" | "aparencia" | "privacidade" | "notificacoes" | "bloqueados" | "contactos" | "idioma" | "armazenamento" | "ajuda";

function SettingsPage() {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const deleteAccount = useServerFn(deleteMyAccount);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [switchAccount, setSwitchAccount] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [busy, setBusy] = useState(false);

  if (!me?.profile) return null;
  const close = () => setPanel(null);
  const themeLabel = THEMES.find((t) => t.id === me.settings?.theme)?.label ?? "";

  const signOut = async () => {
    setBusy(true);
    try {
      await qc.cancelQueries();
      qc.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/auth", replace: true });
    } catch (e) {
      toast.error(errorText(e));
      setBusy(false);
    }
  };

  const removeAccount = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      await supabase.auth.signOut().catch(() => undefined);
      qc.clear();
      toast.success("A sua conta foi eliminada.");
      navigate({ to: "/auth", replace: true });
    } catch (e) {
      toast.error(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Definições" />
      <div className="-mt-3 space-y-6 rounded-t-3xl bg-background px-4 pb-8 pt-5">
        <button onClick={() => setPanel("perfil")} className="flex w-full items-center gap-4 rounded-3xl bg-gradient-brand-soft p-4 text-left animate-rise">
          <ZenAvatar path={me.profile.avatar_url} name={me.profile.full_name} className="h-16 w-16" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold">{me.profile.full_name}</span>
            {me.profile.username && <span className="block truncate text-sm text-primary">@{me.profile.username}</span>}
            <span className="block truncate text-sm text-muted-foreground">{me.profile.bio || me.profile.city}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </button>

        <Section title="Conta">
          <Row icon={<UserCircle />} label="Editar perfil" text="Fotografia, nome, utilizador, bio e cidade" onClick={() => setPanel("perfil")} />
          <Row icon={<Lock />} label="Informação privada" text="Email, celular e idade" onClick={() => setPanel("privado")} />
          <Row icon={<KeyRound />} label="Segurança" text="Alterar palavra-passe" onClick={() => setPanel("seguranca")} />
        </Section>

        <Section title="Privacidade">
          <Row icon={<ShieldCheck />} label="Privacidade" text="Online e confirmações de leitura" onClick={() => setPanel("privacidade")} />
          <Row icon={<UserX />} label="Utilizadores bloqueados" onClick={() => setPanel("bloqueados")} />
          <Row icon={<Contact />} label="Contactos sincronizados" onClick={() => setPanel("contactos")} />
        </Section>

        <Section title="Preferências">
          <Row icon={<Palette />} label="Tema e aparência" text={`${themeLabel}${me.settings?.dark_mode ? " · Escuro" : ""}`} onClick={() => setPanel("aparencia")} />
          <Row icon={<Bell />} label="Notificações" onClick={() => setPanel("notificacoes")} />
          <Row icon={<Languages />} label="Idioma" text="Português" onClick={() => setPanel("idioma")} />
          <Row icon={<HardDrive />} label="Armazenamento" onClick={() => setPanel("armazenamento")} />
          <Row icon={<HelpCircle />} label="Ajuda" onClick={() => setPanel("ajuda")} />
          <Row
            icon={<Mail />}
            label="Suporte"
            text="Contacte a equipa ZenChat por email"
            onClick={() => {
              window.location.href = "mailto:chat100mz@gmail.com?subject=" + encodeURIComponent("Suporte ZenChat");
            }}
          />
        </Section>

        <Section title="Sessão">
          <Row icon={<UsersRound />} label="Trocar de conta" onClick={() => { setSwitchAccount(true); setConfirmLogout(true); }} />
          <Row icon={<LogOut />} label="Terminar sessão" onClick={() => { setSwitchAccount(false); setConfirmLogout(true); }} />
          <Row icon={<Trash2 />} label="Eliminar conta" danger onClick={() => { setDeleteText(""); setConfirmDelete(true); }} />
        </Section>

        <p className="text-center text-xs text-muted-foreground">ZenChat — Mais do que mensagens…</p>
      </div>

      <ProfilePanel open={panel === "perfil"} onClose={close} />
      <PrivatePanel open={panel === "privado"} onClose={close} />
      <SecurityPanel open={panel === "seguranca"} onClose={close} />
      <PrivacyPanel open={panel === "privacidade"} onClose={close} />
      <BlockedPanel open={panel === "bloqueados"} onClose={close} />
      <ContactsPanel open={panel === "contactos"} onClose={close} />
      <AppearancePanel open={panel === "aparencia"} onClose={close} />
      <NotificationsPanel open={panel === "notificacoes"} onClose={close} />
      <LanguagePanel open={panel === "idioma"} onClose={close} />
      <StoragePanel open={panel === "armazenamento"} onClose={close} />
      <HelpPanel open={panel === "ajuda"} onClose={close} />

      <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{switchAccount ? "Trocar de conta?" : "Terminar sessão?"}</AlertDialogTitle>
            <AlertDialogDescription>{switchAccount ? "A sessão atual será terminada. Depois poderá escolher outra conta Google ou entrar por email." : "Poderá voltar a entrar com Google, link por email ou palavra-passe."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant="brand" onClick={signOut} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} {switchAccount ? "Trocar de conta" : "Terminar sessão"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDelete} onOpenChange={(v) => !busy && setConfirmDelete(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar a conta?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é definitiva. O seu perfil, mensagens, Momentos e fotografias são apagados e não podem ser recuperados. Escreva
              ELIMINAR para confirmar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <input
            value={deleteText}
            onChange={(e) => setDeleteText(e.target.value)}
            placeholder="ELIMINAR"
            aria-label="Escreva ELIMINAR para confirmar"
            className="h-11 w-full rounded-xl border border-input bg-surface px-3 outline-none focus:ring-2 focus:ring-ring"
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={removeAccount} disabled={busy || deleteText.trim().toUpperCase() !== "ELIMINAR"}>
              {busy && <Loader2 className="animate-spin" />} Eliminar definitivamente
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="divide-y overflow-hidden rounded-3xl border bg-surface">{children}</div>
    </section>
  );
}

function Row({ icon, label, text, onClick, danger }: { icon: ReactNode; label: string; text?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-muted/60">
      <span
        className={
          danger
            ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive [&_svg]:h-5 [&_svg]:w-5"
            : "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-brand-soft text-primary [&_svg]:h-5 [&_svg]:w-5"
        }
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={danger ? "block font-medium text-destructive" : "block font-medium"}>{label}</span>
        {text && <span className="block truncate text-xs text-muted-foreground">{text}</span>}
      </span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}
