import type { DB } from "./db.ts";
import { parseJson } from "./db.ts";
import { loadQuestionnaire, type QuestionView } from "./questionnaire.ts";

interface SubmissionRow {
  id: number;
  code: string;
  submitted_at: string;
}

export interface DistributionEntry {
  questionId: number;
  label: string;
  section: string;
  type: string;
  role: string | null;
  answered: number;
  options: { value: string; label: string; count: number; pct: number }[];
  mean: number | null;
}

function optionLabel(question: QuestionView, value: string): string {
  const options = Array.isArray(question.config?.options) ? question.config.options : [];
  const found = options.find((option: any) => String(option.value) === value);
  return found?.label ?? value;
}

export function computeAnalytics(db: DB) {
  const questionnaire = loadQuestionnaire(db, "any");
  const submissions = db.all<SubmissionRow>(
    "SELECT id, code, submitted_at FROM submissions ORDER BY id",
  );
  const answers = db.all<{ submission_id: number; question_id: number; value: string }>(
    "SELECT submission_id, question_id, value FROM answers",
  );

  const byQuestion = new Map<number, unknown[]>();
  answers.forEach((row) => {
    const list = byQuestion.get(Number(row.question_id)) ?? [];
    list.push(parseJson(row.value, row.value));
    byQuestion.set(Number(row.question_id), list);
  });

  const distributions: DistributionEntry[] = [];
  (questionnaire?.sections ?? []).forEach((section) => {
    section.questions.forEach((question) => {
      const values = byQuestion.get(question.id) ?? [];
      const role = question.config?.analyticsRole ?? null;
      if (["single", "dropdown", "yesno", "multi"].includes(question.type)) {
        const counts = new Map<string, number>();
        values.forEach((value) => {
          const list = Array.isArray(value) ? value.map(String) : [String(value)];
          list.forEach((entry) => {
            if (!entry) return;
            counts.set(entry, (counts.get(entry) ?? 0) + 1);
          });
        });
        const total = values.length || 1;
        distributions.push({
          questionId: question.id,
          label: question.label,
          section: section.title,
          type: question.type,
          role,
          answered: values.length,
          options: [...counts.entries()]
            .map(([value, count]) => ({
              value,
              label: optionLabel(question, value),
              count,
              pct: Number(((count / total) * 100).toFixed(1)),
            }))
            .sort((a, b) => b.count - a.count),
          mean: null,
        });
      } else if (["likert", "linear"].includes(question.type)) {
        const numeric = values.map(Number).filter((value) => !Number.isNaN(value));
        const counts = new Map<string, number>();
        numeric.forEach((value) => counts.set(String(value), (counts.get(String(value)) ?? 0) + 1));
        const total = numeric.length || 1;
        distributions.push({
          questionId: question.id,
          label: question.label,
          section: section.title,
          type: question.type,
          role,
          answered: numeric.length,
          options: [...counts.entries()]
            .map(([value, count]) => ({
              value,
              label: value,
              count,
              pct: Number(((count / total) * 100).toFixed(1)),
            }))
            .sort((a, b) => Number(a.value) - Number(b.value)),
          mean: numeric.length
            ? Number((numeric.reduce((sum, value) => sum + value, 0) / numeric.length).toFixed(2))
            : null,
        });
      } else if (question.type === "numeric") {
        const numeric = values.map(Number).filter((value) => !Number.isNaN(value)).sort((a, b) => a - b);
        const mean = numeric.length
          ? Number((numeric.reduce((sum, value) => sum + value, 0) / numeric.length).toFixed(2))
          : null;
        distributions.push({
          questionId: question.id,
          label: question.label,
          section: section.title,
          type: question.type,
          role,
          answered: numeric.length,
          options: [],
          mean,
        });
      }
    });
  });

  const classification = db.first<{ mahir: number; kurang: number }>(
    `SELECT SUM(CASE WHEN category = 'MAHIR' THEN 1 ELSE 0 END) AS mahir,
            SUM(CASE WHEN category = 'KURANG_MAHIR' THEN 1 ELSE 0 END) AS kurang
     FROM classifications`,
  );

  const groups = db.all<{ grp: string; category: string; total: number; essays: number }>(
    `SELECT a.grp, a.category, COUNT(*) AS total, SUM(CASE WHEN e.id IS NOT NULL THEN 1 ELSE 0 END) AS essays
     FROM assignments a
     LEFT JOIN essays e ON e.submission_id = a.submission_id
     GROUP BY a.grp, a.category`,
  );

  const evaluated = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM evaluations");
  const essayCount = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM essays");
  const assigned = db.first<{ total: number }>("SELECT COUNT(*) AS total FROM assignments");

  const trendRows = db.all<{ day: string; total: number }>(
    `SELECT substr(submitted_at, 1, 10) AS day, COUNT(*) AS total
     FROM submissions GROUP BY day ORDER BY day`,
  );

  const groupSummary = ["A", "B", "C"].map((grp) => {
    const rows = groups.filter((row) => row.grp === grp);
    const mahir = rows.filter((row) => row.category === "MAHIR").reduce((sum, row) => sum + Number(row.total), 0);
    const kurang = rows
      .filter((row) => row.category === "KURANG_MAHIR")
      .reduce((sum, row) => sum + Number(row.total), 0);
    const essays = rows.reduce((sum, row) => sum + Number(row.essays), 0);
    return {
      group: grp,
      mahir,
      kurang,
      total: mahir + kurang,
      completed: essays,
      pending: mahir + kurang - essays,
    };
  });

  const roleDistributions = (role: string) =>
    distributions.filter((entry) => entry.role === role);

  return {
    totals: {
      submissions: submissions.length,
      classified: Number(classification?.mahir ?? 0) + Number(classification?.kurang ?? 0),
      assigned: Number(assigned?.total ?? 0),
      essays: Number(essayCount?.total ?? 0),
      evaluations: Number(evaluated?.total ?? 0),
    },
    classification: {
      mahir: Number(classification?.mahir ?? 0),
      kurang: Number(classification?.kurang ?? 0),
      pending: Math.max(
        submissions.length -
          Number(classification?.mahir ?? 0) -
          Number(classification?.kurang ?? 0),
        0,
      ),
    },
    groups: groupSummary,
    trend: trendRows.map((row) => ({ date: row.day, count: Number(row.total) })),
    distributions,
    aiApps: roleDistributions("ai_apps"),
    sourceFirst: roleDistributions("source_first"),
    sourceSecond: roleDistributions("source_second"),
  };
}
