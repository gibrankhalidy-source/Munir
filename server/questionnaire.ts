import type { DB } from "./db.ts";
import { parseJson } from "./db.ts";

export interface QuestionView {
  id: number;
  section_id: number;
  type: string;
  label: string;
  description: string;
  required: number;
  order_index: number;
  config: Record<string, any>;
  logic: Record<string, any>;
}

export interface SectionView {
  id: number;
  questionnaire_id: number;
  title: string;
  description: string;
  order_index: number;
  logic: Record<string, any>;
  questions: QuestionView[];
}

export type AnswerMap = Record<string, unknown>;

export function mapQuestion(row: Record<string, any>): QuestionView {
  return {
    id: Number(row.id),
    section_id: Number(row.section_id),
    type: String(row.type),
    label: String(row.label),
    description: String(row.description ?? ""),
    required: Number(row.required),
    order_index: Number(row.order_index),
    config: parseJson<Record<string, any>>(row.config, {}),
    logic: parseJson<Record<string, any>>(row.logic, {}),
  };
}

export function loadQuestionnaire(db: DB, status: "published" | "any" = "any") {
  const questionnaire =
    status === "published"
      ? db.first<Record<string, any>>(
          "SELECT * FROM questionnaires WHERE status = 'published' ORDER BY id LIMIT 1",
        )
      : db.first<Record<string, any>>("SELECT * FROM questionnaires ORDER BY id LIMIT 1");
  if (!questionnaire) return null;

  const sections = db.all<Record<string, any>>(
    "SELECT * FROM sections WHERE questionnaire_id = ? ORDER BY order_index, id",
    [questionnaire.id],
  );
  const questions = db.all<Record<string, any>>(
    "SELECT * FROM questions WHERE questionnaire_id = ? ORDER BY section_id, order_index, id",
    [questionnaire.id],
  ).map(mapQuestion);

  return {
    id: Number(questionnaire.id),
    slug: String(questionnaire.slug),
    title: String(questionnaire.title),
    description: String(questionnaire.description ?? ""),
    status: String(questionnaire.status),
    published_at: questionnaire.published_at as string | null,
    sections: sections.map<SectionView>((section) => ({
      id: Number(section.id),
      questionnaire_id: Number(questionnaire.id),
      title: String(section.title),
      description: String(section.description ?? ""),
      order_index: Number(section.order_index),
      logic: parseJson<Record<string, any>>(section.logic, {}),
      questions: questions.filter((question) => question.section_id === Number(section.id)),
    })),
  };
}

export function answersFor(db: DB, submissionId: number): AnswerMap {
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

function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).every(
      (entry) => entry === null || entry === undefined || entry === "",
    );
  }
  return false;
}

export function conditionMet(logic: Record<string, any>, answers: AnswerMap): boolean {
  const showIf = logic?.showIf;
  if (!showIf || !showIf.questionId) return true;
  const raw = answers[String(showIf.questionId)];
  const target = showIf.value;
  const operator = showIf.operator ?? "equals";
  if (Array.isArray(raw)) {
    const values = raw.map(String);
    if (operator === "includes") return values.includes(String(target));
    if (operator === "not_equals") return !values.includes(String(target));
    return values.includes(String(target));
  }
  const value = raw === undefined || raw === null ? "" : String(raw);
  if (operator === "not_equals") return value !== String(target);
  if (operator === "includes") return value.includes(String(target));
  return value === String(target);
}

export function visibleQuestions(
  sections: SectionView[],
  answers: AnswerMap,
): { section: SectionView; questions: QuestionView[] }[] {
  return sections
    .filter((section) => conditionMet(section.logic, answers))
    .map((section) => ({
      section,
      questions: section.questions.filter((question) => conditionMet(question.logic, answers)),
    }))
    .filter((entry) => entry.questions.length > 0);
}

export interface ValidationIssue {
  questionId: number;
  message: string;
}

export function validateAnswers(
  sections: SectionView[],
  answers: AnswerMap,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  visibleQuestions(sections, answers).forEach(({ questions }) => {
    questions.forEach((question) => {
      if (!question.required) return;
      if (isEmpty(answers[String(question.id)])) {
        issues.push({ questionId: question.id, message: "Pertanyaan ini wajib dijawab." });
      }
    });
  });
  return issues;
}

export function stripScreening(sections: SectionView[]): SectionView[] {
  return sections.map((section) => ({
    ...section,
    questions: section.questions.map((question) => {
      const config = { ...question.config };
      delete config.screening;
      return { ...question, config };
    }),
  }));
}
