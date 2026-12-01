import { Hono } from "hono";
import { getDb, getSetting, nowIso, parseJson } from "../db.ts";
import { requireAdmin, requireAuth, type AppEnv } from "../auth.ts";
import { CLASSIFICATION_DEFAULT, GROUPS, RUBRICS } from "../content.ts";
import { hashPassword } from "../crypto.ts";
import { loadQuestionnaire } from "../questionnaire.ts";
import {
  classify,
  loadAnswers,
  saveClassification,
  type ClassificationConfig,
} from "../classification.ts";

export const experimentRoutes = new Hono<AppEnv>();

/* ---------------------------- classification ---------------------------- */

experimentRoutes.get("/classifications", requireAdmin, (c) => {
  const db = getDb();
  const query = (c.req.query("query") ?? "").trim();
  const category = c.req.query("category") ?? "";
  const conditions: string[] = [];
  const params: any[] = [];
  if (query) {
    conditions.push("s.code LIKE ?");
    params.push(`%${query}%`);
  }
  if (category === "MAHIR" || category === "KURANG_MAHIR") {
    conditions.push("cl.category = ?");
    params.push(category);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = db.all(
    `SELECT cl.submission_id, s.code, s.submitted_at, cl.score, cl.category, cl.breakdown,
            cl.override, cl.note, a.grp
     FROM classifications cl
     JOIN submissions s ON s.id = cl.submission_id
     LEFT JOIN assignments a ON a.submission_id = cl.submission_id
     ${where}
     ORDER BY cl.score DESC, s.submitted_at DESC`,
    params,
  );
  return c.json({ classifications: rows });
});

experimentRoutes.post("/classifications/recompute", requireAdmin, (c) => {
  const db = getDb();
  const questionnaire = loadQuestionnaire(db, "any");
  if (!questionnaire) return c.json({ error: "Kuesioner tidak ditemukan." }, 404);
  const config = getSetting<ClassificationConfig>(db, "classification", CLASSIFICATION_DEFAULT);
  const submissions = db.all<{ id: number }>("SELECT id FROM submissions");
  let updated = 0;

  submissions.forEach((submission) => {
    const existing = db.first<{ override: number }>(
      "SELECT override FROM classifications WHERE submission_id = ?",
      [submission.id],
    );
    if (existing && Number(existing.override) === 1) return;
    const answers = loadAnswers(db, submission.id);
    const result = classify(questionnaire.sections, answers, config);
    saveClassification(db, submission.id, result, false);
    updated += 1;
  });

  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [c.get("user").name, "classification.recompute", "classifications", "all", JSON.stringify({ updated }), nowIso()],
  );
  return c.json({ ok: true, updated });
});

experimentRoutes.put("/classifications/:submissionId", requireAdmin, async (c) => {
  const db = getDb();
  const submissionId = Number(c.req.param("submissionId"));
  const body = await c.req.json().catch(() => null);
  const category = body?.category === "MAHIR" ? "MAHIR" : body?.category === "KURANG_MAHIR" ? "KURANG_MAHIR" : null;
  if (!category) return c.json({ error: "Kategori harus MAHIR atau KURANG_MAHIR." }, 400);

  const existing = db.first<Record<string, any>>("SELECT * FROM classifications WHERE submission_id = ?", [
    submissionId,
  ]);
  if (!existing) return c.json({ error: "Klasifikasi tidak ditemukan." }, 404);

  db.run("UPDATE classifications SET category = ?, override = 1, note = ?, computed_at = ? WHERE submission_id = ?", [
    category,
    String(body?.note ?? "Ditinjau manual oleh administrator."),
    nowIso(),
    submissionId,
  ]);

  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      c.get("user").name,
      "classification.override",
      "classifications",
      String(submissionId),
      JSON.stringify({ from: existing.category, to: category, note: body?.note ?? "" }),
      nowIso(),
    ],
  );
  return c.json({ ok: true });
});

