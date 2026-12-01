import type { DB } from "./db.ts";
import { nowIso, setSetting } from "./db.ts";
import { hashPassword } from "./crypto.ts";
import {
  CLASSIFICATION_DEFAULT,
  DIMENSIONS,
  EXPERIMENT,
  GROUPS,
  METHODOLOGY,
  RESEARCH,
  RUBRICS,
  TEAM,
} from "./content.ts";

type Option = { value: string; label: string };

interface QSeed {
  type: string;
  label: string;
  description?: string;
  required?: boolean;
  config?: Record<string, any>;
  logic?: Record<string, any>;
}

interface SectionSeed {
  title: string;
  description?: string;
  logic?: Record<string, any>;
  questions: QSeed[];
}

const opt = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

const FREQ = opt(
  ["tidak_pernah", "Tidak pernah"],
  ["jarang", "Jarang"],
  ["kadang", "Kadang-kadang"],
  ["sering", "Sering"],
  ["selalu", "Selalu"],
);

const AGREE = opt(
  ["sts", "Sangat tidak setuju"],
  ["ts", "Tidak setuju"],
  ["n", "Netral"],
  ["s", "Setuju"],
  ["ss", "Sangat setuju"],
);

const CONF = opt(
  ["sangat_tidak", "Sangat tidak percaya diri"],
  ["tidak", "Tidak percaya diri"],
  ["netral", "Netral"],
  ["percaya", "Percaya diri"],
  ["sangat_percaya", "Sangat percaya diri"],
);

const freq5 = (): Record<string, any> => ({
  scale: { min: 1, max: 5, minLabel: "Tidak pernah", maxLabel: "Selalu" },
});
const agree5 = (): Record<string, any> => ({
  scale: { min: 1, max: 5, minLabel: "Sangat tidak setuju", maxLabel: "Sangat setuju" },
});
const conf5 = (): Record<string, any> => ({
  scale: { min: 1, max: 5, minLabel: "Sangat tidak percaya diri", maxLabel: "Sangat percaya diri" },
});

const SOURCES = opt(
  ["dosen", "Dosen"],
  ["pembimbing", "Pembimbing akademik"],
  ["teman", "Teman atau rekan sekelas"],
  ["buku", "Buku atau literatur cetak"],
  ["ebook", "Buku elektronik"],
  ["jurnal", "Jurnal ilmiah atau artikel penelitian"],
  ["platform_belajar", "Platform pembelajaran daring gratis"],
  ["mesin_pencari", "Mesin pencari"],
  ["generative_ai", "Generative AI"],
  ["lainnya", "Lainnya"],
);

const AI_APPS = opt(
  ["chatgpt", "ChatGPT"],
  ["gemini", "Google Gemini"],
  ["copilot", "Microsoft Copilot"],
  ["claude", "Claude"],
  ["perplexity", "Perplexity"],
  ["deepseek", "DeepSeek"],
  ["lainnya", "Lainnya"],
);

const ACTIVITIES = opt(
  ["cari_informasi", "Mencari informasi"],
  ["pahami_konsep", "Memahami konsep yang sulit"],
  ["gagasan_awal", "Menghasilkan gagasan awal"],
  ["kembangkan_argumen", "Mengembangkan argumen"],
  ["kerangka_esai", "Membuat kerangka esai"],
  ["tulis_paragraf", "Menulis paragraf"],
  ["ringkas_literatur", "Meringkas literatur akademik"],
  ["terjemah", "Menerjemahkan teks akademik"],
  ["pecahkan_masalah", "Memecahkan persoalan akademik"],
  ["periksa_tata_bahasa", "Memeriksa tata bahasa"],
  ["lainnya", "Lainnya"],
);

const SOURCE_CONSIDERATIONS = opt(
  ["kecepatan", "Kecepatan"],
  ["akurasi", "Akurasi"],
  ["kredibilitas", "Kredibilitas"],
  ["kemudahan_akses", "Kemudahan akses"],
  ["kelengkapan", "Kelengkapan"],
  ["kenyamanan", "Kenyamanan"],
  ["rekomendasi_akademik", "Rekomendasi akademik"],
  ["kebiasaan", "Kebiasaan pribadi"],
);

