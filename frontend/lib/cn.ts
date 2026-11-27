/** Join class names, skipping empty values: cn("a", cond && "b", undefined) -> "a b". */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
