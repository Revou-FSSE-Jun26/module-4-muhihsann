/**
 * Short wording for an activity row (R23). Used by the sidebar's Recent Activities now, and by
 * the Activity page later, so both say the same thing.
 */
import type { Activity, ActivityType } from "@/types";

export const activityVerb: Record<ActivityType, string> = {
  card_created: "Created",
  card_moved: "Moved",
  card_completed: "Completed",
  comment_added: "Commented on",
  member_added: "Added",
};

/** "Moved WEB-36", "Commented on WEB-4", or "Added Bea Santos" for a membership change. */
export function activitySummary(activity: Activity): string {
  const subject = activity.card ? activity.card.code : activity.detail;
  return `${activityVerb[activity.type]} ${subject}`.trim();
}