experimentRoutes.put("/classification-config", requireAdmin, async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const weights = body?.weights ?? {};
  const cleaned: Record<string, number> = {};
  Object.keys(weights).forEach((key) => {
    const value = Number(weights[key]);
    if (!Number.isNaN(value) && value >= 0) cleaned[key] = value;
  });
  const threshold = Number(body?.threshold ?? 60);
  if (Number.isNaN(threshold) || threshold < 0 || threshold > 100) {
    return c.json({ error: "Ambang batas harus berada di antara 0 dan 100." }, 400);
  }
  const config = { weights: cleaned, threshold, note: String(body?.note ?? "") };
  db.run("UPDATE settings SET value = ? WHERE key = 'classification'", [JSON.stringify(config)]);
  const exists = db.first("SELECT key FROM settings WHERE key = 'classification'");
  if (!exists) {
    db.run("INSERT INTO settings (key, value) VALUES ('classification', ?)", [JSON.stringify(config)]);
  }
  return c.json({ ok: true, config });
});

/* ------------------------------ randomization --------------------------- */

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface PlanRow {
  submissionId: number;
  code: string;
  category: string;
  group: string;
}

function buildPlan(db: ReturnType<typeof getDb>, seed: string) {
  const rows = db.all<{ id: number; code: string; category: string }>(
    `SELECT s.id, s.code, cl.category
     FROM submissions s
     JOIN classifications cl ON cl.submission_id = s.id
     LEFT JOIN assignments a ON a.submission_id = s.id
     WHERE a.id IS NULL
     ORDER BY s.id`,
  );

  const rng = mulberry32(hashSeed(seed));
  const plan: PlanRow[] = [];
  const counts: Record<string, { A: number; B: number; C: number }> = {
    MAHIR: { A: 0, B: 0, C: 0 },
    KURANG_MAHIR: { A: 0, B: 0, C: 0 },
  };

  (["MAHIR", "KURANG_MAHIR"] as const).forEach((category) => {
    const members = shuffle(
      rows.filter((row) => row.category === category),
      rng,
    );
    if (members.length === 0) return;
    const base = Math.floor(members.length / 3);
    const remainder = members.length % 3;
    const groupOrder = shuffle(["A", "B", "C"], rng);
    const pool: string[] = [];
    (["A", "B", "C"] as const).forEach((group) => {
      for (let i = 0; i < base; i += 1) pool.push(group);
    });
    for (let i = 0; i < remainder; i += 1) pool.push(groupOrder[i]);
    const shuffledPool = shuffle(pool, rng);

    members.forEach((member, index) => {
      const group = shuffledPool[index];
      counts[category][group as "A" | "B" | "C"] += 1;
      plan.push({ submissionId: Number(member.id), code: member.code, category, group });
    });
  });

  return { plan, counts };
}

experimentRoutes.post("/randomize/preview", requireAdmin, async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const seed = String(body?.seed ?? "").trim() || `seed-${Date.now()}`;
  const { plan, counts } = buildPlan(db, seed);
  return c.json({ seed, plan, counts, total: plan.length });
});

