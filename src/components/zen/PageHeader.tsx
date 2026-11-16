import type { ReactNode } from "react";

export function PageHeader({ title, actions, children }: { title: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-gradient-night pt-safe text-navy-foreground">
      <div className="flex h-16 items-center justify-between px-5">
        <h1 className="text-2xl font-bold">{title}</h1>
        <div className="flex items-center gap-1">{actions}</div>
      </div>
      {children}
    </header>
  );
}

export function HeaderIconButton({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-navy-foreground/10 [&_svg]:h-5 [&_svg]:w-5"
    >
      {children}
    </button>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center animate-rise">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-brand-soft text-primary [&_svg]:h-9 [&_svg]:w-9">
        {icon}
      </div>
      <h2 className="mt-5 text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-xs text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
