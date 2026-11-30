import type { BoardDetail, Card, ColumnWithCards, Member } from "@/types";

export function card(id: string, columnId: string, order: number, extra: Partial<Card> = {}): Card {
  return {
    id,
    column_id: columnId,
    number: 1,
    code: `WEB-${id}`,
    title: `Card ${id}`,
    description: null,
    priority: "medium",
    due_date: null,
    comment_count: 0,
    assignee: null,
    created_by: "u1",
    completed_at: null,
    order,
    created_at: "2026-11-20T10:00:00Z",
    updated_at: "2026-11-20T10:00:00Z",
    ...extra,
  };
}

export function column(id: string, name: string, order: number, cards: Card[] = []): ColumnWithCards {
  return { id, board_id: "b1", name, color: "gray", order, created_at: "", updated_at: "", cards };
}

export function boardWith(columns: ColumnWithCards[], role: "admin" | "member" = "admin"): BoardDetail {
  return {
    id: "b1",
    name: "Website Redesign",
    key: "WEB",
    company_id: null,
    owner_id: "u1",
    my_role: role,
    created_at: "",
    updated_at: "",
    columns,
  };
}

export const members: Member[] = [
  { user_id: "u1", name: "Muhamad Ihsan", email: "ihsan@revotask.dev", role: "admin" },
  { user_id: "u2", name: "Bea Santos", email: "bea@revotask.dev", role: "member" },
];
