import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Lock, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AuthShell, FormError, NightField } from "@/components/zen/AuthShell";
import { validatePassword } from "@/lib/validation";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova palavra-passe — ZenChat" },
      { name: "description", content: "Defina uma nova palavra-passe para a sua conta ZenChat." },
      { property: "og:title", content: "Nova palavra-passe — ZenChat" },
      { property: "og:description", content: "Defina uma nova palavra-passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data: s }) => s.session && setReady(true));
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validatePassword(pw);
    if (err) return setError(err);
    if (pw !== confirm) return setError("As palavras-passe não coincidem.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setError(error.message);
    await supabase.auth.signOut();
    setDone(true);
  };

  return (
    <AuthShell title="Nova palavra-passe">
      {done ? (
        <div className="rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-online" />
          <p className="mt-3 text-sm opacity-85">Palavra-passe alterada. Abra a aplicação ZenChat e entre com a nova palavra-passe.</p>
        </div>
      ) : !ready ? (
        <p className="text-center text-sm opacity-80">A validar o link… Se demorar, peça um novo link de recuperação.</p>
      ) : (
        <form onSubmit={submit} className="space-y-3" noValidate>
          <NightField icon={<Lock />} type="password" autoComplete="new-password" placeholder="Nova palavra-passe" value={pw} onChange={(e) => setPw(e.target.value)} />
          <NightField icon={<Lock />} type="password" autoComplete="new-password" placeholder="Confirmar palavra-passe" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <FormError>{error}</FormError>
          <Button type="submit" variant="brand" size="xl" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Guardar
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