experimentRoutes.post("/randomize/finalize", requireAdmin, async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const seed = String(body?.seed ?? "").trim() || `seed-${Date.now()}`;
  const { plan, counts } = buildPlan(db, seed);
  if (plan.length === 0) {
    return c.json({ error: "Tidak ada responden terklasifikasi yang belum memiliki penugasan." }, 400);
  }

  const now = nowIso();
  const batchCode = `BATCH-${now.slice(0, 10).replace(/-/g, "")}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const batchId = db.run(
    "INSERT INTO batches (batch_code, created_at, finalized_at, seed, summary, locked) VALUES (?, ?, ?, ?, ?, 1)",
    [batchCode, now, now, seed, JSON.stringify({ counts, total: plan.length })],
  ).lastInsertRowid;

  plan.forEach((row) => {
    db.run(
      "INSERT INTO assignments (submission_id, batch_id, category, grp, created_at) VALUES (?, ?, ?, ?, ?)",
      [row.submissionId, batchId, row.category, row.group, now],
    );
  });

  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      c.get("user").name,
      "randomize.finalize",
      "batches",
      String(batchId),
      JSON.stringify({ batchCode, seed, counts, total: plan.length }),
      now,
    ],
  );

  return c.json({ ok: true, batchCode, batchId, counts, total: plan.length });
});

experimentRoutes.get("/batches", requireAdmin, (c) => {
  const db = getDb();
  const batches = db.all(
    `SELECT b.*, (SELECT COUNT(*) FROM assignments a WHERE a.batch_id = b.id) AS assigned
     FROM batches b ORDER BY b.id DESC`,
  );
  return c.json({ batches });
});

experimentRoutes.put("/assignments/:submissionId", requireAdmin, async (c) => {
  const db = getDb();
  const submissionId = Number(c.req.param("submissionId"));
  const body = await c.req.json().catch(() => null);
  const group = String(body?.group ?? "");
  const reason = String(body?.reason ?? "").trim();
  if (!["A", "B", "C"].includes(group)) return c.json({ error: "Kelompok tidak valid." }, 400);
  if (reason.length < 10) {
    return c.json({ error: "Alasan penugasan ulang wajib diisi (minimal 10 karakter)." }, 400);
  }

  const existing = db.first<Record<string, any>>("SELECT * FROM assignments WHERE submission_id = ?", [
    submissionId,
  ]);
  if (!existing) return c.json({ error: "Penugasan tidak ditemukan." }, 404);

  db.run("UPDATE assignments SET grp = ? WHERE submission_id = ?", [group, submissionId]);
  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      c.get("user").name,
      "assignment.reassign",
      "assignments",
      String(submissionId),
      JSON.stringify({ from: existing.grp, to: group, reason }),
      nowIso(),
    ],
  );
  return c.json({ ok: true });
});

experimentRoutes.get("/overview", requireAdmin, (c) => {
  const db = getDb();
  const screening = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM submissions");
  const classified = db.first<{ mahir: number; kurang: number }>(
    `SELECT SUM(CASE WHEN category = 'MAHIR' THEN 1 ELSE 0 END) AS mahir,
            SUM(CASE WHEN category = 'KURANG_MAHIR' THEN 1 ELSE 0 END) AS kurang
     FROM classifications`,
  );
  const eligible = db.first<{ total: number }>(
    `SELECT COUNT(*) AS total FROM classifications cl
     LEFT JOIN assignments a ON a.submission_id = cl.submission_id WHERE a.id IS NULL`,
  );
  const assigned = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM assignments");
  const essays = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM essays");
  const evaluations = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM evaluations");

  const groupRows = db.all<{ grp: string; category: string; total: number; essays: number }>(
    `SELECT a.grp, a.category, COUNT(*) AS total, SUM(CASE WHEN e.id IS NOT NULL THEN 1 ELSE 0 END) AS essays
     FROM assignments a LEFT JOIN essays e ON e.submission_id = a.submission_id
     GROUP BY a.grp, a.category`,
  );

  const groups = ["A", "B", "C"].map((group) => {
    const rows = groupRows.filter((row) => row.grp === group);
    const mahir = rows.filter((row) => row.category === "MAHIR").reduce((s, r) => s + Number(r.total), 0);
    const kurang = rows
      .filter((row) => row.category === "KURANG_MAHIR")
      .reduce((s, r) => s + Number(r.total), 0);
    const completed = rows.reduce((s, r) => s + Number(r.essays), 0);
    return { group, mahir, kurang, total: mahir + kurang, completed, pending: mahir + kurang - completed };
  });

  const unclassified = db.first<{ total: number }>(
    `SELECT COUNT(*) AS total FROM submissions s
     LEFT JOIN classifications cl ON cl.submission_id = s.id WHERE cl.id IS NULL`,
  );

  const batches = db.all(
    `SELECT b.batch_code, b.created_at, b.locked, (SELECT COUNT(*) FROM assignments a WHERE a.batch_id = b.id) AS assigned
     FROM batches b ORDER BY b.id DESC LIMIT 5`,
  );

  return c.json({
    screening: {
      total: Number(screening?.total ?? 0),
      mahir: Number(classified?.mahir ?? 0),
      kurang: Number(classified?.kurang ?? 0),
      unclassified: Number(unclassified?.total ?? 0),
      eligible: Number(eligible?.total ?? 0),
    },
    assigned: Number(assigned?.total ?? 0),
    essays: Number(essays?.total ?? 0),
    evaluations: Number(evaluations?.total ?? 0),
    groups,
    batches,
    groups_config: getSetting(db, "groups", GROUPS),
  });
});

/* --------------------------------- essays ------------------------------- */

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

experimentRoutes.get("/essays", requireAuth, (c) => {
  const db = getDb();
  const user = c.get("user");
  const blind = user.role !== "admin";
  const group = c.req.query("group") ?? "";
  const category = c.req.query("category") ?? "";
  const status = c.req.query("status") ?? "";

  const conditions: string[] = [];
  const params: any[] = [];
  if (["A", "B", "C"].includes(group)) {
    conditions.push("a.grp = ?");
    params.push(group);
  }
  if (category === "MAHIR" || category === "KURANG_MAHIR") {
    conditions.push("a.category = ?");
    params.push(category);
  }
  if (status === "evaluated") conditions.push("ev.total IS NOT NULL");
  if (status === "pending") conditions.push("ev.total IS NULL");
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = db.all<Record<string, any>>(
    `SELECT e.id, e.title, e.created_at, e.updated_at, e.content, e.file_name, e.file_size,
            s.code, a.grp, a.category, cl.score,
            (SELECT COUNT(*) FROM evaluations v WHERE v.essay_id = e.id) AS evaluation_count,
            (SELECT AVG(v.total) FROM evaluations v WHERE v.essay_id = e.id) AS average_total,
            (SELECT v.total FROM evaluations v WHERE v.essay_id = e.id AND v.evaluator_id = ?) AS my_total
     FROM essays e
     JOIN submissions s ON s.id = e.submission_id
     LEFT JOIN assignments a ON a.submission_id = e.submission_id
     LEFT JOIN classifications cl ON cl.submission_id = e.submission_id
     ${where}
     ORDER BY e.updated_at DESC`,
    [user.uid, ...params],
  );

  const essays = rows.map((row) => {
    const base = {
      id: Number(row.id),
      title: row.title,
      code: row.code,
      words: wordCount(String(row.content ?? "")),
      fileName: row.file_name,
      fileSize: row.file_size,
      updatedAt: row.updated_at,
      evaluationCount: Number(row.evaluation_count ?? 0),
      averageTotal: row.average_total === null ? null : Number(Number(row.average_total).toFixed(2)),
      myTotal: row.my_total === null ? null : Number(row.my_total),
    };
    if (blind) return base;
    return {
      ...base,
      group: row.grp,
      category: row.category,
      score: row.score === null ? null : Number(row.score),
    };
  });

  return c.json({ essays, blind });
});

experimentRoutes.get("/essays/:id", requireAuth, (c) => {
  const db = getDb();
  const user = c.get("user");
  const blind = user.role !== "admin";
  const id = Number(c.req.param("id"));
  const row = db.first<Record<string, any>>(
    `SELECT e.*, s.code, a.grp, a.category
     FROM essays e JOIN submissions s ON s.id = e.submission_id
     LEFT JOIN assignments a ON a.submission_id = e.submission_id
     WHERE e.id = ?`,
    [id],
  );
  if (!row) return c.json({ error: "Esai tidak ditemukan." }, 404);

  const rubrics = db.all("SELECT * FROM rubrics WHERE active = 1 ORDER BY order_index");
  const evaluations = db.all(
    `SELECT v.*, u.name AS evaluator_name FROM evaluations v
     JOIN users u ON u.id = v.evaluator_id WHERE v.essay_id = ? ORDER BY v.id`,
    [id],
  );
  const visibleEvaluations = blind
    ? evaluations.filter((evaluation) => Number(evaluation.evaluator_id) === user.uid)
    : evaluations;

  return c.json({
    essay: {
      id: Number(row.id),
      code: row.code,
      title: row.title,
      content: row.content,
      fileName: row.file_name,
      fileSize: row.file_size,
      feedback: row.feedback,
      updatedAt: row.updated_at,
      words: wordCount(String(row.content ?? "")),
      group: blind ? null : row.grp,
      category: blind ? null : row.category,
    },
    rubrics,
    evaluations: visibleEvaluations.map((evaluation) => ({
      id: evaluation.id,
      evaluatorId: evaluation.evaluator_id,
      evaluatorName: evaluation.evaluator_name,
      scores: parseJson(evaluation.scores, {}),
      total: evaluation.total,
      notes: evaluation.notes,
      updatedAt: evaluation.updated_at,
    })),
    blind,
  });
});

experimentRoutes.get("/essays/:id/file", requireAuth, (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const row = db.first<Record<string, any>>(
    "SELECT file_name, file_type, file_data FROM essays WHERE id = ?",
    [id],
  );
  if (!row || !row.file_data) return c.json({ error: "Berkas tidak tersedia." }, 404);
  const data = row.file_data as Uint8Array;
  return new Response(data as unknown as BodyInit, {
    headers: {
      "Content-Type": String(row.file_type ?? "application/octet-stream"),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(String(row.file_name ?? "esai"))}"`,
    },
  });
});

