import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { useLocation } from "@tanstack/react-router";
import { Download, Share, PlusSquare, CheckCircle2, MoreVertical, Smartphone, Monitor, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ZenMark } from "./Logo";
import {
  INSTALL_EXEMPT_PATHS,
  chromeIntentUrl,
  clearDeferredPrompt,
  detectAndroidBrowser,
  detectInstalledRelatedApp,
  detectPlatform,
  getDeferredPrompt,
  isDevPreview,
  isIosSafari,
  isStandalone,
  onInstallStateChange,
  waitForInstallPrompt,
  wasInstalledFromThisBrowser,
  type AndroidBrowser,
  type Platform,
} from "@/lib/install";

type GateState = "checking" | "open" | "install";

/** Blocks the whole app until ZenChat runs as an installed app. No skip option by design. */
export function InstallGate({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [state, setState] = useState<GateState>("checking");

  useEffect(() => {
    const evaluate = () => setState(isStandalone() || isDevPreview() ? "open" : "install");
    evaluate();
    const mq = window.matchMedia("(display-mode: standalone)");
    mq.addEventListener("change", evaluate);
    return () => mq.removeEventListener("change", evaluate);
  }, []);

  if (INSTALL_EXEMPT_PATHS.some((p) => location.pathname.startsWith(p))) return <>{children}</>;
  if (state === "checking") return <Splash />;
  if (state === "install") return <InstallScreen />;
  return <>{children}</>;
}

export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-night text-navy-foreground">
      <ZenMark className="h-20 w-20 animate-float" />
    </div>
  );
}

