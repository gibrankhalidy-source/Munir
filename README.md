# PARADOKS KECERDASAN GENERATIF

Platform penelitian dan manajemen survei untuk **PKM-RSH / PIMNAS**:

> PARADOKS KECERDASAN GENERATIF: KONVERGENSI GAGASAN, DIVERGENSI KOGNITIF, DAN ORISINALITAS PEMIKIRAN MAHASISWA

Platform mencakup halaman publik, kuesioner dinamis, dasbor administrator, klasifikasi profisiensi responden, alokasi kelompok eksperimen acak berlapis, pengumpulan esai, penilaian rubrik tanpa prasangka, analitik deskriptif, dan ekspor data.

## Menjalankan

```bash
bun install
bun run dev        # API :8787 + Vite :5173
```

Mode produksi (satu proses, menyajikan hasil build):

```bash
bun run build
bun run start      # http://127.0.0.1:8787
```

Kebutuhan: Bun 1.1+. Basis data SQLite dibuat otomatis pada `data/research.db` saat server pertama kali dijalankan.

## Akun bawaan

| Peran | Surel | Kata sandi |
| --- | --- | --- |
| Administrator | `admin@penelitian.id` | `paradoks2026` |
| Penilai esai | `penilai@penelitian.id` | `penilai2026` |

Ubah sebelum penggunaan nyata melalui variabel lingkungan **sebelum basis data dibuat**:

```bash
ADMIN_EMAIL=... ADMIN_PASSWORD=... SESSION_SECRET=... bun run start
```

Untuk basis data yang sudah ada, buat akun baru melalui dasbor (`POST /api/admin/experiment/users`) atau hapus `data/research.db` agar data awal dibuat ulang. **Selalu** tetapkan `SESSION_SECRET` acak panjang di server produksi; nilai bawaan hanya untuk pengembangan lokal.

## Alur penelitian

1. **Responden** membuka `/#/kuesioner`, membaca informed consent, mengisi instrumen, lalu menerima kode anonim `PKM-YYYY-XXXXXX`.
2. Sistem menghitung skor profisiensi dari sepuluh indikator (bobot dan ambang batas dapat diubah administrator) dan menetapkan kategori **MAHIR** atau **KURANG MAHIR**.
3. **Administrator** meninjau klasifikasi (termasuk override manual dengan alasan) lalu menjalankan pratinjau alokasi acak berlapis dan finalisasi pada *Manajemen eksperimen*.
4. **Responden** membuka `/#/portal`, memasukkan kode, membaca instruksi kelompok (A/B/C), dan mengirimkan esai (teks + berkas DOCX/PDF opsional).
5. **Penilai** (`/#/admin/penilaian`) memberi skor rubrik tanpa melihat kelompok maupun kategori responden.
6. **Administrator** memantau statistik deskriptif, perbandingan antarkelompok, dan mengekspor dataset.

## Struktur teknis

- **Frontend**: React 18 + Vite, CSS kustom dengan sistem desain akademik (navy `#101D35`, blue `#244B78`, cyan `#69C9D0`; Plus Jakarta Sans / Inter / Manrope).
- **Backend**: Hono pada runtime Bun, autentikasi sesi cookie HMAC + kata sandi scrypt.
- **Basis data**: SQLite (`bun:sqlite`) dengan tabel `questionnaires`, `sections`, `questions`, `submissions`, `answers`, `classifications`, `batches`, `assignments`, `essays`, `rubrics`, `evaluations`, `settings`, `users`, `audit_log`.
- **Berkas**: `server/` (API, seed instrumen, klasifikasi, analitik, ekspor), `src/` (antarmuka), `public/media/team.webp` (foto tim, dipakai pada hero dan seksi tim).

## Catatan ilmiah

- Instrumen awal berstatus **draf** dan dapat disunting sepenuhnya melalui *Pembangun kuesioner*.
- Bobot indikator dan ambang batas klasifikasi adalah konfigurasi draf; tinjau kembali setelah uji validitas dan reliabilitas.
- Analitik menampilkan statistik deskriptif. Kemiripan leksikal (Jaccard bigram) bersifat eksploratif dan bukan ukuran orisinalitas. Platform tidak menyimpulkan kausalitas maupun keunggulan salah satu kelompok.
- Tidak ada nama, NIM, atau surel responden yang direkam; hanya kode anonim.

## Ekspor

Tersedia pada `/#/admin/ekspor` atau langsung melalui `/api/admin/export/{dataset}?format=csv|xls`:

`screening`, `classification`, `assignments`, `essays-a`, `essays-b`, `essays-c`, `evaluations`, `combined`.

CSV memakai BOM UTF-8 (aman untuk Excel); format `xls` berupa tabel HTML yang dibuka Excel/LibreOffice.
