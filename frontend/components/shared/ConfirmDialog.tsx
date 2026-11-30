"use client";

import type { ReactNode } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";

/**
 * "Are you sure?" for destructive actions (FE-05, FE-06). Focus starts on Cancel, so pressing
 * Enter by habit doesn't delete anything.
 */
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <BaseModal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <BaseButton variant="secondary" onClick={onClose} data-autofocus>
            Cancel
          </BaseButton>
          <BaseButton variant="destructive" loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </BaseButton>
        </>
      }
    >
      <div className="text-sm text-ink-700">{children}</div>
    </BaseModal>
  );
}