experimentRoutes.put("/essays/:id/feedback", requireAdmin, async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null);
  const result = db.run("UPDATE essays SET feedback = ? WHERE id = ?", [String(body?.feedback ?? ""), id]);
  if (result.changes === 0) return c.json({ error: "Esai tidak ditemukan." }, 404);
  return c.json({ ok: true });
});

/* -------------------------------- rubrics ------------------------------- */

experimentRoutes.get("/rubrics", requireAuth, (c) => {
  const db = getDb();
  return c.json({ rubrics: db.all("SELECT * FROM rubrics ORDER BY order_index, id") });
});

experimentRoutes.post("/rubrics", requireAdmin, async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  if (!name) return c.json({ error: "Nama kriteria wajib diisi." }, 400);
  const max = db.first<{ maxOrder: number | null }>("SELECT MAX(order_index) AS maxOrder FROM rubrics");
  const id = db.run(
    "INSERT INTO rubrics (name, description, min_score, max_score, weight, order_index, active) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      name,
      String(body?.description ?? ""),
      Number(body?.min_score ?? 1),
      Number(body?.max_score ?? 5),
      Number(body?.weight ?? 1),
      Number(max?.maxOrder ?? -1) + 1,
      body?.active === false ? 0 : 1,
    ],
  ).lastInsertRowid;
  return c.json({ ok: true, id });
});

