import type { ReactNode } from "react";
import { ZenMark } from "./Logo";

export function AuthShell({ title, children }: { title?: string | undefined; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-gradient-night px-6 pb-10 pt-safe text-navy-foreground">
      <div className="mx-auto max-w-sm pt-12 animate-rise">
        <div className="flex flex-col items-center text-center">
          <ZenMark className="h-24 w-24 drop-shadow-2xl" />
          <h1 className="mt-4 text-4xl font-bold">ZenChat</h1>
          <p className="mt-1 text-sm opacity-75">Mais do que mensagens…</p>
        </div>
        {title && <h2 className="mt-10 text-center text-xl font-semibold">{title}</h2>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function NightField({
  icon,
  ref,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon: ReactNode; ref?: React.Ref<HTMLInputElement> }) {
  return (
    <label className="flex h-13 items-center gap-3 rounded-2xl border border-navy-foreground/12 bg-navy-foreground/6 px-4 transition focus-within:border-brand-to focus-within:bg-navy-foreground/10">
      <span className="opacity-70 [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
      <input
        ref={ref}
        {...props}
        className="h-full w-full bg-transparent text-[15px] text-navy-foreground outline-none placeholder:text-navy-foreground/55"
      />
    </label>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-xl bg-destructive/20 px-3 py-2 text-sm text-navy-foreground">{children}</p>;
}
