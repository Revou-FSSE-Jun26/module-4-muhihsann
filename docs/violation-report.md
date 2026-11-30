# RevoTask: Guideline Violation Report

This report lists guideline violations I found while reviewing AI-generated code, before the code was committed. Each entry gives the file, the guideline it breaks, the code Kiro generated, the fix I applied, and how I verified the fix.

Rule I follow (from `.kiro/steering/project.md`): when generated code breaks a guideline, I fix the code, not the guideline. Cases where review showed the *guideline* was wrong or incomplete are logged separately in `specs/CHANGELOG.md` (for example C-09, C-10, C-11), not here.

| ID | File | Guideline | Severity | Status |
|---|---|---|---|---|
| V-01 | `backend/app/blueprints/boards/routes.py` | BE-02 | Medium | Fixed |
| V-02 | `backend/app/blueprints/boards/service.py` | DB-05 | Medium | Fixed |
| V-03 | `backend/app/blueprints/companies/service.py` | DB-05 | Low | Fixed |
| V-04 | `frontend/components/layout/AppToaster.tsx`, `frontend/app/layout.tsx` | FE-17 | Low | Fixed |
| V-05 | `frontend/components/dev/ComponentShowcase.tsx`, `frontend/components/auth/AuthShell.tsx` | FE-19 | Low | Fixed |
| V-06 | `frontend/components/layout/NotificationBell.tsx` | FE-05 | Low | Fixed |
| V-07 | `frontend/components/boards/BoardGrid.tsx` | FE-05 | Low | Fixed |

---

## V-01: Business rule hard-coded in a route

**File:** `backend/app/blueprints/boards/routes.py`, `create_board()`
**Guideline:** BE-02, "Routes are thin, services own the logic." A route parses input, calls one service, serializes, and returns. No business rules.

**Generated code**
```python
@boards_bp.post("/boards")
@jwt_required()
def create_board():
    data = BoardNameSchema().load(_body())
    board = board_service.create_board(current_user_id(), data["name"])
    return success(_board_out(board, "admin", 1), 201)
```

**Problem:** The route decides the creator's role (`"admin"`) and the member count (`1`). Both are business rules owned by `board_service.create_board`, which is where the admin membership row is actually inserted. If the service ever changes (for example, adding default members from a team), the route would keep reporting `member_count: 1` and the response would no longer match the database. The literal `"admin"` also bypasses the `ROLE_ADMIN` constant that every other file uses.

**Fix**
```python
# service.py
def create_board(user_id, name):
    """Create the board and make the creator its only admin. Returns (board, my_role, member_count)."""
    ...
    return board, ROLE_ADMIN, 1

# routes.py
board, role, member_count = board_service.create_board(current_user_id(), data["name"])
return success(_board_out(board, role, member_count), 201)
```
`create_board` now returns the same `(board, my_role, member_count)` shape as `list_boards`, so the route only serializes.

**Verified by:** `tests/test_boards.py::test_create_board_makes_creator_admin` checks the response (`my_role == "admin"`, `member_count == 1`) and the stored `BoardMember` row agree.

---

## V-02: Soft-delete filter hand-written instead of `active()`

**File:** `backend/app/blueprints/boards/service.py`, `list_boards()` and `delete_board()`
**Guideline:** DB-05, "Every query on a soft-deletable model filters `deleted_at.is_(None)`. Use the model's `active()` classmethod instead of hand-writing the filter."

**Generated code**
```python
# list_boards
db.session.query(Board, BoardMember.role, member_counts.c.member_count)
    .join(BoardMember, ...)
    .join(member_counts, ...)
    .filter(Board.deleted_at.is_(None))

# delete_board
(Card.query
    .filter(Card.column_id.in_(column_ids), Card.deleted_at.is_(None))
    .update({Card.deleted_at: now}, synchronize_session=False))
(BoardColumn.query
    .filter(BoardColumn.board_id == board.id, BoardColumn.deleted_at.is_(None))
    .update({BoardColumn.deleted_at: now}, synchronize_session=False))
```

