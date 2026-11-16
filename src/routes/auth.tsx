import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Lock, MailCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AuthShell, FormError, NightField } from "@/components/zen/AuthShell";
import { setKeepSignedIn } from "@/lib/session-pref";
import { validateEmail, validatePassword } from "@/lib/validation";

type Mode = "entrar" | "registo";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { modo?: Mode } =>
    s["modo"] === "registo" ? { modo: "registo" } : {},
  head: () => ({
    meta: [
      { title: "Entrar — ZenChat" },
      { name: "description", content: "Entre ou crie a sua conta ZenChat com email e palavra-passe." },
      { property: "og:title", content: "Entrar — ZenChat" },
      { property: "og:description", content: "Entre ou crie a sua conta ZenChat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { modo } = Route.useSearch();
  const mode: Mode = modo ?? "entrar";
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const switchMode = (m: Mode) => {
    setError(null);
    navigate({ to: "/auth", search: m === "registo" ? { modo: "registo" } : {}, replace: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const em = email.trim().toLowerCase();
    const emailErr = validateEmail(em);
    if (emailErr) return setError(emailErr);
    if (mode === "registo") {
      const pwErr = validatePassword(password);
      if (pwErr) return setError(pwErr);
      if (password !== confirm) return setError("As palavras-passe não coincidem.");
    } else if (!password) return setError("Indique a palavra-passe.");

    setBusy(true);
    try {
      if (mode === "registo") {
        const { data, error } = await supabase.auth.signUp({
          email: em,
          password,
          options: { emailRedirectTo: `${window.location.origin}/email-confirmado` },
        });
        if (error) throw error;
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          throw new Error("Já existe uma conta com este email. Entre ou recupere a palavra-passe.");
        }
        setPendingEmail(em);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: em, password });
        if (error) {
          if (/confirm/i.test(error.message)) {
            setPendingEmail(em);
            return;
          }
          throw new Error(/invalid/i.test(error.message) ? "Email ou palavra-passe incorretos." : error.message);
        }
        setKeepSignedIn(keep);
        navigate({ to: "/conversas", replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  if (pendingEmail) return <CheckEmail email={pendingEmail} onBack={() => { setPendingEmail(null); switchMode("entrar"); }} />;

  return (
    <AuthShell title={mode === "registo" ? "Criar Conta" : undefined}>
      <form onSubmit={submit} className="space-y-3" noValidate>
        <NightField icon={<Mail />} type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <NightField
          icon={<Lock />}
          type="password"
          autoComplete={mode === "registo" ? "new-password" : "current-password"}
          placeholder="Palavra-passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {mode === "registo" && (
          <NightField icon={<Lock />} type="password" autoComplete="new-password" placeholder="Confirmar palavra-passe" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        )}
        {mode === "entrar" && (
          <div className="flex items-center justify-between pt-1 text-sm">
            <label className="flex items-center gap-2">
              <Checkbox checked={keep} onCheckedChange={(v) => setKeep(v === true)} className="border-navy-foreground/40 data-[state=checked]:bg-primary" />
              Manter sessão iniciada
            </label>
          </div>
        )}
        <FormError>{error}</FormError>
        <Button type="submit" variant="brand" size="xl" className="mt-2 w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {mode === "registo" ? "Registar" : "Entrar"}
        </Button>
      </form>

      {mode === "entrar" ? (
        <>
          <div className="mt-4 text-center">
            <Link to="/recuperar" className="text-sm underline underline-offset-4 opacity-80">
              Esqueceu a palavra-passe?
            </Link>
          </div>
          <div className="my-5 text-center text-xs uppercase tracking-widest opacity-50">ou</div>
          <Button variant="night" size="xl" className="w-full" onClick={() => switchMode("registo")}>
            Criar Conta
          </Button>
        </>
      ) : (
        <p className="mt-6 text-center text-sm opacity-80">
          Já tem conta?{" "}
          <button className="font-semibold underline underline-offset-4" onClick={() => switchMode("entrar")}>
            Entrar
          </button>
        </p>
      )}
    </AuthShell>
  );
}

function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/email-confirmado` },
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Enviámos um novo email de confirmação.");
  };
  return (
    <AuthShell>
      <div className="rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-6 text-center">
        <MailCheck className="mx-auto h-12 w-12 text-brand-to" />
        <h2 className="mt-4 text-xl font-semibold">Confirme o seu email</h2>
        <p className="mt-2 text-sm opacity-80">
          Enviámos um link de confirmação para <strong>{email}</strong>. Abra-o para ativar a conta e depois volte ao
          ZenChat para entrar.
        </p>
        <Button variant="brand" size="xl" className="mt-6 w-full" onClick={onBack}>
          Já confirmei — Entrar
        </Button>
        <Button variant="night" className="mt-3 w-full rounded-2xl" disabled={busy} onClick={resend}>
          Reenviar email
        </Button>
      </div>
    </AuthShell>
  );
}
