import { SiteFooter, SiteNav, scrollToId } from "../components/SiteChrome";
import { Spinner } from "../components/ui";
import { useApi } from "../components/ui";
import { navigateTo } from "../lib/router";

export function Landing() {
  const { data, loading, error } = useApi<any>("/public/site");

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#101D35" }}>
        <div style={{ color: "#E8EDF3" }}>
          <Spinner label="Menyiapkan platform penelitian…" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
        <div className="card" style={{ maxWidth: 480 }}>
          <h2 style={{ fontSize: 18 }}>Platform tidak dapat dimuat</h2>
          <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 8 }}>
            {error ?? "Data penelitian tidak tersedia."}
          </p>
        </div>
      </div>
    );
  }

  const research = data.research ?? {};
  const methodology = data.methodology ?? {};
  const dimensions: any[] = Array.isArray(data.dimensions) ? data.dimensions : [];
  const team: any[] = Array.isArray(data.team) ? data.team : [];
  const introduction: string[] = Array.isArray(research.introduction) ? research.introduction : [];
  const instructions: string[] = Array.isArray(research.instructions) ? research.instructions : [];
  const confidentiality: string[] = Array.isArray(research.confidentiality)
    ? research.confidentiality
    : [];

  return (
    <div>
      <SiteNav shortTitle={research.shortTitle ?? "Paradoks Kecerdasan Generatif"} />

      <section className="hero" id="beranda">
        <div className="hero__bg">
          <img
            src="/media/team.webp"
            alt="Tim peneliti Paradoks Kecerdasan Generatif berdiskusi bersama di lingkungan kampus"
          />
        </div>
        <div className="hero__overlay" />

        <div className="container hero__inner">
          <div className="hero__brand">
            <img
              className="hero__brand-logo"
              src="/media/ipb-logo-white.png"
              alt="IPB University"
            />
            <span className="hero__brand-note">
              Fakultas Ekologi Manusia · Program Studi KPM
            </span>
          </div>

          <span className="hero__tag">Penelitian PKM-RSH 2026 · {research.institution}</span>

          <h1>
            PARADOKS <span>KECERDASAN GENERATIF</span>
          </h1>

          <p className="hero__sub">Ketika Kecerdasan Buatan Membentuk Cara Kita Berpikir.</p>
          <p className="hero__desc">
            Sebuah penelitian mengenai konvergensi gagasan, divergensi kognitif, dan orisinalitas
            pemikiran mahasiswa dalam penggunaan Generative AI.
          </p>

          <div className="hero__actions">
            <button className="btn btn--cyan" onClick={() => navigateTo("/kuesioner")}>
              Mulai Mengisi Kuesioner
            </button>
            <button className="btn btn--ghost" onClick={() => scrollToId("tentang")}>
              Jelajahi Penelitian
            </button>
          </div>

          <dl className="hero__meta">
            <div>
              <dt>Fokus</dt>
              <dd>7 Dimensi Penelitian</dd>
            </div>
            <div>
              <dt>Durasi</dt>
              <dd>± {research.estimatedMinutes ?? 12} menit</dd>
            </div>
            <div>
              <dt>Partisipasi</dt>
              <dd>Anonim dan sukarela</dd>
            </div>
            <div>
              <dt>Instrumen</dt>
              <dd>{data.questionnaire?.questions ?? 0} butir pertanyaan</dd>
            </div>
          </dl>
        </div>

        <span className="hero__scroll">Gulir untuk menelusuri</span>
      </section>

      <section className="section" id="tentang">
        <div className="container">
          <div className="intro-grid">
            <div className="intro-aside">
              <span className="eyebrow">Tentang Penelitian</span>
              <div className="intro-quote">
                <p>
                  “Kemudahan memperoleh jawaban tidak otomatis menghilangkan kebutuhan untuk
                  berpikir. Justru di sinilah pertanyaan penelitian ini bermula.”
                </p>
                <span>Latar belakang penelitian</span>
              </div>

              <div className="institution-card">
                <img src="/media/ipb-logo.png" alt="IPB University" />
                <div>
                  <span className="institution-card__label">Institusi penelitian</span>
                  <strong>IPB University</strong>
                  <span>Fakultas Ekologi Manusia · Program Studi KPM</span>
                </div>
              </div>
            </div>

            <div className="intro-body">
              <article className="text-box text-box--lead">
                <span className="text-box__index">01</span>
                <span className="text-box__label">Abstrak Penelitian</span>
                <p>{research.abstract}</p>
              </article>
              {introduction.map((paragraph, index) => (
                <article className="text-box" key={index}>
                  <span className="text-box__index">
                    {String(index + 2).padStart(2, "0")}
                  </span>
                  <p>{paragraph}</p>
                </article>
              ))}

              <div className="consent-box" style={{ marginTop: 26 }}>
                <strong>Prinsip akademik</strong>
                Penelitian ini tidak berasumsi bahwa Generative AI secara otomatis menyebabkan
                homogenisasi intelektual. Seluruh hubungan yang diamati dilaporkan secara netral dan
                berbasis data, bukan kesimpulan yang belum teruji.
              </div>
            </div>
          </div>

          <div className="stat-row">
            <div className="stat-row__item">
              <div className="stat-row__value">7</div>
              <div className="stat-row__label">Dimensi penelitian</div>
            </div>
            <div className="stat-row__item">
              <div className="stat-row__value">{data.questionnaire?.questions ?? 0}</div>
              <div className="stat-row__label">Butir instrumen survei</div>
            </div>
            <div className="stat-row__item">
              <div className="stat-row__value">{data.stats?.responses ?? 0}</div>
              <div className="stat-row__label">Responden tercatat</div>
            </div>
            <div className="stat-row__item">
              <div className="stat-row__value">3</div>
              <div className="stat-row__label">Kondisi eksperimen</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--gray" id="fokus">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Fokus Penelitian</span>
            <h2>Tujuh dimensi yang dipetakan</h2>
            <p>
              Setiap dimensi mewakili satu lapisan fenomena yang diukur melalui butir pertanyaan
              tersendiri. Instrumen dapat disunting oleh tim peneliti seiring proses validasi.
            </p>
          </div>

          <div className="dimension-grid">
            {dimensions.map((dimension, index) => (
              <article
                key={dimension.code ?? index}
                className={`dimension-card${index === 0 ? " dimension-card--wide" : ""}`}
              >
                <span className="dimension-card__code">{dimension.code}</span>
                <h3>{dimension.name}</h3>
                <p>{dimension.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--navy" id="metodologi">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Metodologi</span>
            <h2>Rancangan penelitian</h2>
            <p>
              Pendekatan kuantitatif digunakan untuk memetakan pola secara sistematis. Seluruh
              informasi metodologis berikut dikelola melalui dasbor administrator dan dapat
              diperbarui tim peneliti.
            </p>
          </div>

          <div className="method-grid">
            <dl className="method-list">
              <div className="method-row">
                <dt>Pendekatan</dt>
                <dd>{methodology.approach}</dd>
              </div>
              <div className="method-row">
                <dt>Metode</dt>
                <dd>{methodology.method}</dd>
              </div>
              <div className="method-row">
                <dt>Subjek Penelitian</dt>
                <dd>{methodology.subjects}</dd>
              </div>
              <div className="method-row">
                <dt>Instrumen</dt>
                <dd>{methodology.instrument}</dd>
              </div>
              <div className="method-row">
                <dt>Pengumpulan Data</dt>
                <dd>{methodology.dataCollection}</dd>
              </div>
              <div className="method-row">
                <dt>Analisis</dt>
                <dd>{methodology.analysis}</dd>
              </div>
              <div className="method-row">
                <dt>Sampling</dt>
                <dd>{methodology.sampling}</dd>
              </div>
              <div className="method-row">
                <dt>Periode</dt>
                <dd>{methodology.period}</dd>
              </div>
            </dl>

            <div>
              <div className="method-note">
                <h3>Catatan metodologis</h3>
                <p>{methodology.note}</p>
              </div>

              <div className="method-dimensions">
                {dimensions.map((dimension) => (
                  <div className="method-dimension" key={dimension.code}>
                    <span>{dimension.code?.replace("D", "")}</span>
                    {dimension.name}
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 26 }}>
                <button className="btn btn--cyan" onClick={() => navigateTo("/kuesioner")}>
                  Lihat Instrumen Kuesioner
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="kuesioner">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Partisipasi Responden</span>
            <h2>Siapa yang dapat berpartisipasi?</h2>
            <p>
              Penelitian ini terbuka bagi mahasiswa aktif dari berbagai perguruan tinggi dan disiplin
              ilmu. Partisipasi bersifat sukarela, tanpa konsekuensi akademik apa pun.
            </p>
          </div>

          <div className="participation">
            <div className="participation__panel">
              <dl className="participation__meta">
                <div>
                  <dt>Target Responden</dt>
                  <dd>{research.targetRespondents ?? "Mahasiswa aktif"}</dd>
                </div>
                <div>
                  <dt>Estimasi Waktu</dt>
                  <dd>± {research.estimatedMinutes ?? 12} menit</dd>
                </div>
                <div>
                  <dt>Status Instrumen</dt>
                  <dd>{data.questionnaire?.status === "published" ? "Terbuka" : "Belum dibuka"}</dd>
                </div>
                <div>
                  <dt>Identitas</dt>
                  <dd>Anonim melalui kode responden</dd>
                </div>
              </dl>

              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Petunjuk pengisian</h3>
              <ul className="check-list">
                {instructions.map((instruction, index) => (
                  <li key={index}>{instruction}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="participation__panel">
                <h3 style={{ fontSize: 14, marginBottom: 14 }}>Kerahasiaan data</h3>
                <ul className="check-list">
                  {confidentiality.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>

                <div className="consent-box" style={{ marginTop: 24 }}>
                  <strong>Informed consent</strong>
                  {research.consent}
                </div>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
                  <button className="btn btn--primary" onClick={() => navigateTo("/kuesioner")}>
                    Mulai Mengisi Kuesioner
                  </button>
                  <button className="btn btn--outline" onClick={() => navigateTo("/portal")}>
                    Saya sudah punya kode
                  </button>
                </div>
              </div>

              <div
                className="card"
                style={{ marginTop: 20, background: "var(--navy)", borderColor: "var(--navy)", color: "#E8EDF3" }}
              >
                <h3 style={{ color: "#fff", fontSize: 15, marginBottom: 8 }}>Tahap eksperimen</h3>
                <p style={{ fontSize: 13, lineHeight: 1.75, color: "rgba(232,237,243,0.72)" }}>
                  Setelah kuesioner dikirimkan, responden memperoleh kode anonim. Kode tersebut
                  digunakan untuk mengakses penugasan kelompok eksperimen dan mengumpulkan esai pada
                  Portal Responden.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--gray" id="tim">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Tim Peneliti</span>
            <h2>Kolaborasi di balik penelitian</h2>
            <p>
              Penelitian ini disusun oleh tim mahasiswa dengan bimbingan dosen pendamping sebagai
              bagian dari Program Kreativitas Mahasiswa bidang Riset Sosial Humaniora.
            </p>
          </div>

          <div className="team-grid">
            <div className="team-photo">
              <img
                src="/media/team.webp"
                alt="Foto bersama tim peneliti Paradoks Kecerdasan Generatif"
              />
              <div className="team-photo__caption">
                <strong>Tim Peneliti PKM-RSH</strong>
                {research.faculty ?? "Fakultas Ekologi Manusia · Program Studi KPM"} ·{" "}
                {research.institution ?? ""} ·{" "}
                {research.year ?? "2026"}
              </div>
            </div>

            <div className="team-list">
              {team.map((member, index) => (
                <div className="team-card" key={`${member.name}-${index}`}>
                  <div className="team-card__initial">
                    {member.name
                      ?.split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((word: string) => word[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                  <div>
                    <h4>{member.name}</h4>
                    <span className="team-card__role">{member.role}</span>
                    <p>
                      {member.affiliation}
                      {member.focus ? ` · ${member.focus}` : ""}
                    </p>
                  </div>
                </div>
              ))}

              <div className="card" style={{ background: "var(--white)" }}>
                <h3 style={{ fontSize: 13.5, marginBottom: 6 }}>Korespondensi penelitian</h3>
                <p style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.8 }}>
                  {research.contact?.email}
                  <br />
                  {research.contact?.phone}
                  <br />
                  {research.contact?.address}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter research={research} team={team} />
    </div>
  );
}
