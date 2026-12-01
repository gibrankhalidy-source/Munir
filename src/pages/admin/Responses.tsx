import { useEffect, useState } from "react";
import { Alert, Empty, Spinner, useApi } from "../../components/ui";
import { subscribeSearchIntent, takeSearchIntent, type AdminSearchIntent } from "../../lib/admin-search";
import { downloadUrl, formatDate } from "../../lib/api";
import { formatAnswerValue, type Question } from "../../lib/questionnaire";
import { api } from "../../lib/api";

export function Responses() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [group, setGroup] = useState("");
  const [applied, setApplied] = useState({ query: "", category: "", group: "" });
  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const list = useApi<any>(
    `/admin/submissions?query=${encodeURIComponent(applied.query)}&category=${applied.category}&group=${applied.group}`,
  );

  const openDetail = async (id: number) => {
    setDetailId(id);
    setDetailLoading(true);
    setDetail(null);
    try {
      const response = await api(`/admin/submissions/${id}`);
      setDetail(response);
    } catch (error: any) {
      setDetail({ error: error.message });
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    const apply = (intent: AdminSearchIntent) => {
      if (intent.kind === "query") {
        setQuery(intent.query);
        setApplied((current) => ({ ...current, query: intent.query }));
        return true;
      }
      if (intent.kind === "submission") {
        setQuery(intent.code);
        setApplied((current) => ({ ...current, query: intent.code }));
        openDetail(intent.id);
        return true;
      }
      return false;
    };

    const pendingIntent = takeSearchIntent();
    if (pendingIntent) apply(pendingIntent);
    return subscribeSearchIntent(apply);
  }, []);

  const rows = list.data?.submissions ?? [];

  return (
    <div>
      <div className="panel">
        <div className="panel__head">
          <div>
            <h2>Data tanggapan</h2>
            <p>
              Seluruh tanggapan kuesioner tersimpan permanen pada basis data penelitian. Kode
              responden bersifat anonim.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="btn btn--outline btn--sm" href={downloadUrl("screening", "csv")}>
              CSV
            </a>
            <a className="btn btn--outline btn--sm" href={downloadUrl("screening", "xls")}>
              Excel
            </a>
          </div>
        </div>

        <div className="toolbar">
          <input
            className="input"
            placeholder="Cari kode responden…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setApplied({ query, category, group });
            }}
          />
          <select
            className="select"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setApplied({ query, category: event.target.value, group });
            }}
          >
            <option value="">Semua kategori</option>
            <option value="MAHIR">Mahir Generative AI</option>
            <option value="KURANG_MAHIR">Kurang mahir</option>
          </select>
          <select
            className="select"
            value={group}
            onChange={(event) => {
              setGroup(event.target.value);
              setApplied({ query, category, group: event.target.value });
            }}
          >
            <option value="">Semua kelompok</option>
            <option value="A">Kelompok A</option>
            <option value="B">Kelompok B</option>
            <option value="C">Kelompok C</option>
          </select>
          <button
            className="btn btn--primary btn--sm"
            onClick={() => setApplied({ query, category, group })}
          >
            Terapkan filter
          </button>
          <button
            className="btn btn--outline btn--sm"
            onClick={() => {
              setQuery("");
              setCategory("");
              setGroup("");
              setApplied({ query: "", category: "", group: "" });
            }}
          >
            Reset
          </button>
          <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: "auto" }}>
            {rows.length} dari {list.data?.total ?? 0} tanggapan
          </span>
        </div>

        {list.loading ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <Empty>Belum ada tanggapan yang sesuai dengan filter.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Kode responden</th>
                  <th>Waktu pengisian</th>
                  <th>Skor profisiensi</th>
                  <th>Kategori</th>
                  <th>Kelompok</th>
                  <th>Batch</th>
                  <th>Esai</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <code>{row.code}</code>
                    </td>
                    <td>{formatDate(row.submitted_at)}</td>
                    <td>{row.score ?? "—"}</td>
                    <td>
                      {row.category ? (
                        <span className={`badge ${row.category === "MAHIR" ? "badge--navy" : "badge--cyan"}`}>
                          {row.category === "MAHIR" ? "Mahir" : "Kurang mahir"}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{row.grp ?? "—"}</td>
                    <td style={{ fontSize: 11 }}>{row.batch_code ?? "—"}</td>
                    <td>{row.essay_id ? "Terkumpul" : "—"}</td>
                    <td>
                      <button className="icon-btn" onClick={() => openDetail(row.id)}>
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailId !== null ? (
        <div className="modal-backdrop" onClick={() => setDetailId(null)}>
          <div className="modal" style={{ maxWidth: 760 }} onClick={(event) => event.stopPropagation()}>
            <div className="panel__head">
              <div>
                <h3>Detail tanggapan</h3>
                <p>{detail?.submission?.code ?? "Memuat…"}</p>
              </div>
              <button className="icon-btn" onClick={() => setDetailId(null)}>
                Tutup
              </button>
            </div>

            {detailLoading ? <Spinner /> : null}
            {detail?.error ? <Alert tone="error">{detail.error}</Alert> : null}

            {detail?.submission ? (
              <>
                <div className="grid grid--3" style={{ gap: 12, marginBottom: 20 }}>
                  <div className="card" style={{ padding: 14 }}>
                    <div className="stat-card__label">Kategori</div>
                    <div style={{ fontWeight: 600, marginTop: 4 }}>
                      {detail.submission.category ?? "—"}
                    </div>
                  </div>
                  <div className="card" style={{ padding: 14 }}>
                    <div className="stat-card__label">Kelompok</div>
                    <div style={{ fontWeight: 600, marginTop: 4 }}>
                      {detail.submission.group ?? "—"}
                    </div>
                  </div>
                  <div className="card" style={{ padding: 14 }}>
                    <div className="stat-card__label">Waktu</div>
                    <div style={{ fontWeight: 600, marginTop: 4, fontSize: 12 }}>
                      {formatDate(detail.submission.submittedAt)}
                    </div>
                  </div>
                </div>

                {detail.submission.note ? (
                  <Alert tone="info">{detail.submission.note}</Alert>
                ) : null}

                {detail.sections.map((section: any) => (
                  <div key={section.id} style={{ marginBottom: 22 }}>
                    <h4 style={{ fontSize: 13, marginBottom: 8, color: "var(--blue)" }}>
                      {section.title}
                    </h4>
                    <dl className="review-list">
                      {section.answers.map((answer: any) => (
                        <div className="review-item" key={answer.questionId}>
                          <dt>{answer.label}</dt>
                          <dd>
                            {formatAnswerValue(
                              {
                                id: answer.questionId,
                                type: answer.type,
                                config: { options: answer.options ?? [] },
                              } as unknown as Question,
                              answer.value,
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
