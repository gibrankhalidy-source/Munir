import { downloadUrl } from "../../lib/api";

const DATASETS = [
  {
    key: "screening",
    title: "A. Data skrining",
    description:
      "Seluruh jawaban kuesioner per responden, termasuk profil, intensitas penggunaan, dan indikator profisiensi.",
  },
  {
    key: "classification",
    title: "B. Data klasifikasi profisiensi",
    description:
      "Skor profisiensi, kategori mahir/kurang mahir, rincian skor per indikator, serta catatan peninjauan manual.",
  },
  {
    key: "assignments",
    title: "C. Data penugasan eksperimen",
    description:
      "Kode responden, kategori profisiensi, kelompok eksperimen, batch, dan seed randomisasi untuk reproduksibilitas.",
  },
  {
    key: "essays-a",
    title: "D. Esai kelompok A",
    description: "Esai penulisan mandiri tanpa Generative AI beserta rata-rata skor evaluasi.",
  },
  {
    key: "essays-b",
    title: "E. Esai kelompok B",
    description: "Esai berbantuan Generative AI konvensional beserta rata-rata skor evaluasi.",
  },
  {
    key: "essays-c",
    title: "F. Esai kelompok C",
    description: "Esai advanced prompting dan penulisan eksploratif beserta rata-rata skor evaluasi.",
  },
  {
    key: "evaluations",
    title: "G. Skor evaluator",
    description:
      "Skor setiap penilai per kriteria rubrik, skor total, catatan, dan waktu penilaian.",
  },
  {
    key: "combined",
    title: "H. Dataset penelitian gabungan",
    description:
      "Gabungan skrining, klasifikasi, penugasan, esai, dan rata-rata skor per kriteria dalam satu berkas.",
  },
];

export function Exports() {
  return (
    <div>
      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Ekspor data penelitian</h2>
            <p>
              Seluruh berkas menggunakan kode responden anonim sehingga skrining, penugasan, esai, dan
              skor evaluasi dapat dihubungkan tanpa mengungkap identitas pribadi. Format CSV memakai
              pemisah koma dengan BOM UTF-8; format Excel kompatibel untuk Microsoft Excel dan
              LibreOffice Calc.
            </p>
          </div>
        </div>

        <div className="grid grid--2" style={{ gap: 16 }}>
          {DATASETS.map((dataset) => (
            <div className="card" key={dataset.key}>
              <h3 style={{ fontSize: 14, marginBottom: 6 }}>{dataset.title}</h3>
              <p style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.7, minHeight: 48 }}>
                {dataset.description}
              </p>
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <a className="btn btn--primary btn--sm" href={downloadUrl(dataset.key, "csv")}>
                  Unduh CSV
                </a>
                <a className="btn btn--outline btn--sm" href={downloadUrl(dataset.key, "xls")}>
                  Unduh Excel
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="alert alert--warning">
        Berkas ekspor memuat data mentah penelitian. Simpan pada perangkat yang terlindungi dan
        gunakan hanya untuk keperluan analisis oleh tim peneliti. Setiap unduhan tercatat pada log
        aktivitas server.
      </div>
    </div>
  );
}
