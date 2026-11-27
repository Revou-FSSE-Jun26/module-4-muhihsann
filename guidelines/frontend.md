# RevoTask Frontend Guidelines

Scope: Next.js App Router, React components, hooks, API client, styling, accessibility, and UI tests.
Out of scope: API behaviour (see `backend.md`) and data model (see `database.md`). The frontend consumes the contracts defined there and does not redefine them.

Every guideline has three parts: **Rule**, **Rationale**, **Example**.
IDs (FE-01, ...) are used by the violation report.

---

## FE-01: TypeScript strict mode, no `any`

**Rule:** `tsconfig.json` has `"strict": true`. Do not use `any`. Use `unknown` plus narrowing. Shared API types live in `types/` (`Board`, `Column`, `Card`, `Comment`, `Notification`, `User`).

**Rationale:** The Flask envelope is a known shape. Typed responses catch contract drift at build time.

**Example:**
```ts
export interface Card {
  id: string;
  title: string;
  description: string | null;
  column_id: string;
  order: number;
  assignee_id: string | null;
}
```

---

## FE-02: Server Components by default, Client Components only when needed

**Rule:** Pages are Server Components. Add `"use client"` only for components using state, effects, event handlers, browser APIs, or context. Required Server Components: Dashboard `/` and Board Detail `/boards/[id]`. Required Client Components: `CardDetailModal`, forms, `NotificationBell`, and the drag-and-drop board wrapper.

**Rationale:** Server rendering keeps the token-protected data fetch off the client and shrinks the bundle.

**Example:**
```tsx
// app/page.tsx (Server Component)
export default async function Dashboard() {
  const boards = await apiClient<Board[]>("/api/boards", { token: await getServerToken() });
  return <BoardGrid boards={boards} />;
}
```

---

## FE-03: One typed API client, no raw `fetch` in components

**Rule:** All HTTP goes through `lib/apiClient.ts`. It reads `NEXT_PUBLIC_API_BASE_URL` in the browser and `API_BASE_URL` on the server. It adds `Authorization: Bearer <token>` when a token exists and unwraps `{ data }`. On non-2xx it throws `ApiError` from `lib/errors.ts`, built from the backend `{ error }` field. Components never call `fetch` directly.

**Rationale:** One place handles base URL, auth, envelope, and errors, so behaviour is identical everywhere.

**Example:**
```ts
export class ApiError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

const card = await apiClient<Card>(`/api/cards/${id}`, { method: "PATCH", body: { title } });
```

---

## FE-04: Errors surface through `useErrorHandler` and `lib/toast.ts`

**Rule:** Catch `ApiError` in event handlers and pass it to `useErrorHandler`, which maps status codes to messages (401 session expired, 403 no permission, 404 not found, 409 conflict, 5xx generic). Toasts are only created through `lib/toast.ts` (`toast.success`, `toast.error`, `toast.loading` wrappers over react-hot-toast). Do not import `react-hot-toast` directly in components.

**Rationale:** Consistent wording, and one place to change toast styling.

**Example:**
```ts
const { handleError } = useErrorHandler();
try { await apiClient("/api/boards", { method: "POST", body: { name } }); showSuccess("Board created"); }
catch (e) { handleError(e); }
```

---

## FE-05: Reuse shared components, no one-off buttons, badges, or modals

**Rule:** `components/shared/` provides `BaseButton` (variants `primary`, `secondary`, `destructive`), `BaseBadge` (color variants), and `BaseModal`. Pages and features use them for all buttons, badges, and modal shells. Do not write raw `<button className="...">` in pages.

**Rationale:** Consistent look, one place for focus and disabled styles, and I want every page, including My Tasks and Profile, to look and behave the same.

**Example:**
```tsx
<BaseButton variant="destructive" onClick={onDelete} disabled={loading}>Delete board</BaseButton>
```

---

## FE-06: Every modal and form is wrapped in `BaseModal`

**Rule:** Create-board, add-column, add-card, add-member, note, and company forms, the search palette, and `CardDetailModal` render inside `BaseModal`. `BaseModal` handles overlay, Escape to close, focus trap, `role="dialog"`, `aria-modal="true"`, and a labelled title. `CardDetailModal` composes `CommentList` inside `BaseModal`.

**Rationale:** Accessibility behaviour is written once and cannot be forgotten in a new form.

**Example:**
```tsx
<BaseModal open={open} onClose={onClose} title={card.title}>
  <CommentList cardId={card.id} />
  <CommentForm cardId={card.id} />
</BaseModal>
```

---

## FE-07: Controlled inputs with client-side validation

**Rule:** Form inputs are controlled (`value` + `onChange`). Validate before submit and show field-level messages linked with `aria-describedby`. Register: name required, email format, password at least 8 characters. Disable the submit button while submitting. Profile is pre-populated from `AuthContext`.

**Rationale:** Fast feedback, fewer 400s from the API, and screen readers announce errors.