const SECTIONS: SectionSeed[] = [
  {
    title: "Bagian A — Profil Responden",
    description:
      "Bagian ini memetakan latar belakang akademik dan pengalaman awal Anda dengan Generative AI. Tidak ada jawaban yang dinilai benar atau salah.",
    questions: [
      {
        type: "single",
        label: "Apa jenjang studi Anda saat ini?",
        required: true,
        config: {
          options: opt(
            ["s1", "Sarjana (S1)"],
            ["diploma", "Diploma (D1/D2/D3/D4)"],
            ["s2", "Magister (S2)"],
            ["s3", "Doktoral (S3)"],
            ["lainnya", "Lainnya"],
          ),
        },
      },
      {
        type: "single",
        label: "Apa bidang keilmuan Anda?",
        required: true,
        config: {
          options: opt(
            ["saintek", "Sains dan Teknologi"],
            ["soshum", "Sosial dan Humaniora"],
            ["ekbis", "Ekonomi dan Bisnis"],
            ["kesehatan", "Ilmu Kesehatan"],
            ["pertanian", "Pertanian dan Ilmu Lingkungan"],
            ["teknik", "Teknik"],
            ["lainnya", "Lainnya"],
          ),
        },
      },
      {
        type: "numeric",
        label: "Semester berapa yang sedang Anda tempuh saat ini?",
        required: true,
        config: { min: 1, max: 20, step: 1, placeholder: "Contoh: 4" },
      },
      {
        type: "yesno",
        label: "Apakah Anda pernah menggunakan aplikasi Generative AI?",
        description:
          "Generative AI mencakup aplikasi seperti ChatGPT, Google Gemini, Microsoft Copilot, Claude, dan sejenisnya.",
        required: true,
        config: {
          options: opt(["ya", "Ya"], ["tidak", "Tidak"]),
          screening: { indicator: "experience", points: { ya: 1, tidak: 0 } },
        },
      },
      {
        type: "single",
        label: "Pernahkah Anda mengikuti pelatihan atau lokakarya mengenai Generative AI?",
        required: true,
        config: {
          options: opt(
            ["lebih_dari_satu", "Ya, lebih dari satu kali"],
            ["satu_kali", "Ya, satu kali"],
            ["tidak_pernah", "Tidak pernah"],
            ["tidak_yakin", "Tidak yakin"],
          ),
          screening: {
            indicator: "training",
            points: { lebih_dari_satu: 1, satu_kali: 0.7, tidak_pernah: 0.1, tidak_yakin: 0.2 },
          },
        },
      },
    ],
  },
  {
    title: "Bagian B — Intensitas Penggunaan Generative AI",
    description:
      "Bagian ini mengukur paparan dan pola penggunaan Generative AI dalam aktivitas akademik Anda.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "single",
        label: "Seberapa sering Anda menggunakan aplikasi Generative AI?",
        required: true,
        config: {
          options: opt(
            ["tidak_pernah", "Tidak pernah"],
            ["jarang", "Jarang"],
            ["bulanan", "Beberapa kali sebulan"],
            ["mingguan", "Beberapa kali seminggu"],
            ["hampir_harian", "Hampir setiap hari"],
            ["harian", "Beberapa kali sehari"],
          ),
          screening: {
            indicator: "frequency",
            points: {
              tidak_pernah: 0,
              jarang: 0.2,
              bulanan: 0.4,
              mingguan: 0.6,
              hampir_harian: 0.8,
              harian: 1,
            },
          },
        },
      },
      {
        type: "multi",
        label: "Aplikasi Generative AI apa saja yang pernah Anda gunakan?",
        description: "Pilih semua yang sesuai.",
        required: true,
        config: { options: AI_APPS, allowOther: true, analyticsRole: "ai_apps" },
      },
      {
        type: "single",
        label: "Sudah berapa lama Anda menggunakan Generative AI?",
        required: true,
        config: {
          options: opt(
            ["kurang_bulan", "Kurang dari satu bulan"],
            ["1_6_bulan", "1–6 bulan"],
            ["6_12_bulan", "6–12 bulan"],
            ["1_2_tahun", "1–2 tahun"],
            ["lebih_2_tahun", "Lebih dari 2 tahun"],
          ),
          screening: {
            indicator: "duration",
            points: {
              kurang_bulan: 0.15,
              "1_6_bulan": 0.35,
              "6_12_bulan": 0.55,
              "1_2_tahun": 0.8,
              lebih_2_tahun: 1,
            },
          },
        },
      },
      {
        type: "multi",
        label: "Untuk aktivitas akademik apa saja Anda menggunakan Generative AI?",
        description: "Pilih semua yang sesuai.",
        required: true,
        config: { options: ACTIVITIES, allowOther: true },
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda menggunakan Generative AI ketika menyusun esai atau karya tulis ilmiah?",
        required: true,
        config: freq5(),
      },
      {
        type: "single",
        label:
          "Secara perkiraan, berapa proporsi proses penulisan akademik Anda yang melibatkan bantuan Generative AI?",
        required: true,
        config: {
          options: opt(
            ["nol", "Tidak menggunakan Generative AI"],
            ["1_25", "Sekitar 1–25%"],
            ["26_50", "Sekitar 26–50%"],
            ["51_75", "Sekitar 51–75%"],
            ["76_100", "Sekitar 76–100%"],
          ),
        },
      },
    ],
  },
  {
    title: "Bagian C — Ekosistem Akademik dan Institusional",
    description:
      "Bagian ini menelaah lingkungan akademik, arahan dosen, dan kebijakan institusi yang melingkupi penggunaan Generative AI.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "single",
        label: "Apakah dosen Anda pernah secara eksplisit mengarahkan penggunaan Generative AI untuk kegiatan akademik?",
        required: true,
        config: {
          options: opt(
            ["tidak_pernah", "Tidak pernah"],
            ["jarang", "Jarang"],
            ["kadang", "Kadang-kadang"],
            ["sering", "Sering"],
            ["sangat_sering", "Sangat sering"],
          ),
        },
      },
      {
        type: "single",
        label:
          "Apakah perguruan tinggi Anda menyediakan platform atau aplikasi AI resmi untuk mendukung pembelajaran?",
        required: true,
        config: {
          options: opt(["ya", "Ya"], ["tidak", "Tidak"], ["tidak_tahu", "Tidak yakin"]),
        },
      },
      {
        type: "single",
        label:
          "Apakah perguruan tinggi Anda menyediakan panduan atau pelatihan penggunaan Generative AI yang bertanggung jawab?",
        required: true,
        config: {
          options: opt(
            ["rutin", "Ya, secara rutin"],
            ["sesekali", "Ya, sesekali"],
            ["tidak", "Tidak"],
            ["tidak_tahu", "Tidak yakin"],
          ),
        },
      },
      {
        type: "likert",
        label: "Seberapa jelas kebijakan akademik kampus Anda mengenai penggunaan Generative AI?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak jelas", maxLabel: "Sangat jelas" },
        },
      },
      {
        type: "likert",
        label:
          "Pernahkah Anda merasa terdorong menggunakan AI karena teman sekelas atau lingkungan akademik Anda juga menggunakannya?",
        required: true,
        config: agree5(),
      },
    ],
  },
  {
    title: "Bagian D — Ketergantungan Kognitif dan Berpikir Mandiri",
    description:
      "Bagian ini mengukur kecenderungan ketergantungan pada AI serta kepercayaan diri Anda dalam mengembangkan gagasan secara mandiri.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "likert",
        label:
          "Seberapa percaya diri Anda mampu mengembangkan gagasan akademik tanpa bantuan Generative AI?",
        required: true,
        config: conf5(),
      },
      {
        type: "single",
        label: "Sejauh mana Generative AI mempengaruhi kepercayaan diri Anda terhadap mutu karya akademik Anda?",
        required: true,
        config: {
          options: opt(
            ["turun_banyak", "Sangat menurunkan kepercayaan diri saya"],
            ["turun_sedikit", "Sedikit menurunkan kepercayaan diri saya"],
            ["tidak_berubah", "Tidak ada perubahan yang berarti"],
            ["naik_sedikit", "Sedikit meningkatkan kepercayaan diri saya"],
            ["naik_banyak", "Sangat meningkatkan kepercayaan diri saya"],
          ),
        },
      },
      {
        type: "likert",
        label: "Apakah Anda mengalami kesulitan memulai tugas akademik tanpa menggunakan Generative AI?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Apakah Anda cenderung berkonsultasi dengan Generative AI sebelum mencoba menyelesaikan persoalan akademik secara mandiri?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Pernahkah Anda menerima penjelasan yang dihasilkan AI tanpa memverifikasi akurasinya secara mandiri?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Pernahkah Anda merasa kurang yakin terhadap gagasan sendiri setelah membandingkannya dengan jawaban AI?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda mencoba menyelesaikan persoalan akademik secara mandiri sebelum berkonsultasi dengan Generative AI?",
        required: true,
        config: freq5(),
      },
    ],
  },
  {
    title: "Bagian E — Perilaku Pencarian Informasi",
    description:
      "Bagian ini memetakan urutan preferensi sumber informasi dan kebiasaan verifikasi Anda.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "single",
        label:
          "Ketika menghadapi persoalan akademik atau kesulitan memahami suatu topik, sumber mana yang PERTAMA Anda konsultasikan?",
        required: true,
        config: { options: SOURCES, analyticsRole: "source_first" },
      },
      {
        type: "single",
        label:
          "Apa sumber KEDUA yang Anda pilih apabila sumber pertama tidak memberikan jawaban yang memuaskan?",
        required: true,
        config: { options: SOURCES, analyticsRole: "source_second" },
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda membandingkan informasi dari Generative AI dengan jurnal akademik, buku, atau sumber kredibel lainnya?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Ketika Generative AI memberikan jawaban, seberapa sering Anda menelusuri penjelasan alternatif dari sumber lain?",
        required: true,
        config: freq5(),
      },
      {
        type: "multi",
        label: "Apa pertimbangan utama Anda dalam memilih sumber informasi?",
        description: "Pilih semua yang sesuai.",
        required: true,
        config: { options: SOURCE_CONSIDERATIONS, allowOther: true },
      },
    ],
  },
  {
    title: "Bagian F — Divergensi Kognitif",
    description:
      "Bagian ini menelaah kecenderungan Anda mengeksplorasi berbagai perspektif dan menghasilkan gagasan alternatif.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "likert",
        label:
          "Sebelum berkonsultasi dengan Generative AI, apakah Anda biasanya menghasilkan beberapa kemungkinan gagasan atau solusi secara mandiri?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda mengembangkan argumen alternatif di luar jawaban awal yang diberikan Generative AI?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Apakah Anda secara aktif mencari perspektif yang bertentangan dengan jawaban yang dihasilkan Generative AI?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda mengubah saran yang dihasilkan AI berdasarkan penalaran dan tafsir Anda sendiri?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Ketika menghadapi masalah yang kompleks, seberapa sering Anda mempertimbangkan beberapa pendekatan sebelum memilih solusi?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Apakah Anda merasa Generative AI memperluas cakupan gagasan yang Anda pertimbangkan saat menyusun argumen?",
        required: true,
        config: agree5(),
      },
    ],
  },
  {
    title: "Bagian G — Konvergensi dan Homogenisasi Gagasan",
    description:
      "Bagian ini mengukur persepsi Anda mengenai kemiripan dan konvergensi gagasan akademik berbantuan AI.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "likert",
        label:
          "Pernahkah Anda menyadari bahwa gagasan akademik berbantuan AI Anda memiliki kemiripan dengan gagasan mahasiswa lain?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Apakah Anda merasa Generative AI cenderung mengarahkan penggunanya pada pola argumentasi yang serupa?",
        required: true,
        config: agree5(),
      },
      {
        type: "likert",
        label:
          "Pernahkah Anda mengubah gagasan awal karena jawaban yang dihasilkan Generative AI tampak lebih meyakinkan?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Apakah Anda merasa jawaban AI cenderung menghasilkan pendekatan yang serupa saat menjawab pertanyaan akademik yang sebanding?",
        required: true,
        config: agree5(),
      },
      {
        type: "likert",
        label:
          "Pernahkah Anda menemukan esai atau tugas akademik dengan argumen yang sangat mirip dengan karya berbantuan AI Anda?",
        required: true,
        config: freq5(),
      },
      {
        type: "single",
        label:
          "Sejauh mana Anda meyakini bahwa Generative AI mempengaruhi keberagaman gagasan akademik mahasiswa?",
        required: true,
        config: {
          options: opt(
            ["menurunkan_banyak", "Sangat menurunkan keberagaman"],
            ["menurunkan_sedikit", "Sedikit menurunkan keberagaman"],
            ["tidak_berpengaruh", "Tidak ada pengaruh yang berarti"],
            ["meningkatkan_sedikit", "Sedikit meningkatkan keberagaman"],
            ["meningkatkan_banyak", "Sangat meningkatkan keberagaman"],
            ["tidak_yakin", "Tidak yakin"],
          ),
        },
      },
    ],
  },
  {
    title: "Bagian H — Orisinalitas Pemikiran Intelektual",
    description:
      "Bagian ini menelaah sejauh mana karya akademik Anda tetap mencerminkan penalaran pribadi ketika menggunakan Generative AI.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "likert",
        label:
          "Seberapa besar kontribusi intelektual dalam karya akademik berbantuan AI Anda berasal dari penalaran pribadi?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat kecil", maxLabel: "Sangat besar" },
        },
      },
      {
        type: "likert",
        label:
          "Seberapa percaya diri Anda membedakan gagasan pribadi dari gagasan yang disarankan Generative AI?",
        required: true,
        config: conf5(),
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda mengubah saran AI menjadi argumen berbasis tafsir Anda sendiri?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Apakah Anda meyakini tulisan akademik Anda tetap mencerminkan perspektif intelektual pribadi meskipun dibantu Generative AI?",
        required: true,
        config: agree5(),
      },
      {
        type: "likert",
        label:
          "Seberapa sering Anda memverifikasi referensi dan informasi faktual yang diberikan Generative AI secara mandiri?",
        required: true,
        config: freq5(),
      },
      {
        type: "likert",
        label:
          "Seberapa percaya diri Anda mempertahankan argumen dalam tulisan akademik Anda tanpa bantuan Generative AI?",
        required: true,
        config: conf5(),
      },
    ],
  },
  {
    title: "Bagian I — Pertanyaan Terbuka",
    description:
      "Bagian ini bersifat opsional. Anda dapat menjawab secara singkat sesuai pengalaman dan pandangan Anda.",
    questions: [
      {
        type: "single",
        label:
          "Menurut Anda, sejauh mana Generative AI mempengaruhi keberagaman gagasan akademik mahasiswa secara umum?",
        required: true,
        logic: { showIf: { questionIndex: 3, operator: "equals", value: "tidak" } },
        config: {
          options: opt(
            ["menurunkan_banyak", "Sangat menurunkan keberagaman"],
            ["menurunkan_sedikit", "Sedikit menurunkan keberagaman"],
            ["tidak_berpengaruh", "Tidak ada pengaruh yang berarti"],
            ["meningkatkan_sedikit", "Sedikit meningkatkan keberagaman"],
            ["meningkatkan_banyak", "Sangat meningkatkan keberagaman"],
            ["tidak_yakin", "Tidak yakin"],
          ),
        },
      },
      {
        type: "long_text",
        label:
          "Menurut Anda, apa perubahan paling signifikan dalam cara berpikir akademik Anda sejak mulai menggunakan Generative AI?",
        required: false,
        config: { rows: 4, placeholder: "Tuliskan tanggapan Anda (opsional)" },
      },
      {
        type: "long_text",
        label:
          "Pernahkah Anda mengalami situasi ketika Generative AI mempengaruhi atau mengubah perspektif awal Anda? Jelaskan secara singkat.",
        required: false,
        config: { rows: 4, placeholder: "Tuliskan tanggapan Anda (opsional)" },
      },
      {
        type: "long_text",
        label:
          "Menurut Anda, apa tantangan terbesar dalam menjaga orisinalitas ketika menggunakan Generative AI?",
        required: false,
        config: { rows: 4, placeholder: "Tuliskan tanggapan Anda (opsional)" },
      },
    ],
  },
  {
    title: "Bagian J — Indikator Profisiensi Generative AI",
    description:
      "Bagian ini digunakan untuk memahami tingkat kemahiran Anda, bukan untuk menilai kemampuan. Jawablah sesuai kondisi Anda yang sebenarnya.",
    logic: { showIf: { questionIndex: 3, operator: "equals", value: "ya" } },
    questions: [
      {
        type: "linear",
        label: "Seberapa baik pemahaman Anda mengenai konsep prompt engineering?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak memahami", maxLabel: "Sangat memahami" },
          screening: { indicator: "prompt_understanding" },
        },
      },
      {
        type: "linear",
        label:
          "Seberapa mampu Anda menyusun instruksi (prompt) yang rinci dan terstruktur untuk Generative AI?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak mampu", maxLabel: "Sangat mampu" },
          screening: { indicator: "prompt_formulation" },
        },
      },
      {
        type: "linear",
        label:
          "Seberapa mampu Anda menilai kualitas serta keterbatasan keluaran yang dihasilkan Generative AI?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak mampu", maxLabel: "Sangat mampu" },
          screening: { indicator: "output_evaluation" },
        },
      },
      {
        type: "linear",
        label:
          "Seberapa mampu Anda memverifikasi informasi yang dihasilkan Generative AI dengan sumber akademik?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak mampu", maxLabel: "Sangat mampu" },
          screening: { indicator: "verification" },
        },
      },
      {
        type: "linear",
        label:
          "Seberapa percaya diri Anda menggunakan Generative AI untuk menyelesaikan tugas akademik?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak percaya diri", maxLabel: "Sangat percaya diri" },
          screening: { indicator: "confidence" },
        },
      },
      {
        type: "linear",
        label:
          "Seberapa mampu Anda memodifikasi dan mengembangkan saran AI menjadi gagasan milik Anda sendiri?",
        required: true,
        config: {
          scale: { min: 1, max: 5, minLabel: "Sangat tidak mampu", maxLabel: "Sangat mampu" },
          screening: { indicator: "modification" },
        },
      },
    ],
  },
];

