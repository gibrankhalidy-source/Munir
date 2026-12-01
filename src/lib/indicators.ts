export const INDICATORS: { key: string; label: string }[] = [
  { key: "experience", label: "Pengalaman penggunaan Generative AI" },
  { key: "frequency", label: "Frekuensi penggunaan" },
  { key: "duration", label: "Durasi penggunaan" },
  { key: "training", label: "Pelatihan atau lokakarya" },
  { key: "prompt_understanding", label: "Pemahaman prompt engineering" },
  { key: "prompt_formulation", label: "Kemampuan menyusun prompt rinci" },
  { key: "output_evaluation", label: "Kemampuan menilai keluaran AI" },
  { key: "verification", label: "Kemampuan verifikasi informasi" },
  { key: "confidence", label: "Kepercayaan diri menggunakan AI" },
  { key: "modification", label: "Kemampuan mengembangkan saran AI" },
];

export const INDICATOR_LABELS: Record<string, string> = Object.fromEntries(
  INDICATORS.map((indicator) => [indicator.key, indicator.label]),
);

export const GROUPS = [
  {
    key: "A",
    name: "Penulisan Mandiri Tanpa Generative AI",
    short: "Penulisan Mandiri",
    description: "Tanpa bantuan Generative AI, gagasan dan argumentasi disusun sendiri.",
  },
  {
    key: "B",
    name: "Penulisan Berbantuan Generative AI Konvensional",
    short: "AI Konvensional",
    description: "Generative AI diperbolehkan dengan prompt sederhana tanpa panduan khusus.",
  },
  {
    key: "C",
    name: "Advanced Prompting dan Penulisan Eksploratif",
    short: "Advanced Prompting",
    description: "Eksplorasi perspektif dengan instruksi terstruktur dan evaluasi mandiri.",
  },
];

export function groupName(key: string | null | undefined): string {
  return GROUPS.find((group) => group.key === key)?.name ?? "—";
}

export function categoryLabel(category: string | null | undefined): string {
  if (category === "MAHIR") return "Mahir Generative AI";
  if (category === "KURANG_MAHIR") return "Kurang mahir Generative AI";
  return "Belum terklasifikasi";
}
