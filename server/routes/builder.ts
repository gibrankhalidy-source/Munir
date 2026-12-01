import { Hono } from "hono";
import { getDb, nowIso, parseJson } from "../db.ts";
import { requireAdmin, type AppEnv } from "../auth.ts";
import { loadQuestionnaire } from "../questionnaire.ts";

export const builderRoutes = new Hono<AppEnv>();

builderRoutes.use("*", requireAdmin);

export const QUESTION_TYPES = [
  "short_text",
  "long_text",
  "single",
  "multi",
  "dropdown",
  "likert",
  "linear",
  "numeric",
  "yesno",
  "matrix",
];

builderRoutes.get("/questionnaire", (c) => {
  const db = getDb();
  const questionnaire = loadQuestionnaire(db, "any");
  if (!questionnaire) return c.json({ error: "Kuesioner tidak ditemukan." }, 404);
  return c.json({ questionnaire });
});

builderRoutes.put("/questionnaire", async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const existing = db.first<Record<string, any>>("SELECT * FROM questionnaires ORDER BY id LIMIT 1");
  if (!existing) return c.json({ error: "Kuesioner tidak ditemukan." }, 404);

  const title = String(body?.title ?? existing.title).trim();
  if (!title) return c.json({ error: "Judul kuesioner wajib diisi." }, 400);

  db.run("UPDATE questionnaires SET title = ?, description = ?, updated_at = ? WHERE id = ?", [
    title,
    String(body?.description ?? existing.description),
    nowIso(),
    existing.id,
  ]);
  return c.json({ ok: true });
});

builderRoutes.post("/questionnaire/publish", async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const status = body?.status === "published" ? "published" : "draft";
  const existing = db.first<Record<string, any>>("SELECT * FROM questionnaires ORDER BY id LIMIT 1");
  if (!existing) return c.json({ error: "Kuesioner tidak ditemukan." }, 404);

  const questionCount = db.first<{ total: number }>(
    "SELECT COUNT(*) AS total FROM questions WHERE questionnaire_id = ?",
    [existing.id],
  );
  if (status === "published" && Number(questionCount?.total ?? 0) === 0) {
    return c.json({ error: "Kuesioner tanpa pertanyaan tidak dapat dipublikasikan." }, 400);
  }

  const now = nowIso();
  db.run("UPDATE questionnaires SET status = ?, updated_at = ?, published_at = ? WHERE id = ?", [
    status,
    now,
    status === "published" ? now : existing.published_at,
    existing.id,
  ]);
  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      c.get("user").name,
      status === "published" ? "questionnaire.publish" : "questionnaire.unpublish",
      "questionnaires",
      String(existing.id),
      "{}",
      now,
    ],
  );
  return c.json({ ok: true, status });
});

/* ------------------------------- sections ------------------------------- */

builderRoutes.post("/sections", async (c) => {
  const db = getDb();
  const questionnaire = db.first<Record<string, any>>("SELECT * FROM questionnaires ORDER BY id LIMIT 1");
  if (!questionnaire) return c.json({ error: "Kuesioner tidak ditemukan." }, 404);
  const body = await c.req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  if (!title) return c.json({ error: "Judul bagian wajib diisi." }, 400);

  const max = db.first<{ maxOrder: number | null }>(
    "SELECT MAX(order_index) AS maxOrder FROM sections WHERE questionnaire_id = ?",
    [questionnaire.id],
  );
  const id = db.run(
    "INSERT INTO sections (questionnaire_id, title, description, order_index, logic) VALUES (?, ?, ?, ?, '{}')",
    [questionnaire.id, title, String(body?.description ?? ""), Number(max?.maxOrder ?? -1) + 1],
  ).lastInsertRowid;

  return c.json({ ok: true, id });
});

