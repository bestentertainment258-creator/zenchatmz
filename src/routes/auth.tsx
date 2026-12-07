import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Mail, Lock, MailCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AuthShell, FormError, NightField } from "@/components/zen/AuthShell";
import { applyPendingKeepChoice, rememberKeepChoice, setKeepSignedIn } from "@/lib/session-pref";
import { validateEmail, validatePassword } from "@/lib/validation";
import { signInWithGoogle } from "@/lib/google-auth";
import { GoogleMark } from "@/components/zen/GoogleMark";

type Mode = "email" | "entrar" | "registo";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { modo?: Mode } =>
    s["modo"] === "registo" ? { modo: "registo" } : s["modo"] === "entrar" ? { modo: "entrar" } : {},
  head: () => ({
    meta: [
      { title: "Entrar — ZenChat" },
      { name: "description", content: "Entre no ZenChat com Google, link por email ou palavra-passe." },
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
  const mode: Mode = modo ?? "email";
  const navigate = useNavigate();

  // Already signed in (same browser or the email link was opened): go straight in.
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!alive || !data.user) return;
      applyPendingKeepChoice(true);
      navigate({ to: "/conversas", replace: true });
    });
    return () => {
      alive = false;
    };
  }, [navigate]);

  if (mode === "email") return <EmailSignIn onPassword={() => navigate({ to: "/auth", search: { modo: "entrar" }, replace: true })} />;
  return <PasswordAuth mode={mode} />;
}

function PasswordAuth({ mode }: { mode: "entrar" | "registo" }) {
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
    navigate({ to: "/auth", search: m === "registo" ? { modo: "registo" } : m === "entrar" ? { modo: "entrar" } : {}, replace: true });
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
          <div className="mt-4 text-center">
            <button type="button" className="text-sm underline underline-offset-4 opacity-80" onClick={() => switchMode("email")}>
              Continuar com e-mail
            </button>
          </div>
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

const RESEND_SECONDS = 60;

function friendlyOtpError(message: string): string {
  if (/rate|too many|seconds/i.test(message)) return "Foram pedidos demasiados emails. Aguarde um pouco e tente novamente.";
  if (/signups? not allowed|disabled/i.test(message)) return "Não é possível criar contas novas neste momento.";
  return "Não foi possível enviar o email. Tente novamente.";
}

/** Passwordless sign-in: email → access link → straight into the app (new accounts are created on the way). */
function EmailSignIn({ onPassword }: { onPassword: () => void }) {
  const navigate = useNavigate();
  const [step, setStep] = useState<"choose" | "email" | "sent">("choose");
  const [email, setEmail] = useState("");
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const continueWithGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      if (await signInWithGoogle()) {
        await navigate({ to: "/conversas", replace: true });
      }
    } catch {
      setError("Não foi possível entrar com Google. Tente novamente ou use um link por email.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (step === "email") inputRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  // While waiting, enter as soon as the link is opened (this tab, another tab of this browser).
  useEffect(() => {
    if (step !== "sent") return;
    const enter = () => {
      applyPendingKeepChoice(true);
      navigate({ to: "/conversas", replace: true });
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) enter();
    });
    const check = () => {
      void supabase.auth.getSession().then(({ data: d }) => d.session && enter());
    };
    const poll = window.setInterval(check, 3000);
    window.addEventListener("focus", check);
    return () => {
      data.subscription.unsubscribe();
      window.clearInterval(poll);
      window.removeEventListener("focus", check);
    };
  }, [step, navigate]);

  const send = async () => {
    setError(null);
    const em = email.trim().toLowerCase();
    const emailErr = validateEmail(em);
    if (emailErr) return setError(emailErr);
    setBusy(true);
    rememberKeepChoice(keep);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: em,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/` },
    });
    setBusy(false);
    if (err) return setError(friendlyOtpError(err.message));
    setEmail(em);
    setCooldown(RESEND_SECONDS);
    setStep("sent");
  };

  if (step === "sent") {
    return (
      <AuthShell>
        <div className="rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-6 text-center">
          <MailCheck className="mx-auto h-12 w-12 text-brand-to" />
          <h2 className="mt-4 text-xl font-semibold">Verifique o seu email</h2>
          <p className="mt-2 text-sm opacity-80">
            Enviámos um link de acesso para <strong>{email}</strong>. Toque no link para entrar diretamente no ZenChat.
          </p>
          <p className="mt-4 flex items-center justify-center gap-2 text-xs opacity-70">
            <Loader2 className="h-4 w-4 animate-spin" /> À espera da confirmação…
          </p>
          <FormError>{error}</FormError>
          <Button variant="night" className="mt-5 w-full rounded-2xl" disabled={busy || cooldown > 0} onClick={send}>
            {busy && <Loader2 className="animate-spin" />}
            {cooldown > 0 ? `Reenviar link (${cooldown}s)` : "Reenviar link"}
          </Button>
          <button
            type="button"
            className="mt-4 text-sm underline underline-offset-4 opacity-80"
            onClick={() => {
              setError(null);
              setStep("email");
            }}
          >
            Usar outro email
          </button>
        </div>
      </AuthShell>
    );
  }

  if (step === "choose") {
    return (
      <AuthShell>
        <Button variant="outline" size="xl" className="google-sign-in w-full gap-2.5 border-google-border bg-google-button px-3 text-sm font-medium text-google-label hover:bg-google-button hover:text-google-label" onClick={continueWithGoogle} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <GoogleMark />} Continuar com e-mail
        </Button>
        <FormError>{error}</FormError>
        <Button variant="night" size="xl" className="mt-3 w-full" onClick={() => setStep("email")} disabled={busy}>
          <Mail className="!size-5" /> Receber link por e-mail
        </Button>
        <div className="my-5 text-center text-xs uppercase tracking-widest opacity-50">ou</div>
        <Button variant="night" size="xl" className="w-full" onClick={onPassword}>
          <Lock className="!size-5" /> Entrar com palavra-passe
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="space-y-3"
        noValidate
      >
        <NightField
          ref={inputRef}
          icon={<Mail />}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="flex items-center justify-between pt-1 text-sm">
          <label className="flex items-center gap-2">
            <Checkbox checked={keep} onCheckedChange={(v) => setKeep(v === true)} className="border-navy-foreground/40 data-[state=checked]:bg-primary" />
            Manter sessão iniciada
          </label>
        </div>
        <FormError>{error}</FormError>
        <Button type="submit" variant="brand" size="xl" className="mt-2 w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          Continuar
        </Button>
      </form>
      <p className="mt-4 text-center text-xs opacity-70">Enviamos um link de acesso para o seu email. Se ainda não tem conta, ela é criada automaticamente.</p>
      <div className="mt-4 text-center">
        <button type="button" className="text-sm underline underline-offset-4 opacity-80" onClick={onPassword}>
          Entrar com palavra-passe
        </button>
      </div>
    </AuthShell>
  );
}
