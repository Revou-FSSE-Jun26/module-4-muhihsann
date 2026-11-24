# RevoTask: Guideline Violation Report

This report lists guideline violations I found while reviewing AI-generated code, before the code was committed. Each entry gives the file, the guideline it breaks, the code Kiro generated, the fix I applied, and how I verified the fix.

Rule I follow (from `.kiro/steering/project.md`): when generated code breaks a guideline, I fix the code, not the guideline. Cases where review showed the *guideline* was wrong or incomplete are logged separately in `specs/CHANGELOG.md` (for example C-09, C-10, C-11), not here.

| ID | File | Guideline | Severity | Status |
|---|---|---|---|---|
| V-01 | `backend/app/blueprints/boards/routes.py` | BE-02 | Medium | Fixed |
| V-02 | `backend/app/blueprints/boards/service.py` | DB-05 | Medium | Fixed |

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