builderRoutes.put("/sections/:id", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null);
  const existing = db.first<Record<string, any>>("SELECT * FROM sections WHERE id = ?", [id]);
  if (!existing) return c.json({ error: "Bagian tidak ditemukan." }, 404);

  db.run("UPDATE sections SET title = ?, description = ?, logic = ? WHERE id = ?", [
    String(body?.title ?? existing.title),
    String(body?.description ?? existing.description),
    JSON.stringify(body?.logic ?? parseJson(existing.logic, {})),
    id,
  ]);
  db.run("UPDATE questionnaires SET updated_at = ? WHERE id = ?", [nowIso(), existing.questionnaire_id]);
  return c.json({ ok: true });
});

builderRoutes.delete("/sections/:id", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const section = db.first<Record<string, any>>("SELECT * FROM sections WHERE id = ?", [id]);
  if (!section) return c.json({ error: "Bagian tidak ditemukan." }, 404);

  const total = db.first<{ total: number }>(
    "SELECT COUNT(*) AS total FROM sections WHERE questionnaire_id = ?",
    [section.questionnaire_id],
  );
  if (Number(total?.total ?? 0) <= 1) {
    return c.json({ error: "Kuesioner harus memiliki minimal satu bagian." }, 400);
  }

  db.run("DELETE FROM questions WHERE section_id = ?", [id]);
  db.run("DELETE FROM sections WHERE id = ?", [id]);
  return c.json({ ok: true });
});

builderRoutes.post("/sections/reorder", async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const ids = Array.isArray(body?.ids) ? body.ids.map(Number) : [];
  if (ids.length === 0) return c.json({ error: "Daftar bagian tidak valid." }, 400);
  ids.forEach((id: number, index: number) => {
    db.run("UPDATE sections SET order_index = ? WHERE id = ?", [index, id]);
  });
  return c.json({ ok: true });
});

/* ------------------------------- questions ------------------------------ */

function sanitizeConfig(type: string, config: any): Record<string, any> {
  const safe = config && typeof config === "object" ? { ...config } : {};
  if (["single", "multi", "dropdown", "yesno"].includes(type)) {
    const options = Array.isArray(safe.options) ? safe.options : [];
    safe.options = options
      .map((option: any, index: number) => ({
        value: String(option?.value ?? `opsi_${index + 1}`).replace(/\s+/g, "_"),
        label: String(option?.label ?? ""),
      }))
      .filter((option: any) => option.label.trim().length > 0);
  }
  if (["likert", "linear"].includes(type)) {
    const scale = safe.scale ?? {};
    safe.scale = {
      min: Number(scale.min ?? 1),
      max: Number(scale.max ?? 5),
      minLabel: String(scale.minLabel ?? "Sangat rendah"),
      maxLabel: String(scale.maxLabel ?? "Sangat tinggi"),
    };
  }
  if (type === "matrix") {
    safe.rows = Array.isArray(safe.rows) ? safe.rows.map(String) : [];
    safe.columns = Array.isArray(safe.columns) ? safe.columns.map(String) : [];
  }
  return safe;
}

