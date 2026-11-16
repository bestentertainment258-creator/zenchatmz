import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Splash } from "@/components/zen/InstallGate";
import { enforceSessionPreference } from "@/lib/session-pref";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ZenChat — Mais do que mensagens…" },
      { name: "description", content: "Mensagens em tempo real, Momentos para todos e muito mais. Instale o ZenChat." },
      { property: "og:title", content: "ZenChat — Mais do que mensagens…" },
      { property: "og:description", content: "Mensagens em tempo real, Momentos para todos e muito mais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    (async () => {
      await enforceSessionPreference();
      const { data } = await supabase.auth.getSession();
      navigate({ to: data.session ? "/conversas" : "/auth", replace: true });
    })();
  }, [navigate]);
  return <Splash />;
}
