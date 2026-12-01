import { useMemo, useState } from "react";
import { QuestionField } from "../components/QuestionField";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { Alert, Spinner, useApi } from "../components/ui";
import { api } from "../lib/api";
import { navigateTo } from "../lib/router";
import {
  formatAnswerValue,
  isEmptyAnswer,
  visibleQuestions,
  type AnswerMap,
  type Question,
} from "../lib/questionnaire";

type Phase = "consent" | "form" | "review" | "done";

export function Survey() {
  const { data, loading, error } = useApi<any>("/public/questionnaire");
  const [phase, setPhase] = useState<Phase>("consent");
  const [consent, setConsent] = useState(false);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ code: string } | null>(null);

  const sections = data?.questionnaire?.sections ?? [];
  const research = data?.research ?? {};
  const intro = data?.intro ?? {};

  const visible = useMemo(() => visibleQuestions(sections, answers), [sections, answers]);
  const current = visible[Math.min(step, Math.max(visible.length - 1, 0))];
  const totalQuestions = visible.reduce((sum, entry) => sum + entry.questions.length, 0);
  const answeredCount = visible.reduce(
    (sum, entry) =>
      sum + entry.questions.filter((question) => !isEmptyAnswer(answers[String(question.id)])).length,
    0,
  );
  const progress = visible.length
    ? Math.round(((Math.min(step, visible.length - 1) + 1) / visible.length) * 100)
    : 0;

  const setAnswer = (questionId: number, value: unknown) => {
    setAnswers((previous) => ({ ...previous, [String(questionId)]: value }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[String(questionId)];
      return next;
    });
  };

  const validateStep = (): boolean => {
    if (!current) return true;
    const nextErrors: Record<string, string> = {};
    current.questions.forEach((question) => {
      if (question.required && isEmptyAnswer(answers[String(question.id)])) {
        nextErrors[String(question.id)] = "Pertanyaan ini wajib dijawab.";
      }
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstId = Object.keys(nextErrors)[0];
      document.getElementById(`question-${firstId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload: AnswerMap = {};
      visible.forEach((entry) => {
        entry.questions.forEach((question) => {
          const value = answers[String(question.id)];
          if (!isEmptyAnswer(value)) payload[String(question.id)] = value;
        });
      });
      const response = await api<{ code: string }>("/public/submissions", {
        method: "POST",
        body: { answers: payload, consent: true },
      });
      setResult(response);
      setPhase("done");
      window.scrollTo({ top: 0 });
    } catch (err: any) {
      setSubmitError(err.message ?? "Jawaban gagal dikirim.");
      if (Array.isArray(err.payload?.issues) && err.payload.issues.length > 0) {
        const issues: Record<string, string> = {};
        err.payload.issues.forEach((issue: any) => {
          issues[String(issue.questionId)] = issue.message;
        });
        setErrors(issues);
        setPhase("form");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <Spinner label="Memuat kuesioner penelitian…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--navy)" }}>
        <div className="container" style={{ paddingTop: 140, paddingBottom: 80 }}>
          <div className="card" style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: 19 }}>Kuesioner belum tersedia</h2>
            <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 8, lineHeight: 1.7 }}>
              {error ?? "Instrumen penelitian belum dipublikasikan oleh tim peneliti."}
            </p>
            <button className="btn btn--outline btn--sm" style={{ marginTop: 18 }} onClick={() => navigateTo("/")}>
              Kembali ke beranda
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="survey">
      <SiteNav shortTitle={research.shortTitle ?? "Paradoks Kecerdasan Generatif"} />

      <div className="survey__header">
        <div className="container">
          <span className="eyebrow" style={{ color: "var(--cyan)" }}>
            Instrumen Penelitian
          </span>
          <h1>{research.title}</h1>
          <p>
            {data.questionnaire.title} · {visible.length} bagian · ± {research.estimatedMinutes ?? 12}{" "}
            menit · {totalQuestions} butir pertanyaan
          </p>
        </div>
      </div>

      <div className="survey__body">
        <div className="container">
          {phase === "consent" ? (
            <div className="consent-gate">
              <span className="eyebrow">Informed Consent</span>
              <h2 style={{ marginTop: 14 }}>Persetujuan partisipasi</h2>
              <p style={{ color: "var(--muted)", fontSize: 14, lineHeight: 1.8 }}>
                {intro.intro ??
                  "Mohon membaca penjelasan berikut sebelum memulai pengisian kuesioner penelitian."}
              </p>

              <div className="consent-gate__block">
                <h3>Tujuan penelitian</h3>
                <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.8 }}>
                  {research.consent}
                </p>
              </div>

              <div className="consent-gate__block">
                <h3>Kerahasiaan dan penggunaan data</h3>
                <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.8 }}>
                  {research.privacy}
                </p>
              </div>

              <div className="consent-gate__block">
                <h3>Hak responden</h3>
                <ul className="check-list">
                  {(research.rights ?? []).map((right: string, index: number) => (
                    <li key={index}>{right}</li>
                  ))}
                </ul>
              </div>

              <div className="consent-gate__block">
                <h3>Petunjuk pengisian</h3>
                <ul className="check-list">
                  {(research.instructions ?? []).map((instruction: string, index: number) => (
                    <li key={index}>{instruction}</li>
                  ))}
                </ul>
              </div>

              <label className="consent-check">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>
                  {intro.consentLabel ?? "Saya menyatakan bersedia berpartisipasi dalam penelitian ini."}{" "}
                  Saya memahami bahwa partisipasi bersifat sukarela dan data saya digunakan untuk
                  kepentingan akademik.
                </span>
              </label>

              <div style={{ display: "flex", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
                <button
                  className="btn btn--primary"
                  disabled={!consent}
                  onClick={() => {
                    setPhase("form");
                    setStep(0);
                  }}
                >
                  Mulai Mengisi
                </button>
                <button className="btn btn--outline" onClick={() => navigateTo("/")}>
                  Kembali
                </button>
              </div>
            </div>
          ) : null}

          {phase === "form" && current ? (
            <div className="survey__layout">
              <aside className="survey__progress">
                <span className="eyebrow">Progres</span>
                <div className="progress-bar">
                  <span style={{ width: `${progress}%` }} />
                </div>
                <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
                  {answeredCount} dari {totalQuestions} pertanyaan terjawab
                </p>
                <ol className="steps">
                  {visible.map((entry, index) => (
                    <li key={entry.section.id}>
                      <button
                        data-active={index === step}
                        data-done={index < step}
                        onClick={() => {
                          if (index <= step || validateStep()) setStep(index);
                        }}
                      >
                        <small>Bagian {index + 1}</small>
                        {entry.section.title.replace(/^Bagian [A-Z] — /, "")}
                      </button>
                    </li>
                  ))}
                </ol>
              </aside>

              <div>
                <div className="survey__panel">
                  <span className="eyebrow">
                    Bagian {step + 1} dari {visible.length}
                  </span>
                  <h2 style={{ marginTop: 12 }}>{current.section.title}</h2>
                  <p className="section-desc">{current.section.description}</p>

                  <div style={{ marginTop: 10 }}>
                    {current.questions.map((question: Question, index: number) => {
                      const value = answers[String(question.id)];
                      const hasError = Boolean(errors[String(question.id)]);
                      return (
                        <div
                          className={`question${hasError ? " question--error" : ""}`}
                          key={question.id}
                          id={`question-${question.id}`}
                        >
                          <div className="question__label">
                            <span className="question__index">{index + 1}.</span>
                            <span>
                              {question.label}
                              {question.required ? <span className="question__required"> *</span> : null}
                            </span>
                          </div>
                          {question.description ? (
                            <p className="question__desc">{question.description}</p>
                          ) : null}
                          <div className="question__body">
                            <QuestionField
                              question={question}
                              value={value}
                              onChange={(next) => setAnswer(question.id, next)}
                            />
                          </div>
                          {hasError ? (
                            <p className="question__error">{errors[String(question.id)]}</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <div className="survey__nav">
                    <button
                      className="btn btn--outline"
                      onClick={() => (step === 0 ? setPhase("consent") : setStep(step - 1))}
                    >
                      Sebelumnya
                    </button>
                    <button
                      className="btn btn--primary"
                      onClick={() => {
                        if (!validateStep()) return;
                        if (step + 1 < visible.length) {
                          setStep(step + 1);
                          window.scrollTo({ top: 120, behavior: "smooth" });
                        } else {
                          setPhase("review");
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }}
                    >
                      {step + 1 < visible.length ? "Lanjutkan" : "Tinjau Jawaban"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {phase === "review" ? (
            <div className="consent-gate">
              <span className="eyebrow">Peninjauan</span>
              <h2 style={{ marginTop: 12 }}>Periksa jawaban Anda</h2>
              <p style={{ color: "var(--muted)", fontSize: 13.5, marginTop: 6 }}>
                Jawaban belum terkirim. Anda masih dapat kembali dan memperbaiki sebelum mengirimkan.
              </p>

              {submitError ? (
                <div style={{ marginTop: 18 }}>
                  <Alert tone="error">{submitError}</Alert>
                </div>
              ) : null}

              <div style={{ marginTop: 22 }}>
                {visible.map((entry) => (
                  <div key={entry.section.id} style={{ marginBottom: 26 }}>
                    <h3 style={{ fontSize: 14, marginBottom: 10 }}>{entry.section.title}</h3>
                    <dl className="review-list">
                      {entry.questions.map((question) => (
                        <div className="review-item" key={question.id}>
                          <dt>{question.label}</dt>
                          <dd>{formatAnswerValue(question, answers[String(question.id)])}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
                <button className="btn btn--outline" onClick={() => setPhase("form")}>
                  Perbaiki Jawaban
                </button>
                <button className="btn btn--primary" onClick={submit} disabled={submitting}>
                  {submitting ? "Mengirim…" : "Kirim Jawaban"}
                </button>
              </div>
            </div>
          ) : null}

          {phase === "done" && result ? (
            <div className="consent-gate">
              <span className="eyebrow">Terima Kasih</span>
              <h2 style={{ marginTop: 12 }}>Jawaban Anda telah tercatat</h2>
              <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 8, lineHeight: 1.8 }}>
                Partisipasi Anda tersimpan dalam basis data penelitian. Simpan kode responden di
                bawah ini untuk mengakses tahap eksperimen dan pengumpulan esai.
              </p>

              <div className="code-box" style={{ marginTop: 22 }}>
                <span>{result.code}</span>
                <button
                  className="btn btn--cyan btn--sm"
                  onClick={() => navigator.clipboard?.writeText(result.code)}
                >
                  Salin kode
                </button>
              </div>

              <div className="consent-box" style={{ marginTop: 18 }}>
                <strong>Catatan penting</strong>
                Kode ini bersifat anonim dan tidak terhubung dengan identitas pribadi Anda. Gunakan
                kode yang sama saat membuka Portal Responden. Penugasan kelompok eksperimen
                ditetapkan oleh tim peneliti melalui prosedur acak berlapis; apabila penugasan belum
                tersedia, silakan periksa kembali beberapa waktu kemudian.
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 22, flexWrap: "wrap" }}>
                <button className="btn btn--primary" onClick={() => navigateTo("/portal")}>
                  Buka Portal Responden
                </button>
                <button className="btn btn--outline" onClick={() => navigateTo("/")}>
                  Kembali ke beranda
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <SiteFooter research={research} team={[]} />
    </div>
  );
}
