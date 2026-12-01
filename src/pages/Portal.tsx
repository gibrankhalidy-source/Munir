import { useEffect, useState } from "react";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { Alert, Spinner } from "../components/ui";
import { api, formatDate } from "../lib/api";
import { navigateTo } from "../lib/router";

export function Portal() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [feedback, setFeedback] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const lookup = async (value: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api<any>(`/public/respondent/${encodeURIComponent(value.trim())}`);
      setData(response);
      setTitle(response.essay?.title ?? "");
      setContent(response.essay?.content ?? "");
      setFeedback(response.essay?.feedback ?? "");
      setSaved(null);
    } catch (err: any) {
      setError(err.message ?? "Kode responden tidak ditemukan.");
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const stored = window.localStorage.getItem("pkg-respondent-code");
    if (stored) {
      setCode(stored);
      lookup(stored);
    }
  }, []);

  const submitEssay = async () => {
    setSaving(true);
    setSaveError(null);
    setSaved(null);
    try {
      let filePayload: { name: string; type: string; data: string } | null = null;
      if (file) {
        if (file.size > 6 * 1024 * 1024) {
          throw new Error("Ukuran berkas melebihi 6 MB.");
        }
        const buffer = await file.arrayBuffer();
        let binary = "";
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.length; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
        filePayload = { name: file.name, type: file.type, data: btoa(binary) };
      }

      await api(`/public/respondent/${encodeURIComponent(data.code)}/essay`, {
        method: "POST",
        body: {
          title,
          content,
          feedback,
          file: filePayload,
        },
      });
      setSaved(new Date().toISOString());
      await lookup(data.code);
    } catch (err: any) {
      setSaveError(err.message ?? "Esai gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div style={{ minHeight: "100vh", background: "var(--white)" }}>
      <SiteNav shortTitle="Paradoks Kecerdasan Generatif" />

      <div style={{ background: "var(--navy)", paddingTop: 120, paddingBottom: 56, color: "#fff" }}>
        <div className="container">
          <span className="eyebrow" style={{ color: "var(--cyan)" }}>
            Portal Responden
          </span>
          <h1 style={{ color: "#fff", fontSize: "clamp(24px, 3vw, 34px)", marginTop: 14 }}>
            Tahap eksperimen penelitian
          </h1>
          <p style={{ color: "rgba(232,237,243,0.7)", fontSize: 14, marginTop: 10, maxWidth: 620 }}>
            Masukkan kode responden anonim yang Anda terima setelah mengisi kuesioner untuk melihat
            penugasan kelompok dan mengumpulkan esai.
          </p>

          <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap", maxWidth: 520 }}>
            <input
              className="input"
              placeholder="Contoh: PKM-2026-ABC123"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              onKeyDown={(event) => {
                if (event.key === "Enter" && code.trim()) {
                  window.localStorage.setItem("pkg-respondent-code", code.trim());
                  lookup(code);
                }
              }}
              style={{ flex: 1, minWidth: 220, background: "rgba(248,250,252,0.96)" }}
            />
            <button
              className="btn btn--cyan"
              disabled={!code.trim() || loading}
              onClick={() => {
                window.localStorage.setItem("pkg-respondent-code", code.trim());
                lookup(code);
              }}
            >
              {loading ? "Memeriksa…" : "Buka Penugasan"}
            </button>
          </div>
        </div>
      </div>

      <div className="container" style={{ paddingTop: 36, paddingBottom: 80 }}>
        {error ? <Alert tone="error">{error}</Alert> : null}

        {loading && !data ? <Spinner label="Mencari data responden…" /> : null}

        {!data && !loading ? (
          <div className="card" style={{ maxWidth: 720 }}>
            <h2 style={{ fontSize: 16, marginBottom: 8 }}>Belum memiliki kode responden?</h2>
            <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.8 }}>
              Kode responden diterbitkan secara otomatis setelah kuesioner penelitian dikirimkan.
              Kode bersifat anonim dan tidak dapat digunakan untuk mengakses data pribadi responden
              lain.
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
              <button className="btn btn--primary btn--sm" onClick={() => navigateTo("/kuesioner")}>
                Isi kuesioner terlebih dahulu
              </button>
              <button className="btn btn--outline btn--sm" onClick={() => navigateTo("/")}>
                Kembali ke beranda
              </button>
            </div>
          </div>
        ) : null}

        {data ? (
          <div className="grid grid--2" style={{ alignItems: "start" }}>
            <div>
              <div className="panel">
                <div className="panel__head">
                  <div>
                    <h2>Identitas responden</h2>
                    <p>Kode anonim yang menghubungkan kuesioner, penugasan, dan hasil evaluasi.</p>
                  </div>
                  <span className="badge badge--cyan">Anonim</span>
                </div>
                <div className="code-box">
                  <span>{data.code}</span>
                  <span style={{ fontSize: 11, letterSpacing: "0.04em", opacity: 0.65 }}>
                    {formatDate(data.submittedAt)}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 12, lineHeight: 1.7 }}>
                  Kategori profisiensi Anda tidak ditampilkan pada portal ini agar proses eksperimen
                  tetap netral. Data tersebut tersimpan untuk keperluan analisis penelitian.
                </p>
              </div>

              {data.assignment ? (
                <div className="panel">
                  <div className="panel__head">
                    <div>
                      <h2>Penugasan kelompok</h2>
                      <p>Kondisi eksperimen dan instruksi yang berlaku untuk Anda.</p>
                    </div>
                    <span className="badge badge--navy">Kelompok {data.assignment.group}</span>
                  </div>
                  <h3 style={{ fontSize: 15, marginBottom: 8 }}>{data.assignment.name}</h3>
                  <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.8 }}>
                    {data.assignment.instruction}
                  </p>
                  <ul className="check-list" style={{ marginTop: 16 }}>
                    {data.assignment.requirements.map((requirement: string, index: number) => (
                      <li key={index}>{requirement}</li>
                    ))}
                  </ul>
                  <div className="consent-box" style={{ marginTop: 18 }}>
                    <strong>Topik esai</strong>
                    {data.experiment.essayTopic}
                  </div>
                </div>
              ) : (
                <div className="panel">
                  <div className="panel__head">
                    <div>
                      <h2>Penugasan belum tersedia</h2>
                      <p>Tim peneliti sedang menyiapkan alokasi kelompok eksperimen.</p>
                    </div>
                    <span className="badge badge--warning">Menunggu</span>
                  </div>
                  <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.8 }}>
                    Alokasi dilakukan melalui prosedur acak berlapis setelah responden
                    terklasifikasi. Silakan periksa kembali portal ini beberapa waktu kemudian
                    menggunakan kode yang sama.
                  </p>
                </div>
              )}
            </div>

            <div>
              {data.assignment ? (
                <div className="panel">
                  <div className="panel__head">
                    <div>
                      <h2>Pengumpulan esai</h2>
                      <p>
                        Tempelkan naskah esai Anda dan unggah berkas pendukung apabila diperlukan.
                      </p>
                    </div>
                    <span className="badge">{words} kata</span>
                  </div>

                  {saved ? <Alert tone="success">Esai berhasil disimpan pada {formatDate(saved)}.</Alert> : null}
                  {saveError ? <Alert tone="error">{saveError}</Alert> : null}
                  {data.essay?.updatedAt ? (
                    <Alert tone="info">
                      Naskah tersimpan terakhir pada {formatDate(data.essay.updatedAt)}. Anda masih
                      dapat memperbarui sebelum tenggat penelitian.
                    </Alert>
                  ) : null}

                  <div className="field">
                    <label>Judul esai</label>
                    <input
                      className="input"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Judul esai Anda"
                    />
                  </div>

                  <div className="field">
                    <label>Isi esai</label>
                    <textarea
                      className="textarea"
                      rows={16}
                      value={content}
                      onChange={(event) => setContent(event.target.value)}
                      placeholder="Tuliskan atau tempelkan naskah esai Anda di sini (minimal 100 karakter)."
                    />
                    <div className="hint">
                      {words} kata · batas maksimum 60.000 karakter. Petunjuk:{" "}
                      {(data.experiment.instructions ?? []).join(" ")}
                    </div>
                  </div>

                  <div className="field">
                    <label>Berkas pendukung (opsional)</label>
                    <input
                      className="input"
                      type="file"
                      accept=".docx,.pdf,.doc"
                      onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    />
                    <div className="hint">Format DOCX atau PDF, maksimum 6 MB.</div>
                    {data.essay?.fileName ? (
                      <div className="hint">Berkas tersimpan: {data.essay.fileName}</div>
                    ) : null}
                  </div>

                  <div className="field">
                    <label>Catatan atau umpan balik pelaksanaan (opsional)</label>
                    <textarea
                      className="textarea"
                      rows={3}
                      value={feedback}
                      onChange={(event) => setFeedback(event.target.value)}
                      placeholder="Misalnya kendala teknis atau catatan mengenai kondisi pengerjaan."
                    />
                  </div>

                  <button
                    className="btn btn--primary"
                    disabled={saving || title.trim().length < 3 || content.trim().length < 100}
                    onClick={submitEssay}
                  >
                    {saving ? "Menyimpan…" : "Kirim Esai"}
                  </button>

                  {data.essay?.feedback ? (
                    <div className="consent-box" style={{ marginTop: 18 }}>
                      <strong>Umpan balik tim peneliti</strong>
                      {data.essay.feedback}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="card">
                  <h3 style={{ fontSize: 15, marginBottom: 8 }}>Apa yang terjadi selanjutnya?</h3>
                  <ul className="check-list">
                    <li>Tim peneliti memverifikasi klasifikasi profisiensi setiap responden.</li>
                    <li>Responden dialokasikan secara acak berlapis ke salah satu dari tiga kelompok.</li>
                    <li>Setelah alokasi dikunci, instruksi kelompok dan topik esai muncul di portal ini.</li>
                    <li>Anda mengirimkan esai melalui formulir yang tersedia.</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <SiteFooter research={{ contact: {} }} team={[]} />
    </div>
  );
}
