"use client";

/**
 * Comments on a card (task 24.2, R9.1, R9.4–R9.9). Loads oldest first when the modal opens,
 * posts new ones, and lets authors edit or delete their own. Tells the board when the count
 * changes, so the card's comment badge stays right.
 */
import { useEffect, useState, type FormEvent } from "react";
import CommentItem from "@/components/comments/CommentItem";
import BaseButton from "@/components/shared/BaseButton";
import TextAreaField from "@/components/shared/TextAreaField";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { showSuccess } from "@/lib/toast";
import { validateComment } from "@/lib/validation";
import type { Comment } from "@/types";

export default function CommentList({ cardId, onCountChange }: { cardId: string; onCountChange: (delta: number) => void }) {
  const { user } = useAuth();
  const { handleError } = useErrorHandler();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient<Comment[]>(`/api/cards/${cardId}/comments`)
      .then((list) => active && setComments(list))
      .catch((err) => {
        if (!active) return;
        setComments([]);
        handleError(err);
      });
    return () => {
      active = false;
    };
  }, [cardId, handleError]);

  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateComment(draft);
    setError(found);
    if (found) return;
    setPosting(true);
    try {
      const comment = await apiClient<Comment>(`/api/cards/${cardId}/comments`, {
        method: "POST",
        body: { content: draft.trim() },
      });
      setComments((list) => [...(list ?? []), comment]);
      setDraft("");
      onCountChange(1);
    } catch (err) {
      setError(handleError(err, { toast: false }));
    } finally {
      setPosting(false);
    }
  }

  async function save(comment: Comment, content: string): Promise<boolean> {
    try {
      const saved = await apiClient<Comment>(`/api/comments/${comment.id}`, { method: "PATCH", body: { content } });
      setComments((list) => (list ?? []).map((c) => (c.id === saved.id ? saved : c)));
      return true;
    } catch (err) {
      handleError(err);
      return false;
    }
  }

  async function remove(comment: Comment) {
    try {
      await apiClient(`/api/comments/${comment.id}`, { method: "DELETE" });
      setComments((list) => (list ?? []).filter((c) => c.id !== comment.id));
      onCountChange(-1);
      showSuccess("Comment deleted");
    } catch (err) {
      handleError(err);
    }
  }

  return (
    <section aria-labelledby="comments-heading">
      <h3 id="comments-heading" className="text-sm font-bold">
        Comments{comments ? ` (${comments.length})` : ""}
      </h3>
      {comments === null ? (
        <p className="mt-3 text-sm text-ink-500">Loading comments…</p>
      ) : comments.length === 0 ? (
        <p className="mt-3 text-sm text-ink-500">No comments yet.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-4">
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              mine={c.author.id === user?.id}
              onSave={(content) => save(c, content)}
              onDelete={() => void remove(c)}
            />
          ))}
        </ul>
      )}

      <form noValidate onSubmit={post} className="mt-4">
        <TextAreaField
          label="Add a comment"
          hideLabel
          rows={2}
          placeholder="Write a comment…"
          data-testid="comment-input"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(undefined);
          }}
          error={error}
        />
        <BaseButton type="submit" size="sm" loading={posting} className="mt-2">
          Post comment
        </BaseButton>
      </form>
    </section>
  );
}
