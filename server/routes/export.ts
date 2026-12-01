import { Hono } from "hono";
import { getDb, parseJson } from "../db.ts";
import { requireAdmin, type AppEnv } from "../auth.ts";
import { loadQuestionnaire } from "../questionnaire.ts";
import { INDICATOR_LABELS } from "../classification.ts";

export const exportRoutes = new Hono<AppEnv>();

exportRoutes.use("*", requireAdmin);

type Cell = string | number | null;
interface Table {
  name: string;
  headers: string[];
  rows: Cell[][];
}

function formatAnswer(config: Record<string, any>, type: string, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value
      .map((entry) => formatAnswer(config, type, entry))
      .filter(Boolean)
      .join("; ");
  }
  if (type === "matrix" && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => `${key}: ${entry}`)
      .join(" | ");
  }
  const options = Array.isArray(config?.options) ? config.options : [];
  const found = options.find((option: any) => String(option.value) === String(value));
  return String(found?.label ?? value);
}

function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  const text = String(value).replace(/\r?\n/g, " ").trim();
  if (/[",;]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(table: Table): string {
  const lines = [table.headers.map(csvCell).join(",")];
  table.rows.forEach((row) => lines.push(row.map(csvCell).join(",")));
  return `\ufeff${lines.join("\r\n")}`;
}

function toExcelHtml(table: Table): string {
  const escape = (value: Cell) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const head = table.headers.map((header) => `<th>${escape(header)}</th>`).join("");
  const body = table.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join("")}</tr>`)
    .join("");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
}

function send(c: any, table: Table, format: string, filename: string) {
  if (format === "xls") {
    return c.body(toExcelHtml(table), 200, {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.xls"`,
    });
  }
  return c.body(toCsv(table), 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}.csv"`,
  });
}

function wordCount(text: string): number {
  return String(text ?? "").trim().split(/\s+/).filter(Boolean).length;
}

