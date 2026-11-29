/**
 * What each board role may do, mirroring the backend matrix (design 5.11, BE-09). The UI uses
 * can() to hide controls a User can't use (FE-20). The API still enforces every rule.
 */
import type { Role } from "@/types";

export type Action =
  | "board.read"
  | "board.manage" // rename, delete, set key or company
  | "members.manage"
  | "analytics.view"
  | "column.manage" // create, rename, recolour, reorder, delete
  | "card.create"
  | "card.move"
  | "card.edit"
  | "card.delete"
  | "comment.create"
  | "time.log"
  | "note.create"
  | "note.manageOthers"; // edit or delete someone else's note

const USER_ACTIONS: ReadonlySet<Action> = new Set<Action>([
  "board.read",
  "card.create",
  "card.move",
  "comment.create",
  "time.log",
  "note.create",
]);

export function can(role: Role | null | undefined, action: Action): boolean {
  if (role === "admin") return true;
  if (role === "member") return USER_ACTIONS.has(action);
  return false;
}

/** "member" is shown as "User" everywhere in the UI (R19.1). */
export const roleLabel: Record<Role, string> = {
  admin: "Admin",
  member: "User",
};
