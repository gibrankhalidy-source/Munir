import { Hono } from "hono";
import { getDb, nowIso, parseJson, setSetting } from "../db.ts";
import { requireAdmin, type AppEnv } from "../auth.ts";

export const settingsRoutes = new Hono<AppEnv>();

const ALLOWED_KEYS = [
  "research",
  "methodology",
  "dimensions",
  "team",
  "groups",
  "experiment",
  "classification",
  "questionnaire_intro",
];

settingsRoutes.use("*", requireAdmin);

settingsRoutes.get("/", (c) => {
  const db = getDb();
  const out: Record<string, unknown> = {};
  ALLOWED_KEYS.forEach((key) => {
    const row = db.first<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
    out[key] = parseJson(row?.value ?? "null", null);
  });
  return c.json({ settings: out });
});

settingsRoutes.put("/:key", async (c) => {
  const key = c.req.param("key");
  if (!ALLOWED_KEYS.includes(key)) {
    return c.json({ error: "Pengaturan tidak dikenali." }, 400);
  }
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return c.json({ error: "Data pengaturan tidak valid." }, 400);
  }

  const current = db.first<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  const existing = parseJson<Record<string, any>>(current?.value ?? "{}", {});
  const next =
    Array.isArray(body) || typeof existing !== "object" || existing === null
      ? body
      : { ...existing, ...body };

  setSetting(db, key, next);
  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      c.get("user").name,
      "settings.update",
      "settings",
      key,
      JSON.stringify({ keys: Object.keys(body as object) }),
      nowIso(),
    ],
  );
  return c.json({ ok: true, key, value: next });
});