function buildTable(db: ReturnType<typeof getDb>, dataset: string): Table | null {
  const questionnaire = loadQuestionnaire(db, "any");
  const sections = questionnaire?.sections ?? [];
  const questions = sections.flatMap((section) =>
    section.questions.map((question) => ({ ...question, section: section.title })),
  );

  if (dataset === "screening") {
    const submissions = db.all<Record<string, any>>(
      "SELECT id, code, submitted_at FROM submissions ORDER BY id",
    );
    const answers = db.all<{ submission_id: number; question_id: number; value: string }>(
      "SELECT submission_id, question_id, value FROM answers",
    );
    const answerIndex = new Map<string, unknown>();
    answers.forEach((row) => {
      answerIndex.set(`${row.submission_id}:${row.question_id}`, parseJson(row.value, row.value));
    });

    return {
      name: "screening",
      headers: ["kode_responden", "waktu_pengisian", ...questions.map((q) => q.label)],
      rows: submissions.map((submission) => [
        submission.code,
        submission.submitted_at,
        ...questions.map((question) =>
          formatAnswer(
            question.config,
            question.type,
            answerIndex.get(`${submission.id}:${question.id}`) ?? null,
          ),
        ),
      ]),
    };
  }

  if (dataset === "classification") {
    const rows = db.all<Record<string, any>>(
      `SELECT s.code, s.submitted_at, cl.score, cl.category, cl.override, cl.note, cl.breakdown, cl.computed_at
       FROM classifications cl JOIN submissions s ON s.id = cl.submission_id ORDER BY cl.score DESC`,
    );
    const indicators = Object.keys(INDICATOR_LABELS);
    return {
      name: "classification",
      headers: [
        "kode_responden",
        "waktu_pengisian",
        "skor_profisiensi",
        "kategori",
        "ditinjau_manual",
        "catatan",
        "waktu_klasifikasi",
        ...indicators.map((indicator) => `indikator_${indicator}`),
      ],
      rows: rows.map((row) => {
        const breakdown = parseJson<{ entries?: { indicator: string; point: number }[] }>(
          row.breakdown,
          {},
        );
        return [
          row.code,
          row.submitted_at,
          Number(row.score),
          row.category,
          Number(row.override) === 1 ? "ya" : "tidak",
          row.note ?? "",
          row.computed_at,
          ...indicators.map((indicator) => {
            const entry = (breakdown.entries ?? []).find((item) => item.indicator === indicator);
            return entry ? Number(entry.point.toFixed(3)) : "";
          }),
        ];
      }),
    };
  }

  if (dataset === "assignments") {
    const rows = db.all<Record<string, any>>(
      `SELECT s.code, cl.score, a.category, a.grp, b.batch_code, b.seed, a.created_at
       FROM assignments a
       JOIN submissions s ON s.id = a.submission_id
       LEFT JOIN classifications cl ON cl.submission_id = a.submission_id
       JOIN batches b ON b.id = a.batch_id
       ORDER BY a.grp, a.category, s.code`,
    );
    return {
      name: "assignments",
      headers: [
        "kode_responden",
        "skor_profisiensi",
        "kategori_profisiensi",
        "kelompok_eksperimen",
        "batch_randomisasi",
        "seed_randomisasi",
        "waktu_penugasan",
      ],
      rows: rows.map((row) => [
        row.code,
        row.score === null ? "" : Number(row.score),
        row.category,
        row.grp,
        row.batch_code,
        row.seed,
        row.created_at,
      ]),
    };
  }

  if (dataset === "essays-a" || dataset === "essays-b" || dataset === "essays-c") {
    const group = dataset.split("-")[1].toUpperCase();
    const rows = db.all<Record<string, any>>(
      `SELECT s.code, a.category, a.grp, e.title, e.content, e.file_name, e.updated_at, e.feedback,
              (SELECT AVG(v.total) FROM evaluations v WHERE v.essay_id = e.id) AS avg_total
       FROM essays e JOIN submissions s ON s.id = e.submission_id
       JOIN assignments a ON a.submission_id = e.submission_id
       WHERE a.grp = ? ORDER BY s.code`,
      [group],
    );
    return {
      name: `essays-${group.toLowerCase()}`,
      headers: [
        "kode_responden",
        "kategori_profisiensi",
        "kelompok",
        "judul_esai",
        "jumlah_kata",
        "nama_berkas",
        "waktu_pengumpulan",
        "umpan_balik",
        "rata_rata_skor_evaluasi",
        "isi_esai",
      ],
      rows: rows.map((row) => [
        row.code,
        row.category,
        row.grp,
        row.title,
        wordCount(row.content),
        row.file_name ?? "",
        row.updated_at,
        row.feedback ?? "",
        row.avg_total === null ? "" : Number(Number(row.avg_total).toFixed(2)),
        row.content,
      ]),
    };
  }

  if (dataset === "evaluations") {
    const rubrics = db.all<Record<string, any>>("SELECT * FROM rubrics ORDER BY order_index");
    const rows = db.all<Record<string, any>>(
      `SELECT s.code, a.grp, a.category, e.title, u.name AS evaluator, v.scores, v.total, v.notes, v.updated_at
       FROM evaluations v
       JOIN essays e ON e.id = v.essay_id
       JOIN submissions s ON s.id = e.submission_id
       JOIN users u ON u.id = v.evaluator_id
       LEFT JOIN assignments a ON a.submission_id = e.submission_id
       ORDER BY s.code, u.name`,
    );
    return {
      name: "evaluations",
      headers: [
        "kode_responden",
        "kelompok",
        "kategori_profisiensi",
        "judul_esai",
        "penilai",
        ...rubrics.map((rubric) => `skor_${rubric.name}`),
        "skor_total",
        "catatan",
        "waktu_penilaian",
      ],
      rows: rows.map((row) => {
        const scores = parseJson<Record<string, number>>(row.scores, {});
        return [
          row.code,
          row.grp ?? "",
          row.category ?? "",
          row.title,
          row.evaluator,
          ...rubrics.map((rubric) => scores[String(rubric.id)] ?? ""),
          row.total,
          row.notes ?? "",
          row.updated_at,
        ];
      }),
    };
  }

  if (dataset === "combined") {
    const rubrics = db.all<Record<string, any>>("SELECT * FROM rubrics ORDER BY order_index");
    const rows = db.all<Record<string, any>>(
      `SELECT s.code, s.submitted_at, cl.score, cl.category, a.grp, b.batch_code, cl.override,
              e.title, e.content, e.feedback,
              (SELECT AVG(v.total) FROM evaluations v WHERE v.essay_id = e.id) AS avg_total,
              (SELECT COUNT(*) FROM evaluations v WHERE v.essay_id = e.id) AS evaluator_count
       FROM submissions s
       LEFT JOIN classifications cl ON cl.submission_id = s.id
       LEFT JOIN assignments a ON a.submission_id = s.id
       LEFT JOIN batches b ON b.id = a.batch_id
       LEFT JOIN essays e ON e.submission_id = s.id
       ORDER BY s.code`,
    );
    const evaluations = db.all<Record<string, any>>("SELECT essay_id, scores FROM evaluations");
    const essayIdByCode = new Map<string, number>();
    const essays = db.all<{ id: number; code: string }>(
      "SELECT e.id, s.code FROM essays e JOIN submissions s ON s.id = e.submission_id",
    );
    essays.forEach((essay) => essayIdByCode.set(essay.code, Number(essay.id)));
    const scoresByEssay = new Map<number, Record<string, number>[]>();
    evaluations.forEach((evaluation) => {
      const list = scoresByEssay.get(Number(evaluation.essay_id)) ?? [];
      list.push(parseJson(evaluation.scores, {}));
      scoresByEssay.set(Number(evaluation.essay_id), list);
    });

    return {
      name: "combined",
      headers: [
        "kode_responden",
        "waktu_pengisian",
        "skor_profisiensi",
        "kategori_profisiensi",
        "kelompok",
        "batch",
        "ditinjau_manual",
        "judul_esai",
        "jumlah_kata_esai",
        "jumlah_penilai",
        "rata_rata_skor",
        ...rubrics.map((rubric) => `rata_${rubric.name}`),
        "umpan_balik",
      ],
      rows: rows.map((row) => {
        const essayId = essayIdByCode.get(row.code);
        const evaluationList = essayId ? scoresByEssay.get(essayId) ?? [] : [];
        const criteria = rubrics.map((rubric) => {
          const values = evaluationList
            .map((scores) => Number(scores[String(rubric.id)]))
            .filter((value) => !Number.isNaN(value) && value > 0);
          if (values.length === 0) return "";
          return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2));
        });
        return [
          row.code,
          row.submitted_at,
          row.score === null ? "" : Number(row.score),
          row.category ?? "",
          row.grp ?? "",
          row.batch_code ?? "",
          Number(row.override) === 1 ? "ya" : "tidak",
          row.title ?? "",
          row.content ? wordCount(row.content) : "",
          Number(row.evaluator_count ?? 0),
          row.avg_total === null ? "" : Number(Number(row.avg_total).toFixed(2)),
          ...criteria,
          row.feedback ?? "",
        ];
      }),
    };
  }

  return null;
}

exportRoutes.get("/:dataset", (c) => {
  const db = getDb();
  const dataset = c.req.param("dataset");
  const format = c.req.query("format") === "xls" ? "xls" : "csv";
  const table = buildTable(db, dataset);
  if (!table) return c.json({ error: "Dataset tidak dikenali." }, 404);
  const stamp = new Date().toISOString().slice(0, 10);
  return send(c, table, format, `paradoks-${table.name}-${stamp}`);
});