function InstallScreen() {
  const [platform, setPlatform] = useState<Platform>("other");
  const [canPrompt, setCanPrompt] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const [browser, setBrowser] = useState<AndroidBrowser>("chrome");
  const guideRef = useRef<HTMLDivElement>(null);
  const askedRef = useRef(false);
  const installRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    setPlatform(detectPlatform());
    setBrowser(detectAndroidBrowser());
    const sync = () => {
      const ready = !!getDeferredPrompt();
      setCanPrompt(ready);
      setInstalled(wasInstalledFromThisBrowser());
      // Chrome can make the app installable only after the first tap; offer it as soon as it is ready.
      if (ready && askedRef.current) {
        askedRef.current = false;
        toast.success("O ZenChat está pronto a instalar.", {
          duration: 15000,
          action: { label: "Instalar", onClick: () => installRef.current() },
        });
      }
    };
    sync();
    detectInstalledRelatedApp().then((yes) => yes && setInstalled(true));
    const off = onInstallStateChange(sync);
    return () => {
      off();
    };
  }, []);

  const showGuide = () => {
    setHighlight(true);
    guideRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    toast.info("Siga os passos abaixo para instalar o ZenChat pelo menu do navegador.");
    window.setTimeout(() => setHighlight(false), 2400);
  };

  const install = async () => {
    if (busy) return;
    // Web views inside other apps (WhatsApp, Facebook…) cannot install: reopen the address in Chrome.
    if (platform === "android" && browser === "inapp") {
      window.location.href = chromeIntentUrl(window.location.href);
      return;
    }
    setBusy(true);
    try {
      // The browser may still be deciding; give it a moment before falling back to the manual steps.
      const prompt = getDeferredPrompt() ?? (await waitForInstallPrompt(2500));
      if (!prompt) {
        askedRef.current = true;
        showGuide();
        return;
      }
      await prompt.prompt();
      const choice = await prompt.userChoice;
      clearDeferredPrompt();
      setCanPrompt(false);
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      clearDeferredPrompt();
      setCanPrompt(false);
      showGuide();
    } finally {
      setBusy(false);
    }
  };
  installRef.current = () => void install();

  return (
    <div className="min-h-dvh bg-gradient-night px-6 pb-10 pt-safe text-navy-foreground">
      <div className="mx-auto flex max-w-md flex-col items-center pt-14 text-center animate-rise">
        <ZenMark className="h-28 w-28 animate-float drop-shadow-2xl" />
        <h1 className="mt-6 text-5xl font-bold">ZenChat</h1>
        <p className="mt-2 text-lg opacity-80">Mais do que mensagens…</p>

        {installed ? (
          <InstalledNotice platform={platform} />
        ) : (
          <>
            <p className="mt-10 text-base font-medium">Instale o ZenChat para continuar</p>
            <p className="mt-1 text-sm opacity-70">
              O ZenChat funciona como aplicação instalada no seu dispositivo.
            </p>
            <div className="mt-8 w-full">
              {platform === "ios" && <IosSteps />}
              {platform === "android" && <AndroidSteps browser={browser} canPrompt={canPrompt} busy={busy} onInstall={install} guideRef={guideRef} highlight={highlight} />}
              {(platform === "desktop" || platform === "other") && (
                <DesktopSteps canPrompt={canPrompt} busy={busy} onInstall={install} guideRef={guideRef} highlight={highlight} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function InstalledNotice({ platform }: { platform: Platform }) {
  return (
    <div className="mt-10 w-full rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-6 text-left">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-7 w-7 text-online" />
        <p className="font-semibold">O ZenChat foi instalado</p>
      </div>
      <p className="mt-3 text-sm opacity-80">
        {platform === "desktop"
          ? "Abra o ZenChat a partir da janela da aplicação ou do menu de aplicações do seu computador."
          : "Feche o navegador e abra o ZenChat a partir do ícone no ecrã inicial do seu telemóvel."}
      </p>
    </div>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-left">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-sm font-bold text-primary-foreground">
        {n}
      </span>
      <span className="text-sm leading-relaxed opacity-90">{children}</span>
    </li>
  );
}

function IosSteps() {
  const safari = isIosSafari();
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <Button variant="brand" size="xl" className="w-full" onClick={() => setOpen(true)}>
        <PlusSquare className="!size-5" /> Adicionar à Tela de Início
      </Button>
      <div className="rounded-3xl border border-navy-foreground/15 bg-navy-foreground/5 p-5">
          {!safari && (
            <p className="mb-4 rounded-xl bg-destructive/20 p-3 text-left text-sm">
              No iPhone, a instalação só é possível no Safari. Abra este endereço no Safari para continuar.
            </p>
          )}
          <p className="mb-4 text-left text-sm font-semibold">Siga estes passos no Safari:</p>
          <ol className="space-y-4">
            <Step n={1}>
              Toque no botão de partilha <Share className="mx-1 inline h-4 w-4 align-[-2px]" /> na barra do Safari.
            </Step>
            <Step n={2}>
              Deslize e selecione <strong>“Adicionar à Tela de Início”</strong>{" "}
              <PlusSquare className="mx-1 inline h-4 w-4 align-[-2px]" />.
            </Step>
            <Step n={3}>
              Toque em <strong>“Adicionar”</strong> e abra o ZenChat a partir do novo ícone.
            </Step>
          </ol>
          <div className={open ? "mt-5 flex justify-center animate-bounce" : "mt-5 flex justify-center"}>
            <Share className="h-7 w-7 text-brand-to" />
          </div>
      </div>
    </div>
  );
}

interface StepsProps {
  canPrompt: boolean;
  busy: boolean;
  onInstall: () => void;
  guideRef: RefObject<HTMLDivElement | null>;
  highlight: boolean;
}

function guideClass(highlight: boolean) {
  return `rounded-3xl border bg-navy-foreground/5 p-5 transition-all duration-300 ${
    highlight ? "border-brand-to ring-4 ring-brand-to/40 scale-[1.02]" : "border-navy-foreground/15"
  }`;
}

function AndroidSteps({ browser, canPrompt, busy, onInstall, guideRef, highlight }: StepsProps & { browser: AndroidBrowser }) {
  const openInChrome = () => {
    window.location.href = chromeIntentUrl(window.location.href);
  };
  return (
    <div className="space-y-4">
      <Button variant="brand" size="xl" className="w-full flex-col !gap-0 py-2" aria-busy={busy} onClick={onInstall}>
        <span className="flex items-center gap-2">
          {busy ? <Loader2 className="!size-5 animate-spin" /> : <Download className="!size-5" />} Baixar e instalar ZenChat
        </span>
        <span className="text-xs font-normal opacity-80">(Android)</span>
      </Button>
      {!canPrompt && (
        <div ref={guideRef} className={guideClass(highlight)}>
          {(browser === "inapp" || browser === "other") && (
            <div className="mb-4 rounded-xl bg-navy-foreground/10 p-3 text-left text-sm">
              <p>
                {browser === "inapp"
                  ? "Está a ver o ZenChat dentro de outra aplicação, que não permite instalar. Abra no Chrome para continuar."
                  : "Para instalar o ZenChat recomendamos o Chrome."}
              </p>
              <button type="button" onClick={openInChrome} className="mt-2 font-semibold text-brand-to underline underline-offset-4">
                Abrir no Chrome
              </button>
            </div>
          )}
          <p className="mb-4 flex items-center gap-2 text-left text-sm font-semibold">
            <Smartphone className="h-4 w-4" /> Ou siga as instruções:
          </p>
          {browser === "samsung" ? (
            <ol className="space-y-4">
              <Step n={1}>
                Toque no menu <strong>≡</strong> no fundo do ecrã do Samsung Internet.
              </Step>
              <Step n={2}>
                Toque em <strong>“Adicionar página a”</strong> e depois em <strong>“Ecrã inicial”</strong>.
              </Step>
              <Step n={3}>Confirme e abra o ZenChat a partir do ícone criado.</Step>
            </ol>
          ) : (
            <ol className="space-y-4">
              <Step n={1}>
                Abra o menu do navegador <MoreVertical className="mx-1 inline h-4 w-4 align-[-2px]" /> (Chrome
                recomendado).
              </Step>
              <Step n={2}>
                Toque em <strong>“Instalar aplicação”</strong> ou <strong>“Adicionar ao ecrã inicial”</strong>.
              </Step>
              <Step n={3}>Confirme e abra o ZenChat a partir do ícone criado.</Step>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

function DesktopSteps({ canPrompt, busy, onInstall, guideRef, highlight }: StepsProps) {
  return (
    <div className="space-y-4">
      <Button variant="brand" size="xl" className="w-full" aria-busy={busy} onClick={onInstall}>
        {busy ? <Loader2 className="!size-5 animate-spin" /> : <Download className="!size-5" />} Instalar ZenChat
      </Button>
      {!canPrompt && (
        <div ref={guideRef} className={guideClass(highlight)}>
          <p className="mb-4 flex items-center gap-2 text-left text-sm font-semibold">
            <Monitor className="h-4 w-4" /> Instalar neste computador:
          </p>
          <ol className="space-y-4">
            <Step n={1}>
              <strong>Chrome ou Edge:</strong> clique no ícone de instalação na barra de endereço, ou no menu
              → “Instalar ZenChat”.
            </Step>
            <Step n={2}>
              <strong>Safari (Mac):</strong> menu Ficheiro → “Adicionar ao Dock”.
            </Step>
            <Step n={3}>
              Outros navegadores podem não permitir instalação — use Chrome, Edge ou Safari.
            </Step>
          </ol>
        </div>
      )}
    </div>
  );
}
