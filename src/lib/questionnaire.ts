export type AnswerMap = Record<string, unknown>;

export interface Question {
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

export interface Section {
  id: number;
  questionnaire_id: number;
  title: string;
  description: string;
  order_index: number;
  logic: Record<string, any>;
  questions: Question[];
}

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  short_text: "Jawaban singkat",
  long_text: "Jawaban panjang",
  single: "Pilihan tunggal",
  multi: "Pilihan ganda",
  dropdown: "Dropdown",
  likert: "Skala Likert",
  linear: "Skala linear",
  numeric: "Input angka",
  yesno: "Ya / Tidak",
  matrix: "Matriks",
};

export function conditionMet(logic: Record<string, any> | undefined, answers: AnswerMap): boolean {
  const showIf = logic?.showIf;
  if (!showIf || !showIf.questionId) return true;
  const raw = answers[String(showIf.questionId)];
  const target = showIf.value;
  const operator = showIf.operator ?? "equals";

  if (Array.isArray(raw)) {
    const values = raw.map(String);
    if (operator === "not_equals") return !values.includes(String(target));
    return values.includes(String(target));
  }
  const value = raw === undefined || raw === null ? "" : String(raw);
  if (operator === "not_equals") return value !== String(target);
  if (operator === "includes") return value.includes(String(target));
  return value === String(target);
}

export function visibleQuestions(sections: Section[], answers: AnswerMap) {
  return sections
    .filter((section) => conditionMet(section.logic, answers))
    .map((section) => ({
      section,
      questions: section.questions.filter((question) => conditionMet(question.logic, answers)),
    }))
    .filter((entry) => entry.questions.length > 0);
}

export function isEmptyAnswer(value: unknown): boolean {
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

export function formatAnswerValue(question: Question, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) {
    return value.map((entry) => formatAnswerValue(question, entry)).join(", ");
  }
  if (question.type === "matrix" && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([row, column]) => `${row}: ${column}`)
      .join(" · ");
  }
  if (question.type === "likert" || question.type === "linear") {
    return `Skala ${value} dari ${question.config?.scale?.max ?? 5}`;
  }
  const options: { value: string; label: string }[] = Array.isArray(question.config?.options)
    ? question.config.options
    : [];
  const found = options.find((option) => String(option.value) === String(value));
  return found?.label ?? String(value);
}