builderRoutes.post("/questions", async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const type = String(body?.type ?? "short_text");
  if (!QUESTION_TYPES.includes(type)) return c.json({ error: "Tipe pertanyaan tidak dikenali." }, 400);

  const label = String(body?.label ?? "").trim();
  if (!label) return c.json({ error: "Teks pertanyaan wajib diisi." }, 400);

  const sectionId = Number(body?.sectionId);
  const section = db.first<Record<string, any>>("SELECT * FROM sections WHERE id = ?", [sectionId]);
  if (!section) return c.json({ error: "Bagian tidak ditemukan." }, 404);

  const max = db.first<{ maxOrder: number | null }>(
    "SELECT MAX(order_index) AS maxOrder FROM questions WHERE section_id = ?",
    [sectionId],
  );
  const id = db.run(
    `INSERT INTO questions (questionnaire_id, section_id, type, label, description, required, order_index, config, logic)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      section.questionnaire_id,
      sectionId,
      type,
      label,
      String(body?.description ?? ""),
      body?.required === false ? 0 : 1,
      Number(max?.maxOrder ?? -1) + 1,
      JSON.stringify(sanitizeConfig(type, body?.config)),
      JSON.stringify(body?.logic ?? {}),
    ],
  ).lastInsertRowid;

  db.run("UPDATE questionnaires SET updated_at = ? WHERE id = ?", [nowIso(), section.questionnaire_id]);
  return c.json({ ok: true, id });
});

builderRoutes.put("/questions/:id", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null);
  const existing = db.first<Record<string, any>>("SELECT * FROM questions WHERE id = ?", [id]);
  if (!existing) return c.json({ error: "Pertanyaan tidak ditemukan." }, 404);

  const type = String(body?.type ?? existing.type);
  if (!QUESTION_TYPES.includes(type)) return c.json({ error: "Tipe pertanyaan tidak dikenali." }, 400);

  const label = String(body?.label ?? existing.label).trim();
  if (!label) return c.json({ error: "Teks pertanyaan wajib diisi." }, 400);

  let sectionId = Number(existing.section_id);
  if (body?.sectionId !== undefined) {
    const target = db.first<Record<string, any>>("SELECT * FROM sections WHERE id = ?", [
      Number(body.sectionId),
    ]);
    if (!target) return c.json({ error: "Bagian tujuan tidak ditemukan." }, 404);
    sectionId = Number(target.id);
  }

  db.run(
    `UPDATE questions SET section_id = ?, type = ?, label = ?, description = ?, required = ?, config = ?, logic = ?
     WHERE id = ?`,
    [
      sectionId,
      type,
      label,
      String(body?.description ?? existing.description),
      body?.required === undefined ? existing.required : body.required ? 1 : 0,
      JSON.stringify(sanitizeConfig(type, body?.config ?? parseJson(existing.config, {}))),
      JSON.stringify(body?.logic ?? parseJson(existing.logic, {})),
      id,
    ],
  );
  db.run("UPDATE questionnaires SET updated_at = ? WHERE id = ?", [nowIso(), existing.questionnaire_id]);
  return c.json({ ok: true });
});

builderRoutes.delete("/questions/:id", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const existing = db.first<Record<string, any>>("SELECT * FROM questions WHERE id = ?", [id]);
  if (!existing) return c.json({ error: "Pertanyaan tidak ditemukan." }, 404);
  db.run("DELETE FROM questions WHERE id = ?", [id]);
  db.run("UPDATE questionnaires SET updated_at = ? WHERE id = ?", [nowIso(), existing.questionnaire_id]);
  return c.json({ ok: true });
});

builderRoutes.post("/questions/:id/duplicate", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const existing = db.first<Record<string, any>>("SELECT * FROM questions WHERE id = ?", [id]);
  if (!existing) return c.json({ error: "Pertanyaan tidak ditemukan." }, 404);

  db.run("UPDATE questions SET order_index = order_index + 1 WHERE section_id = ? AND order_index > ?", [
    existing.section_id,
    existing.order_index,
  ]);

  const newId = db.run(
    `INSERT INTO questions (questionnaire_id, section_id, type, label, description, required, order_index, config, logic)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      existing.questionnaire_id,
      existing.section_id,
      existing.type,
      `${existing.label} (salinan)`,
      existing.description,
      existing.required,
      Number(existing.order_index) + 1,
      existing.config,
      existing.logic,
    ],
  ).lastInsertRowid;

  return c.json({ ok: true, id: newId });
});

builderRoutes.post("/questions/reorder", async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const sectionId = Number(body?.sectionId);
  const ids = Array.isArray(body?.ids) ? body.ids.map(Number) : [];
  if (!sectionId || ids.length === 0) return c.json({ error: "Data urutan tidak valid." }, 400);

  ids.forEach((id: number, index: number) => {
    db.run("UPDATE questions SET section_id = ?, order_index = ? WHERE id = ?", [sectionId, index, id]);
  });
  return c.json({ ok: true });
});