**Example:**
```tsx
<input id="email" value={email} onChange={(e) => setEmail(e.target.value)}
       aria-invalid={!!errors.email} aria-describedby="email-error" />
{errors.email && <p id="email-error" role="alert">{errors.email}</p>}
```

---

## FE-08: Auth state lives in `AuthContext`, protected routes redirect

**Rule:** `AuthContext` stores the JWT and current user, persists the token (so reload keeps the session and Server Components can read it from a cookie), and exposes `login`, `logout`. Unauthenticated users on protected pages (`/`, `/boards/*`, `/my-tasks`, `/profile`, `/activity`, `/calendar`, `/notes`, `/companies`, `/help`, `/settings`) are redirected to `/login`. Logout clears the token and redirects to `/login`. A 401 from the API triggers logout.

**Rationale:** A signed-out user must never see another user's data, and I want the redirect behaviour to be the same on every protected page so it can be tested once and trusted.

**Example:**
```tsx
const { token, logout } = useAuth();
useEffect(() => { if (!token) router.replace("/login"); }, [token, router]);
```

---

## FE-09: Drag and drop is isolated in `useDragAndDrop` with optimistic update and rollback

**Rule:** All drag logic lives in `hooks/useDragAndDrop.ts` using the native HTML5 API (`draggable`, `onDragStart`, `onDragOver`, `onDrop`). No drag libraries. On drop: save a snapshot, update local state immediately, compute `order` as the midpoint of the neighbours (the rule is defined in `database.md` DB-03), call `PATCH /api/cards/<id>/position`, and restore the snapshot if the call throws.

**Rationale:** Immediate feedback with guaranteed consistency. A failed move must not leave the UI out of sync with the server.

**Example:**
```ts
const snapshot = columns;
setColumns(moveCardLocally(columns, cardId, targetColumnId, newOrder));
try {
  await apiClient(`/api/cards/${cardId}/position`, { method: "PATCH", body: { column_id: targetColumnId, order: newOrder } });
} catch (e) {
  setColumns(snapshot);
  handleError(e);
}
```

---

## FE-10: Polling hooks clean up after themselves

**Rule:** `hooks/useNotifications.ts` polls `GET /api/notifications` every 30 000 ms with `setInterval` and clears it in the effect cleanup. It also fetches once on mount. `NotificationBell` shows the unread count and hides the badge at 0. Do not poll while the token is absent.

**Rationale:** Leaked intervals cause duplicate requests and state updates on unmounted components.

**Example:**
```ts
useEffect(() => {
  if (!token) return;
  load();
  const id = setInterval(load, 30_000);
  return () => clearInterval(id);
}, [token, load]);
```

---

## FE-11: Debounce search by 300 ms

**Rule:** The card search input updates its own state immediately, and the value used for filtering or requests is debounced by 300 ms through a `useDebounce` hook.

**Rationale:** Avoids a request or heavy re-render per keystroke while keeping typing responsive.

**Example:**
```ts
const [query, setQuery] = useState("");
const debounced = useDebounce(query, 300);
```

---

## FE-12: Tailwind utilities, mobile-first, no inline styles

**Rule:** Style with Tailwind classes only. Write the base for mobile and add `sm:`/`md:`/`lg:` for larger screens. The Kanban board scrolls horizontally inside its own container (`overflow-x-auto`), and columns have a fixed width (`w-72 shrink-0`). Do not use inline `style` except for computed values.

**Rationale:** The app must be usable at mobile width without cut-off or overlapping content.

**Example:**
```tsx
<div className="flex gap-4 overflow-x-auto p-4">
  <section className="w-72 shrink-0 rounded-lg bg-slate-100 p-3">...</section>
</div>
```

---

## FE-13: Accessibility baseline

**Rule:** Interactive elements are real `<button>` or `<a>`. Icon-only controls have `aria-label` (for example the notification bell). Visible focus styles are never removed. Color is never the only status signal, so badges include text. Draggable cards also expose a keyboard path (a "Move to..." menu in `CardDetailModal`).

**Rationale:** Drag-only interaction excludes keyboard users, and the checks are cheap when built into shared components.

**Example:**
```tsx
<button aria-label={`Notifications, ${unread} unread`}>...</button>
```

---

## FE-14: Stable `data-testid` hooks for E2E

**Rule:** Elements Playwright must reach carry `data-testid` in kebab-case: `board-card`, `column-<id>`, `card-<id>`, `comment-input`, `notification-badge`, `search-input`. Tests use these or role/label locators and never use fixed sleeps or `waitForTimeout`. They wait with web-first assertions such as `await expect(locator).toBeVisible()`.

**Rationale:** CSS classes change often, and fixed sleeps cause flaky tests. I do not allow `waitForTimeout` anywhere in this project, because it hides timing bugs instead of fixing them.

**Example:**
```tsx
<article data-testid={`card-${card.id}`} draggable>...</article>
```
```ts
await expect(page.getByTestId("notification-badge")).toHaveText("1");
```

---

## FE-15: Component and file naming

