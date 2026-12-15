import { createFileRoute, Link, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { MessageCircle, CircleDot, Phone, Settings } from "lucide-react";
import { meQuery, useMe } from "@/lib/zen";
import { OnlineProvider } from "@/lib/online";
import { applyTheme, type ThemeId } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { CallProvider } from "@/components/zen/calls/CallProvider";
import { OfflineStatus } from "@/components/zen/OfflineStatus";
import { offlinePath } from "@/lib/offline-rules";

export const Route = createFileRoute("/_authenticated/_app")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me?.profile?.onboarded) throw redirect({ to: "/perfil-inicial" });
  },
  component: AppLayout,
});

const TABS = [
  { to: "/conversas", label: "Conversas", icon: MessageCircle },
  { to: "/momentos", label: "Momentos", icon: CircleDot },
  { to: "/chamadas", label: "Chamadas", icon: Phone },
  { to: "/definicoes", label: "Definições", icon: Settings },
] as const;

function AppLayout() {
  const { data: me } = useMe();
  const location = useLocation();
  const inChat = location.pathname.startsWith("/conversa/");

  useEffect(() => {
    if (me?.settings) applyTheme({ theme: me.settings.theme as ThemeId, dark: me.settings.dark_mode });
  }, [me?.settings]);

  if (!me) return null;

  return (
    <OnlineProvider userId={me.user.id} visible={me.settings?.show_online ?? true}>
      <CallProvider userId={me.user.id}>
      <div className={cn("mx-auto flex max-w-2xl flex-col bg-background md:border-x", inChat ? "h-dvh overflow-hidden" : "min-h-dvh")}>
        <main className={cn("min-h-0 flex-1", !inChat && "pb-24")}>
          {!inChat && offlinePath(location.pathname) && <OfflineStatus />}
          <Outlet />
        </main>
        {!inChat && (
          <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-2xl border-t bg-surface/95 pb-safe backdrop-blur md:border-x">
            <ul className="grid grid-cols-4">
              {TABS.map(({ to, label, icon: Icon }) => {
                const active = location.pathname.startsWith(to);
                return (
                  <li key={to}>
                    <Link to={to} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium">
                      <span
                        className={cn(
                          "flex h-8 w-14 items-center justify-center rounded-full transition-all",
                          active ? "bg-gradient-brand text-primary-foreground shadow-brand" : "text-muted-foreground",
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className={active ? "text-primary" : "text-muted-foreground"}>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
      </CallProvider>
    </OnlineProvider>
  );
}