export function seedDatabase(db: DB): void {
  const seeded = db.first<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'research'",
  );
  if (seeded) return;

  const now = nowIso();

  setSetting(db, "research", RESEARCH);
  setSetting(db, "methodology", METHODOLOGY);
  setSetting(db, "dimensions", DIMENSIONS);
  setSetting(db, "team", TEAM);
  setSetting(db, "groups", GROUPS);
  setSetting(db, "experiment", EXPERIMENT);
  setSetting(db, "classification", CLASSIFICATION_DEFAULT);
  setSetting(db, "questionnaire_intro", {
    title: "Kuesioner Penelitian",
    intro:
      "Kuesioner ini merupakan instrumen draf penelitian mengenai penggunaan Generative AI dan pemikiran akademik mahasiswa. Mohon menjawab sesuai kondisi Anda.",
    consentLabel: "Saya menyatakan bersedia berpartisipasi dalam penelitian ini.",
  });

  const adminEmail = process.env.ADMIN_EMAIL || "admin@penelitian.id";
  const adminPassword = process.env.ADMIN_PASSWORD || "paradoks2026";
  db.run(
    "INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    [adminEmail, "Administrator Penelitian", "admin", hashPassword(adminPassword), now],
  );

  const ev = db.run(
    "INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    ["penilai@penelitian.id", "Penilai Esai", "evaluator", hashPassword("penilai2026"), now],
  );
  if (ev.lastInsertRowid) {
    auditSeed(db, "Akun penilai esai dibuat (penilai@penelitian.id).");
  }

  RUBRICS.forEach((rubric, index) => {
    db.run(
      "INSERT INTO rubrics (name, description, min_score, max_score, weight, order_index, active) VALUES (?, ?, ?, ?, ?, ?, 1)",
      [rubric.name, rubric.description, rubric.min_score, rubric.max_score, rubric.weight, index],
    );
  });

  const qId = db.run(
    "INSERT INTO questionnaires (slug, title, description, status, created_at, updated_at, published_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      "instrumen-utama",
      "Instrumen Penelitian — Paradoks Kecerdasan Generatif",
      "Draf instrumen survei tujuh dimensi penelitian. Seluruh butir dapat disunting melalui dasbor administrator sebelum divalidasi.",
      "published",
      now,
      now,
      now,
    ],
  ).lastInsertRowid;

  SECTIONS.forEach((section, sIndex) => {
    const sectionId = db.run(
      "INSERT INTO sections (questionnaire_id, title, description, order_index, logic) VALUES (?, ?, ?, ?, ?)",
      [qId, section.title, section.description ?? "", sIndex, JSON.stringify(section.logic ?? {})],
    ).lastInsertRowid;

    section.questions.forEach((question, qIndex) => {
      db.run(
        `INSERT INTO questions (questionnaire_id, section_id, type, label, description, required, order_index, config, logic)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          qId,
          sectionId,
          question.type,
          question.label,
          question.description ?? "",
          question.required === false ? 0 : 1,
          qIndex,
          JSON.stringify(question.config ?? {}),
          JSON.stringify(question.logic ?? {}),
        ],
      );
    });
  });

  resolveLogicReferences(db, qId);
}

/**
 * The draft seed refers to screening questions by (section, question) position.
 * Resolve those positions into stable question ids so conditional logic survives
 * later reordering and editing in the builder.
 */
function resolveLogicReferences(db: DB, questionnaireId: number): void {
  const sectionRows = db.all<{ id: number; logic: string }>(
    "SELECT id, logic FROM sections WHERE questionnaire_id = ? ORDER BY order_index",
    [questionnaireId],
  );
  const questionRows = db.all<{ id: number; section_id: number; logic: string }>(
    "SELECT id, section_id, logic FROM questions WHERE questionnaire_id = ? ORDER BY section_id, order_index",
    [questionnaireId],
  );

  const idAt = (sectionIndex: number, questionIndex: number): number | null => {
    const section = sectionRows[sectionIndex];
    if (!section) return null;
    const inSection = questionRows.filter((row) => row.section_id === section.id);
    return inSection[questionIndex]?.id ?? null;
  };

  const resolve = (logicRaw: string): string | null => {
    let logic: any;
    try {
      logic = JSON.parse(logicRaw || "{}");
    } catch {
      return null;
    }
    const showIf = logic?.showIf;
    if (!showIf || typeof showIf.questionIndex !== "number") return null;
    const questionId = idAt(showIf.sectionIndex ?? 0, showIf.questionIndex);
    if (!questionId) return null;
    return JSON.stringify({
      showIf: { questionId, operator: showIf.operator, value: showIf.value },
    });
  };

  sectionRows.forEach((section) => {
    const next = resolve(section.logic);
    if (next) db.run("UPDATE sections SET logic = ? WHERE id = ?", [next, section.id]);
  });

  questionRows.forEach((question) => {
    const next = resolve(question.logic);
    if (next) db.run("UPDATE questions SET logic = ? WHERE id = ?", [next, question.id]);
  });
}

function auditSeed(db: DB, detail: string): void {
  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ["system", "seed", "users", "evaluator", JSON.stringify({ detail }), nowIso()],
  );
}
