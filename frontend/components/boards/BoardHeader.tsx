"use client";

/**
 * The top of a board page (tasks 23.4, 23.6, 23.7): name, key, your role, a summary line, and
 * the board's actions. Members is for everyone; Analytics and the ⋮ menu (settings, delete) are
 * for Admins only (FE-20, R11.6).
 */
import { ChartColumn, EllipsisVertical, Settings2, Trash, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AnalyticsPanel from "@/components/boards/AnalyticsPanel";
import BoardSettingsForm from "@/components/boards/BoardSettingsForm";
import MembersPanel from "@/components/boards/MembersPanel";
import { AvatarStack } from "@/components/shared/Avatar";
import BaseBadge from "@/components/shared/BaseBadge";
import BaseButton from "@/components/shared/BaseButton";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import Dropdown from "@/components/shared/Dropdown";
import IconButton from "@/components/shared/IconButton";
import MenuItem from "@/components/shared/MenuItem";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { can, roleLabel } from "@/lib/permissions";
import { showSuccess } from "@/lib/toast";
import type { BoardDetail, Member } from "@/types";

type Panel = "members" | "analytics" | "settings" | "delete" | null;

export default function BoardHeader({ board, members }: { board: BoardDetail; members: Member[] }) {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const [panel, setPanel] = useState<Panel>(null);
  const [deleting, setDeleting] = useState(false);
  const isAdmin = can(board.my_role, "board.manage");
  const cardCount = board.columns.reduce((n, c) => n + c.cards.length, 0);

  async function deleteBoard() {
    setDeleting(true);
    try {
      await apiClient(`/api/boards/${board.id}`, { method: "DELETE" });
      showSuccess(`Board "${board.name}" deleted`);
      router.push("/");
      router.refresh();
    } catch (error) {
      handleError(error);
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
      {/* basis-64: below 16rem the title takes its own line instead of being squeezed next to the buttons. */}
      <div className="min-w-0 grow basis-64">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-7 min-w-7 place-items-center rounded-lg bg-ink-900 px-1.5 text-[11px] font-extrabold text-white"
          >
            {board.key}
          </span>
          <h1 className="text-[22px] font-bold tracking-tight sm:text-[28px]">{board.name}</h1>
          <BaseBadge color={board.my_role === "admin" ? "brand" : "gray"}>{roleLabel[board.my_role]}</BaseBadge>
        </div>
        <p className="mt-1 text-[13px] text-ink-500">
          {board.columns.length} {board.columns.length === 1 ? "column" : "columns"} · {cardCount}{" "}
          {cardCount === 1 ? "card" : "cards"} · {members.length} {members.length === 1 ? "member" : "members"}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <BaseButton variant="secondary" onClick={() => setPanel("members")} aria-label={`Members (${members.length})`}>
          <AvatarStack people={members.map((m) => ({ id: m.user_id, name: m.name }))} max={3} />
          <Users aria-hidden="true" size={16} strokeWidth={1.75} />
          Members
        </BaseButton>
        {isAdmin && (
          <>
            <BaseButton variant="secondary" onClick={() => setPanel("analytics")}>
              <ChartColumn aria-hidden="true" size={16} strokeWidth={1.75} />
              Analytics
            </BaseButton>
            <Dropdown
              strategy="fixed"
              width={200}
              trigger={(props) => (
                <IconButton label="Board options" variant="boxed" {...props}>
                  <EllipsisVertical aria-hidden="true" size={16} strokeWidth={1.75} />
                </IconButton>
              )}
            >
              {(close) => (
                <>
                  <MenuItem
                    icon={<Settings2 size={14} strokeWidth={1.75} />}
                    onClick={() => {
                      close();
                      setPanel("settings");
                    }}
                  >
                    Rename or change key
                  </MenuItem>
                  <div className="my-1 border-t border-line" />
                  <MenuItem
                    tone="danger"
                    icon={<Trash size={14} strokeWidth={1.75} />}
                    onClick={() => {
                      close();
                      setPanel("delete");
                    }}
                  >
                    Delete board
                  </MenuItem>
                </>
              )}
            </Dropdown>
          </>
        )}
      </div>

      {panel === "members" && (
        <MembersPanel boardId={board.id} role={board.my_role} initialMembers={members} onClose={() => setPanel(null)} />
      )}
      {panel === "analytics" && (
        <AnalyticsPanel
          boardId={board.id}
          colors={Object.fromEntries(board.columns.map((c) => [c.id, c.color]))}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "settings" && <BoardSettingsForm board={board} onClose={() => setPanel(null)} />}
      <ConfirmDialog
        open={panel === "delete"}
        title={`Delete "${board.name}"?`}
        confirmLabel="Delete board"
        loading={deleting}
        onConfirm={() => void deleteBoard()}
        onClose={() => setPanel(null)}
      >
        <p>
          Its {board.columns.length} columns and {cardCount} cards are deleted with it, for everyone on the board.
        </p>
      </ConfirmDialog>
    </div>
  );
}
