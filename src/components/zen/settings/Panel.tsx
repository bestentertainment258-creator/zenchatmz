import type { ReactNode } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";

export function Panel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Drawer open={open} onOpenChange={(v) => !v && onClose()}>
      <DrawerContent className="mx-auto max-h-[92dvh] max-w-2xl">
        <DrawerTitle className="px-5 pt-3 text-lg font-bold">{title}</DrawerTitle>
        <div className="overflow-y-auto px-5 pb-safe pt-4">
          <div className="pb-6">{children}</div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function ToggleRow({
  label,
  text,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  text?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {text && <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled ?? false} aria-label={label} />
    </label>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-accent p-3 text-xs text-accent-foreground">{children}</p>;
}
