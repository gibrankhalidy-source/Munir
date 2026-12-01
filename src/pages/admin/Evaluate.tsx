import { useEffect, useState } from "react";
import { Alert, Empty, Spinner, useApi } from "../../components/ui";
import { api, formatDate } from "../../lib/api";
import { subscribeSearchIntent, takeSearchIntent, type AdminSearchIntent } from "../../lib/admin-search";

export function Evaluate({ blind }: { blind: boolean }) {
  const list = useApi<any>("/admin/experiment/essays");
  const [selected, setSelected] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openEssay = async (id: number) => {
    setSelected(id);
    setLoading(true);
    setDetail(null);
    setMessage(null);
    setError(null);
    try {
      const response = await api<any>(`/admin/experiment/essays/${id}`);
      setDetail(response);
      const existing = response.evaluations?.[0];
      const stored: Record<string, number> = {};
      Object.entries(existing?.scores ?? {}).forEach(([key, value]) => {
        stored[key] = Number(value);
      });
      setScores(stored);
      setNotes(existing?.notes ?? "");
    } catch (err: any) {
      setError(err.message ?? "Gagal memuat esai.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (list.data?.essays?.length && selected === null) {
      openEssay(list.data.essays[0].id);
    }
  }, [list.data]);

  useEffect(() => {
    const apply = (intent: AdminSearchIntent) => {
      if (intent.kind !== "essay") return false;
      openEssay(intent.id);
      return true;
    };

    const pendingIntent = takeSearchIntent();
    if (pendingIntent) apply(pendingIntent);
    return subscribeSearchIntent(apply);
  }, []);

  const save = async () => {
    if (!detail) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api<any>("/admin/experiment/evaluations", {
        method: "POST",
        body: { essayId: detail.essay.id, scores, notes },
      });
      setMessage(`Penilaian tersimpan. Skor total: ${result.total}.`);
      list.reload();
    } catch (err: any) {
      setError(err.message ?? "Penilaian gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {blind ? (
        <Alert tone="info">
          Mode penilaian tanpa prasangka: kelompok eksperimen dan kategori profisiensi responden
          disembunyikan dari penilai. Setiap penilai hanya melihat kode anonim dan naskah esai.
        </Alert>
      ) : null}

      <div className="grid" style={{ gridTemplateColumns: "minmax(0, 300px) minmax(0, 1fr)", gap: 20, alignItems: "start" }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Daftar esai</h2>
              <p>{list.data?.essays?.length ?? 0} naskah terkumpul.</p>
            </div>
          </div>

          {list.loading ? <Spinner /> : null}
          {list.data?.essays?.length === 0 ? <Empty>Belum ada esai.</Empty> : null}

          <div style={{ display: "grid", gap: 8 }}>
            {(list.data?.essays ?? []).map((essay: any) => (
              <button
                key={essay.id}
                onClick={() => openEssay(essay.id)}
                className="team-card"
                style={{
                  textAlign: "left",
                  cursor: "pointer",
                  borderColor: selected === essay.id ? "var(--cyan)" : undefined,
                  width: "100%",
                  fontFamily: "inherit",
                }}
              >
                <div style={{ width: "100%" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.5 }}>{essay.title}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                    {essay.code} · {essay.words} kata
                  </div>
                  <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                    {essay.myTotal !== null ? (
                      <span className="badge badge--success">Sudah dinilai</span>
                    ) : (
                      <span className="badge badge--warning">Belum dinilai</span>
                    )}
                    {!blind && essay.group ? <span className="badge">Kel {essay.group}</span> : null}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          {error ? <Alert tone="error">{error}</Alert> : null}
          {message ? <Alert tone="success">{message}</Alert> : null}

          {loading ? <Spinner label="Memuat naskah esai…" /> : null}

          {detail?.essay ? (
            <div className="panel">
              <div className="panel__head">
                <div>
                  <h2>{detail.essay.title}</h2>
                  <p>
                    {detail.essay.code} · {detail.essay.words} kata · diperbarui{" "}
                    {formatDate(detail.essay.updatedAt)}
                  </p>
                </div>
                {detail.essay.fileName ? (
                  <a
                    className="btn btn--outline btn--sm"
                    href={`/api/admin/experiment/essays/${detail.essay.id}/file`}
                  >
                    Unduh berkas
                  </a>
                ) : null}
              </div>

              <div className="essay-body">{detail.essay.content}</div>

              <h3 style={{ fontSize: 14, marginTop: 24, marginBottom: 6 }}>Rubrik penilaian</h3>
              <p style={{ fontSize: 12, color: "var(--muted)" }}>
                Skor mengikuti rentang yang ditetapkan tim peneliti. Simpan setelah seluruh kriteria
                dinilai.
              </p>

              <div style={{ marginTop: 12 }}>
                {detail.rubrics.map((rubric: any) => {
                  const steps = Array.from(
                    { length: Number(rubric.max_score) - Number(rubric.min_score) + 1 },
                    (_, index) => Number(rubric.min_score) + index,
                  );
                  return (
                    <div className="rubric-score" key={rubric.id}>
                      <div>
                        <p style={{ fontWeight: 500 }}>{rubric.name}</p>
                        <small>{rubric.description}</small>
                      </div>
                      <div className="score-options">
                        {steps.map((step) => (
                          <button
                            key={step}
                            data-active={scores[String(rubric.id)] === step}
                            onClick={() => setScores({ ...scores, [String(rubric.id)]: step })}
                          >
                            {step}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="field" style={{ marginTop: 18 }}>
                <label>Catatan penilaian (opsional)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Catatan kualitatif mengenai naskah."
                />
              </div>

              <button className="btn btn--primary" onClick={save} disabled={saving}>
                {saving ? "Menyimpan…" : "Simpan penilaian"}
              </button>

              {detail.evaluations?.length ? (
                <div style={{ marginTop: 18, fontSize: 12, color: "var(--muted)" }}>
                  Penilaian terakhir Anda: total {detail.evaluations[0].total} pada{" "}
                  {formatDate(detail.evaluations[0].updatedAt)}.
                </div>
              ) : null}
            </div>
          ) : null}

          {!detail && !loading ? (
            <div className="card">
              <Empty>Pilih esai pada daftar untuk mulai menilai.</Empty>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
