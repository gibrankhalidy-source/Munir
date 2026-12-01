import type { DB } from "./db.ts";
import { nowIso, parseJson } from "./db.ts";
import {
  conditionMet,
  type AnswerMap,
  type QuestionView,
  type SectionView,
} from "./questionnaire.ts";

export interface ClassificationConfig {
  weights: Record<string, number>;
  threshold: number;
  note?: string;
}

export const INDICATOR_LABELS: Record<string, string> = {
  experience: "Pengalaman penggunaan Generative AI",
  frequency: "Frekuensi penggunaan",
  duration: "Durasi penggunaan",
  training: "Pelatihan atau lokakarya",
  prompt_understanding: "Pemahaman prompt engineering",
  prompt_formulation: "Kemampuan menyusun prompt rinci",
  output_evaluation: "Kemampuan menilai keluaran AI",
  verification: "Kemampuan verifikasi informasi",
  confidence: "Kepercayaan diri menggunakan AI",
  modification: "Kemampuan mengembangkan saran AI",
};

export interface BreakdownEntry {
  indicator: string;
  label: string;
  weight: number;
  point: number;
  weighted: number;
}

export interface ClassificationResult {
  score: number;
  category: "MAHIR" | "KURANG_MAHIR";
  breakdown: BreakdownEntry[];
  answeredWeight: number;
  threshold: number;
}

function optionPoints(question: QuestionView, value: unknown): number | null {
  const screening = question.config?.screening;
  if (!screening) return null;
  const raw = value;
  if (raw === null || raw === undefined || raw === "") return null;

  if (question.type === "likert" || question.type === "linear") {
    const min = Number(question.config?.scale?.min ?? 1);
    const max = Number(question.config?.scale?.max ?? 5);
    const numeric = Number(raw);
    if (Number.isNaN(numeric)) return null;
    if (max === min) return 0;
    return Math.max(0, Math.min(1, (numeric - min) / (max - min)));
  }

  const points = screening.points as Record<string, number> | undefined;
  if (points && typeof raw === "string" && raw in points) {
    return Math.max(0, Math.min(1, Number(points[raw])));
  }

  const options: { value: string }[] = Array.isArray(question.config?.options)
    ? question.config.options
    : [];
  const index = options.findIndex((option) => option.value === String(raw));
  if (index < 0 || options.length < 2) return null;
  return index / (options.length - 1);
}

export function classify(
  sections: SectionView[],
  answers: AnswerMap,
  config: ClassificationConfig,
): ClassificationResult {
  const weights = config.weights ?? {};
  const breakdown: BreakdownEntry[] = [];
  let weightedSum = 0;
  let answeredWeight = 0;
  let totalWeight = 0;

  sections.forEach((section) => {
    if (!conditionMet(section.logic, answers)) return;
    section.questions.forEach((question) => {
      if (!conditionMet(question.logic, answers)) return;
      const indicator = question.config?.screening?.indicator;
      if (!indicator) return;
      const weight = Number(weights[indicator] ?? 0);
      totalWeight += weight;
      const point = optionPoints(question, answers[String(question.id)]);
      if (point === null) return;
      answeredWeight += weight;
      weightedSum += weight * point;
      breakdown.push({
        indicator,
        label: INDICATOR_LABELS[indicator] ?? indicator,
        weight,
        point: Number(point.toFixed(4)),
        weighted: Number((weight * point).toFixed(4)),
      });
    });
  });

  const score = answeredWeight > 0 ? (weightedSum / answeredWeight) * 100 : 0;
  const threshold = Number(config.threshold ?? 60);
  return {
    score: Number(score.toFixed(2)),
    category: score >= threshold ? "MAHIR" : "KURANG_MAHIR",
    breakdown,
    answeredWeight,
    threshold,
  };
}

export function recomputeClassification(
  db: DB,
  submissionId: number,
  sections: SectionView[],
): ClassificationResult | null {
  const answers = loadAnswers(db, submissionId);
  const config = parseJson<ClassificationConfig>(
    db.first<{ value: string }>("SELECT value FROM settings WHERE key = 'classification'")?.value ?? "",
    { weights: {}, threshold: 60 },
  );
  const result = classify(sections, answers, config);
  saveClassification(db, submissionId, result, false);
  return result;
}

export function loadAnswers(db: DB, submissionId: number): AnswerMap {
  const rows = db.all<{ question_id: number; value: string }>(
    "SELECT question_id, value FROM answers WHERE submission_id = ?",
    [submissionId],
  );
  const map: AnswerMap = {};
  rows.forEach((row) => {
    map[String(row.question_id)] = parseJson<unknown>(row.value, row.value);
  });
  return map;
}

export function saveClassification(
  db: DB,
  submissionId: number,
  result: ClassificationResult,
  override: boolean,
  note = "",
): void {
  db.run(
    `INSERT INTO classifications (submission_id, score, category, breakdown, computed_at, override, note)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(submission_id) DO UPDATE SET
       score = excluded.score,
       category = excluded.category,
       breakdown = excluded.breakdown,
       computed_at = excluded.computed_at,
       override = excluded.override,
       note = excluded.note`,
    [
      submissionId,
      result.score,
      result.category,
      JSON.stringify({ entries: result.breakdown, answeredWeight: result.answeredWeight, threshold: result.threshold }),
      nowIso(),
      override ? 1 : 0,
      note,
    ],
  );
}
