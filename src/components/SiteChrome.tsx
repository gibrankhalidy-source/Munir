import { useEffect, useState } from "react";
import { navigateTo } from "../lib/router";

const LINKS = [
  { label: "Beranda", id: "beranda" },
  { label: "Tentang Penelitian", id: "tentang" },
  { label: "Fokus Penelitian", id: "fokus" },
  { label: "Metodologi", id: "metodologi" },
  { label: "Kuesioner", id: "kuesioner" },
  { label: "Tim Peneliti", id: "tim" },
];

export function scrollToId(id: string) {
  const element = document.getElementById(id);
  if (element) {
    const top = element.getBoundingClientRect().top + window.scrollY - 74;
    window.scrollTo({ top, behavior: "smooth" });
  }
}

export function SiteNav({ shortTitle }: { shortTitle: string }) {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`nav${solid || open ? " nav--solid" : ""}`}>
      <div className="container nav__inner">
        <button
          className="brand"
          onClick={() => scrollToId("beranda")}
          style={{ background: "none", border: 0, padding: 0, textAlign: "left" }}
        >
          <span className="brand__mark">PK</span>
          <span className="brand__text">
            <span className="brand__title">{shortTitle}</span>
            <span className="brand__sub">Riset PKM-RSH 2026</span>
          </span>
        </button>

        <nav className="nav__links">
          {LINKS.map((link) => (
            <button
              key={link.id}
              className="nav__link"
              onClick={() => scrollToId(link.id)}
              style={{ background: "none", border: 0 }}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="nav__actions">
          <button
            className="nav__link"
            onClick={() => navigateTo("/portal")}
            style={{ background: "none", border: 0 }}
          >
            Portal Responden
          </button>
          <button className="btn btn--primary btn--sm" onClick={() => navigateTo("/kuesioner")}>
            Mulai Berpartisipasi
          </button>
          <button
            className="nav__toggle"
            onClick={() => setOpen((value) => !value)}
            aria-label="Buka menu"
          >
            {open ? "Tutup" : "Menu"}
          </button>
        </div>
      </div>

      <div className="nav__mobile" data-open={open}>
        {LINKS.map((link) => (
          <a
            key={link.id}
            onClick={() => {
              setOpen(false);
              scrollToId(link.id);
            }}
          >
            {link.label}
          </a>
        ))}
        <a
          onClick={() => {
            setOpen(false);
            navigateTo("/portal");
          }}
        >
          Portal Responden
        </a>
        <button className="btn btn--primary" onClick={() => navigateTo("/kuesioner")}>
          Mulai Berpartisipasi
        </button>
      </div>
    </header>
  );
}

export function SiteFooter({
  research,
  team,
}: {
  research: any;
  team: { name: string; role: string }[];
}) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <img
              className="footer__logo"
              src="/media/ipb-logo-white.png"
              alt="IPB University"
            />
            <div className="brand" style={{ marginBottom: 16 }}>
              <span className="brand__mark">PK</span>
              <span className="brand__text">
                <span className="brand__title" style={{ color: "#fff" }}>
                  Paradoks Kecerdasan Generatif
                </span>
                <span className="brand__sub">Penelitian PKM-RSH</span>
              </span>
            </div>
            <p className="footer__title">{research?.title}</p>
            <p style={{ fontSize: 12.5, lineHeight: 1.75 }}>
              {research?.program ?? "Program Kreativitas Mahasiswa"} · {research?.institution ?? ""}
            </p>
            <div className="footer__badge">Riset Sosial Humaniora</div>
          </div>

          <div>
            <h5>Navigasi</h5>
            <ul>
              {LINKS.slice(0, 4).map((link) => (
                <li key={link.id}>
                  <a onClick={() => scrollToId(link.id)} style={{ cursor: "pointer" }}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h5>Partisipasi</h5>
            <ul>
              <li>
                <a onClick={() => navigateTo("/kuesioner")} style={{ cursor: "pointer" }}>
                  Kuesioner penelitian
                </a>
              </li>
              <li>
                <a onClick={() => navigateTo("/portal")} style={{ cursor: "pointer" }}>
                  Portal responden
                </a>
              </li>
              <li>
                <a onClick={() => scrollToId("kuesioner")} style={{ cursor: "pointer" }}>
                  Informed consent
                </a>
              </li>
              <li>
                <a onClick={() => navigateTo("/admin")} style={{ cursor: "pointer" }}>
                  Masuk administrator
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h5>Kontak Penelitian</h5>
            <ul>
              <li>{research?.contact?.email ?? "—"}</li>
              <li>{research?.contact?.phone ?? "—"}</li>
              <li style={{ lineHeight: 1.7 }}>{research?.contact?.address ?? "—"}</li>
            </ul>
            <h5 style={{ marginTop: 20 }}>Tim</h5>
            <ul>
              {team.slice(0, 3).map((member, index) => (
                <li key={`${member.name}-${index}`}>
                  {member.name} — {member.role}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>
            © {new Date().getFullYear()} Tim Penelitian Paradoks Kecerdasan Generatif. Seluruh hak
            akademik dilindungi.
          </span>
          <span>Data responden dilaporkan secara agregat dan anonim.</span>
        </div>
      </div>
    </footer>
  );
}
