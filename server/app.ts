import { Hono } from "hono";
import { resolve } from "node:path";
import { authRoutes, requireAdmin } from "./auth.ts";
import { publicRoutes } from "./routes/public.ts";
import { builderRoutes } from "./routes/builder.ts";
import { responseRoutes } from "./routes/responses.ts";
import { settingsRoutes } from "./routes/settings.ts";
import { experimentRoutes } from "./routes/experiment.ts";
import { exportRoutes } from "./routes/export.ts";
import { searchRoutes } from "./routes/search.ts";
import { getDb } from "./db.ts";
import { computeAnalytics } from "./analytics.ts";

export const app = new Hono();

app.onError((error, c) => {
  console.error("[api]", error);
  return c.json({ error: "Terjadi kesalahan pada server penelitian." }, 500);
});

app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

app.route("/api/auth", authRoutes);
app.route("/api/public", publicRoutes);
app.route("/api/admin", builderRoutes);
app.route("/api/admin/settings", settingsRoutes);
app.route("/api/admin", responseRoutes);
app.route("/api/admin/search", searchRoutes);
app.route("/api/admin/experiment", experimentRoutes);
app.route("/api/admin/export", exportRoutes);

app.get("/api/admin/analytics", requireAdmin, (c) => {
  const db = getDb();
  return c.json(computeAnalytics(db));
});

const distDir = resolve(process.cwd(), "dist");

app.get("/*", async (c) => {
  const pathname = decodeURIComponent(new URL(c.req.url).pathname);
  const relative = pathname === "/" ? "/index.html" : pathname;
  const filePath = resolve(distDir, `.${relative}`);

  if (!filePath.startsWith(distDir)) return c.text("Tidak ditemukan", 404);

  const file = Bun.file(filePath);
  if (await file.exists()) {
    return new Response(file);
  }

  const index = Bun.file(resolve(distDir, "index.html"));
  if (await index.exists()) {
    return new Response(index, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }

  return c.text(
    "Antarmuka belum dibangun. Jalankan `bun run dev` untuk mode pengembangan atau `bun run build` lalu `bun run start`.",
    404,
  );
});
