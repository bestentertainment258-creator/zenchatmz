import { useId } from "react";
import { cn } from "@/lib/utils";

/** ZenChat mark: gradient speech bubble with a white "Z". Brand colors are fixed by design. */
export function ZenMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 120 120" className={cn("h-16 w-16", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="10" y1="8" x2="110" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7025F5" />
          <stop offset="0.55" stopColor="#4B16D9" />
          <stop offset="1" stopColor="#087BF5" />
        </linearGradient>
        <linearGradient id={`h${id}`} x1="20" y1="10" x2="60" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M30 8h60c12.15 0 22 9.85 22 22v46c0 12.15-9.85 22-22 22H52l-22 16c-2.6 1.9-6 .05-6-3.1V97.4C14.2 94.9 8 86.2 8 76V30C8 17.85 17.85 8 30 8z"
        fill={`url(#g${id})`}
      />
      <path d="M30 8h60c12.15 0 22 9.85 22 22v12C80 30 44 34 8 52V30C8 17.85 17.85 8 30 8z" fill={`url(#h${id})`} />
      <path
        d="M38 30h46c3.3 0 5.1 3.8 3 6.4L56.5 74H84c3.3 0 6 2.7 6 6s-2.7 6-6 6H38c-3.3 0-5.1-3.8-3-6.4L65.5 42H38c-3.3 0-6-2.7-6-6s2.7-6 6-6z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function ZenWordmark({ className, sloganClassName }: { className?: string; sloganClassName?: string }) {
  return (
    <div className={cn("text-center", className)}>
      <div className="font-display text-4xl font-bold tracking-tight">ZenChat</div>
      <div className={cn("mt-1 text-sm opacity-80", sloganClassName)}>Mais do que mensagens…</div>
    </div>
  );
}
