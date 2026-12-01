import { useState } from "react";
import { BarChart, BarList, Donut, StackedBar } from "../../components/charts";
import { Alert, Empty, Spinner, StatCard, useApi } from "../../components/ui";
import { api, formatDate } from "../../lib/api";
import { GROUPS, INDICATORS, categoryLabel } from "../../lib/indicators";

const TABS = [
  { key: "overview", label: "Ringkasan eksperimen" },
  { key: "classification", label: "Klasifikasi responden" },
  { key: "randomization", label: "Randomisasi berlapis" },
  { key: "essays", label: "Esai & evaluasi" },
  { key: "comparative", label: "Analitik komparatif" },
];

export function Experiment() {
  const [tab, setTab] = useState("overview");

  return (
    <div>
      <div className="tabs">
        {TABS.map((entry) => (
          <button key={entry.key} data-active={tab === entry.key} onClick={() => setTab(entry.key)}>
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? <ExperimentOverview /> : null}
      {tab === "classification" ? <ClassificationPanel /> : null}
      {tab === "randomization" ? <RandomizationPanel /> : null}
      {tab === "essays" ? <EssaysPanel /> : null}
      {tab === "comparative" ? <ComparativePanel /> : null}
    </div>
  );
}

function ExperimentOverview() {
  const { data, loading, error } = useApi<any>("/admin/experiment/overview");
  if (loading) return <Spinner label="Menghitung data eksperimen…" />;
  if (error) return <div className="alert alert--error">{error}</div>;

  const screening = data.screening;
  const groups = data.groups;

  return (
    <div>
      <div className="stat-grid">
        <StatCard label="Responden skrining" value={screening.total} note="Kuesioner tersimpan" />
        <StatCard label="Mahir Generative AI" value={screening.mahir} note="Hasil klasifikasi otomatis" />
        <StatCard
          label="Kurang mahir"
          value={screening.kurang}
          note={`${screening.unclassified} menunggu klasifikasi`}
        />
        <StatCard
          label="Siap dieksperimen"
          value={screening.eligible}
          note="Terklasifikasi, belum ditugaskan"
        />
      </div>

      <div className="group-cards" style={{ marginBottom: 20 }}>
        {groups.map((group: any) => {
          const info = GROUPS.find((entry) => entry.key === group.group);
          const progress = group.total ? Math.round((group.completed / group.total) * 100) : 0;
          return (
            <div className="group-card" key={group.group} data-group={group.group}>
              <h4>{info?.name}</h4>
              <div className="group-card__sub">{info?.description}</div>
              <dl className="group-card__numbers">
                <div>
                  <dt>Total</dt>
                  <dd>{group.total}</dd>
                </div>
                <div>
                  <dt>Mahir</dt>
                  <dd>{group.mahir}</dd>
                </div>
                <div>
                  <dt>Kurang mahir</dt>
                  <dd>{group.kurang}</dd>
                </div>
                <div>
                  <dt>Menunggu</dt>
                  <dd>{group.pending}</dd>
                </div>
              </dl>
              <div className="progress-line">
                <span style={{ width: `${progress}%` }} />
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 6 }}>
                {group.completed} esai terkumpul dari {group.total} responden
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid--2" style={{ gap: 20 }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Distribusi profisiensi</h2>
              <p>Perbandingan jumlah responden mahir dan kurang mahir.</p>
            </div>
          </div>
          {screening.mahir + screening.kurang === 0 ? (
            <Empty>Belum ada responden terklasifikasi.</Empty>
          ) : (
            <Donut
              segments={[
                { label: "Mahir", value: screening.mahir, color: "#244B78" },
                { label: "Kurang mahir", value: screening.kurang, color: "#69C9D0" },
              ]}
              centerValue={String(screening.mahir + screening.kurang)}
              centerLabel="responden"
            />
          )}
        </div>

        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Distribusi kelompok</h2>
              <p>Jumlah peserta pada setiap kondisi eksperimen.</p>
            </div>
          </div>
          {data.assigned === 0 ? (
            <Empty>Belum ada penugasan.</Empty>
          ) : (
            <BarChart
              data={groups.map((group: any) => ({
                label: `Kel ${group.group}`,
                value: group.total,
              }))}
            />
          )}
        </div>
      </div>

      <div className="grid grid--2" style={{ gap: 20 }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Komposisi profisiensi per kelompok</h2>
              <p>Distribusi mahir dan kurang mahir di dalam setiap kelompok.</p>
            </div>
          </div>
          <StackedBar
            rows={groups.map((group: any) => ({
              label: `Kel ${group.group}`,
              values: { mahir: group.mahir, kurang: group.kurang },
            }))}
            series={[
              { key: "mahir", label: "Mahir", color: "#244B78" },
              { key: "kurang", label: "Kurang mahir", color: "#69C9D0" },
            ]}
          />
        </div>

        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Progres pengumpulan esai</h2>
              <p>Persentase esai yang sudah dikumpulkan pada tiap kelompok.</p>
            </div>
          </div>
          <BarList
            data={groups.map((group: any) => ({
              label: `Kelompok ${group.group}`,
              value: group.total ? Math.round((group.completed / group.total) * 100) : 0,
            }))}
            suffix="%"
            color="#69C9D0"
          />
          <p style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 12 }}>
            {data.essays} esai terkumpul · {data.evaluations} penilaian evaluator tercatat
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Batch randomisasi</h2>
            <p>Setiap batch menyimpan seed sehingga alokasi dapat direproduksi dan diaudit.</p>
          </div>
        </div>
        {data.batches?.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Waktu</th>
                  <th>Peserta</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.batches.map((batch: any) => (
                  <tr key={batch.batch_code}>
                    <td>
                      <code>{batch.batch_code}</code>
                    </td>
                    <td>{formatDate(batch.created_at)}</td>
                    <td>{batch.assigned}</td>
                    <td>
                      {batch.locked ? (
                        <span className="badge badge--success">Terkunci</span>
                      ) : (
                        <span className="badge">Terbuka</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Belum ada batch randomisasi yang difinalisasi.</Empty>
        )}
      </div>

      <div className="alert alert--info">
        Dashboard memperbarui angka secara otomatis setiap kali halaman dimuat ulang. Alokasi
        kelompok bersifat terkunci setelah difinalisasi; perubahan hanya dapat dilakukan melalui
        peninjauan administrator dan tercatat pada audit log.
      </div>
    </div>
  );
}

function ClassificationPanel() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [applied, setApplied] = useState({ query: "", category: "" });
  const [override, setOverride] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, loading, reload } = useApi<any>(
    `/admin/experiment/classifications?query=${encodeURIComponent(applied.query)}&category=${applied.category}`,
  );
  const settings = useApi<any>("/admin/settings");

  const applyOverride = async () => {
    setError(null);
    try {
      await api(`/admin/experiment/classifications/${override.submission_id}`, {
        method: "PUT",
        body: { category: override.category, note: reason || "Ditinjau manual oleh administrator." },
      });
      setMessage("Klasifikasi diperbarui dan tercatat pada audit log.");
      setOverride(null);
      setReason("");
      reload();
    } catch (err: any) {
      setError(err.message ?? "Gagal menyimpan peninjauan.");
    }
  };

  const recompute = async () => {
    setError(null);
    try {
      const result = await api<any>("/admin/experiment/classifications/recompute", { method: "POST" });
      setMessage(`Klasifikasi dihitung ulang untuk ${result.updated} responden.`);
      reload();
    } catch (err: any) {
      setError(err.message ?? "Gagal menghitung ulang.");
    }
  };

  const threshold = settings.data?.settings?.classification?.threshold;

  return (
    <div>
      {message ? <Alert tone="success">{message}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Klasifikasi profisiensi responden</h2>
            <p>
              Skor dihitung dari sepuluh indikator dengan bobot yang dapat dikonfigurasi. Ambang
              batas aktif: <strong>{threshold ?? "—"}</strong>.
            </p>
          </div>
          <button className="btn btn--outline btn--sm" onClick={recompute}>
            Hitung ulang
          </button>
        </div>

        <div className="toolbar">
          <input
            className="input"
            placeholder="Cari kode responden…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && setApplied({ query, category })}
          />
          <select
            className="select"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setApplied({ query, category: event.target.value });
            }}
          >
            <option value="">Semua kategori</option>
            <option value="MAHIR">Mahir</option>
            <option value="KURANG_MAHIR">Kurang mahir</option>
          </select>
          <button className="btn btn--primary btn--sm" onClick={() => setApplied({ query, category })}>
            Cari
          </button>
        </div>

        {loading ? (
          <Spinner />
        ) : data?.classifications?.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Waktu</th>
                  <th>Skor</th>
                  <th>Kategori</th>
                  <th>Kelompok</th>
                  <th>Catatan</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.classifications.map((row: any) => (
                  <tr key={row.submission_id}>
                    <td>
                      <code>{row.code}</code>
                    </td>
                    <td>{formatDate(row.submitted_at)}</td>
                    <td>{row.score}</td>
                    <td>
                      <span className={`badge ${row.category === "MAHIR" ? "badge--navy" : "badge--cyan"}`}>
                        {row.category === "MAHIR" ? "Mahir" : "Kurang mahir"}
                      </span>
                      {row.override ? <span className="badge badge--warning" style={{ marginLeft: 6 }}>Manual</span> : null}
                    </td>
                    <td>{row.grp ?? "—"}</td>
                    <td style={{ fontSize: 11.5, maxWidth: 200 }}>{row.note || "—"}</td>
                    <td>
                      <button
                        className="icon-btn"
                        onClick={() => setOverride({ ...row, category: row.category })}
                      >
                        Tinjau
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Belum ada data klasifikasi.</Empty>
        )}
      </div>

      {override ? (
        <div className="modal-backdrop" onClick={() => setOverride(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h3>Peninjauan manual</h3>
            <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
              {override.code} · skor {override.score} · kategori saat ini{" "}
              {categoryLabel(override.category)}
            </p>

            <div className="field" style={{ marginTop: 16 }}>
              <label>Kategori hasil tinjauan</label>
              <select
                className="select"
                value={override.category}
                onChange={(event) => setOverride({ ...override, category: event.target.value })}
              >
                <option value="MAHIR">Mahir Generative AI</option>
                <option value="KURANG_MAHIR">Kurang mahir Generative AI</option>
              </select>
            </div>

            <div className="field">
              <label>Alasan peninjauan</label>
              <textarea
                className="textarea"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Contoh: responden melaporkan pengalaman praktis yang tidak tercakup instrumen."
              />
            </div>

            <div className="alert alert--warning">
              Peninjauan manual akan menandai klasifikasi sebagai hasil tinjauan dan tercatat pada
              audit log penelitian.
            </div>

            <div className="modal__actions">
              <button className="btn btn--outline btn--sm" onClick={() => setOverride(null)}>
                Batal
              </button>
              <button className="btn btn--primary btn--sm" onClick={applyOverride}>
                Simpan tinjauan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RandomizationPanel() {
  const overview = useApi<any>("/admin/experiment/overview");
  const settings = useApi<any>("/admin/settings");
  const [seed, setSeed] = useState(() => `batch-${new Date().toISOString().slice(0, 10)}`);
  const [plan, setPlan] = useState<any>(null);
  const [counts, setCounts] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [weights, setWeights] = useState<Record<string, number> | null>(null);
  const [threshold, setThreshold] = useState<number>(60);

  const config = settings.data?.settings?.classification;
  const activeWeights: Record<string, number> = (weights ??
    config?.weights ??
    {}) as Record<string, number>;
  const activeThreshold = weights === null && config ? config.threshold : threshold;
  const totalWeight = Object.values(activeWeights).reduce(
    (sum: number, value: number) => sum + Number(value ?? 0),
    0,
  );

  const preview = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await api<any>("/admin/experiment/randomize/preview", {
        method: "POST",
        body: { seed },
      });
      setPlan(response.plan);
      setCounts(response.counts);
      if (response.plan.length === 0) {
        setError("Tidak ada responden yang siap dialokasikan.");
      }
    } catch (err: any) {
      setError(err.message ?? "Pratinjau gagal dibuat.");
    } finally {
      setBusy(false);
    }
  };

  const finalize = async () => {
    if (!plan?.length) {
      setError("Buat pratinjau alokasi terlebih dahulu.");
      return;
    }
    if (!window.confirm("Finalisasi alokasi? Penugasan akan dikunci dan responden dapat melihat instruksi kelompok.")) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await api<any>("/admin/experiment/randomize/finalize", {
        method: "POST",
        body: { seed },
      });
      setMessage(
        `Alokasi difinalisasi pada batch ${response.batchCode} untuk ${response.total} responden.`,
      );
      setPlan(null);
      overview.reload();
    } catch (err: any) {
      setError(err.message ?? "Finalisasi gagal.");
    } finally {
      setBusy(false);
    }
  };

  const saveConfig = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/admin/settings/classification", {
        method: "PUT",
        body: { weights: activeWeights, threshold: Number(activeThreshold), note: config?.note ?? "" },
      });
      setMessage("Konfigurasi skor klasifikasi tersimpan.");
      settings.reload();
      setWeights(null);
    } catch (err: any) {
      setError(err.message ?? "Gagal menyimpan konfigurasi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {message ? <Alert tone="success">{message}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid grid--2" style={{ gap: 20, alignItems: "start" }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Konfigurasi skor klasifikasi</h2>
              <p>
                Bobot indikator dan ambang batas merupakan draf yang wajib ditinjau setelah validasi
                instrumen.
              </p>
            </div>
            <span className="badge">Σ bobot {totalWeight}</span>
          </div>

          {INDICATORS.map((indicator) => (
            <div className="scoring-row" key={indicator.key}>
              <span>{indicator.label}</span>
              <input
                type="number"
                min="0"
                step="1"
                value={activeWeights[indicator.key] ?? 0}
                onChange={(event) =>
                  setWeights({ ...activeWeights, [indicator.key]: Number(event.target.value) })
                }
              />
              <span style={{ fontSize: 11, color: "var(--muted)" }}>bobot</span>
            </div>
          ))}

          <div className="field" style={{ marginTop: 16 }}>
            <label>Ambang batas mahir (0–100)</label>
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              value={activeThreshold}
              onChange={(event) => {
                setThreshold(Number(event.target.value));
                setWeights({ ...activeWeights });
              }}
              style={{ maxWidth: 140 }}
            />
            <div className="hint">
              Skor ≥ ambang batas dikategorikan sebagai mahir Generative AI. Skor dihitung sebagai
              rata-rata berbobot indikator terisi.
            </div>
          </div>

          <button className="btn btn--primary btn--sm" onClick={saveConfig} disabled={busy}>
            Simpan konfigurasi
          </button>
        </div>

        <div>
          <div className="panel">
            <div className="panel__head">
              <div>
                <h2>Alokasi acak berlapis</h2>
                <p>
                  Responden diacak di dalam kategorinya, lalu didistribusikan merata ke kelompok A, B,
                  dan C. Sisa pembagian disebar ke kelompok secara acak.
                </p>
              </div>
            </div>

            <div className="seed-input">
              <span style={{ fontSize: 12, color: "var(--muted)" }}>Seed</span>
              <input className="input" value={seed} onChange={(event) => setSeed(event.target.value)} />
              <button className="btn btn--outline btn--sm" onClick={() => setSeed(`batch-${Date.now()}`)}>
                Acak ulang seed
              </button>
            </div>

            <div className="assignment-actions">
              <button className="btn btn--primary btn--sm" onClick={preview} disabled={busy}>
                Pratinjau alokasi
              </button>
              <button className="btn btn--cyan btn--sm" onClick={finalize} disabled={busy || !plan?.length}>
                Finalisasi &amp; kunci
              </button>
            </div>

            <p style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 12 }}>
              Responden siap dialokasikan: {overview.data?.screening?.eligible ?? "—"} · sudah
              ditugaskan: {overview.data?.assigned ?? "—"}
            </p>
          </div>

          {counts ? (
            <div className="panel">
              <div className="panel__head">
                <div>
                  <h2>Hasil pratinjau</h2>
                  <p>Distribusi yang akan dihasilkan bila alokasi difinalisasi dengan seed ini.</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 0 }}>
                  <thead>
                    <tr>
                      <th>Kategori</th>
                      <th>A</th>
                      <th>B</th>
                      <th>C</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(["MAHIR", "KURANG_MAHIR"] as const).map((category) => (
                      <tr key={category}>
                        <td>{categoryLabel(category)}</td>
                        <td>{counts[category]?.A ?? 0}</td>
                        <td>{counts[category]?.B ?? 0}</td>
                        <td>{counts[category]?.C ?? 0}</td>
                        <td>
                          {(counts[category]?.A ?? 0) +
                            (counts[category]?.B ?? 0) +
                            (counts[category]?.C ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {plan?.length ? (
        <div className="panel" style={{ marginTop: 20 }}>
          <div className="panel__head">
            <div>
              <h2>Daftar alokasi ({plan.length} responden)</h2>
              <p>
                Seluruh responden hanya memperoleh satu penugasan. Alokasi belum tersimpan sampai
                tombol finalisasi dijalankan.
              </p>
            </div>
          </div>
          <div className="table-wrap" style={{ maxHeight: 420 }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Kode responden</th>
                  <th>Kategori</th>
                  <th>Kelompok</th>
                </tr>
              </thead>
              <tbody>
                {plan.map((row: any) => (
                  <tr key={row.submissionId}>
                    <td>
                      <code>{row.code}</code>
                    </td>
                    <td>{categoryLabel(row.category)}</td>
                    <td>
                      <span className="badge badge--navy">{row.group}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EssaysPanel() {
  const [group, setGroup] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const { data, loading, reload } = useApi<any>(
    `/admin/experiment/essays?group=${group}&category=${category}&status=${status}`,
  );

  const openDetail = async (id: number) => {
    setLoadingDetail(true);
    setDetail(null);
    try {
      const response = await api(`/admin/experiment/essays/${id}`);
      setDetail(response);
      setFeedback(response.essay.feedback ?? "");
    } catch (error: any) {
      setDetail({ error: error.message });
    } finally {
      setLoadingDetail(false);
    }
  };

  const saveFeedback = async () => {
    try {
      await api(`/admin/experiment/essays/${detail.essay.id}/feedback`, {
        method: "PUT",
        body: { feedback },
      });
      setMessage("Umpan balik tersimpan.");
      reload();
      setDetail({ ...detail, essay: { ...detail.essay, feedback } });
    } catch (error: any) {
      setMessage(error.message);
    }
  };

  return (
    <div>
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Esai eksperimen</h2>
            <p>
              Data esai tersimpan bersama kode responden, kategori profisiensi, dan kelompok
              eksperimen. Nama responden tidak pernah direkam.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <a className="btn btn--outline btn--sm" href="/api/admin/export/essays-a?format=csv">
              CSV A
            </a>
            <a className="btn btn--outline btn--sm" href="/api/admin/export/combined?format=xls">
              Excel gabungan
            </a>
          </div>
        </div>

        <div className="toolbar">
          <select className="select" value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="">Semua kelompok</option>
            <option value="A">Kelompok A</option>
            <option value="B">Kelompok B</option>
            <option value="C">Kelompok C</option>
          </select>
          <select className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Semua kategori</option>
            <option value="MAHIR">Mahir</option>
            <option value="KURANG_MAHIR">Kurang mahir</option>
          </select>
          <select className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Semua status</option>
            <option value="evaluated">Sudah dinilai</option>
            <option value="pending">Belum dinilai</option>
          </select>
        </div>

        {loading ? (
          <Spinner />
        ) : data?.essays?.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Judul</th>
                  <th>Kelompok</th>
                  <th>Kategori</th>
                  <th>Kata</th>
                  <th>Penilaian</th>
                  <th>Rerata</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.essays.map((essay: any) => (
                  <tr key={essay.id}>
                    <td>
                      <code>{essay.code}</code>
                    </td>
                    <td style={{ maxWidth: 260 }}>{essay.title}</td>
                    <td>{essay.group ?? "—"}</td>
                    <td style={{ fontSize: 11.5 }}>
                      {essay.category ? categoryLabel(essay.category) : "—"}
                    </td>
                    <td>{essay.words}</td>
                    <td>{essay.evaluationCount}</td>
                    <td>{essay.averageTotal ?? "—"}</td>
                    <td>
                      <button className="icon-btn" onClick={() => openDetail(essay.id)}>
                        Lihat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Belum ada esai yang dikumpulkan.</Empty>
        )}
      </div>

      {detail || loadingDetail ? (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal" style={{ maxWidth: 820 }} onClick={(event) => event.stopPropagation()}>
            {loadingDetail ? <Spinner /> : null}
            {detail?.error ? <Alert tone="error">{detail.error}</Alert> : null}
            {detail?.essay ? (
              <>
                <div className="panel__head">
                  <div>
                    <h3>{detail.essay.title}</h3>
                    <p>
                      {detail.essay.code} · {detail.essay.words} kata · kelompok {detail.essay.group} ·{" "}
                      {categoryLabel(detail.essay.category)}
                    </p>
                  </div>
                  <button className="icon-btn" onClick={() => setDetail(null)}>
                    Tutup
                  </button>
                </div>

                {detail.essay.fileName ? (
                  <a
                    className="btn btn--outline btn--sm"
                    href={`/api/admin/experiment/essays/${detail.essay.id}/file`}
                    style={{ marginBottom: 14 }}
                  >
                    Unduh berkas: {detail.essay.fileName}
                  </a>
                ) : null}

                <div className="essay-body">{detail.essay.content}</div>

                <div className="field" style={{ marginTop: 18 }}>
                  <label>Umpan balik tim peneliti</label>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={feedback}
                    onChange={(event) => setFeedback(event.target.value)}
                  />
                  <button className="btn btn--primary btn--sm" style={{ marginTop: 10 }} onClick={saveFeedback}>
                    Simpan umpan balik
                  </button>
                </div>

                <h4 style={{ fontSize: 13, marginTop: 18, marginBottom: 8 }}>Skor evaluator</h4>
                {detail.evaluations.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: "var(--muted)" }}>Belum ada penilaian.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data" style={{ minWidth: 0 }}>
                      <thead>
                        <tr>
                          <th>Penilai</th>
                          <th>Total</th>
                          <th>Waktu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.evaluations.map((evaluation: any) => (
                          <tr key={evaluation.id}>
                            <td>{evaluation.evaluatorName}</td>
                            <td>{evaluation.total}</td>
                            <td>{formatDate(evaluation.updatedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ComparativePanel() {
  const [category, setCategory] = useState("all");
  const { data, loading, error } = useApi<any>(`/admin/experiment/comparative?category=${category}`);

  if (loading) return <Spinner label="Menghitung perbandingan antarkelompok…" />;
  if (error) return <div className="alert alert--error">{error}</div>;
  if (!data) return null;

  return (
    <div>
      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Perbandingan kelompok eksperimen</h2>
            <p>
              Skor rata-rata berasal dari penilaian evaluator menggunakan rubrik yang sama untuk
              ketiga kelompok. Penilai tidak melihat kelompok maupun kategori responden.
            </p>
          </div>
          <select className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">Seluruh responden</option>
            <option value="MAHIR">Hanya mahir</option>
            <option value="KURANG_MAHIR">Hanya kurang mahir</option>
          </select>
        </div>

        <div className="group-cards">
          {data.groups.map((group: any) => {
            const info = GROUPS.find((entry) => entry.key === group.group);
            return (
              <div className="group-card" key={group.group} data-group={group.group}>
                <h4>{info?.short}</h4>
                <div className="group-card__sub">{info?.name}</div>
                <dl className="group-card__numbers">
                  <div>
                    <dt>Esai</dt>
                    <dd>{group.essays}</dd>
                  </div>
                  <div>
                    <dt>Dinilai</dt>
                    <dd>{group.evaluated}</dd>
                  </div>
                  <div>
                    <dt>Rerata skor</dt>
                    <dd>{group.meanTotal ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Kemiripan</dt>
                    <dd>{group.lexicalSimilarity !== null ? `${group.lexicalSimilarity}%` : "—"}</dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Rerata skor per kriteria</h2>
            <p>Skor rata-rata evaluator untuk setiap kriteria rubrik pada masing-masing kelompok.</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Kriteria</th>
                <th>Kelompok A</th>
                <th>Kelompok B</th>
                <th>Kelompok C</th>
                <th>n</th>
              </tr>
            </thead>
            <tbody>
              {data.rubrics.map((rubric: any) => {
                const values = data.groups.map((group: any) =>
                  group.criteria.find((criterion: any) => criterion.rubricId === rubric.id),
                );
                return (
                  <tr key={rubric.id}>
                    <td>{rubric.name}</td>
                    {values.map((value: any, index: number) => (
                      <td key={index}>{value?.mean ?? "—"}</td>
                    ))}
                    <td style={{ fontSize: 11.5 }}>
                      {values.map((value: any) => value?.n ?? 0).join(" / ")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid--2" style={{ gap: 20 }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Kemiripan leksikal esai</h2>
              <p>
                Rata-rata Jaccard bigram kata antarpasangan esai. Indikator eksploratif, bukan
                penilaian orisinalitas.
              </p>
            </div>
          </div>
          <BarList
            data={data.groups.map((group: any) => ({
              label: `Kelompok ${group.group}`,
              value: group.lexicalSimilarity ?? 0,
            }))}
            suffix="%"
            color="#244B78"
          />
          <p style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 12 }}>
            {data.notes.similarity}
          </p>
        </div>

        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Catatan analitis</h2>
              <p>Batasan interpretasi data komparatif.</p>
            </div>
          </div>
          <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.8 }}>{data.notes.inference}</p>
          <div className="alert alert--info" style={{ marginTop: 14 }}>
            Perbandingan bersifat deskriptif. Klaim mengenai keunggulan salah satu kondisi eksperimen
            memerlukan uji statistik dan pertimbangan validitas instrumen.
          </div>
        </div>
      </div>
    </div>
  );
}
