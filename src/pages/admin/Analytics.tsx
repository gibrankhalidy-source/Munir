import { useMemo, useState } from "react";
import { BarChart, BarList, Donut, LineChart, StackedBar } from "../../components/charts";
import { Empty, Spinner, StatCard, useApi } from "../../components/ui";

export function Analytics() {
  const { data, loading, error } = useApi<any>("/admin/analytics");
  const [activeSection, setActiveSection] = useState<string>("Ringkasan");

  const sections = useMemo(() => {
    if (!data) return [];
    const unique: string[] = [];
    (data.distributions ?? []).forEach((entry: any) => {
      if (!unique.includes(entry.section)) unique.push(entry.section);
    });
    return unique;
  }, [data]);

  if (loading) return <Spinner label="Menyusun statistik deskriptif…" />;
  if (error) return <div className="alert alert--error">{error}</div>;
  if (!data) return null;

  const aiApps = data.aiApps?.[0]?.options ?? [];
  const sources = data.sourceFirst?.[0]?.options ?? [];
  const likertEntries = (data.distributions ?? []).filter(
    (entry: any) => (entry.type === "likert" || entry.type === "linear") && entry.mean !== null,
  );

  const filtered =
    activeSection === "Ringkasan"
      ? data.distributions
      : data.distributions.filter((entry: any) => entry.section === activeSection);

  return (
    <div>
      <div className="stat-grid">
        <StatCard label="Responden" value={data.totals.submissions} />
        <StatCard label="Butir terjawab" value={data.distributions.length} note="Pertanyaan dengan data" />
        <StatCard
          label="Mahir AI"
          value={data.classification.mahir}
          note={`${data.classification.kurang} kurang mahir`}
        />
        <StatCard label="Esai terkumpul" value={data.totals.essays} />
      </div>

      <div className="grid grid--2" style={{ gap: 20 }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Aplikasi Generative AI paling sering digunakan</h2>
              <p>Berdasarkan pertanyaan pilihan ganda pada dimensi intensitas penggunaan.</p>
            </div>
          </div>
          {aiApps.length ? (
            <BarList data={aiApps.map((entry: any) => ({ label: entry.label, value: entry.count }))} />
          ) : (
            <Empty>Belum ada data penggunaan aplikasi.</Empty>
          )}
        </div>

        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Sumber informasi pertama</h2>
              <p>Preferensi sumber yang dikonsultasikan lebih dahulu oleh responden.</p>
            </div>
          </div>
          {sources.length ? (
            <BarList
              data={sources.map((entry: any) => ({ label: entry.label, value: entry.count }))}
              color="#69C9D0"
            />
          ) : (
            <Empty>Belum ada data perilaku pencarian informasi.</Empty>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Distribusi kelompok eksperimen</h2>
            <p>Komposisi kategori profisiensi di dalam setiap kondisi eksperimen.</p>
          </div>
        </div>
        {data.totals.assigned === 0 ? (
          <Empty>Belum ada penugasan kelompok eksperimen.</Empty>
        ) : (
          <StackedBar
            rows={data.groups.map((group: any) => ({
              label: `Kelompok ${group.group}`,
              values: { mahir: group.mahir, kurang: group.kurang },
            }))}
            series={[
              { key: "mahir", label: "Mahir", color: "#244B78" },
              { key: "kurang", label: "Kurang mahir", color: "#69C9D0" },
            ]}
          />
        )}
      </div>

      <div className="grid grid--2" style={{ gap: 20 }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Rerata skala Likert</h2>
              <p>Nilai rata-rata butir berskala lima titik pada instrumen.</p>
            </div>
          </div>
          {likertEntries.length ? (
            <BarList
              data={likertEntries.slice(0, 10).map((entry: any) => ({
                label: `${entry.label.slice(0, 42)}${entry.label.length > 42 ? "…" : ""}`,
                value: entry.mean,
              }))}
              suffix=""
              color="#101D35"
            />
          ) : (
            <Empty>Belum ada data skala.</Empty>
          )}
        </div>

        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Klasifikasi profisiensi</h2>
              <p>Hasil klasifikasi berdasarkan konfigurasi bobot yang aktif.</p>
            </div>
          </div>
          <Donut
            segments={[
              { label: "Mahir", value: data.classification.mahir, color: "#244B78" },
              { label: "Kurang mahir", value: data.classification.kurang, color: "#69C9D0" },
            ]}
            centerValue={String(data.classification.mahir + data.classification.kurang)}
            centerLabel="terklasifikasi"
          />
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Tren pengiriman</h2>
            <p>Jumlah tanggapan per hari sejak penelitian dibuka.</p>
          </div>
        </div>
        {data.trend.length ? (
          <LineChart
            points={data.trend.map((entry: any) => ({ label: entry.date.slice(5), value: entry.count }))}
          />
        ) : (
          <Empty>Belum ada tanggapan.</Empty>
        )}
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Distribusi jawaban per butir</h2>
            <p>
              Tabulasi frekuensi untuk setiap pertanyaan kategorikal dan skala. Butir terbuka tidak
              diringkas agar tidak kehilangan konteks kualitatif.
            </p>
          </div>
        </div>

        <div className="tabs">
          {["Ringkasan", ...sections].map((section) => (
            <button
              key={section}
              data-active={activeSection === section}
              onClick={() => setActiveSection(section)}
            >
              {section.replace(/^Bagian [A-Z] — /, "")}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <Empty>Belum ada data untuk bagian ini.</Empty>
        ) : (
          <div className="grid grid--2" style={{ gap: 18 }}>
            {filtered.map((entry: any) => (
              <div className="card" key={entry.questionId} style={{ padding: 18 }}>
                <p style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.6, marginBottom: 4 }}>
                  {entry.label}
                </p>
                <p style={{ fontSize: 11, color: "var(--muted-light)", marginBottom: 12 }}>
                  {entry.answered} jawaban
                  {entry.mean !== null ? ` · rata-rata ${entry.mean}` : ""}
                </p>
                {entry.options.length ? (
                  <BarChart
                    data={entry.options.slice(0, 6).map((option: any) => ({
                      label: option.label,
                      value: option.count,
                    }))}
                    height={180}
                  />
                ) : (
                  <p style={{ fontSize: 12, color: "var(--muted)" }}>
                    Rata-rata numerik: {entry.mean ?? "—"}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="alert alert--info">
        Panel ini menyajikan statistik deskriptif dan tabulasi silang sederhana. Interpretasi mengenai
        hubungan antarvariabel memerlukan pengujian statistik lanjutan yang dilakukan di luar platform
        ini, dengan tetap memperhatikan asumsi dan keterbatasan instrumen.
      </div>
    </div>
  );
}
