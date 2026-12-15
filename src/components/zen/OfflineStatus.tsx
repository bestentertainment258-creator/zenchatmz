import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { connected, flushTexts, isSynchronizing, OFFLINE_EVENT } from "@/lib/offline";

export function useConnection() {
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  useEffect(() => {
    const update = () => { setOnline(connected()); setSyncing(isSynchronizing()); };
    update();
    window.addEventListener("online", update); window.addEventListener("offline", update); window.addEventListener(OFFLINE_EVENT, update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); window.removeEventListener(OFFLINE_EVENT, update); };
  }, []);
  return { online, syncing };
}
export function OfflineStatus() {
  const { online, syncing } = useConnection();
  const qc = useQueryClient();
  useEffect(() => {
    const sync = () => { if (connected()) void flushTexts(qc).catch(() => undefined); };
    const visible = () => { if (document.visibilityState === "visible") sync(); };
    sync();
    window.addEventListener("online", sync); document.addEventListener("visibilitychange", visible);
    // iOS does not support Background Sync: retry while the app is open, also on resume.
    const timer = window.setInterval(sync, 15000);
    return () => { window.removeEventListener("online", sync); document.removeEventListener("visibilitychange", visible); window.clearInterval(timer); };
  }, [qc]);
  return <div role="status" className="px-4 py-1 text-center text-[11px] text-muted-foreground">{syncing ? "Sincronizando…" : online ? "Online" : "Offline · conteúdo guardado, pode estar desatualizado"}</div>;
}