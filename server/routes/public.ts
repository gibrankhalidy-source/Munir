import { Hono } from "hono";
import { getDb, getSetting, nowIso, parseJson } from "../db.ts";
import { CLASSIFICATION_DEFAULT, EXPERIMENT, GROUPS } from "../content.ts";
import { respondentCode } from "../crypto.ts";
import {
  loadQuestionnaire,
  stripScreening,
  validateAnswers,
  type AnswerMap,
} from "../questionnaire.ts";
import { loadAnswers, saveClassification } from "../classification.ts";
import type { ClassificationConfig } from "../classification.ts";
import { classify } from "../classification.ts";

export const publicRoutes = new Hono();

publicRoutes.get("/site", (c) => {
  const db = getDb();
  const research = getSetting(db, "research", {});
  const methodology = getSetting(db, "methodology", {});
  const dimensions = getSetting(db, "dimensions", []);
  const team = getSetting(db, "team", []);
  const experiment = getSetting(db, "experiment", EXPERIMENT);
  const questionnaire = loadQuestionnaire(db, "published");

  const total = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM submissions");
  const completed = db.first<{ total: number }>(
    "SELECT COUNT(*) AS total FROM submissions WHERE status = 'submitted'",
  );

  return c.json({
    research,
    methodology,
    dimensions,
    team,
    experiment: {
      essayTopic: experiment?.essayTopic,
      wordLimit: experiment?.wordLimit,
      deadlineNote: experiment?.deadlineNote,
    },
    questionnaire: questionnaire
      ? {
          id: questionnaire.id,
          title: questionnaire.title,
          status: questionnaire.status,
          sections: questionnaire.sections.length,
          questions: questionnaire.sections.reduce((sum, section) => sum + section.questions.length, 0),
        }
      : null,
    stats: {
      responses: Number(total?.total ?? 0),
      completed: Number(completed?.total ?? 0),
      dimensions: Array.isArray(dimensions) ? dimensions.length : 0,
    },
  });
});

publicRoutes.get("/questionnaire", (c) => {
  const db = getDb();
  const questionnaire = loadQuestionnaire(db, "published");
  if (!questionnaire) {
    return c.json({ error: "Kuesioner belum dipublikasikan oleh tim peneliti." }, 404);
  }
  const intro = getSetting(db, "questionnaire_intro", null);
  const research = getSetting<Record<string, any>>(db, "research", {});

  return c.json({
    questionnaire: {
      id: questionnaire.id,
      title: questionnaire.title,
      description: questionnaire.description,
      status: questionnaire.status,
      sections: stripScreening(questionnaire.sections),
    },
    intro,
    research: {
      title: research.title,
      consent: research.consent,
      privacy: research.privacy,
      instructions: research.instructions,
      confidentiality: research.confidentiality,
      rights: research.rights,
      estimatedMinutes: research.estimatedMinutes,
      targetRespondents: research.targetRespondents,
    },
  });
});

publicRoutes.post("/submissions", async (c) => {
  const db = getDb();
  const questionnaire = loadQuestionnaire(db, "published");
  if (!questionnaire) {
    return c.json({ error: "Kuesioner belum dipublikasikan." }, 404);
  }

  const body = await c.req.json().catch(() => null);
  const answers = (body?.answers ?? {}) as AnswerMap;
  if (body?.consent !== true) {
    return c.json({ error: "Persetujuan responden wajib diberikan sebelum mengirimkan jawaban." }, 400);
  }

  const issues = validateAnswers(questionnaire.sections, answers);
  if (issues.length > 0) {
    return c.json({ error: "Terdapat pertanyaan wajib yang belum dijawab.", issues }, 422);
  }

  const now = nowIso();
  const code = respondentCode();
  const submission = db.run(
    "INSERT INTO submissions (code, questionnaire_id, status, meta, created_at, submitted_at) VALUES (?, ?, 'submitted', ?, ?, ?)",
    [code, questionnaire.id, JSON.stringify({ userAgent: c.req.header("user-agent") ?? "" }), now, now],
  );

  const submissionId = submission.lastInsertRowid;
  const stmt = db.raw.prepare(
    "INSERT INTO answers (submission_id, question_id, value) VALUES (?, ?, ?)",
  );
  Object.entries(answers).forEach(([questionId, value]) => {
    if (value === undefined || value === null) return;
    stmt.run(submissionId, Number(questionId), JSON.stringify(value));
  });

  const config = getSetting<ClassificationConfig>(db, "classification", CLASSIFICATION_DEFAULT);
  const result = classify(questionnaire.sections, answers, config);
  saveClassification(db, submissionId, result, false);

  return c.json({
    code,
    submittedAt: now,
    sectionCount: questionnaire.sections.length,
    classificationPending: true,
  });
});

