import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    try {
      const res = await api("/api/auth/me");
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
  }, []);

  async function login(credentials) {
    const res = await api("/api/auth/login", { method: "POST", body: credentials });
    setUser(res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await api("/api/auth/register", { method: "POST", body: payload });
    setUser(res.user);
    return res.user;
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }

  async function acceptAgreement() {
    const res = await api("/api/auth/accept-agreement", { method: "POST" });
    setUser(res.user);
    return res.user;
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, acceptAgreement, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