experimentRoutes.put("/rubrics/:id", requireAdmin, async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null);
  const existing = db.first<Record<string, any>>("SELECT * FROM rubrics WHERE id = ?", [id]);
  if (!existing) return c.json({ error: "Kriteria tidak ditemukan." }, 404);
  db.run(
    "UPDATE rubrics SET name = ?, description = ?, min_score = ?, max_score = ?, weight = ?, active = ? WHERE id = ?",
    [
      String(body?.name ?? existing.name),
      String(body?.description ?? existing.description),
      Number(body?.min_score ?? existing.min_score),
      Number(body?.max_score ?? existing.max_score),
      Number(body?.weight ?? existing.weight),
      body?.active === undefined ? existing.active : body.active ? 1 : 0,
      id,
    ],
  );
  return c.json({ ok: true });
});

experimentRoutes.delete("/rubrics/:id", requireAdmin, (c) => {
  const db = getDb();
  db.run("DELETE FROM rubrics WHERE id = ?", [Number(c.req.param("id"))]);
  return c.json({ ok: true });
});

/* ------------------------------ evaluations ----------------------------- */

function computeTotal(
  scores: Record<string, number>,
  rubrics: { id: number; max_score: number; weight: number }[],
): number {
  let weighted = 0;
  let maximum = 0;
  rubrics.forEach((rubric) => {
    const score = Number(scores[String(rubric.id)] ?? 0);
    if (!score) return;
    weighted += score * Number(rubric.weight ?? 1);
    maximum += Number(rubric.max_score ?? 5) * Number(rubric.weight ?? 1);
  });
  if (maximum === 0) return 0;
  return Number(((weighted / maximum) * 100).toFixed(2));
}

