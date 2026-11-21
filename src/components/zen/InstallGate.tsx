import { ZenMark } from "./Logo";

/**
 * Installing ZenChat as an app is optional: the site opens straight to login in any browser.
 * The manifest and service worker stay in place so anyone can still install it from the browser menu.
 */
export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-night text-navy-foreground">
      <ZenMark className="h-20 w-20 animate-float" />
    </div>
  );
}
