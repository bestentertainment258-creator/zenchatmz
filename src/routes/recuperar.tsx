import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, MailCheck, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AuthShell, FormError, NightField } from "@/components/zen/AuthShell";
import { validateEmail } from "@/lib/validation";

export const Route = createFileRoute("/recuperar")({
  head: () => ({
    meta: [
      { title: "Recuperar palavra-passe — ZenChat" },
      { name: "description", content: "Receba um link para redefinir a palavra-passe do ZenChat." },
      { property: "og:title", content: "Recuperar palavra-passe — ZenChat" },
      { property: "og:description", content: "Receba um link para redefinir a palavra-passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Recover,
});

function Recover() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    const err = validateEmail(em);
    if (err) return setError(err);
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(em, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  };

  return (
    <AuthShell title="Recuperar palavra-passe">
      {sent ? (
        <div className="rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-6 text-center">
          <MailCheck className="mx-auto h-12 w-12 text-brand-to" />
          <p className="mt-3 text-sm opacity-85">
            Se existir uma conta com <strong>{email}</strong>, receberá um link para definir uma nova palavra-passe.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3" noValidate>
          <NightField icon={<Mail />} type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <FormError>{error}</FormError>
          <Button type="submit" variant="brand" size="xl" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Enviar link
          </Button>
        </form>
      )}
      <div className="mt-6 text-center">
        <Link to="/auth" search={{ modo: "entrar" }} className="text-sm underline underline-offset-4 opacity-80">
          Voltar a entrar
        </Link>
      </div>
    </AuthShell>
  );
}
