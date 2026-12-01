import { useHashRoute } from "./lib/router";
import { Landing } from "./pages/Landing";
import { Portal } from "./pages/Portal";
import { Survey } from "./pages/Survey";
import { AdminLoading, AdminShell, Login, useAdminUser } from "./pages/admin/AdminShell";
import { Analytics } from "./pages/admin/Analytics";
import { Builder } from "./pages/admin/Builder";
import { Evaluate } from "./pages/admin/Evaluate";
import { Experiment } from "./pages/admin/Experiment";
import { Exports } from "./pages/admin/Exports";
import { Overview } from "./pages/admin/Overview";
import { Responses } from "./pages/admin/Responses";
import { Settings } from "./pages/admin/Settings";

const TITLES: Record<string, { title: string; subtitle: string }> = {
  "/admin": {
    title: "Beranda dasbor",
    subtitle: "Ringkasan aktivitas penelitian dan data terbaru.",
  },
  "/admin/beranda": {
    title: "Beranda dasbor",
    subtitle: "Ringkasan aktivitas penelitian dan data terbaru.",
  },
  "/admin/kuesioner": {
    title: "Pembangun kuesioner",
    subtitle:
      "Kelola bagian, pertanyaan, pilihan jawaban, skala, dan logika bersyarat tanpa mengubah kode sumber.",
  },
  "/admin/tanggapan": {
    title: "Tanggapan responden",
    subtitle: "Telusuri tanggapan individual dan unduh data mentah penelitian.",
  },
  "/admin/analitik": {
    title: "Monitoring data penelitian",
    subtitle: "Statistik deskriptif dan distribusi jawaban pada seluruh dimensi penelitian.",
  },
  "/admin/eksperimen": {
    title: "Manajemen eksperimen",
    subtitle: "Klasifikasi profisiensi, alokasi acak berlapis, esai, dan analitik komparatif.",
  },
  "/admin/penilaian": {
    title: "Penilaian esai",
    subtitle: "Penilaian naskah menggunakan rubrik tanpa melihat kelompok maupun kategori responden.",
  },
  "/admin/ekspor": {
    title: "Ekspor data",
    subtitle: "Berkas CSV dan Excel yang terhubung melalui kode responden anonim.",
  },
  "/admin/pengaturan": {
    title: "Pengaturan penelitian",
    subtitle: "Sunting identitas, metodologi, tim, kelompok eksperimen, dan teks publik.",
  },
};

export function App() {
  const [path] = useHashRoute();
  const { user, setUser, loading, logout } = useAdminUser();

  if (path === "/kuesioner") return <Survey />;
  if (path === "/portal") return <Portal />;

  if (!path.startsWith("/admin")) return <Landing />;

  if (loading) return <AdminLoading />;

  if (!user) {
    return (
      <Login
        onSuccess={(nextUser) => {
          setUser(nextUser);
          if (window.location.hash.replace(/^#/, "") === "/admin") {
            window.location.hash = nextUser.role === "admin" ? "/admin/beranda" : "/admin/penilaian";
          }
        }}
      />
    );
  }

  const isAdmin = user.role === "admin";
  const route = path === "/admin" ? (isAdmin ? "/admin/beranda" : "/admin/penilaian") : path;
  const allowedRoutes = isAdmin
    ? TITLES
    : { "/admin/penilaian": TITLES["/admin/penilaian"] };
  const meta = allowedRoutes[route] ?? (isAdmin ? TITLES["/admin/beranda"] : TITLES["/admin/penilaian"]);

  let content = null;
  if (isAdmin) {
    if (route === "/admin/beranda") content = <Overview />;
    else if (route === "/admin/kuesioner") content = <Builder />;
    else if (route === "/admin/tanggapan") content = <Responses />;
    else if (route === "/admin/analitik") content = <Analytics />;
    else if (route === "/admin/eksperimen") content = <Experiment />;
    else if (route === "/admin/ekspor") content = <Exports />;
    else if (route === "/admin/pengaturan") content = <Settings />;
    else content = <Evaluate blind={false} />;
  } else {
    if (route === "/admin/penilaian") content = <Evaluate blind />;
    else content = <Evaluate blind />;
  }

  return (
    <AdminShell
      user={user}
      active={route}
      title={meta.title}
      subtitle={meta.subtitle}
      onLogout={logout}
    >
      {content}
    </AdminShell>
  );
}
