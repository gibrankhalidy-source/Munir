import { useEffect, useMemo, useState } from "react";
import { Alert, Confirm, Empty, Spinner, useApi } from "../../components/ui";
import { QuestionField } from "../../components/QuestionField";
import { api } from "../../lib/api";
import { INDICATORS } from "../../lib/indicators";
import { QUESTION_TYPE_LABELS, type Question } from "../../lib/questionnaire";

interface EditorState {
  id?: number;
  sectionId: number;
  type: string;
  label: string;
  description: string;
  required: boolean;
  config: Record<string, any>;
  logic: Record<string, any>;
}

const TYPE_OPTIONS = Object.entries(QUESTION_TYPE_LABELS);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export function Builder() {
  const { data, loading, error, reload } = useApi<any>("/admin/questionnaire");
  const [activeSection, setActiveSection] = useState<number | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [sectionEditor, setSectionEditor] = useState<{ id?: number; title: string; description: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    { type: "question" | "section"; id: number; label: string } | null
  >(null);
  const [preview, setPreview] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({});
  const [dragId, setDragId] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const questionnaire = data?.questionnaire;

  useEffect(() => {
    if (questionnaire && activeSection === null) {
      setActiveSection(questionnaire.sections[0]?.id ?? null);
    }
  }, [questionnaire, activeSection]);

  const current = useMemo(
    () => questionnaire?.sections.find((section: any) => section.id === activeSection) ?? null,
    [questionnaire, activeSection],
  );

  const allQuestions: Question[] = useMemo(
    () =>
      questionnaire
        ? questionnaire.sections.flatMap((section: any) =>
            section.questions.map((question: any) => ({ ...question, sectionTitle: section.title })),
          )
        : [],
    [questionnaire],
  );

  const totalQuestions = allQuestions.length;

  const run = async (fn: () => Promise<void>, message?: string) => {
    setBusy(true);
    setApiError(null);
    try {
      await fn();
      if (message) setNotice(message);
      reload();
    } catch (err: any) {
      setApiError(err.message ?? "Perubahan gagal disimpan.");
    } finally {
      setBusy(false);
    }
  };

  const openNewQuestion = () => {
    if (!current) return;
    setEditor({
      sectionId: current.id,
      type: "short_text",
      label: "",
      description: "",
      required: true,
      config: {},
      logic: {},
    });
  };

  const openEdit = (question: any) => {
    setEditor({
      id: question.id,
      sectionId: question.section_id,
      type: question.type,
      label: question.label,
      description: question.description,
      required: Boolean(question.required),
      config: { ...question.config },
      logic: { ...question.logic },
    });
  };

  const saveQuestion = async () => {
    if (!editor) return;
    if (!editor.label.trim()) {
      setApiError("Teks pertanyaan wajib diisi.");
      return;
    }
    await run(async () => {
      if (editor.id) {
        await api(`/admin/questions/${editor.id}`, {
          method: "PUT",
          body: {
            sectionId: editor.sectionId,
            type: editor.type,
            label: editor.label,
            description: editor.description,
            required: editor.required,
            config: editor.config,
            logic: editor.logic,
          },
        });
      } else {
        await api("/admin/questions", {
          method: "POST",
          body: {
            sectionId: editor.sectionId,
            type: editor.type,
            label: editor.label,
            description: editor.description,
            required: editor.required,
            config: editor.config,
            logic: editor.logic,
          },
        });
      }
      setEditor(null);
      setNotice("Pertanyaan tersimpan.");
    });
  };

  const saveSection = async () => {
    if (!sectionEditor) return;
    if (!sectionEditor.title.trim()) {
      setApiError("Judul bagian wajib diisi.");
      return;
    }
    await run(async () => {
      if (sectionEditor.id) {
        await api(`/admin/sections/${sectionEditor.id}`, {
          method: "PUT",
          body: { title: sectionEditor.title, description: sectionEditor.description },
        });
      } else {
        const response = await api<{ id: number }>("/admin/sections", {
          method: "POST",
          body: { title: sectionEditor.title, description: sectionEditor.description },
        });
        setActiveSection(response.id);
      }
      setSectionEditor(null);
      setNotice("Bagian tersimpan.");
    });
  };

  const reorderQuestions = async (ids: number[]) => {
    if (!current) return;
    await run(async () => {
      await api("/admin/questions/reorder", {
        method: "POST",
        body: { sectionId: current.id, ids },
      });
    });
  };

  const handleDrop = async (targetId: number) => {
    if (!current || dragId === null || dragId === targetId) {
      setDragId(null);
      setDragOver(null);
      return;
    }
    const ids = current.questions.map((question: any) => question.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    setDragId(null);
    setDragOver(null);
    await reorderQuestions(ids);
  };

  const moveSection = async (id: number, direction: -1 | 1) => {
    if (!questionnaire) return;
    const ids = questionnaire.sections.map((section: any) => section.id);
    const index = ids.indexOf(id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    await run(async () => {
      await api("/admin/sections/reorder", { method: "POST", body: { ids } });
    });
  };

  const moveQuestion = async (id: number, direction: -1 | 1) => {
    if (!current) return;
    const ids = current.questions.map((question: any) => question.id);
    const index = ids.indexOf(id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    await reorderQuestions(ids);
  };

  const togglePublish = async () => {
    if (!questionnaire) return;
    await run(async () => {
      await api("/admin/questionnaire/publish", {
        method: "POST",
        body: { status: questionnaire.status === "published" ? "draft" : "published" },
      });
      setNotice(
        questionnaire.status === "published"
          ? "Kuesioner dijadikan draf dan disembunyikan dari responden."
          : "Kuesioner dipublikasikan dan dapat diakses responden.",
      );
    });
  };

  if (loading) return <Spinner label="Memuat instrumen penelitian…" />;
  if (error) return <div className="alert alert--error">{error}</div>;
  if (!questionnaire) return <Empty>Kuesioner tidak ditemukan.</Empty>;

  return (
    <div>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {apiError ? <Alert tone="error">{apiError}</Alert> : null}

      <div className="panel">
        <div className="panel__head" style={{ marginBottom: 12 }}>
          <div>
            <h2>{questionnaire.title}</h2>
            <p>
              {questionnaire.sections.length} bagian · {totalQuestions} butir pertanyaan · status{" "}
              {questionnaire.status === "published" ? "terbit" : "draf"}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn--outline btn--sm" onClick={() => setPreview(true)}>
              Pratinjau
            </button>
            <button
              className="btn btn--primary btn--sm"
              onClick={togglePublish}
              disabled={busy}
            >
              {questionnaire.status === "published" ? "Jadikan Draf" : "Publikasikan"}
            </button>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span
            className={`badge ${
              questionnaire.status === "published" ? "badge--success" : "badge--warning"
            }`}
          >
            {questionnaire.status === "published" ? "Terbit" : "Draf"}
          </span>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Perubahan pada pertanyaan tersimpan langsung; publikasi mengatur visibilitas bagi
            responden.
          </span>
        </div>
      </div>

      <div className="builder">
        <div className="builder__sections">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "4px 6px 10px",
            }}
          >
            <span style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted-light)" }}>
              Bagian
            </span>
            <button
              className="icon-btn"
              onClick={() => setSectionEditor({ title: "", description: "" })}
            >
              + Tambah
            </button>
          </div>

          {questionnaire.sections.map((section: any, index: number) => (
            <div
              key={section.id}
              className="builder__section"
              data-active={section.id === activeSection}
              onClick={() => setActiveSection(section.id)}
            >
              <span style={{ fontSize: 11, color: "var(--muted-light)" }}>
                {String.fromCharCode(65 + index)}
              </span>
              <span style={{ flex: 1, lineHeight: 1.45 }}>
                {section.title.replace(/^Bagian [A-Z] — /, "")}
              </span>
              <span className="count">{section.questions.length}</span>
            </div>
          ))}

          {current ? (
            <div style={{ display: "flex", gap: 4, padding: "10px 6px 0", flexWrap: "wrap" }}>
              <button className="icon-btn" onClick={() => moveSection(current.id, -1)}>
                ↑
              </button>
              <button className="icon-btn" onClick={() => moveSection(current.id, 1)}>
                ↓
              </button>
              <button
                className="icon-btn"
                onClick={() =>
                  setSectionEditor({
                    id: current.id,
                    title: current.title,
                    description: current.description,
                  })
                }
              >
                Ubah
              </button>
              <button
                className="icon-btn icon-btn--danger"
                onClick={() =>
                  setConfirmDelete({ type: "section", id: current.id, label: current.title })
                }
              >
                Hapus
              </button>
            </div>
          ) : null}
        </div>

        <div>
          <div className="panel" style={{ marginBottom: 14 }}>
            <div className="panel__head" style={{ marginBottom: 8 }}>
              <div>
                <h2 style={{ fontSize: 14.5 }}>{current?.title ?? "Pilih bagian"}</h2>
                <p>{current?.description}</p>
              </div>
              <button className="btn btn--primary btn--sm" onClick={openNewQuestion} disabled={!current}>
                + Pertanyaan
              </button>
            </div>
            <p style={{ fontSize: 11.5, color: "var(--muted-light)" }}>
              Tarik pegangan di kiri untuk mengubah urutan pertanyaan. Urutan tersimpan otomatis.
            </p>
          </div>

          {current && current.questions.length === 0 ? (
            <div className="card">
              <Empty>Bagian ini belum memiliki pertanyaan.</Empty>
            </div>
          ) : null}

          {(current?.questions ?? []).map((question: any, index: number) => (
            <div
              className="builder__question"
              key={question.id}
              data-dragging={dragId === question.id}
              data-over={dragOver === question.id}
              draggable
              onDragStart={() => setDragId(question.id)}
              onDragEnd={() => {
                setDragId(null);
                setDragOver(null);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(question.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDrop(question.id);
              }}
            >
              <div className="builder__question-head">
                <span className="drag-handle">⠿</span>
                <div className="builder__question-title">
                  <p>
                    <span style={{ color: "var(--muted-light)", marginRight: 6 }}>{index + 1}.</span>
                    {question.label}
                  </p>
                  <div className="builder__question-meta">
                    <span className="badge">{QUESTION_TYPE_LABELS[question.type] ?? question.type}</span>
                    {question.required ? <span className="badge badge--cyan">Wajib</span> : null}
                    {question.config?.screening?.indicator ? (
                      <span className="badge badge--navy">
                        Indikator: {question.config.screening.indicator}
                      </span>
                    ) : null}
                    {question.logic?.showIf?.questionId ? (
                      <span className="badge badge--warning">Logika bersyarat</span>
                    ) : null}
                  </div>
                </div>
                <div className="builder__question-actions">
                  <button className="icon-btn" onClick={() => moveQuestion(question.id, -1)}>
                    ↑
                  </button>
                  <button className="icon-btn" onClick={() => moveQuestion(question.id, 1)}>
                    ↓
                  </button>
                  <button className="icon-btn" onClick={() => openEdit(question)}>
                    Ubah
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() =>
                      run(async () => {
                        await api(`/admin/questions/${question.id}/duplicate`, { method: "POST" });
                      }, "Pertanyaan diduplikasi.")
                    }
                  >
                    Duplikat
                  </button>
                  <button
                    className="icon-btn icon-btn--danger"
                    onClick={() =>
                      setConfirmDelete({ type: "question", id: question.id, label: question.label })
                    }
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editor ? (
        <QuestionEditor
          editor={editor}
          setEditor={setEditor}
          allQuestions={allQuestions}
          sections={questionnaire.sections}
          busy={busy}
          onCancel={() => setEditor(null)}
          onSave={saveQuestion}
        />
      ) : null}

      {sectionEditor ? (
        <div className="modal-backdrop" onClick={() => setSectionEditor(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h3>{sectionEditor.id ? "Ubah bagian" : "Bagian baru"}</h3>
            <div className="field" style={{ marginTop: 16 }}>
              <label>Judul bagian</label>
              <input
                className="input"
                value={sectionEditor.title}
                onChange={(event) => setSectionEditor({ ...sectionEditor, title: event.target.value })}
                placeholder="Bagian K — Judul bagian"
              />
            </div>
            <div className="field">
              <label>Deskripsi bagian</label>
              <textarea
                className="textarea"
                rows={3}
                value={sectionEditor.description}
                onChange={(event) =>
                  setSectionEditor({ ...sectionEditor, description: event.target.value })
                }
              />
            </div>
            <div className="modal__actions">
              <button className="btn btn--outline btn--sm" onClick={() => setSectionEditor(null)}>
                Batal
              </button>
              <button className="btn btn--primary btn--sm" onClick={saveSection} disabled={busy}>
                Simpan
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {preview ? (
        <div className="modal-backdrop" onClick={() => setPreview(false)}>
          <div className="modal" style={{ maxWidth: 820 }} onClick={(event) => event.stopPropagation()}>
            <div className="panel__head">
              <div>
                <h3>Pratinjau instrumen</h3>
                <p>Tampilan pertanyaan sebagaimana dilihat responden. Jawaban tidak disimpan.</p>
              </div>
              <button className="icon-btn" onClick={() => setPreview(false)}>
                Tutup
              </button>
            </div>
            {questionnaire.sections.map((section: any, index: number) => (
              <div key={section.id} style={{ marginBottom: 24 }}>
                <h4 style={{ fontSize: 13, color: "var(--blue)", marginBottom: 6 }}>
                  Bagian {index + 1} · {section.title}
                </h4>
                <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
                  {section.description}
                </p>
                {section.questions.map((question: any, qIndex: number) => (
                  <div className="question" key={question.id}>
                    <div className="question__label">
                      <span className="question__index">{qIndex + 1}.</span>
                      <span>
                        {question.label}
                        {question.required ? <span className="question__required"> *</span> : null}
                      </span>
                    </div>
                    <div className="question__body">
                      <QuestionField
                        question={question}
                        value={previewAnswers[String(question.id)]}
                        onChange={(value) =>
                          setPreviewAnswers((previous) => ({ ...previous, [String(question.id)]: value }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <Confirm
        open={Boolean(confirmDelete)}
        title={confirmDelete?.type === "section" ? "Hapus bagian" : "Hapus pertanyaan"}
        message={
          confirmDelete?.type === "section"
            ? `Bagian "${confirmDelete?.label}" beserta seluruh pertanyaannya akan dihapus permanen.`
            : `Pertanyaan "${confirmDelete?.label}" akan dihapus dari instrumen.`
        }
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const target = confirmDelete;
          setConfirmDelete(null);
          if (!target) return;
          run(async () => {
            if (target.type === "section") {
              await api(`/admin/sections/${target.id}`, { method: "DELETE" });
              setActiveSection(null);
            } else {
              await api(`/admin/questions/${target.id}`, { method: "DELETE" });
            }
          }, "Data berhasil dihapus.");
        }}
      />
    </div>
  );
}

function QuestionEditor({
  editor,
  setEditor,
  allQuestions,
  sections,
  busy,
  onCancel,
  onSave,
}: {
  editor: EditorState;
  setEditor: (state: EditorState) => void;
  allQuestions: Question[];
  sections: any[];
  busy: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  const options: { value: string; label: string }[] = Array.isArray(editor.config.options)
    ? editor.config.options
    : [];
  const scale = editor.config.scale ?? { min: 1, max: 5, minLabel: "", maxLabel: "" };
  const showOptions = ["single", "multi", "dropdown", "yesno"].includes(editor.type);
  const showScale = ["likert", "linear"].includes(editor.type);
  const showMatrix = editor.type === "matrix";

  const patchConfig = (patch: Record<string, any>) =>
    setEditor({ ...editor, config: { ...editor.config, ...patch } });

  const logicTargetId = editor.logic?.showIf?.questionId;
  const logicTarget = allQuestions.find((question) => question.id === Number(logicTargetId));
  const logicValueOptions: { value: string; label: string }[] = Array.isArray(logicTarget?.config?.options)
    ? logicTarget!.config.options
    : [];

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" style={{ maxWidth: 720 }} onClick={(event) => event.stopPropagation()}>
        <h3>{editor.id ? "Ubah pertanyaan" : "Pertanyaan baru"}</h3>
        <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
          Seluruh perubahan langsung tersimpan ke basis data penelitian.
        </p>

        <div className="field-row" style={{ marginTop: 18 }}>
          <div className="field">
            <label>Bagian</label>
            <select
              className="select"
              value={editor.sectionId}
              onChange={(event) => setEditor({ ...editor, sectionId: Number(event.target.value) })}
            >
              {sections.map((section: any) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Tipe pertanyaan</label>
            <select
              className="select"
              value={editor.type}
              onChange={(event) => {
                const type = event.target.value;
                const config = { ...editor.config };
                if (["single", "multi", "dropdown"].includes(type) && !config.options) {
                  config.options = [
                    { value: "opsi_1", label: "Opsi pertama" },
                    { value: "opsi_2", label: "Opsi kedua" },
                  ];
                }
                if (["likert", "linear"].includes(type) && !config.scale) {
                  config.scale = { min: 1, max: 5, minLabel: "Sangat rendah", maxLabel: "Sangat tinggi" };
                }
                if (type === "matrix" && !config.rows) {
                  config.rows = ["Pernyataan pertama", "Pernyataan kedua"];
                  config.columns = ["Sangat tidak setuju", "Tidak setuju", "Netral", "Setuju", "Sangat setuju"];
                }
                setEditor({ ...editor, type, config });
              }}
            >
              {TYPE_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>Teks pertanyaan</label>
          <textarea
            className="textarea"
            rows={2}
            value={editor.label}
            onChange={(event) => setEditor({ ...editor, label: event.target.value })}
            placeholder="Tuliskan pertanyaan dengan bahasa netral"
          />
        </div>

        <div className="field">
          <label>Deskripsi atau petunjuk (opsional)</label>
          <textarea
            className="textarea"
            rows={2}
            value={editor.description}
            onChange={(event) => setEditor({ ...editor, description: event.target.value })}
          />
        </div>

        <label className="switch" style={{ marginBottom: 18 }}>
          <input
            type="checkbox"
            checked={editor.required}
            onChange={(event) => setEditor({ ...editor, required: event.target.checked })}
          />
          Pertanyaan wajib dijawab
        </label>

        {showOptions ? (
          <div className="field">
            <label>Pilihan jawaban</label>
            {options.map((option, index) => (
              <div className="option-editor" key={index}>
                <input
                  className="input"
                  value={option.label}
                  placeholder="Label pilihan"
                  onChange={(event) => {
                    const next = [...options];
                    next[index] = {
                      value: option.value || slugify(event.target.value),
                      label: event.target.value,
                    };
                    patchConfig({ options: next });
                  }}
                />
                <input
                  className="input"
                  style={{ maxWidth: 130 }}
                  value={option.value}
                  placeholder="nilai"
                  onChange={(event) => {
                    const next = [...options];
                    next[index] = { ...next[index], value: slugify(event.target.value) };
                    patchConfig({ options: next });
                  }}
                />
                <button
                  className="icon-btn icon-btn--danger"
                  onClick={() => patchConfig({ options: options.filter((_, i) => i !== index) })}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              className="btn btn--outline btn--sm"
              onClick={() =>
                patchConfig({
                  options: [
                    ...options,
                    { value: `opsi_${options.length + 1}`, label: `Opsi ${options.length + 1}` },
                  ],
                })
              }
            >
              + Tambah pilihan
            </button>
            <div className="hint">
              Nilai pilihan digunakan untuk penyimpanan dan analisis; label ditampilkan kepada
              responden.
            </div>
          </div>
        ) : null}

        {showScale ? (
          <div className="field">
            <label>Konfigurasi skala</label>
            <div className="field-row field-row--3">
              <div>
                <span className="hint">Nilai minimum</span>
                <input
                  className="input"
                  type="number"
                  value={scale.min}
                  onChange={(event) =>
                    patchConfig({ scale: { ...scale, min: Number(event.target.value) } })
                  }
                />
              </div>
              <div>
                <span className="hint">Nilai maksimum</span>
                <input
                  className="input"
                  type="number"
                  value={scale.max}
                  onChange={(event) =>
                    patchConfig({ scale: { ...scale, max: Number(event.target.value) } })
                  }
                />
              </div>
              <div>
                <span className="hint">Label maksimum</span>
                <input
                  className="input"
                  value={scale.maxLabel ?? ""}
                  onChange={(event) =>
                    patchConfig({ scale: { ...scale, maxLabel: event.target.value } })
                  }
                />
              </div>
            </div>
            <div style={{ marginTop: 8 }}>
              <span className="hint">Label minimum</span>
              <input
                className="input"
                value={scale.minLabel ?? ""}
                onChange={(event) => patchConfig({ scale: { ...scale, minLabel: event.target.value } })}
              />
            </div>
          </div>
        ) : null}

        {showMatrix ? (
          <div className="field">
            <label>Baris dan kolom matriks</label>
            <div className="field-row">
              <div>
                <span className="hint">Baris (satu per baris)</span>
                <textarea
                  className="textarea"
                  rows={4}
                  value={(editor.config.rows ?? []).join("\n")}
                  onChange={(event) =>
                    patchConfig({ rows: event.target.value.split("\n").filter((line) => line.trim()) })
                  }
                />
              </div>
              <div>
                <span className="hint">Kolom (satu per baris)</span>
                <textarea
                  className="textarea"
                  rows={4}
                  value={(editor.config.columns ?? []).join("\n")}
                  onChange={(event) =>
                    patchConfig({
                      columns: event.target.value.split("\n").filter((line) => line.trim()),
                    })
                  }
                />
              </div>
            </div>
          </div>
        ) : null}

        <div className="field" style={{ borderTop: "1px solid var(--gray-line)", paddingTop: 16 }}>
          <label>Indikator profisiensi (untuk klasifikasi)</label>
          <select
            className="select"
            value={editor.config?.screening?.indicator ?? ""}
            onChange={(event) => {
              const indicator = event.target.value;
              if (!indicator) {
                const config = { ...editor.config };
                delete config.screening;
                setEditor({ ...editor, config });
                return;
              }
              patchConfig({
                screening: {
                  indicator,
                  points: editor.config?.screening?.points ?? {},
                },
              });
            }}
          >
            <option value="">Bukan indikator klasifikasi</option>
            {INDICATORS.map((indicator) => (
              <option key={indicator.key} value={indicator.key}>
                {indicator.label}
              </option>
            ))}
          </select>
          <div className="hint">
            Skala Likert/linear dinormalisasi otomatis. Untuk pilihan ganda, isi bobot 0–1 pada
            kolom di bawah.
          </div>
        </div>

        {editor.config?.screening && showOptions ? (
          <div className="field">
            <label>Bobot jawaban (0 – 1)</label>
            {options.map((option) => (
              <div className="option-editor" key={option.value}>
                <span style={{ flex: 1, fontSize: 12.5 }}>{option.label}</span>
                <input
                  className="input"
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  style={{ maxWidth: 100 }}
                  value={editor.config.screening.points?.[option.value] ?? 0}
                  onChange={(event) =>
                    patchConfig({
                      screening: {
                        ...editor.config.screening,
                        points: {
                          ...(editor.config.screening.points ?? {}),
                          [option.value]: Number(event.target.value),
                        },
                      },
                    })
                  }
                />
              </div>
            ))}
          </div>
        ) : null}

        <div className="field" style={{ borderTop: "1px solid var(--gray-line)", paddingTop: 16 }}>
          <label>Logika bersyarat</label>
          <div className="field-row field-row--3">
            <select
              className="select"
              value={logicTargetId ?? ""}
              onChange={(event) => {
                const questionId = Number(event.target.value);
                setEditor({
                  ...editor,
                  logic: questionId
                    ? { showIf: { questionId, operator: "equals", value: "" } }
                    : {},
                });
              }}
            >
              <option value="">Selalu tampil</option>
              {allQuestions
                .filter((question) => question.id !== editor.id)
                .map((question) => (
                  <option key={question.id} value={question.id}>
                    {question.label.slice(0, 60)}
                  </option>
                ))}
            </select>
            <select
              className="select"
              value={editor.logic?.showIf?.operator ?? "equals"}
              disabled={!logicTargetId}
              onChange={(event) =>
                setEditor({
                  ...editor,
                  logic: {
                    showIf: { ...editor.logic.showIf, operator: event.target.value },
                  },
                })
              }
            >
              <option value="equals">Sama dengan</option>
              <option value="not_equals">Tidak sama dengan</option>
              <option value="includes">Termasuk salah satu</option>
            </select>
            {logicValueOptions.length ? (
              <select
                className="select"
                value={editor.logic?.showIf?.value ?? ""}
                disabled={!logicTargetId}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    logic: { showIf: { ...editor.logic.showIf, value: event.target.value } },
                  })
                }
              >
                <option value="">Pilih nilai</option>
                {logicValueOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="input"
                placeholder="Nilai pembanding"
                value={editor.logic?.showIf?.value ?? ""}
                disabled={!logicTargetId}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    logic: { showIf: { ...editor.logic.showIf, value: event.target.value } },
                  })
                }
              />
            )}
          </div>
          <div className="hint">
            Pertanyaan hanya ditampilkan apabila jawaban pada pertanyaan acuan sesuai nilai
            pembanding.
          </div>
        </div>

        <div className="modal__actions">
          <button className="btn btn--outline btn--sm" onClick={onCancel}>
            Batal
          </button>
          <button className="btn btn--primary btn--sm" onClick={onSave} disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan pertanyaan"}
          </button>
        </div>
      </div>
    </div>
  );
}
