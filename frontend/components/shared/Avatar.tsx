import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";
import { avatarTone } from "@/lib/theme";

type AvatarSize = "sm" | "md" | "lg";

const sizes: Record<AvatarSize, string> = {
  sm: "size-6 text-[9.5px]",
  md: "size-8 text-[11px]",
  lg: "size-9 text-xs",
};

/** A person's initials in a circle (FE-05). The name is the accessible label. */
export default function Avatar({ id, name, size = "sm", className }: { id: string; name: string; size?: AvatarSize; className?: string }) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border-2 border-panel font-bold",
        sizes[size],
        avatarTone(id),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Up to `max` overlapping avatars, then "+N". */
export function AvatarStack({
  people,
  max = 3,
  size = "sm",
}: {
  people: ReadonlyArray<{ id: string; name: string }>;
  max?: number;
  size?: AvatarSize;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((p, i) => (
        <Avatar key={p.id} id={p.id} name={p.name} size={size} className={i > 0 ? "-ml-1.5" : undefined} />
      ))}
      {rest > 0 && (
        <span
          className={cn(
            "-ml-1.5 inline-grid shrink-0 place-items-center rounded-full border-2 border-panel bg-brand-100 font-bold text-brand-600",
            sizes[size],
          )}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