publicRoutes.get("/respondent/:code", (c) => {
  const db = getDb();
  const code = c.req.param("code").trim().toUpperCase();
  const submission = db.first<Record<string, any>>("SELECT * FROM submissions WHERE upper(code) = ?", [
    code,
  ]);
  if (!submission) {
    return c.json({ error: "Kode responden tidak ditemukan." }, 404);
  }

  const assignment = db.first<Record<string, any>>(
    "SELECT a.*, b.batch_code FROM assignments a JOIN batches b ON b.id = a.batch_id WHERE a.submission_id = ?",
    [submission.id],
  );
  const essay = db.first<Record<string, any>>(
    "SELECT id, title, content, file_name, file_size, feedback, created_at, updated_at FROM essays WHERE submission_id = ?",
    [submission.id],
  );
  const groups = getSetting<Record<string, any>>(db, "groups", GROUPS);
  const experiment = getSetting<Record<string, any>>(db, "experiment", EXPERIMENT);
  const groupKey = assignment ? String(assignment.grp) : null;
  const groupInfo = groupKey ? groups[groupKey] : null;

  return c.json({
    code: submission.code,
    submittedAt: submission.submitted_at,
    assignment: assignment
      ? {
          group: groupKey,
          batch: assignment.batch_code,
          assignedAt: assignment.created_at,
          name: groupInfo?.name ?? "",
          instruction: groupInfo?.instruction ?? "",
          requirements: groupInfo?.requirements ?? [],
          aiAllowed: Boolean(groupInfo?.aiAllowed),
        }
      : null,
    essay: essay
      ? {
          id: essay.id,
          title: essay.title,
          content: essay.content,
          fileName: essay.file_name,
          fileSize: essay.file_size,
          feedback: essay.feedback,
          updatedAt: essay.updated_at,
        }
      : null,
    experiment: {
      essayTopic: experiment.essayTopic,
      instructions: experiment.essayInstructions,
      wordLimit: experiment.wordLimit,
      deadlineNote: experiment.deadlineNote,
    },
  });
});

publicRoutes.post("/respondent/:code/essay", async (c) => {
  const db = getDb();
  const code = c.req.param("code").trim().toUpperCase();
  const submission = db.first<Record<string, any>>("SELECT * FROM submissions WHERE upper(code) = ?", [
    code,
  ]);
  if (!submission) return c.json({ error: "Kode responden tidak ditemukan." }, 404);

  const assignment = db.first<{ id: number }>("SELECT id FROM assignments WHERE submission_id = ?", [
    submission.id,
  ]);
  if (!assignment) {
    return c.json(
      { error: "Penugasan kelompok belum tersedia. Hubungi tim peneliti untuk informasi lebih lanjut." },
      409,
    );
  }

  const body = await c.req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const content = String(body?.content ?? "").trim();
  const feedback = String(body?.feedback ?? "").trim();

  if (title.length < 3) return c.json({ error: "Judul esai wajib diisi." }, 400);
  if (content.length < 100) {
    return c.json({ error: "Isi esai terlalu pendek. Mohon periksa kembali naskah Anda." }, 400);
  }
  if (content.length > 60000) {
    return c.json({ error: "Isi esai melebihi batas 60.000 karakter." }, 400);
  }

  let fileName: string | null = null;
  let fileType: string | null = null;
  let fileSize: number | null = null;
  let fileData: Uint8Array | null = null;

  if (body?.file?.name && body?.file?.data) {
    const name = String(body.file.name);
    const extension = name.split(".").pop()?.toLowerCase() ?? "";
    if (!["docx", "pdf", "doc"].includes(extension)) {
      return c.json({ error: "Berkas harus berformat DOCX atau PDF." }, 400);
    }
    const raw = Buffer.from(String(body.file.data), "base64");
    if (raw.byteLength > 6 * 1024 * 1024) {
      return c.json({ error: "Ukuran berkas melebihi 6 MB." }, 400);
    }
    fileName = name.slice(0, 180);
    fileType = String(body.file.type ?? "application/octet-stream").slice(0, 120);
    fileSize = raw.byteLength;
    fileData = raw;
  }

  const now = nowIso();
  const existing = db.first<Record<string, any>>("SELECT * FROM essays WHERE submission_id = ?", [
    submission.id,
  ]);

  if (existing) {
    db.run(
      `UPDATE essays SET title = ?, content = ?, file_name = COALESCE(?, file_name),
       file_type = COALESCE(?, file_type), file_size = COALESCE(?, file_size),
       file_data = COALESCE(?, file_data), feedback = ?, updated_at = ? WHERE submission_id = ?`,
      [title, content, fileName, fileType, fileSize, fileData, feedback, now, submission.id],
    );
  } else {
    db.run(
      `INSERT INTO essays (submission_id, title, content, file_name, file_type, file_size, file_data, feedback, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [submission.id, title, content, fileName, fileType, fileSize, fileData, feedback, now, now],
    );
  }

  return c.json({ ok: true, updatedAt: now });
});
