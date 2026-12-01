import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { MiddlewareHandler } from "hono";
import { getDb, nowIso } from "./db.ts";
import {
  createSessionToken,
  readSessionToken,
  verifyPassword,
  type SessionPayload,
} from "./crypto.ts";

export type AppEnv = { Variables: { user: SessionPayload } };

const COOKIE = "pkg_session";

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = readSessionToken(getCookie(c, COOKIE));
  if (!session) {
    return c.json({ error: "Sesi tidak ditemukan. Silakan masuk kembali." }, 401);
  }
  c.set("user", session);
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = readSessionToken(getCookie(c, COOKIE));
  if (!session) {
    return c.json({ error: "Sesi tidak ditemukan. Silakan masuk kembali." }, 401);
  }
  if (session.role !== "admin") {
    return c.json({ error: "Halaman ini hanya dapat diakses administrator." }, 403);
  }
  c.set("user", session);
  await next();
};

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!email || !password) {
    return c.json({ error: "Surel dan kata sandi wajib diisi." }, 400);
  }

  const db = getDb();
  const user = db.first<Record<string, any>>(
    "SELECT * FROM users WHERE lower(email) = ? AND active = 1",
    [email],
  );
  if (!user || !verifyPassword(password, String(user.password_hash))) {
    return c.json({ error: "Kombinasi surel dan kata sandi tidak sesuai." }, 401);
  }

  const token = createSessionToken({
    uid: Number(user.id),
    role: String(user.role),
    name: String(user.name),
  });
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [String(user.email), "login", "users", String(user.id), "{}", nowIso()],
  );

  return c.json({
    user: { id: Number(user.id), email: user.email, name: user.name, role: user.role },
  });
});

authRoutes.post("/logout", async (c) => {
  deleteCookie(c, COOKIE, { path: "/" });
  return c.json({ ok: true });
});

authRoutes.get("/me", async (c) => {
  const session = readSessionToken(getCookie(c, COOKIE));
  if (!session) return c.json({ user: null });
  const db = getDb();
  const user = db.first<Record<string, any>>("SELECT id, email, name, role FROM users WHERE id = ?", [
    session.uid,
  ]);
  if (!user) return c.json({ user: null });
  return c.json({ user });
});

export function readSession(c: any): SessionPayload | null {
  return readSessionToken(getCookie(c, COOKIE));
}
