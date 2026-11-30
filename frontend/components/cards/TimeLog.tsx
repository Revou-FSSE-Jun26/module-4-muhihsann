"use client";

/**
 * Log time on a card (task 61, R21.1, R21.3, R21.4). Every member can log. Shows your minutes
 * this week, the card's total, and the latest entries.
 */
import { useEffect, useState, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { formatMinutes, formatShortDate } from "@/lib/format";
import { showSuccess } from "@/lib/toast";
import { hasErrors, validateTime, type FieldErrors } from "@/lib/validation";
import type { TimeEntry, TimeList } from "@/types";

export default function TimeLog({ cardId, onLogged }: { cardId: string; onLogged: () => void }) {
  const { handleError } = useErrorHandler();
  const [data, setData] = useState<TimeList | null>(null);
  const [minutes, setMinutes] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"minutes" | "note">>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient<TimeList>(`/api/cards/${cardId}/time`)
      .then((list) => active && setData(list))
      .catch((err) => active && handleError(err));
    return () => {
      active = false;
    };
  }, [cardId, handleError]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateTime({ minutes, note });
    setErrors(found);
    if (hasErrors(found)) return;
    setSaving(true);
    try {
      const entry = await apiClient<TimeEntry>(`/api/cards/${cardId}/time`, {
        method: "POST",
        body: { minutes: Number(minutes), note: note.trim() || null },
      });
      setData((d) =>
        d && {
          items: [entry, ...d.items],
          total_minutes: d.total_minutes + entry.minutes,
          my_week_minutes: d.my_week_minutes + entry.minutes,
        },
      );
      setMinutes("");
      setNote("");
      showSuccess(`Logged ${formatMinutes(entry.minutes)}`);
      onLogged();
    } catch (err) {
      const message = handleError(err, { toast: false });
      setErrors({ minutes: fieldError(err, "minutes") ?? message, note: fieldError(err, "note") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="time-heading" className="rounded-2xl border border-line p-3.5">
      <h3 id="time-heading" className="text-sm font-bold">
        Time
      </h3>
      <p className="mt-1 text-xs text-ink-500">
        {data ? (
          <>
            You this week: <b className="text-ink-900">{formatMinutes(data.my_week_minutes)}</b> · Card total:{" "}
            <b className="text-ink-900">{formatMinutes(data.total_minutes)}</b>
          </>
        ) : (
          "Loading…"
        )}
      </p>
      <form noValidate onSubmit={submit} className="mt-3 grid grid-cols-[96px_minmax(0,1fr)] gap-2">
        <TextField
          label="Minutes"
          inputMode="numeric"
          placeholder="45"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          error={errors.minutes}
        />
        <TextField label="Note" placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} error={errors.note} />
        <BaseButton type="submit" size="sm" variant="secondary" loading={saving} className="col-span-2">
          Log time
        </BaseButton>
      </form>
      {data && data.items.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 text-xs text-ink-500">
          {data.items.slice(0, 3).map((t) => (
            <li key={t.id} className="flex gap-2">
              <span className="font-semibold text-ink-900 tabular-nums">{formatMinutes(t.minutes)}</span>
              <span className="min-w-0 flex-1 truncate">
                {t.author.name.split(/\s+/)[0]}
                {t.note ? ` · ${t.note}` : ""}
              </span>
              <span>{formatShortDate(t.logged_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