**Problem:** The queries happen to be correct today, but each one restates the soft-delete rule by hand. DB-05 exists because one forgotten filter resurrects deleted rows, and hand-written filters are exactly where that happens: the next edit to `list_boards` that rewrites the `.filter(...)` line can drop the condition without anyone noticing. Starting from `active()` makes the filter impossible to lose.

**Fix**
```python
# list_boards
Board.active()
    .join(BoardMember, ...)
    .join(member_counts, ...)
    .add_columns(BoardMember.role, member_counts.c.member_count)

# delete_board
Card.active().filter(Card.column_id.in_(column_ids)).update(...)
BoardColumn.active().filter(BoardColumn.board_id == board.id).update(...)
```
The `member_counts` aggregate subquery keeps its inline `BoardMember.deleted_at.is_(None)`. It selects columns rather than a model, so `active()` cannot apply, and DB-11's own example writes the filter inline for aggregates. I added a comment saying so.

**Verified by:** `test_list_boards_returns_only_my_active_boards` (a soft-deleted board is not listed), `test_list_boards_hides_board_after_member_removed`, and `test_delete_board_soft_deletes_columns_and_cards` (board, column, and card all get `deleted_at`, then the board returns 404).

---

## V-03: A comment explained away a soft-delete rule

**File:** `backend/app/blueprints/companies/service.py`, `delete_company()`
**Guideline:** DB-05, "Every query on a soft-deletable model filters `deleted_at.is_(None)`. Use the model's `active()` classmethod." The only exception DB-05 allows is a check that mirrors a database unique constraint (CHANGELOG C-10).

**Generated code**
```python
def delete_company(company_id, user_id):
    company = _own_company(company_id, user_id)
    (Board.query
        .filter(Board.company_id == company.id)  # every linked board, deleted ones too
        .update({Board.company_id: None}, synchronize_session=False))
    company.soft_delete()
```

**Problem:** The query starts from `Board.query`, so it also touches soft-deleted boards. The comment makes it look deliberate, but nothing reads a deleted board's `company_id`, so there was no reason for it. A comment like this is worse than a plain mistake: the next AI pass treats `Board.query` plus a justifying comment as an accepted pattern and copies it into places where it matters. That is how DB-05's exception list grows without anyone deciding it should.

**Fix**
```python
    (Board.active()
        .filter(Board.company_id == company.id)
        .update({Board.company_id: None}, synchronize_session=False))
```

