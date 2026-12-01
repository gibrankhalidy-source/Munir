import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { api, formatDate } from "../../lib/api";
import { navigateTo } from "../../lib/router";
import { dispatchSearchIntent } from "../../lib/admin-search";
import { Spinner } from "../../components/ui";

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export function Login({ onSuccess }: { onSuccess: (user: AdminUser) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api<{ user: AdminUser }>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      onSuccess(response.user);
    } catch (err: any) {
      setError(err.message ?? "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login">
      <div className="login__card">
        <div className="brand" style={{ color: "var(--navy)" }}>
          <span className="brand__mark">PK</span>
          <span className="brand__text">
            <span className="brand__title">Paradoks Kecerdasan Generatif</span>
            <span className="brand__sub">Dasbor Penelitian</span>
          </span>
        </div>

        <h1>Masuk administrator</h1>
        <p>Akses terbatas untuk tim peneliti dan penilai esai.</p>

        {error ? <div className="alert alert--error">{error}</div> : null}

        <div className="field">
          <label>Surel</label>
          <input
            className="input"
            type="email"
            value={email}
            autoComplete="username"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@penelitian.id"
          />
        </div>

        <div className="field">
          <label>Kata sandi</label>
          <input
            className="input"
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
            placeholder="••••••••"
          />
        </div>

        <button className="btn btn--primary btn--block" onClick={submit} disabled={loading}>
          {loading ? "Memeriksa kredensial…" : "Masuk"}
        </button>

        <div className="login__foot">
          Sesi administrator berlaku 12 jam dan disimpan dalam cookie bertanda tangan. Seluruh
          aktivitas penting tercatat pada audit log penelitian.
        </div>

        <button
          className="btn btn--outline btn--sm btn--block"
          style={{ marginTop: 14 }}
          onClick={() => navigateTo("/")}
        >
          Kembali ke beranda publik
        </button>
      </div>
    </div>
  );
}

type SearchEntry =
  | { kind: "submission"; id: number; code: string; category: string | null; group: string | null; submittedAt: string }
  | { kind: "essay"; id: number; title: string; code: string; updatedAt: string };

function AdminSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ submissions: any[]; essays: any[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api<any>(`/admin/search?q=${encodeURIComponent(term)}`)
        .then((data) => {
          if (cancelled) return;
          setResults({ submissions: data.submissions ?? [], essays: data.essays ?? [] });
          setActive(0);
        })
        .catch(() => {
          if (!cancelled) setResults({ submissions: [], essays: [] });
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [term]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const entries: SearchEntry[] = [
    ...(results?.submissions ?? []).map((row: any) => ({
      kind: "submission" as const,
      id: Number(row.id),
      code: String(row.code),
      category: row.category ?? null,
      group: row.group ?? null,
      submittedAt: row.submittedAt,
    })),
    ...(results?.essays ?? []).map((row: any) => ({
      kind: "essay" as const,
      id: Number(row.id),
      title: String(row.title || "Esai tanpa judul"),
      code: String(row.code),
      updatedAt: row.updatedAt,
    })),
  ];

  const reset = () => {
    setQuery("");
    setResults(null);
    setOpen(false);
    setActive(0);
  };

  const choose = (entry: SearchEntry) => {
    if (entry.kind === "submission") {
      dispatchSearchIntent({ kind: "submission", id: entry.id, code: entry.code });
      navigateTo("/admin/tanggapan");
    } else {
      dispatchSearchIntent({ kind: "essay", id: entry.id });
      navigateTo("/admin/penilaian");
    }
    reset();
  };

  const submitQuery = () => {
    if (!term) return;
    dispatchSearchIntent({ kind: "query", query: term });
    navigateTo("/admin/tanggapan");
    reset();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" && entries.length) {
      event.preventDefault();
      setOpen(true);
      setActive((value) => (value + 1) % entries.length);
      return;
    }
    if (event.key === "ArrowUp" && entries.length) {
      event.preventDefault();
      setActive((value) => (value - 1 + entries.length) % entries.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (open && entries[active]) choose(entries[active]);
      else submitQuery();
    }
  };

  const showPanel = open && term.length >= 2;

  return (
    <div className="admin-search" ref={boxRef} role="search">
      <div className="admin-search__field">
        <span className="admin-search__icon" aria-hidden="true">
          ⌕
        </span>
        <input
          className="admin-search__input"
          type="search"
          value={query}
          placeholder="Cari kode responden atau esai…"
          aria-label="Cari kode responden atau esai"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {loading ? <span className="admin-search__spinner" aria-hidden="true" /> : null}
      </div>

      {showPanel ? (
        <div className="admin-search__panel">
          {entries.length ? (
            <>
              {results?.submissions?.length ? (
                <div className="admin-search__group">
                  <span className="admin-search__group-label">Tanggapan responden</span>
                  {entries
                    .filter((entry) => entry.kind === "submission")
                    .map((entry) => {
                      const index = entries.indexOf(entry);
                      return (
                        <button
                          key={`submission-${entry.id}`}
                          type="button"
                          className="admin-search__item"
                          data-active={index === active}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => choose(entry)}
                        >
                          <code>{entry.kind === "submission" ? entry.code : ""}</code>
                          <span>
                            {entry.kind === "submission" && entry.category
                              ? entry.category === "MAHIR"
                                ? "Mahir"
                                : "Kurang mahir"
                              : "Belum terklasifikasi"}
                            {entry.kind === "submission" && entry.group ? ` · Kelompok ${entry.group}` : ""}
                          </span>
                          <small>
                            {entry.kind === "submission" ? formatDate(entry.submittedAt) : null}
                          </small>
                        </button>
                      );
                    })}
                </div>
              ) : null}

              {results?.essays?.length ? (
                <div className="admin-search__group">
                  <span className="admin-search__group-label">Esai eksperimen</span>
                  {entries
                    .filter((entry) => entry.kind === "essay")
                    .map((entry) => {
                      const index = entries.indexOf(entry);
                      return (
                        <button
                          key={`essay-${entry.id}`}
                          type="button"
                          className="admin-search__item"
                          data-active={index === active}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => choose(entry)}
                        >
                          <code>{entry.kind === "essay" ? entry.code : ""}</code>
                          <span>{entry.kind === "essay" ? entry.title : ""}</span>
                          <small>{entry.kind === "essay" ? "Buka penilaian" : null}</small>
                        </button>
                      );
                    })}
                </div>
              ) : null}
            </>
          ) : (
            <div className="admin-search__empty">
              {loading ? "Mencari…" : `Tidak ada data yang cocok dengan “${term}”.`}
            </div>
          )}

          <button type="button" className="admin-search__all" onClick={submitQuery}>
            Tampilkan semua tanggapan untuk “{term}”
          </button>
        </div>
      ) : null}
    </div>
  );
}

const NAV = [
  { group: "Ringkasan", items: [{ href: "/admin/beranda", label: "Beranda dasbor" }] },
  {
    group: "Instrumen",
    items: [
      { href: "/admin/kuesioner", label: "Pembangun kuesioner" },
      { href: "/admin/tanggapan", label: "Tanggapan responden" },
      { href: "/admin/analitik", label: "Monitoring data" },
    ],
  },
  {
    group: "Eksperimen",
    items: [
      { href: "/admin/eksperimen", label: "Manajemen eksperimen" },
      { href: "/admin/penilaian", label: "Penilaian esai" },
    ],
  },
  {
    group: "Pengaturan",
    items: [
      { href: "/admin/ekspor", label: "Ekspor data" },
      { href: "/admin/pengaturan", label: "Pengaturan penelitian" },
    ],
  },
];

export function AdminShell({
  user,
  active,
  title,
  subtitle,
  onLogout,
  children,
}: {
  user: AdminUser;
  active: string;
  title: string;
  subtitle?: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  return (
    <div className="admin">
      <aside className="admin__sidebar">
        <div className="admin__brand">
          <span className="brand__mark">PK</span>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13 }}>
              Dasbor Penelitian
            </div>
            <small>PKM-RSH 2026</small>
          </div>
        </div>

        <nav className="admin__nav">
          {NAV.map((group) => (
            <div key={group.group}>
              <span className="group">{group.group}</span>
              {group.items
                .filter((item) => user.role === "admin" || item.href === "/admin/penilaian")
                .map((item) => (
                  <a
                    key={item.href}
                    href={`#${item.href}`}
                    data-active={active === item.href}
                  >
                    {item.label}
                  </a>
                ))}
            </div>
          ))}
        </nav>

        <div style={{ marginTop: "auto", fontSize: 11, color: "rgba(232,237,243,0.4)", padding: "0 10px" }}>
          <a href="#/" style={{ color: "rgba(232,237,243,0.6)" }}>
            ← Lihat situs publik
          </a>
        </div>
      </aside>

      <main className="admin__main">
        <div className="admin__topbar">
          <div>
            <h1>{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <div className="admin__topbar-tools">
            {user.role === "admin" ? <AdminSearch /> : null}
            <div className="admin__user">
              <div>
                <strong>{user.name}</strong>
                {user.role === "admin" ? "Administrator" : "Penilai esai"}
              </div>
              <button className="admin__logout" onClick={onLogout}>
                Keluar
              </button>
            </div>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function useAdminUser() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ user: AdminUser | null }>("/auth/me")
      .then((response) => setUser(response.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    navigateTo("/admin");
  };

  return { user, setUser, loading, logout };
}

export function AdminLoading() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <Spinner label="Memeriksa sesi administrator…" />
    </div>
  );
}