**Rule:** Components are `PascalCase.tsx`, hooks are `useCamelCase.ts`, utilities in `lib/` are `camelCase.ts`. One exported component per file. Feature components live in `components/<feature>/`, shared ones in `components/shared/`. Routes live in `app/`. Environment variables are read only in `lib/` and never in components. `NEXT_PUBLIC_*` variables must contain no secrets.

**Rationale:** Predictable locations mean I can go from any task in `tasks.md` straight to the file that implements it.

**Example:**
```
components/shared/BaseButton.tsx
components/cards/CardDetailModal.tsx
hooks/useDragAndDrop.ts
lib/apiClient.ts
```

---

## FE-16: React Testing Library for component behaviour

**Rule:** Component tests (`npm test`) query by role or label, not by class or implementation. They cover `BaseButton` variants, `BaseModal` open/close and Escape, login/register validation messages, and `NotificationBell` unread count. Mock `lib/apiClient`, never `fetch`.

**Rationale:** Role-based queries double as accessibility checks, and mocking at the client boundary matches FE-03.

**Example:**
```tsx
render(<NotificationBell />);
expect(await screen.findByRole("button", { name: /3 unread/i })).toBeInTheDocument();
```

---

## FE-17: Brand colour comes from the Iris tokens only

**Rule:** The brand colour is the `brand` scale defined with `@theme` in `app/globals.css` (Iris: `50 #eef2ff`, `100 #e0e7ff`, `200 #c7d2fe`, `300 #a5b4fc`, `400 #818cf8`, `500 #6366f1`, `600 #4f46e5`, `700 #4338ca`) and the `bg-brand-gradient` utility (`#6366f1` to `#4338ca`, an `@utility` in the same file). Tailwind 4 has no JavaScript config file. Column colours come from `columnTone` and priority colours from `priorityTone`, both in `lib/theme.ts`. Components never contain hex values or Tailwind's raw `indigo-*` or `violet-*` classes.

**Rationale:** I chose Iris after comparing five palettes on the real layout. With every brand colour behind one name, changing the theme is one edit. Status colours stay the same whatever the brand colour, so pink always means Pending and green always means Completed.

**Example:**
```ts
// lib/theme.ts
export const columnTone = {
  gray: "bg-zinc-100 text-zinc-800", pink: "bg-red-100 text-red-700", green: "bg-green-100 text-green-800",
  peach: "bg-orange-100 text-orange-700", blue: "bg-sky-100 text-sky-800", violet: "bg-brand-100 text-brand-700",
} as const;
```
```tsx
<span className={cn("rounded-lg px-2.5 py-1 text-sm", columnTone[column.color])}>{column.name}</span>
```

---

## FE-18: Motion uses transform and opacity, and respects reduced motion

**Rule:** Animate only `transform` and `opacity`. Hover, menu, and toast transitions take 150–250 ms. Card moves take 220–600 ms and use FLIP with `Element.animate()` inside `useDragAndDrop`: the dragged card tilts at most 5°, the other cards slide, and a failed move flies back and shakes. Do not add an animation library. Every animation checks `usePrefersReducedMotion()` and is skipped when it returns `true`.

**Rationale:** The browser runs transform and opacity changes on the compositor, so dragging stays smooth on a mid-range phone. One hook for reduced motion keeps the accessibility promise (NFR-6) in one place. Native animation matches the native drag API in FE-09 and keeps the bundle small.

**Example:**
```ts
const reduced = usePrefersReducedMotion();
function slide(el: HTMLElement, from: DOMRect) {
  if (reduced) return;
  const to = el.getBoundingClientRect();
  el.animate(
    [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }],
    { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" },
  );
}
```

---

## FE-19: One icon set

**Rule:** Icons come only from `lucide-react`, with `strokeWidth={1.75}` and a size of 14, 16, 18, or 20. Stat-card and section icons sit in the shared `IconTile` component (a dark tile with a brand-coloured ring). Controls never use emoji or image icons.

**Rationale:** One line-icon set at one stroke width gives the clean look I picked in the mock. `IconTile` keeps the screenshot-1 tile style in one component instead of being rebuilt on every page.

**Example:**
```tsx
<IconTile><Timer size={18} strokeWidth={1.75} aria-hidden /></IconTile>
```

---

## FE-20: The UI follows the role, the API enforces it

**Rule:** Board data includes `my_role`. Before showing an Admin-only control (column menu, add-column button, card delete, editable card fields), components ask `can(role, action)` from `lib/permissions.ts`. Hiding a control is not a security check: the API enforces every rule (BE-09), and a 403 is handled like any other `ApiError` (FE-04).

**Rationale:** A User should never see a button that can only fail. One helper keeps the UI in step with the BE-09 matrix, so a rule change is one edit on each side.

**Example:**
```tsx
const { myRole } = useBoard();
{can(myRole, "card.delete") && (
  <BaseButton variant="destructive" onClick={onDelete}>Delete card</BaseButton>
)}
```
