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

/** The rest of the sentence after the actor's name, for the Activity page. */
export function activitySentence(activity: Activity): string {
  const card = activity.card;
  switch (activity.type) {
    case "card_created":
      return `created ${card ? `${card.code} ${card.title}` : activity.detail}`;
    case "card_moved":
      return `moved ${activity.detail}`; // "WEB-4 to Under Review"
    case "card_completed":
      return `completed ${card ? `${card.code} ${card.title}` : activity.detail}`;
    case "comment_added":
      return `commented on ${card ? `${card.code} ${card.title}` : activity.detail}`;
    case "member_added":
      return `added ${activity.detail} to the board`;
  }
}
