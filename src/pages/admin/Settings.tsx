import { useEffect, useState, type ReactNode } from "react";
import { Alert, Spinner, useApi } from "../../components/ui";
import { api } from "../../lib/api";

const TABS = [
  { key: "research", label: "Identitas penelitian" },
  { key: "methodology", label: "Metodologi" },
  { key: "dimensions", label: "Dimensi" },
  { key: "team", label: "Tim peneliti" },
  { key: "groups", label: "Kelompok eksperimen" },
  { key: "experiment", label: "Topik & instruksi esai" },
  { key: "questionnaire_intro", label: "Pengantar kuesioner" },
];

function Field({
  label,
  value,
  onChange,
  textarea,
  rows = 3,
  hint,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  textarea?: boolean;
  rows?: number;
  hint?: string;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {textarea ? (
        <textarea
          className="textarea"
          rows={rows}
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          className="input"
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

function StringList({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  hint?: string;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {value.map((item, index) => (
        <div key={index} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "flex-start" }}>
          <textarea
            className="textarea"
            rows={2}
            value={item}
            onChange={(event) => {
              const next = [...value];
              next[index] = event.target.value;
              onChange(next);
            }}
          />
          <button
            className="icon-btn icon-btn--danger"
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <button className="btn btn--outline btn--sm" onClick={() => onChange([...value, ""])}>
        + Tambah item
      </button>
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

export function Settings() {
  const { data, loading, error } = useApi<any>("/admin/settings");
  const [tab, setTab] = useState("research");
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) setDraft(JSON.parse(JSON.stringify(data.settings)));
  }, [data]);

  if (loading) return <Spinner label="Memuat pengaturan penelitian…" />;
  if (error) return <div className="alert alert--error">{error}</div>;
  if (!draft.research) return null;

  const research = draft.research ?? {};
  const methodology = draft.methodology ?? {};
  const dimensions: any[] = draft.dimensions ?? [];
  const team: any[] = draft.team ?? [];
  const groups = draft.groups ?? {};
  const experiment = draft.experiment ?? {};
  const intro = draft.questionnaire_intro ?? {};

  const patch = (key: string, value: any) => setDraft({ ...draft, [key]: value });
  const patchResearch = (patchValue: Record<string, any>) =>
    patch("research", { ...research, ...patchValue });

  const save = async (key: string) => {
    setSaving(true);
    setSaveError(null);
    setMessage(null);
    try {
      await api(`/admin/settings/${key}`, { method: "PUT", body: draft[key] });
      setMessage("Pengaturan tersimpan dan langsung diterapkan pada situs publik.");
    } catch (err: any) {
      setSaveError(err.message ?? "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {message ? <Alert tone="success">{message}</Alert> : null}
      {saveError ? <Alert tone="error">{saveError}</Alert> : null}

      <div className="tabs">
        {TABS.map((entry) => (
          <button key={entry.key} data-active={tab === entry.key} onClick={() => setTab(entry.key)}>
            {entry.label}
          </button>
        ))}
      </div>

      <div className="panel">
        {tab === "research" ? (
          <>
            <PanelHead
              title="Identitas dan narasi penelitian"
              description="Seluruh teks berikut tampil pada halaman publik dan dapat diperbarui tanpa mengubah kode sumber."
              onSave={() => save("research")}
              saving={saving}
            />
            <Field label="Judul penelitian" value={research.title} onChange={(value) => patchResearch({ title: value })} textarea rows={2} />
            <div className="field-row">
              <Field label="Judul singkat" value={research.shortTitle} onChange={(value) => patchResearch({ shortTitle: value })} />
              <Field label="Tema penelitian" value={research.theme} onChange={(value) => patchResearch({ theme: value })} />
            </div>
            <Field label="Subjudul" value={research.tagline} onChange={(value) => patchResearch({ tagline: value })} />
            <div className="field-row">
              <Field label="Program" value={research.program} onChange={(value) => patchResearch({ program: value })} />
              <Field label="Tahun" value={research.year} onChange={(value) => patchResearch({ year: value })} />
            </div>
            <div className="field-row">
              <Field label="Institusi" value={research.institution} onChange={(value) => patchResearch({ institution: value })} />
              <Field label="Fakultas" value={research.faculty} onChange={(value) => patchResearch({ faculty: value })} />
            </div>
            <Field label="Abstrak ringkas" value={research.abstract} onChange={(value) => patchResearch({ abstract: value })} textarea rows={4} />
            <StringList
              label="Paragraf latar belakang"
              value={research.introduction ?? []}
              onChange={(value) => patchResearch({ introduction: value })}
            />
            <StringList
              label="Tujuan penelitian"
              value={research.objectives ?? []}
              onChange={(value) => patchResearch({ objectives: value })}
            />
            <div className="field-row">
              <Field label="Target responden" value={research.targetRespondents} onChange={(value) => patchResearch({ targetRespondents: value })} />
              <Field
                label="Estimasi waktu (menit)"
                value={research.estimatedMinutes}
                onChange={(value) => patchResearch({ estimatedMinutes: Number(value) || 0 })}
              />
            </div>
            <Field label="Pernyataan informed consent" value={research.consent} onChange={(value) => patchResearch({ consent: value })} textarea rows={4} />
            <Field label="Pernyataan privasi" value={research.privacy} onChange={(value) => patchResearch({ privacy: value })} textarea rows={4} />
            <StringList
              label="Petunjuk pengisian"
              value={research.instructions ?? []}
              onChange={(value) => patchResearch({ instructions: value })}
            />
            <StringList
              label="Pernyataan kerahasiaan"
              value={research.confidentiality ?? []}
              onChange={(value) => patchResearch({ confidentiality: value })}
            />
            <StringList
              label="Hak responden"
              value={research.rights ?? []}
              onChange={(value) => patchResearch({ rights: value })}
            />
            <div className="field-row field-row--3">
              <Field label="Surel kontak" value={research.contact?.email} onChange={(value) => patchResearch({ contact: { ...research.contact, email: value } })} />
              <Field label="Telepon" value={research.contact?.phone} onChange={(value) => patchResearch({ contact: { ...research.contact, phone: value } })} />
              <Field label="Alamat" value={research.contact?.address} onChange={(value) => patchResearch({ contact: { ...research.contact, address: value } })} />
            </div>
          </>
        ) : null}

        {tab === "methodology" ? (
          <>
            <PanelHead
              title="Informasi metodologi"
              description="Bagian ini tampil pada seksi metodologi di halaman publik."
              onSave={() => save("methodology")}
              saving={saving}
            />
            <div className="field-row">
              <Field label="Pendekatan" value={methodology.approach} onChange={(value) => patch("methodology", { ...methodology, approach: value })} />
              <Field label="Metode" value={methodology.method} onChange={(value) => patch("methodology", { ...methodology, method: value })} />
            </div>
            <Field label="Subjek penelitian" value={methodology.subjects} onChange={(value) => patch("methodology", { ...methodology, subjects: value })} />
            <Field label="Instrumen" value={methodology.instrument} onChange={(value) => patch("methodology", { ...methodology, instrument: value })} textarea rows={2} />
            <Field label="Pengumpulan data" value={methodology.dataCollection} onChange={(value) => patch("methodology", { ...methodology, dataCollection: value })} />
            <Field label="Analisis" value={methodology.analysis} onChange={(value) => patch("methodology", { ...methodology, analysis: value })} />
            <div className="field-row">
              <Field label="Sampling" value={methodology.sampling} onChange={(value) => patch("methodology", { ...methodology, sampling: value })} />
              <Field label="Periode" value={methodology.period} onChange={(value) => patch("methodology", { ...methodology, period: value })} />
            </div>
            <Field label="Catatan metodologis" value={methodology.note} onChange={(value) => patch("methodology", { ...methodology, note: value })} textarea rows={3} />
          </>
        ) : null}

        {tab === "dimensions" ? (
          <>
            <PanelHead
              title="Dimensi penelitian"
              description="Tujuh dimensi ditampilkan pada kartu fokus penelitian. Judul dan deskripsi dapat disunting."
              onSave={() => save("dimensions")}
              saving={saving}
            />
            {dimensions.map((dimension: any, index: number) => (
              <div className="card" key={index} style={{ marginBottom: 12 }}>
                <div className="field-row field-row--3">
                  <Field
                    label="Kode"
                    value={dimension.code}
                    onChange={(value) => {
                      const next = [...dimensions];
                      next[index] = { ...dimension, code: value };
                      patch("dimensions", next);
                    }}
                  />
                  <div style={{ gridColumn: "span 2" }}>
                    <Field
                      label="Nama dimensi"
                      value={dimension.name}
                      onChange={(value) => {
                        const next = [...dimensions];
                        next[index] = { ...dimension, name: value };
                        patch("dimensions", next);
                      }}
                    />
                  </div>
                </div>
                <Field
                  label="Deskripsi"
                  value={dimension.desc}
                  textarea
                  rows={2}
                  onChange={(value) => {
                    const next = [...dimensions];
                    next[index] = { ...dimension, desc: value };
                    patch("dimensions", next);
                  }}
                />
                <button
                  className="btn btn--danger btn--sm"
                  onClick={() => patch("dimensions", dimensions.filter((_, i) => i !== index))}
                >
                  Hapus dimensi
                </button>
              </div>
            ))}
            <button
              className="btn btn--outline btn--sm"
              onClick={() =>
                patch("dimensions", [
                  ...dimensions,
                  { code: `D${dimensions.length + 1}`, name: "Dimensi baru", desc: "" },
                ])
              }
            >
              + Tambah dimensi
            </button>
          </>
        ) : null}

        {tab === "team" ? (
          <>
            <PanelHead
              title="Tim peneliti"
              description="Nama, peran, dan afiliasi tim ditampilkan pada halaman publik serta footer."
              onSave={() => save("team")}
              saving={saving}
            />
            {team.map((member: any, index: number) => (
              <div className="card" key={index} style={{ marginBottom: 12 }}>
                <div className="field-row">
                  <Field
                    label="Nama"
                    value={member.name}
                    onChange={(value) => {
                      const next = [...team];
                      next[index] = { ...member, name: value };
                      patch("team", next);
                    }}
                  />
                  <Field
                    label="Peran"
                    value={member.role}
                    onChange={(value) => {
                      const next = [...team];
                      next[index] = { ...member, role: value };
                      patch("team", next);
                    }}
                  />
                </div>
                <div className="field-row">
                  <Field
                    label="Afiliasi"
                    value={member.affiliation}
                    onChange={(value) => {
                      const next = [...team];
                      next[index] = { ...member, affiliation: value };
                      patch("team", next);
                    }}
                  />
                  <Field
                    label="Fokus tugas"
                    value={member.focus}
                    onChange={(value) => {
                      const next = [...team];
                      next[index] = { ...member, focus: value };
                      patch("team", next);
                    }}
                  />
                </div>
                <button
                  className="btn btn--danger btn--sm"
                  onClick={() => patch("team", team.filter((_, i) => i !== index))}
                >
                  Hapus anggota
                </button>
              </div>
            ))}
            <button
              className="btn btn--outline btn--sm"
              onClick={() =>
                patch("team", [
                  ...team,
                  { name: "Nama Anggota", role: "Anggota Peneliti", affiliation: "", focus: "" },
                ])
              }
            >
              + Tambah anggota
            </button>
          </>
        ) : null}

        {tab === "groups" ? (
          <>
            <PanelHead
              title="Instruksi kelompok eksperimen"
              description="Instruksi ini ditampilkan pada portal responden sesuai kelompok yang ditugaskan."
              onSave={() => save("groups")}
              saving={saving}
            />
            {["A", "B", "C"].map((key) => (
              <div className="card" key={key} style={{ marginBottom: 16 }}>
                <h3 style={{ fontSize: 14, marginBottom: 10 }}>Kelompok {key}</h3>
                <Field
                  label="Nama kondisi"
                  value={groups[key]?.name}
                  onChange={(value) =>
                    patch("groups", { ...groups, [key]: { ...groups[key], name: value } })
                  }
                />
                <Field
                  label="Instruksi"
                  value={groups[key]?.instruction}
                  textarea
                  rows={4}
                  onChange={(value) =>
                    patch("groups", { ...groups, [key]: { ...groups[key], instruction: value } })
                  }
                />
                <StringList
                  label="Ketentuan pelaksanaan"
                  value={groups[key]?.requirements ?? []}
                  onChange={(value) =>
                    patch("groups", { ...groups, [key]: { ...groups[key], requirements: value } })
                  }
                />
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={Boolean(groups[key]?.aiAllowed)}
                    onChange={(event) =>
                      patch("groups", {
                        ...groups,
                        [key]: { ...groups[key], aiAllowed: event.target.checked },
                      })
                    }
                  />
                  Generative AI diperbolehkan pada kelompok ini
                </label>
              </div>
            ))}
          </>
        ) : null}

        {tab === "experiment" ? (
          <>
            <PanelHead
              title="Topik dan instruksi esai"
              description="Topik yang sama digunakan untuk ketiga kelompok agar kondisi eksperimen sebanding."
              onSave={() => save("experiment")}
              saving={saving}
            />
            <Field
              label="Topik esai"
              value={experiment.essayTopic}
              textarea
              rows={3}
              onChange={(value) => patch("experiment", { ...experiment, essayTopic: value })}
            />
            <StringList
              label="Instruksi pengerjaan"
              value={experiment.essayInstructions ?? []}
              onChange={(value) => patch("experiment", { ...experiment, essayInstructions: value })}
            />
            <div className="field-row">
              <Field
                label="Batas jumlah kata"
                value={experiment.wordLimit}
                onChange={(value) => patch("experiment", { ...experiment, wordLimit: Number(value) || 0 })}
              />
              <Field
                label="Catatan tenggat"
                value={experiment.deadlineNote}
                onChange={(value) => patch("experiment", { ...experiment, deadlineNote: value })}
              />
            </div>
            <Field
              label="Catatan evaluasi"
              value={experiment.evaluationNote}
              textarea
              rows={3}
              onChange={(value) => patch("experiment", { ...experiment, evaluationNote: value })}
            />
          </>
        ) : null}

        {tab === "questionnaire_intro" ? (
          <>
            <PanelHead
              title="Pengantar kuesioner"
              description="Teks yang tampil pada gerbang informed consent sebelum responden mulai mengisi."
              onSave={() => save("questionnaire_intro")}
              saving={saving}
            />
            <Field
              label="Judul pengantar"
              value={intro.title}
              onChange={(value) => patch("questionnaire_intro", { ...intro, title: value })}
            />
            <Field
              label="Paragraf pengantar"
              value={intro.intro}
              textarea
              rows={4}
              onChange={(value) => patch("questionnaire_intro", { ...intro, intro: value })}
            />
            <Field
              label="Label persetujuan"
              value={intro.consentLabel}
              onChange={(value) => patch("questionnaire_intro", { ...intro, consentLabel: value })}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

function PanelHead({
  title,
  description,
  onSave,
  saving,
}: {
  title: string;
  description: string;
  onSave: () => void;
  saving: boolean;
}): ReactNode {
  return (
    <div className="panel__head">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <button className="btn btn--primary btn--sm" onClick={onSave} disabled={saving}>
        {saving ? "Menyimpan…" : "Simpan perubahan"}
      </button>
    </div>
  );
}
