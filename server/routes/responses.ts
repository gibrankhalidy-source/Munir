import { Hono } from "hono";
import { getDb, parseJson } from "../db.ts";
import { requireAdmin, type AppEnv } from "../auth.ts";
import { loadQuestionnaire } from "../questionnaire.ts";

export const responseRoutes = new Hono<AppEnv>();

responseRoutes.use("*", requireAdmin);

interface SubmissionRow {
  id: number;
  code: string;
  submitted_at: string;
  category: string | null;
  score: number | null;
  grp: string | null;
  batch_code: string | null;
  essay_id: number | null;
  essay_title: string | null;
}

responseRoutes.get("/submissions", (c) => {
  const db = getDb();
  const query = (c.req.query("query") ?? "").trim();
  const category = c.req.query("category") ?? "";
  const group = c.req.query("group") ?? "";
  const limit = Math.min(Number(c.req.query("limit") ?? 500), 2000);

  const conditions: string[] = [];
  const params: any[] = [];
  if (query) {
    conditions.push("(s.code LIKE ? OR cl.category LIKE ? OR a.grp LIKE ?)");
    params.push(`%${query}%`, `%${query}%`, `%${query}%`);
  }
  if (category === "MAHIR" || category === "KURANG_MAHIR") {
    conditions.push("cl.category = ?");
    params.push(category);
  }
  if (["A", "B", "C"].includes(group)) {
    conditions.push("a.grp = ?");
    params.push(group);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db.all<SubmissionRow>(
    `SELECT s.id, s.code, s.submitted_at, cl.category, cl.score, a.grp, b.batch_code,
            e.id AS essay_id, e.title AS essay_title
     FROM submissions s
     LEFT JOIN classifications cl ON cl.submission_id = s.id
     LEFT JOIN assignments a ON a.submission_id = s.id
     LEFT JOIN batches b ON b.id = a.batch_id
     LEFT JOIN essays e ON e.submission_id = s.id
     ${where}
     ORDER BY s.submitted_at DESC
     LIMIT ?`,
    [...params, limit],
  );

  const totals = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM submissions");
  return c.json({
    submissions: rows,
    total: Number(totals?.total ?? 0),
  });
});

responseRoutes.get("/submissions/:id", (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const submission = db.first<Record<string, any>>(
    `SELECT s.*, cl.score, cl.category, cl.breakdown, cl.override, cl.note,
            a.grp, b.batch_code, e.id AS essay_id, e.title AS essay_title
     FROM submissions s
     LEFT JOIN classifications cl ON cl.submission_id = s.id
     LEFT JOIN assignments a ON a.submission_id = s.id
     LEFT JOIN batches b ON b.id = a.batch_id
     LEFT JOIN essays e ON e.submission_id = s.id
     WHERE s.id = ?`,
    [id],
  );
  if (!submission) return c.json({ error: "Tanggapan tidak ditemukan." }, 404);

  const questionnaire = loadQuestionnaire(db, "any");
  const answerRows = db.all<{ question_id: number; value: string }>(
    "SELECT question_id, value FROM answers WHERE submission_id = ?",
    [id],
  );
  const answerMap = new Map(answerRows.map((row) => [Number(row.question_id), parseJson(row.value, row.value)]));

  const sections =
    questionnaire?.sections.map((section) => ({
      id: section.id,
      title: section.title,
      answers: section.questions.map((question) => ({
        questionId: question.id,
        label: question.label,
        type: question.type,
        options: question.config?.options ?? null,
        value: answerMap.get(question.id) ?? null,
      })),
    })) ?? [];

  return c.json({
    submission: {
      id: submission.id,
      code: submission.code,
      submittedAt: submission.submitted_at,
      score: submission.score,
      category: submission.category,
      breakdown: parseJson(submission.breakdown, {}),
      override: Boolean(submission.override),
      note: submission.note,
      group: submission.grp,
      batch: submission.batch_code,
      essayId: submission.essay_id,
      essayTitle: submission.essay_title,
    },
    sections,
  });
});