**Verified by:** `tests/test_companies.py::test_delete_unlinks_boards` (the linked board's `company_id` becomes `NULL` and the company disappears from `GET /api/companies`). The full suite still passes. I then searched every file in `backend/app` for `<Model>.query`. Three uses remain, all uniqueness checks that C-10 allows: the email check at registration, the email check on profile update, and the board-membership check in `add_member`. DB-05 also says to mark each exception with a comment. The profile-update check had none, so I added one there in the same fix.

---

## V-04: Hex colours in components

**Files:** `frontend/components/layout/AppToaster.tsx` and `frontend/app/layout.tsx`
**Guideline:** FE-17, "Components never contain hex values or Tailwind's raw `indigo-*` or `violet-*` classes." Colours come from the Iris tokens in `app/globals.css`.

**Generated code**
```tsx
// AppToaster.tsx
success: { iconTheme: { primary: "#4ade80", secondary: "#141416" } },
error: { iconTheme: { primary: "#fb7185", secondary: "#141416" } },

// layout.tsx
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f4f6" };
```

**Problem:** react-hot-toast takes icon colours as strings, so the generated code wrote them in as hex. `#141416` and `#f4f4f6` are copies of the `ink-900` and `surface` tokens: if either token changes, the toasts and the browser bar keep the old colour, which is the drift FE-17 exists to stop. The two icon colours had no token at all.

**Fix**
```css
/* globals.css, inside @theme static */
--color-toast-success: #4ade80;
--color-toast-error: #fb7185;
```
```tsx
// AppToaster.tsx
success: { iconTheme: { primary: "var(--color-toast-success)", secondary: "var(--color-ink-900)" } },
error: { iconTheme: { primary: "var(--color-toast-error)", secondary: "var(--color-ink-900)" } },
```
I removed `themeColor` from `layout.tsx`: it only tints the mobile browser bar, and it is not worth a second source for the surface colour. The theme block became `@theme static`, so Tailwind always outputs the variables even when no class uses them, because `var(--…)` in a JavaScript string is invisible to its class scanner.

**Verified by:** a search of `frontend/app`, `frontend/components`, and `frontend/lib` for `#[0-9a-fA-F]{3,8}` now matches nothing; `globals.css` is the only file with hex values. The production CSS contains `--color-toast-success` and `--color-ink-900`.

---

## V-05: Icon sizes outside the allowed set

**Files:** `frontend/components/dev/ComponentShowcase.tsx` (committed in `edbe13f`) and `frontend/components/auth/AuthShell.tsx` (before commit)
**Guideline:** FE-19, "Icons come only from `lucide-react`, with `strokeWidth={1.75}` and a size of 14, 16, 18, or 20."

**Generated code**
```tsx
// ComponentShowcase.tsx
<BaseBadge icon={<Flag size={11} strokeWidth={1.75} />}>Low</BaseBadge>

// AuthShell.tsx
<BaseBadge icon={<Flag size={14} strokeWidth={1.75} className="size-2.5" />}>Low</BaseBadge>
```

**Problem:** The badge text is 11 px, so the generated code shrank the icon to match. The first version used a size the rule doesn't allow. The second looked compliant (`size={14}`) but overrode it with a 10 px class, which breaks the same rule in a way a search for `size={` would not catch. Icons at odd sizes are why FE-19 exists: they render blurry at 1.75 stroke and drift from the rest of the set.

**Fix**
```tsx
<BaseBadge icon={<Flag size={14} strokeWidth={1.75} />}>Low</BaseBadge>
```
Both files now use 14, the smallest allowed size, with no class override. The badge already centres its icon, and at 14 px it still fits the badge's line height.

**Verified by:** a search of `frontend/components` and `frontend/app` for `size={` returns only 14, 16, 18, and 20, and a search for `size-` on lucide icons returns nothing. The badges look right in the showcase and auth-page screenshots.

---

## V-06: Raw buttons in a feature component

**File:** `frontend/components/layout/NotificationBell.tsx` (before commit)
**Guideline:** FE-05, "Pages and features use them for all buttons, badges, and modal shells. Do not write raw `<button className=\"...\">` in pages."

**Generated code**
```tsx
<button type="button" data-testid="notification-bell" aria-label={label}
        className="relative grid size-9 place-items-center rounded-[11px] text-ink-700 ...">
  <Bell aria-hidden="true" size={18} strokeWidth={1.75} />
</button>
...
<button type="button" onClick={() => onPick(n)}
        className="flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm hover:bg-surface">
```

**Problem:** `BaseButton` has no icon-only form, so the generated bell wrote its own button styles twice: once for the bell and once for each notification row. The top bar's menu button, the Help link, and the sidebar menus would have needed the same styles again, so hover, focus, and disabled behaviour would drift between copies, which is the reason FE-05 exists.

**Fix:** two shared components (CHANGELOG C-35):
```tsx
<IconButton label={`Notifications, ${unreadCount} unread`} data-testid="notification-bell" ...>
  <Bell aria-hidden="true" size={18} strokeWidth={1.75} />
</IconButton>
...
<MenuItem wrap onClick={() => onPick(n)} icon={<span className="... rounded-full" />}>...</MenuItem>
```
The Help link uses `iconButtonClasses()`, so it looks the same as the buttons without being a button.

**Verified by:** `__tests__/layout/NotificationBell.test.tsx` (badge count, hidden at 0, click marks read and lowers the count, Escape closes) passes against the refactored component. A search of `components/layout` for `<button` now finds only the sidebar's disclosure toggles and menu triggers, which are composite controls with no shared equivalent (design 6.8).

---

## V-07: A one-off "New board" button

**File:** `frontend/components/boards/BoardGrid.tsx` (before commit)
**Guideline:** FE-05, "Do not write raw `<button className=\"...\">` in pages."

**Generated code**
```tsx
<button type="button" onClick={openCreateBoard}
        className="flex h-full min-h-[104px] w-full items-center justify-center gap-1.5 rounded-2xl border-[1.5px]
                   border-dashed border-brand-300 bg-brand-50 text-sm font-semibold text-brand-600 ...">
  <Plus aria-hidden="true" size={18} strokeWidth={1.75} /> New board
</button>
```

**Problem:** The same rule V-06 caught, one commit later. `BaseButton` had no dashed style, so the generated code wrote one inline. The board page needs the same placeholder for Add card and Add column, so this would have become three copies. A repeat tells me the cause is the component library, not the one file: as long as a style is missing from `BaseButton`, generated code will keep writing it by hand.

**Fix:** a `dashed` variant and a `tile` size on `BaseButton` (CHANGELOG C-38):
```tsx
<BaseButton variant="dashed" size="tile" onClick={openCreateBoard}>
  <Plus aria-hidden="true" size={18} strokeWidth={1.75} /> New board
</BaseButton>
```

**Verified by:** `__tests__/boards/BoardGrid.test.tsx` finds the button by role and name and checks it opens the form; the Dashboard browser check created a board through it. A search of `components/boards` and `components/dashboard` for `<button` returns nothing.

---

## V-08: The board page was wider than a phone screen

**Files:** `frontend/components/boards/BoardHeader.tsx`, `frontend/components/boards/KanbanBoard.tsx` (before commit)

**Guideline:** FE-12, "The Kanban board scrolls horizontally inside its own container (`overflow-x-auto`)" and "The app must be usable at mobile width without cut-off or overlapping content."

**Generated code**

```tsx
// BoardHeader.tsx
<div className="flex flex-wrap items-start gap-x-4 gap-y-3">
  <div className="min-w-0 flex-1">...title, role badge, "4 columns · 3 cards · 1 member"...</div>
  <div className="flex items-center gap-2">...Members, Analytics, Board options...</div>
</div>

// KanbanBoard.tsx
<div ref={rootRef} hidden={view !== "kanban"} className="-mx-1 mt-4 flex gap-3 overflow-x-auto px-1 pb-3">
```

**Problem:** The Playwright phone check (iPhone 13, WebKit) found the page 645 px wider than the 390 px screen, so the whole page scrolled sideways, not only the board strip. There were three causes:

- Each column header has a `sr-only` count, which is `position: absolute`. The strip had no positioned ancestor, so those spans were placed relative to the page and were not clipped by the strip's `overflow-x-auto`. The last column's span sat at x = 1035 and stretched the document.
- `flex-1` gives the title block a basis of 0, so the row never wrapped. The buttons kept their width and the title was squeezed until the board key was covered by the Members button and "4 columns · 3 cards · 1 member" broke onto one word per line.
- The button row could not wrap, so with three buttons the options button stuck out 4 px past the panel.

The desktop checks missed all three, because at 1440 px everything fits.

**Fix:**

```tsx
// BoardHeader.tsx: below 16rem the title takes its own line
<div className="min-w-0 grow basis-64">...</div>
<div className="flex flex-wrap items-center gap-2">...</div>

// KanbanBoard.tsx: the strip is the containing block, so it clips everything inside it
<div ref={rootRef} hidden={view !== "kanban"} className="relative -mx-1 mt-4 flex gap-3 overflow-x-auto px-1 pb-3">
```

**Verified by:** `e2e/features.spec.ts` "on a phone the board scrolls sideways inside its strip, and the page doesn't (R5.3)" checks `document.documentElement.scrollWidth - innerWidth <= 0` with four 288 px columns. It failed before the fix and passes after it, on a local production build.
