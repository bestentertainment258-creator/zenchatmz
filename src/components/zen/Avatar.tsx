import { cn } from "@/lib/utils";
import { initials, useFileUrl } from "@/lib/zen";

export function ZenAvatar({
  path,
  name,
  className,
  online,
  bucket = "avatars",
}: {
  path?: string | null | undefined;
  name?: string | null | undefined;
  className?: string | undefined;
  online?: boolean | undefined;
  bucket?: "avatars" | "chat-media";
}) {
  const url = useFileUrl(bucket, path);
  return (
    <div className={cn("relative h-12 w-12 shrink-0", className)}>
      {url ? (
        <img src={url} alt={name ?? ""} className="h-full w-full rounded-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-brand text-sm font-semibold text-primary-foreground">
          {initials(name)}
        </div>
      )}
      {online && (
        <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-online" />
      )}
    </div>
  );
}