experimentRoutes.post("/evaluations", requireAuth, async (c) => {
  const db = getDb();
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);
  const essayId = Number(body?.essayId);
  const scores = body?.scores ?? {};
  const notes = String(body?.notes ?? "");

  const essay = db.first("SELECT id FROM essays WHERE id = ?", [essayId]);
  if (!essay) return c.json({ error: "Esai tidak ditemukan." }, 404);

  const rubrics = db.all<{ id: number; max_score: number; weight: number }>(
    "SELECT id, max_score, weight FROM rubrics WHERE active = 1",
  );
  if (rubrics.length === 0) {
    return c.json({ error: "Belum ada kriteria penilaian yang aktif." }, 400);
  }

  const total = computeTotal(scores, rubrics);
  const now = nowIso();
  db.run(
    `INSERT INTO evaluations (essay_id, evaluator_id, scores, total, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(essay_id, evaluator_id) DO UPDATE SET
       scores = excluded.scores, total = excluded.total, notes = excluded.notes, updated_at = excluded.updated_at`,
    [essayId, user.uid, JSON.stringify(scores), total, notes, now, now],
  );
  return c.json({ ok: true, total });
});

/* --------------------------- comparative analytics ---------------------- */

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\u00C0-\u024F\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3);
  const bigrams = new Set<string>();
  for (let i = 0; i < words.length - 1; i += 1) {
    bigrams.add(`${words[i]} ${words[i + 1]}`);
  }
  return bigrams;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  a.forEach((value) => {
    if (b.has(value)) intersection += 1;
  });
  return intersection / (a.size + b.size - intersection);
}

