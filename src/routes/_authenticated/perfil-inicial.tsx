import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import type { CountryCode } from "libphonenumber-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AvatarPicker } from "@/components/zen/AvatarPicker";
import { PhoneInput } from "@/components/zen/PhoneInput";
import { Field, inputClass } from "@/components/zen/Field";
import { meQuery, errorText } from "@/lib/zen";
import { DEFAULT_COUNTRY, normalizePhone } from "@/lib/phone";
import { validateAge } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/perfil-inicial")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (me?.profile?.onboarded) throw redirect({ to: "/conversas" });
  },
  head: () => ({ meta: [{ title: "Completar Perfil — ZenChat" }, { name: "description", content: "Complete o seu perfil ZenChat." }, { property: "og:title", content: "Completar Perfil — ZenChat" }, { property: "og:description", content: "Complete o seu perfil ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ProfileSetup,
});

function ProfileSetup() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [country, setCountry] = useState<CountryCode>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Indique o nome completo.");
    if (!avatar) return setError("Adicione uma fotografia de perfil.");
    const e164 = normalizePhone(phone, country);
    if (!e164) return setError("Número de celular inválido para o país escolhido.");
    const ageN = Number(age);
    const ageErr = validateAge(ageN);
    if (ageErr) return setError(ageErr);
    if (city.trim().length < 2) return setError("Indique a cidade.");
    setBusy(true);
    const { error } = await supabase.rpc("complete_profile", {
      p_full_name: name.trim(),
      p_avatar_path: avatar,
      p_phone: e164,
      p_age: ageN,
      p_city: city.trim(),
    });
    setBusy(false);
    if (error) return setError(errorText(error));
    await qc.invalidateQueries({ queryKey: ["me"] });
    navigate({ to: "/conversas", replace: true });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="min-h-dvh bg-background pb-10 pt-safe">
      <div className="mx-auto max-w-md px-6">
        <div className="flex items-center justify-between py-4">
          <h1 className="text-xl font-bold">Completar Perfil</h1>
          <Button variant="ghost" size="icon" onClick={signOut} aria-label="Terminar sessão">
            <LogOut />
          </Button>
        </div>
        <form onSubmit={submit} className="space-y-5 animate-rise" noValidate>
          <AvatarPicker userId={user.id} path={avatar} name={name} onChange={setAvatar} />
          <Field label="Nome completo">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
          </Field>
          <Field label="Número de celular">
            <PhoneInput country={country} onCountry={setCountry} value={phone} onChange={setPhone} />
          </Field>
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Field label="Idade">
              <input className={inputClass} type="number" inputMode="numeric" min={13} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
            </Field>
            <Field label="Cidade">
              <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" maxLength={80} />
            </Field>
          </div>
          <p className="flex items-start gap-2 rounded-2xl bg-accent p-3 text-xs text-accent-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />O seu email, número de celular e idade são privados e não
            são mostrados a outras pessoas.
          </p>
          {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" variant="brand" size="xl" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Continuar
          </Button>
        </form>
      </div>
    </div>
  );
}
