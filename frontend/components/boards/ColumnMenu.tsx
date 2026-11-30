"use client";

/**
 * The ⋮ menu on a column header (task 23.3, R6.2–R6.4, R20.7). Admin only (FE-20): the board
 * doesn't render it for Users, and the API refuses these actions for them anyway (BE-09).
 */
import { ArrowLeft, ArrowRight, EllipsisVertical, PencilLine, Trash } from "lucide-react";
import Dropdown from "@/components/shared/Dropdown";
import IconButton from "@/components/shared/IconButton";
import MenuItem from "@/components/shared/MenuItem";
import { cn } from "@/lib/cn";
import { columnColorLabel, columnDot } from "@/lib/theme";
import type { ColumnColor } from "@/types";

const COLORS: ColumnColor[] = ["gray", "pink", "green", "peach", "blue", "violet"];

export default function ColumnMenu({
  name,
  color,
  canMoveLeft,
  canMoveRight,
  onRename,
  onColor,
  onMove,
  onDelete,
}: {
  name: string;
  color: ColumnColor;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onRename: () => void;
  onColor: (color: ColumnColor) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  return (
    <Dropdown
      strategy="fixed"
      width={208}
      trigger={(props) => (
        <IconButton label={`${name} column options`} size="sm" {...props}>
          <EllipsisVertical aria-hidden="true" size={16} strokeWidth={1.75} />
        </IconButton>
      )}
    >
      {(close) => {
        const run = (action: () => void) => () => {
          close();
          action();
        };
        return (
          <>
            <MenuItem icon={<PencilLine size={14} strokeWidth={1.75} />} onClick={run(onRename)}>
              Rename
            </MenuItem>
            {canMoveLeft && (
              <MenuItem icon={<ArrowLeft size={14} strokeWidth={1.75} />} onClick={run(() => onMove(-1))}>
                Move left
              </MenuItem>
            )}
            {canMoveRight && (
              <MenuItem icon={<ArrowRight size={14} strokeWidth={1.75} />} onClick={run(() => onMove(1))}>
                Move right
              </MenuItem>
            )}
            <p className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">Colour</p>
            <div role="group" aria-label="Column colour" className="flex flex-wrap gap-1 px-1.5 pb-1">
              {COLORS.map((c) => (
                <IconButton
                  key={c}
                  label={columnColorLabel[c]}
                  size="sm"
                  aria-pressed={c === color}
                  onClick={run(() => onColor(c))}
                  className={c === color ? "ring-2 ring-brand-400" : undefined}
                >
                  <span aria-hidden="true" className={cn("size-4 rounded-full", columnDot[c])} />
                </IconButton>
              ))}
            </div>
            <div className="my-1 border-t border-line" />
            <MenuItem tone="danger" icon={<Trash size={14} strokeWidth={1.75} />} onClick={run(onDelete)}>
              Delete column
            </MenuItem>
          </>
        );
      }}
    </Dropdown>
  );
}
