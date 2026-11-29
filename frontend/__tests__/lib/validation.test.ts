import { hasErrors, validateLogin, validateRegister } from "@/lib/validation";

describe("validateRegister (mirrors RegisterSchema)", () => {
  const ok = { name: "Ihsan", email: "ihsan@example.com", password: "12345678" };

  it("accepts a valid form", () => {
    expect(hasErrors(validateRegister(ok))).toBe(false);
  });

  it("treats a name of spaces as empty", () => {
    expect(validateRegister({ ...ok, name: "   " }).name).toBe("Enter your name.");
  });

  it("enforces the server's length limits", () => {
    expect(validateRegister({ ...ok, name: "a".repeat(101) }).name).toBe("Use 100 characters or fewer.");
    expect(validateRegister({ ...ok, password: "1234567" }).password).toBe("Use at least 8 characters.");
    expect(validateRegister({ ...ok, password: "a".repeat(129) }).password).toBe("Use 128 characters or fewer.");
  });

  it.each(["plainaddress", "a@b", "a b@c.com", "@example.com"])("rejects the email %p", (email) => {
    expect(validateRegister({ ...ok, email }).email).toBe("Enter a valid email address.");
  });

  it("accepts an email with spaces around it, since the server trims it", () => {
    expect(validateRegister({ ...ok, email: " ihsan@example.com " }).email).toBeUndefined();
  });
});

describe("validateLogin", () => {
  it("needs an email and any password", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "Enter your email.",
      password: "Enter your password.",
    });
    expect(hasErrors(validateLogin({ email: "ihsan@example.com", password: "x" }))).toBe(false);
  });
});
