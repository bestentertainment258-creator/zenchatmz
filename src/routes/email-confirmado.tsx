import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/zen/AuthShell";

export const Route = createFileRoute("/email-confirmado")({
  head: () => ({
    meta: [
      { title: "Email confirmado — ZenChat" },
      { name: "description", content: "O seu email foi confirmado. Volte à aplicação ZenChat para entrar." },
      { property: "og:title", content: "Email confirmado — ZenChat" },
      { property: "og:description", content: "Volte à aplicação ZenChat para entrar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Confirmed,
});

function Confirmed() {
  return (
    <AuthShell>
      <div className="rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-online" />
        <h2 className="mt-4 text-xl font-semibold">Email confirmado</h2>
        <p className="mt-2 text-sm opacity-85">
          A sua conta está ativa. Abra a aplicação ZenChat no seu dispositivo e entre com o seu email e palavra-passe.
        </p>
      </div>
    </AuthShell>
  );
}
