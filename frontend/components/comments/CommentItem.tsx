"use client";

/**
 * One comment (task 24.2, R9.5, R9.6, R9.9). Edit and Delete show only on your own comments;
 * Edit swaps the text for a textarea with Save and Cancel.
 */
import { useState } from "react";
import Avatar from "@/components/shared/Avatar";
import BaseButton from "@/components/shared/BaseButton";
import TextAreaField from "@/components/shared/TextAreaField";
import { formatShortDate } from "@/lib/format";
import { validateComment } from "@/lib/validation";
import type { Comment } from "@/types";

export default function CommentItem({
  comment,
  mine,
  onSave,
  onDelete,
}: {
  comment: Comment;
  mine: boolean;
  onSave: (content: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.content);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  // The API stamps created_at and updated_at separately, microseconds apart, so "edited" means
  // changed more than a second after it was posted.
  const edited = new Date(comment.updated_at).getTime() - new Date(comment.created_at).getTime() > 1000;

  async function save() {
    const found = validateComment(draft);
    setError(found);
    if (found) return;
    setSaving(true);
    const ok = await onSave(draft.trim());
    setSaving(false);
    if (ok) setEditing(false);
  }

  return (
    <li className="flex gap-2.5">
      <Avatar id={comment.author.id} name={comment.author.name} size="md" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink-500">
          <span className="font-semibold text-ink-900">{comment.author.name}</span> · {formatShortDate(comment.created_at)}
          {edited && " · edited"}
        </p>
        {editing ? (
          <div className="mt-1.5">
            <TextAreaField
              label="Edit comment"
              hideLabel
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              error={error}
              autoFocus
            />
            <div className="mt-2 flex gap-2">
              <BaseButton size="sm" loading={saving} onClick={() => void save()}>
                Save
              </BaseButton>
              <BaseButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditing(false);
                  setDraft(comment.content);
                  setError(undefined);
                }}
              >
                Cancel
              </BaseButton>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-sm whitespace-pre-wrap text-ink-900">{comment.content}</p>
        )}
        {mine && !editing && (
          <div className="mt-1 flex gap-1">
            <BaseButton size="sm" variant="secondary" onClick={() => setEditing(true)} aria-label="Edit your comment">
              Edit
            </BaseButton>
            <BaseButton size="sm" variant="secondary" onClick={onDelete} aria-label="Delete your comment">
              Delete
            </BaseButton>
          </div>
        )}
      </div>
    </li>
  );
}