experimentRoutes.get("/comparative", requireAdmin, (c) => {
  const db = getDb();
  const category = c.req.query("category") ?? "all";
  const rubrics = db.all<Record<string, any>>("SELECT * FROM rubrics WHERE active = 1 ORDER BY order_index");

  const rows = db.all<Record<string, any>>(
    `SELECT e.id, e.content, e.title, a.grp, a.category,
            (SELECT AVG(v.total) FROM evaluations v WHERE v.essay_id = e.id) AS avg_total,
            (SELECT COUNT(*) FROM evaluations v WHERE v.essay_id = e.id) AS evaluator_count
     FROM essays e
     JOIN assignments a ON a.submission_id = e.submission_id
     ORDER BY e.id`,
  );

  const filtered = category === "MAHIR" || category === "KURANG_MAHIR"
    ? rows.filter((row) => row.category === category)
    : rows;

  const evaluations = db.all<Record<string, any>>(
    `SELECT v.essay_id, v.scores, v.total FROM evaluations v`,
  );
  const scoresByEssay = new Map<number, Record<string, number>[]>();
  evaluations.forEach((evaluation) => {
    const list = scoresByEssay.get(Number(evaluation.essay_id)) ?? [];
    list.push(parseJson(evaluation.scores, {}));
    scoresByEssay.set(Number(evaluation.essay_id), list);
  });

  const groups = ["A", "B", "C"].map((group) => {
    const essays = filtered.filter((row) => row.grp === group);
    const totals = essays
      .map((row) => (row.avg_total === null ? null : Number(row.avg_total)))
      .filter((value): value is number => value !== null);

    const criteria = rubrics.map((rubric) => {
      const values: number[] = [];
      essays.forEach((essay) => {
        const evaluationsForEssay = scoresByEssay.get(Number(essay.id)) ?? [];
        const perEvaluator = evaluationsForEssay
          .map((scores) => Number(scores[String(rubric.id)]))
          .filter((value) => !Number.isNaN(value) && value > 0);
        if (perEvaluator.length > 0) {
          values.push(perEvaluator.reduce((sum, value) => sum + value, 0) / perEvaluator.length);
        }
      });
      return {
        rubricId: Number(rubric.id),
        name: rubric.name,
        mean: values.length
          ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2))
          : null,
        n: values.length,
      };
    });

    const tokens = essays
      .filter((essay) => String(essay.content ?? "").trim().split(/\s+/).length >= 80)
      .map((essay) => tokenize(String(essay.content)));
    let similarity: number | null = null;
    if (tokens.length >= 2) {
      let sum = 0;
      let pairs = 0;
      for (let i = 0; i < tokens.length; i += 1) {
        for (let j = i + 1; j < tokens.length; j += 1) {
          sum += jaccard(tokens[i], tokens[j]);
          pairs += 1;
        }
      }
      similarity = pairs ? Number(((sum / pairs) * 100).toFixed(2)) : null;
    }

    return {
      group,
      essays: essays.length,
      evaluated: essays.filter((row) => row.avg_total !== null).length,
      meanTotal: totals.length
        ? Number((totals.reduce((sum, value) => sum + value, 0) / totals.length).toFixed(2))
        : null,
      criteria,
      lexicalSimilarity: similarity,
      similaritySample: tokens.length,
    };
  });

  return c.json({
    category,
    rubrics: rubrics.map((rubric) => ({
      id: Number(rubric.id),
      name: rubric.name,
      description: rubric.description,
      min: Number(rubric.min_score),
      max: Number(rubric.max_score),
      weight: Number(rubric.weight),
    })),
    groups,
    notes: {
      similarity:
        "Kemiripan leksikal dihitung sebagai rata-rata Jaccard bigram kata antarpasangan esai dalam kelompok. Ukuran ini bersifat eksploratif dan bukan penilaian orisinalitas.",
      inference:
        "Seluruh angka pada panel ini bersifat deskriptif. Platform tidak menghitung uji signifikansi maupun menyimpulkan keunggulan salah satu kelompok.",
    },
  });
});

/* ---------------------------------- users ------------------------------- */

experimentRoutes.get("/users", requireAdmin, (c) => {
  const db = getDb();
  return c.json({
    users: db.all("SELECT id, email, name, role, created_at, active FROM users ORDER BY id"),
  });
});

experimentRoutes.post("/users", requireAdmin, async (c) => {
  const db = getDb();
  const body = await c.req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const name = String(body?.name ?? "").trim();
  const password = String(body?.password ?? "");
  const role = body?.role === "evaluator" ? "evaluator" : "admin";
  if (!email || !name || password.length < 8) {
    return c.json({ error: "Nama, surel, dan kata sandi minimal 8 karakter wajib diisi." }, 400);
  }
  const exists = db.first("SELECT id FROM users WHERE lower(email) = ?", [email]);
  if (exists) return c.json({ error: "Surel sudah terdaftar." }, 409);

  db.run("INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)", [
    email,
    name,
    role,
    hashPassword(password),
    nowIso(),
  ]);
  return c.json({ ok: true });
});

experimentRoutes.get("/audit", requireAdmin, (c) => {
  const db = getDb();
  return c.json({
    entries: db.all("SELECT * FROM audit_log ORDER BY id DESC LIMIT 200"),
  });
});
