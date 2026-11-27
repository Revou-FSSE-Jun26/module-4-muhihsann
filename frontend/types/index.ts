/**
 * API types (FE-01). Each one matches a response the Flask API actually returns; field names
 * stay in snake_case so the JSON maps one to one. Contract: specs/design.md section 5.
 * Dates are ISO strings. `due_date` is a plain date ("2026-12-08").
 */

export type Role = "admin" | "member"; // "member" is shown as "User" (R19.1)
export type Priority = "low" | "medium" | "high" | "urgent";
export type ColumnColor = "gray" | "pink" | "green" | "peach" | "blue" | "violet";
export type NotificationType = "card_assigned" | "card_commented" | "board_member_added";
export type ActivityType = "card_created" | "card_moved" | "card_completed" | "comment_added" | "member_added";

/** Small {id, name} reference used for assignees and authors. */
export interface UserRef {
  id: string;
  name: string;
}

export interface User extends UserRef {
  email: string;
  created_at: string;
}

export interface LoginResult {
  token: string;
  expires_in: number; // seconds, 86400
  user: User;
}

export interface Board {
  id: string;
  name: string;
  key: string; // card-code prefix, e.g. "WEB"
  company_id: string | null;
  owner_id: string;
  my_role: Role;
  member_count?: number; // present in GET /api/boards
  created_at: string;
  updated_at: string;
}

export interface Card {
  id: string;
  column_id: string;
  number: number;
  code: string; // e.g. "WEB-145"
  title: string;
  description: string | null;
  priority: Priority;
  due_date: string | null;
  comment_count: number;
  assignee: UserRef | null;
  created_by: string;
  completed_at: string | null;
  order: number; // FLOAT order (DB-03)
  created_at: string;
  updated_at: string;
}

export interface Column {
  id: string;
  board_id: string;
  name: string;
  color: ColumnColor;
  order: number;
  created_at: string;
  updated_at: string;
}

export interface ColumnWithCards extends Column {
  cards: Card[];
}

export interface BoardDetail extends Omit<Board, "member_count"> {
  columns: ColumnWithCards[];
}

/** PATCH /api/cards/<id>/position */
export interface MoveResult {
  card: Card;
  rebalanced: Array<{ id: string; order: number }>;
}

/** GET /api/cards?assignee=me */
export interface MyTask extends Card {
  board_id: string;
  board_name: string;
  column_name: string;
}

/** GET /api/calendar */
export interface CalendarCard extends MyTask {
  column_color: ColumnColor;
}

export interface Comment {
  id: string;
  card_id: string;
  content: string;
  author: UserRef;
  created_at: string;
  updated_at: string;
}

export interface Member {
  user_id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  board_id: string | null;
  card_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
}

export interface NotificationPage extends Page<Notification> {
  unread_count: number; // across all pages (BE-11)
}

export interface Analytics {
  cards_per_column: Array<{ column_id: string; column_name: string; card_count: number }>;
  completed_this_week: number;
  week_start: string;
  member_activity: Array<{
    user_id: string;
    name: string;
    cards_created: number;
    cards_assigned: number;
    comments: number;
  }>;
}

export interface Activity {
  id: string;
  type: ActivityType;
  detail: string;
  board: { id: string; name: string };
  card: { id: string; code: string; title: string } | null;
  actor: UserRef;
  created_at: string;
}

export interface TimeEntry {
  id: string;
  card_id: string;
  minutes: number;
  note: string | null;
  author: UserRef;
  logged_at: string;
}

export interface TimeList {
  items: TimeEntry[];
  total_minutes: number;
  my_week_minutes: number;
}

export interface Stats {
  active_users: number;
  active_projects: number;
  total_tasks: number;
  pending_tasks: number;
  time_tracked_week_minutes: number;
}

export interface Note {
  id: string;
  board_id: string;
  title: string;
  content: string;
  author: UserRef;
  created_at: string;
  updated_at: string;
}

export interface Company {
  id: string;
  name: string;
  created_at: string;
  boards: Array<{ id: string; name: string }>;
}

export interface SearchResult {
  boards: Array<{ id: string; name: string; key: string }>;
  cards: Array<{ id: string; code: string; title: string; board_id: string; board_name: string; column_name: string }>;
}

/** DELETE routes */
export interface Deleted {
  id: string;
  deleted: true;
}
