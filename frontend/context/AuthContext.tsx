"use client";

/**
 * Signed-in state for Client Components (FE-08, design 6.2). The root layout reads the session
 * cookies on the server and passes them in, so the first render on the server and in the
 * browser is the same: no flash of a signed-out header, and no hydration mismatch.
 */
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { clearSession, writeSession, writeUserCookie } from "@/lib/auth";
import type { LoginResult, User } from "@/types";

interface AuthValue {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  /** Store the session from POST /api/auth/login. The caller decides where to go next. */
  login: (result: LoginResult) => void;
  /** Clear the session and go to /login. */
  logout: () => void;
  /** Replace the stored user after PATCH /api/users/me. */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({
  initialToken,
  initialUser,
  children,
}: {
  initialToken: string | null;
  initialUser: User | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [session, setSession] = useState({ token: initialToken, user: initialUser });

  const login = useCallback((result: LoginResult) => {
    writeSession(result.token, result.user, result.expires_in);
    setSession({ token: result.token, user: result.user });
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession({ token: null, user: null });
    router.replace("/login");
    router.refresh(); // drop server-rendered pages cached for the old session
  }, [router]);

  const updateUser = useCallback((user: User) => {
    setSession((current) => {
      if (current.token) writeUserCookie(user, current.token);
      return { ...current, user };
    });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      token: session.token,
      user: session.user,
      isAuthenticated: session.token !== null,
      login,
      logout,
      updateUser,
    }),
    [session, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
