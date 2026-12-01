import { BarChart, Donut, LineChart } from "../../components/charts";
import { Empty, Spinner, StatCard, useApi } from "../../components/ui";
import { formatDate } from "../../lib/api";

export function Overview() {
  const analytics = useApi<any>("/admin/analytics");
  const submissions = useApi<any>("/admin/submissions?limit=8");

  if (analytics.loading) return <Spinner label="Menghitung ringkasan penelitian…" />;
  if (analytics.error) return <div className="alert alert--error">{analytics.error}</div>;

  const data = analytics.data;
  const trend = (data.trend ?? []).map((entry: any) => ({
    label: entry.date.slice(5),
    value: entry.count,
  }));

  return (
    <div>
      <div className="stat-grid">
        <StatCard
          label="Total responden"
          value={data.totals.submissions}
          note="Seluruh tanggapan kuesioner tersimpan"
        />
        <StatCard
          label="Terkirim lengkap"
          value={data.totals.classified}
          note="Telah terklasifikasi profisiensi"
        />
        <StatCard
          label="Esai eksperimen"
          value={data.totals.essays}
          note={`${data.totals.assigned} responden sudah ditugaskan`}
        />
        <StatCard
          label="Penilaian esai"
          value={data.totals.evaluations}
          note="Skor evaluator tercatat"
        />
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Tren pengiriman tanggapan</h2>
            <p>Jumlah tanggapan kuesioner per hari berdasarkan waktu pengiriman responden.</p>
          </div>
          <span className="badge">{data.totals.submissions} tanggapan</span>
        </div>
        {trend.length ? <LineChart points={trend} /> : <Empty>Belum ada tanggapan masuk.</Empty>}
      </div>

      <div className="grid grid--2" style={{ gap: 20 }}>
        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Klasifikasi profisiensi</h2>
              <p>Distribusi hasil klasifikasi otomatis berdasarkan konfigurasi skor aktif.</p>
            </div>
          </div>
          {data.totals.classified === 0 ? (
            <Empty>Belum ada responden terklasifikasi.</Empty>
          ) : (
            <Donut
              segments={[
                { label: "Mahir Generative AI", value: data.classification.mahir, color: "#244B78" },
                {
                  label: "Kurang mahir Generative AI",
                  value: data.classification.kurang,
                  color: "#69C9D0",
                },
              ]}
              centerValue={String(data.totals.classified)}
              centerLabel="responden"
            />
          )}
        </div>

        <div className="panel">
          <div className="panel__head">
            <div>
              <h2>Distribusi kelompok eksperimen</h2>
              <p>Jumlah responden pada setiap kondisi eksperimen setelah alokasi acak berlapis.</p>
            </div>
          </div>
          {data.totals.assigned === 0 ? (
            <Empty>Belum ada penugasan kelompok.</Empty>
          ) : (
            <BarChart
              data={data.groups.map((group: any) => ({ label: `Kelompok ${group.group}`, value: group.total }))}
              color="#244B78"
            />
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Tanggapan terbaru</h2>
            <p>Delapan tanggapan terakhir yang masuk ke basis data penelitian.</p>
          </div>
          <a className="link-arrow" href="#/admin/tanggapan">
            Lihat semua
          </a>
        </div>

        {submissions.loading ? (
          <Spinner />
        ) : submissions.data?.submissions?.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Kode responden</th>
                  <th>Waktu pengisian</th>
                  <th>Kategori</th>
                  <th>Skor</th>
                  <th>Kelompok</th>
                  <th>Esai</th>
                </tr>
              </thead>
              <tbody>
                {submissions.data.submissions.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <code>{row.code}</code>
                    </td>
                    <td>{formatDate(row.submitted_at)}</td>
                    <td>
                      {row.category ? (
                        <span className={`badge ${row.category === "MAHIR" ? "badge--navy" : ""}`}>
                          {row.category === "MAHIR" ? "Mahir" : "Kurang mahir"}
                        </span>
                      ) : (
                        <span className="badge badge--warning">Menunggu</span>
                      )}
                    </td>
                    <td>{row.score ?? "—"}</td>
                    <td>{row.grp ? `Kelompok ${row.grp}` : "—"}</td>
                    <td>{row.essay_id ? <span className="badge badge--success">Ada</span> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Belum ada tanggapan yang masuk.</Empty>
        )}
      </div>

      <div className="alert alert--info">
        Angka pada dasbor ini bersifat deskriptif. Platform tidak menyimpulkan hubungan kausal antara
        penggunaan Generative AI dan homogenisasi gagasan tanpa pengujian statistik yang memadai.
      </div>
    </div>
  );
}
