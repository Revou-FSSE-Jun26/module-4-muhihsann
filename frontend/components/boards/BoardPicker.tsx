"use client";

/**
 * "Which board?" for Create Task outside a board page (design 6.8). Picking a board opens it
 * with the add-card form already open (?new=card).
 */
import { Plus } from "lucide-react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import MenuItem from "@/components/shared/MenuItem";
import { can } from "@/lib/permissions";
import type { Board } from "@/types";

export default function BoardPicker({
  open,
  boards,
  onClose,
  onNewBoard,
}: {
  open: boolean;
  boards: Board[];
  onClose: () => void;
  onNewBoard: () => void;
}) {
  const usable = boards.filter((b) => can(b.my_role, "card.create"));
  return (
    <BaseModal open={open} onClose={onClose} title="Create a task" description="Choose the board it belongs to.">
      {usable.length === 0 ? (
        <div className="text-sm text-ink-500">
          <p>You don&apos;t have a board yet.</p>
          <BaseButton className="mt-4" onClick={onNewBoard}>
            <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
            New board
          </BaseButton>
        </div>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {usable.map((b) => (
            <li key={b.id}>
              <MenuItem
                href={`/boards/${b.id}?new=card`}
                onClick={onClose}
                icon={
                  <span className="grid h-6 min-w-6 place-items-center rounded-md bg-ink-900 px-1 text-[9px] font-bold text-white">
                    {b.key}
                  </span>
                }
              >
                {b.name}
              </MenuItem>
            </li>
          ))}
        </ul>
      )}
    </BaseModal>
  );
}
