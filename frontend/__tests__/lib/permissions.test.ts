import { can, roleLabel, type Action } from "@/lib/permissions";

const ALL: Action[] = [
  "board.read",
  "board.manage",
  "members.manage",
  "analytics.view",
  "column.manage",
  "card.create",
  "card.move",
  "card.edit",
  "card.delete",
  "comment.create",
  "time.log",
  "note.create",
  "note.manageOthers",
];

const USER_CAN: Action[] = ["board.read", "card.create", "card.move", "comment.create", "time.log", "note.create"];

describe("can() matches the role matrix in design 5.11", () => {
  it.each(ALL)("Admin can %s", (action) => {
    expect(can("admin", action)).toBe(true);
  });

  it.each(ALL)("User and %s", (action) => {
    expect(can("member", action)).toBe(USER_CAN.includes(action));
  });

  it("a User can't delete cards (R19)", () => {
    expect(can("member", "card.delete")).toBe(false);
  });

  it("someone who isn't a member can do nothing", () => {
    for (const action of ALL) {
      expect(can(null, action)).toBe(false);
      expect(can(undefined, action)).toBe(false);
    }
  });

  it("shows member as User", () => {
    expect(roleLabel.member).toBe("User");
    expect(roleLabel.admin).toBe("Admin");
  });
});
