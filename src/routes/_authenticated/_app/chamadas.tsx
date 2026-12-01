import { createFileRoute } from "@tanstack/react-router";
import { Phone, Video, Users, History } from "lucide-react";
import { PageHeader } from "@/components/zen/PageHeader";

export const Route = createFileRoute("/_authenticated/_app/chamadas")({
  head: () => ({ meta: [{ title: "Chamadas — ZenChat" }, { name: "description", content: "Chamadas de voz e vídeo no ZenChat." }, { property: "og:title", content: "Chamadas — ZenChat" }, { property: "og:description", content: "Chamadas de voz e vídeo no ZenChat." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CallsPage,
});

const SOON = [
  { icon: Phone, title: "Chamadas de voz", text: "Fale com qualquer pessoa no ZenChat." },
  { icon: Video, title: "Chamadas de vídeo", text: "Veja quem está do outro lado, em direto." },
  { icon: Users, title: "Chamadas em grupo", text: "Junte várias pessoas na mesma chamada." },
  { icon: History, title: "Histórico", text: "Chamadas recebidas, efetuadas, perdidas e a sua duração." },
];

function CallsPage() {
  return (
    <div>
      <PageHeader title="Chamadas" />
      <div className="-mt-3 rounded-t-3xl bg-background px-5 pb-8 pt-6">
        <div className="rounded-3xl bg-gradient-brand-soft p-6 text-center animate-rise">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-brand text-primary-foreground shadow-brand">
            <Phone className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">As chamadas estão a chegar</h2>
          <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
            Ainda não é possível fazer chamadas no ZenChat. Quando estiverem prontas, o seu histórico aparece aqui.
          </p>
        </div>
        <ul className="mt-6 space-y-2">
          {SOON.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-card">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <div className="font-semibold">{title}</div>
                <div className="text-sm text-muted-foreground">{text}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
