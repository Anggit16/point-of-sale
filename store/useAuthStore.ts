"use client";

import { create } from "zustand";
import { apiFetch, getToken, setToken } from "@/lib/api";
import { emitDomainChange } from "@/lib/sync";

export type Role = "admin" | "cashier";

export interface User {
  id: string;
  name: string;
  username: string;
  password: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthState {
  user: User | null;
  users: User[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  /** Refresh the admin user list from the API. */
  fetchUsers: () => Promise<void>;
  login: (username: string, password: string) => Promise<AuthResult>;
  register: (name: string, username: string, password: string, role: Role) => Promise<AuthResult>;
  logout: () => Promise<void>;
  addUser: (name: string, username: string, password: string, role: Role) => Promise<AuthResult>;
  updateUser: (id: string, changes: { name?: string; password?: string; role?: Role; active?: boolean }) => Promise<AuthResult>;
  removeUser: (id: string) => Promise<AuthResult>;
  resetDemo: () => void;
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  users: [],
  hydrated: false,

  hydrate: async () => {
    if (!getToken()) {
      set({ hydrated: true });
      return;
    }
    try {
      const data = await apiFetch<{ user: User }>("/me");
      set({ user: data.user, hydrated: true });
    } catch {
      setToken(null);
      set({ user: null, hydrated: true });
    }
  },

  fetchUsers: async () => {
    try {
      const data = await apiFetch<{ users: User[] }>("/users");
      set({ users: data.users });
    } catch {
      // API unavailable — keep current list
    }
  },

  login: async (username, password) => {
    try {
      const data = await apiFetch<{ user: User; token: string }>("/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setToken(data.token);
      set({ user: data.user });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Login failed" };
    }
  },

  register: async (name, username, password, role) => {
    try {
      const data = await apiFetch<{ user: User; token: string }>("/register", {
        method: "POST",
        body: JSON.stringify({ name, username, password, role }),
      });
      setToken(data.token);
      set({ user: data.user });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Registration failed" };
    }
  },

  logout: async () => {
    try {
      await apiFetch("/logout", { method: "POST" });
    } catch {
      // best effort — token may already be invalid
    }
    setToken(null);
    set({ user: null });
  },

  addUser: async (name, username, password, role) => {
    try {
      await apiFetch<{ user: User }>("/users", {
        method: "POST",
        body: JSON.stringify({ name, username, password, role }),
      });
      await get().fetchUsers();
      emitDomainChange("users");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  updateUser: async (id, changes) => {
    try {
      await apiFetch<{ user: User }>(`/users/${id}`, {
        method: "PUT",
        body: JSON.stringify(changes),
      });
      await get().fetchUsers();
      // The edited account may be the signed-in user (name/role/password).
      if (get().user?.id === id && changes.name) {
        set({ user: { ...get().user!, name: changes.name } });
      }
      emitDomainChange("users");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  removeUser: async (id) => {
    try {
      await apiFetch(`/users/${id}`, { method: "DELETE" });
      await get().fetchUsers();
      emitDomainChange("users");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  resetDemo: () => {
    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith("vendly-"))
        .forEach((key) => localStorage.removeItem(key));
    } catch {
      // storage unavailable
    }
    window.location.reload();
  },
}));
