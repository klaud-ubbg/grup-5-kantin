# Panduan Lengkap Grup 5 — Kantin Online

> **Panduan praktis berbahasa Indonesia untuk tim Grup 5.**
> Semua langkah kerja ada di dokumen ini: cek lokal, isi data tim, Supabase, Upstash Redis,
> GitHub, Render, Vercel, domain Klaud, uji coba, presentasi, dan solusi masalah.
> Dokumen resmi yang dikumpulkan ke SPADA (laporan PDF, slide PDF, README, `.env.example`)
> tetap berbahasa Inggris sesuai panduan tugas; dokumen ini khusus untuk membantu tim.

- **Proyek:** Kantin Online — pre-order kantin dengan live tracking
- **Grup:** 5 · **Topik:** Containers & Microservices
- **Mata kuliah:** Cloud Computing · ILKOM REG-01 · Universitas Bina Bangsa Getsempena
- **Target URL:** `https://g5.cloud-projects.web.id` · API `https://api-g5.cloud-projects.web.id` · Worker `https://worker-g5.cloud-projects.web.id`
- **Target repositori:** `https://github.com/klaud-ubbg/grup-5-kantin-online`

---

## Daftar isi

0. [Penting: baca ini dulu](#0-penting-baca-ini-dulu)
1. [Urutan pengerjaan dari nol](#1-urutan-pengerjaan-dari-nol)
2. [Aturan database cloud dan keputusan teknologinya](#2-aturan-database-cloud-dan-keputusan-teknologinya)
3. [Logo dan identitas brand](#3-logo-dan-identitas-brand)
4. [Menjalankan aplikasi di localhost](#4-menjalankan-aplikasi-di-localhost)
5. [Mengisi data tim dan membuat ulang laporan/slide](#5-mengisi-data-tim-dan-membuat-ulang-laporanslide)
6. [GitHub dan riwayat kontribusi](#6-github-dan-riwayat-kontribusi)
7. [Supabase: database, akun, dan penyimpanan foto](#7-supabase-database-akun-dan-penyimpanan-foto)
8. [Upstash Redis: antrean dan pub/sub](#8-upstash-redis-antrean-dan-pubsub)
9. [Render: deploy API dan worker](#9-render-deploy-api-dan-worker)
10. [Vercel: deploy web storefront dan konsol](#10-vercel-deploy-web-storefront-dan-konsol)
11. [Domain dan CNAME di portal Klaud](#11-domain-dan-cname-di-portal-klaud)
12. [Uji coba menyeluruh setelah deploy](#12-uji-coba-menyeluruh-setelah-deploy)
13. [Akun, login, peran, dan upload PNG](#13-akun-login-peran-dan-upload-png)
14. [Presentasi 15 menit](#14-presentasi-15-menit)
15. [Solusi masalah umum](#15-solusi-masalah-umum)
16. [Periksa ulang sebelum submit ke SPADA](#16-periksa-ulang-sebelum-submit-ke-spada)
17. [Pertanyaan yang sering muncul](#17-pertanyaan-yang-sering-muncul)
18. [Rujukan dokumen lain](#18-rujukan-dokumen-lain)

---

## 0. Penting: baca ini dulu

Menurut panduan tugas, tenggat pengumpulan di SPADA adalah **Selasa, 22 Desember 2026, 08:00 WIB**
dan presentasi Zoom dimulai **09:00 WIB** di hari yang sama. Hari ini sudah **25 Desember 2026**.

1. **Segera hubungi dosen (Aji Teguh, M.Sc)** lewat jalur kelas yang biasa dipakai, jelaskan kondisi
   tim, dan minta arahan untuk pengumpulan terlambat. Jangan menunggu sampai semuanya sempurna.
2. **Kerjakan yang bisa diselesaikan hari ini:** isi data tim → push ke GitHub → deploy ke Supabase,
   Upstash, Render, dan Vercel → daftarkan CNAME di portal → submit laporan, slide, dan tautan di SPADA.
3. **Kode, laporan 12 halaman, slide 14 halaman, dan panduan ini sudah siap.** Yang belum hanya hal
   yang butuh akun atau akses kalian: nama asli tim, push ke GitHub, deploy ke layanan cloud, dan
   pendaftaran CNAME di portal.

**Jangan pernah menempelkan secret (password database, `SUPABASE_SERVICE_ROLE_KEY`, token bot,
URL koneksi Redis berpassword) ke Git, chat, atau screenshot.** Yang boleh masuk Git hanya nama
variabel seperti yang ada di file `.env.example`.

---

## 1. Urutan pengerjaan dari nol

Ikuti urutan ini supaya tidak ada langkah yang tertinggal:

| Urutan | Kegiatan | Perkiraan waktu | Hasil |
| --- | --- | --- | --- |
| 1 | Cek aplikasi di localhost (mode demo, tanpa cloud) | 10–15 menit | Tahu cara pakai dan alur aplikasi |
| 2 | Isi data tim di `tools/report-config.mjs` dan `docs/CONTRIBUTION_LOG.md` | 15 menit | Nama, NIM, GitHub asli di laporan/slide |
| 3 | Siapkan akun layanan (pakai "Continue with GitHub", tanpa kartu kredit) | 10 menit | Akun GitHub `klaud-ubbg`, Supabase, Upstash, Render, Vercel, portal Klaud |
| 4 | Push repo ke GitHub `klaud-ubbg/grup-5-kantin-online` branch `main` | 10 menit | Repo aktif + CI berjalan |
| 5 | Buat proyek **Supabase** (database + Auth + Storage) | 15 menit | `DATABASE_URL`, `SUPABASE_URL`, anon key, service role key, bucket `menu-images` |
| 6 | Buat database **Upstash Redis** | 5 menit | `REDIS_URL` (`rediss://…`) |
| 7 | Deploy **Render** lewat Blueprint (`render.yaml`) | 15 menit + build 3–6 menit | `kantin-api-g5` dan `kantin-worker-g5` hidup |
| 8 | Deploy **Vercel** (`apps/web`) | 10 menit | Storefront dan `/admin` hidup |
| 9 | Daftarkan CNAME di portal `cloud-projects.web.id` | 10 menit + tunggu DNS | `g5`, `api-g5`, `worker-g5` HTTPS aktif |
| 10 | Uji coba menyeluruh (Bagian 12) dan isi `STAFF_EMAILS` | 20 menit | Semua fitur terbukti di URL live |
| 11 | Regenerate laporan & slide, submit ke SPADA | 15 menit | Semua deliverable terkumpul |

**Jawaban singkat pertanyaan "Supabase dulu atau Vercel dulu?"**

**Supabase dulu, baru Vercel.** Alasannya:

- Env Vercel membutuhkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari Supabase.
- Env Render API membutuhkan `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan
  `SUPABASE_SERVICE_ROLE_KEY` dari Supabase.
- Push ke GitHub boleh dilakukan sebelum atau sesudah Supabase, tetapi Render dan Vercel baru bisa
  membaca repo setelah kode ada di GitHub.
- Urutan aman: **localhost → GitHub → Supabase → Upstash → Render → Vercel → domain → uji coba**.

---

## 2. Aturan database cloud dan keputusan teknologinya

Aturan dosen: **database cloud wajib memakai layanan terkelola (managed database)**, dengan pilihan
**AWS (RDS)**, **Neon**, atau **Supabase**. Proyek ini memakai **Supabase PostgreSQL 15** karena
Supabase adalah salah satu dari tiga pilihan yang diizinkan dan paling pas dengan kebutuhan aplikasi.

| Pilihan yang diizinkan | Jenis | Kelebihan | Kekurangan untuk proyek ini |
| --- | --- | --- | --- |
| **AWS RDS for PostgreSQL** | Managed Postgres di AWS | Paling lengkap untuk skala produksi | Berbayar (di estimasi kita `db.t4g.micro` ≈ **$13,98/bulan**), auth dan penyimpanan foto harus pakai layanan lain |
| **Neon** | Postgres serverless | Gratis, scale-to-zero, branching database | Auth pengguna dan upload foto tetap butuh layanan terpisah |
| **Supabase** ✅ dipakai | Postgres + Auth + Storage + RLS | Satu proyek gratis berisi database Postgres 15 (500 MB), Auth untuk register/login, Storage untuk foto PNG (bucket `menu-images`), dan RLS di semua tabel | Proyek gratis bisa di-pause setelah ±1 minggu tidak aktif; bangunkan lagi dari dashboard |

**Kenapa Supabase dipilih:**

1. **Satu layanan untuk tiga kebutuhan:** database (`orders`, `menu_items`, dll.), akun customer/staf
   (Supabase Auth), dan foto menu yang diupload admin (Supabase Storage).
2. **Gratis dan cukup untuk demo kampus:** 500 MB database, 1 GB storage, 50.000 pengguna aktif
   bulanan, project pause hanya jika lama tidak dipakai.
3. **Keamanan bawaan:** RLS aktif di 6 dari 6 tabel; browser memakai `anon key` yang aman, sedangkan
   `service_role key` hanya disimpan di server API Render.
4. **Konsisten dengan laporan biaya:** estimasi AWS di laporan menghitung RDS PostgreSQL
   **$13,98/bulan** sebagai pembanding, sementara biaya nyata proyek ini **$0** karena memakai
   Supabase Free (dan Upstash/Vercel/Render Free).

**Pembagian layanan:**

| Bagian | Layanan | Paket | Alamat |
| --- | --- | --- | --- |
| Storefront + Kitchen Console (`apps/web`) | Vercel | Hobby (gratis) | `https://g5.cloud-projects.web.id` |
| Orders API (`apps/api`) | Render — Web Service Docker | Free · Singapore | `https://api-g5.cloud-projects.web.id` (`kantin-api-g5.onrender.com`) |
| Kitchen Worker (`apps/worker`) | Render — Web Service Docker | Free · Singapore | `https://worker-g5.cloud-projects.web.id` (`kantin-worker-g5.onrender.com`) |
| Database + akun + foto | Supabase | Free | privat (TLS) |
| Antrean + live events | Upstash Redis | Free | privat (`rediss://`) |
| Kode sumber + CI | GitHub `klaud-ubbg` | Free | `grup-5-kantin-online` |

Fitur inti: pesan sebagai tamu atau dengan akun, harga dihitung ulang di server, status
`Received → Preparing → Ready → Completed` (batal hanya sebelum `Ready`, lompatan status ilegal
ditolak `HTTP 409`), ETA otomatis, tracking live lewat SSE (polling sebagai cadangan), Kitchen
Console dengan `/admin`, kelola menu termasuk **tambah item baru dengan upload PNG**, CSV export,
alert Telegram opsional, antrean tahan gagal (`XAUTOCLAIM` + outbox sweeper), heartbeat worker, dan
`/health` di ketiga layanan.

---

## 3. Logo dan identitas brand

Logo **sudah dibuat dan sudah terpasang** di web. Bentuknya kotak hijau flat dengan mangkuk krem,
tiga garis uap, dan satu titik amber — tanpa gradient dan tanpa emoji.

| File | Kegunaan |
| --- | --- |
| `brand/logo-mark.svg` + `brand/png/logo-mark-*.png` (16–1024 px) | Ikon aplikasi, favicon, avatar |
| `brand/logo-horizontal-light.svg` / `-dark.svg` + PNG | Logo lengkap horizontal (untuk latar terang/gelap) |
| `brand/logo-stacked-light.svg` / `-dark.svg` + PNG | Logo vertikal |
| `brand/png/og-image-1200x630.png` | Gambar preview saat link dibagikan (Open Graph) |
| `brand/README.md` | Palet warna, tipografi, aturan pemakaian logo |
| `apps/web/public/brand/` | Salinan logo yang dipakai web |
| `apps/web/app/icon.svg` dan `apps/web/app/apple-icon.png` | Favicon dan ikon Apple |
| `apps/web/components/Logo.tsx` | Komponen logo di navbar, footer, halaman login/register, dan admin |

Logo sudah muncul otomatis di storefront (navbar/footer), `/login`, `/register`, `/akun`, `/admin`,
serta tab browser. Kalau ingin mengubah ukuran/varian, edit `tools/render-brand.mjs` dan
`tools/render-og.mjs`, lalu jalankan ulang script tersebut.

---

## 4. Menjalankan aplikasi di localhost

Cara tercepat mengecek aplikasi **tanpa cloud dan tanpa Docker** adalah mode demo. Data disimpan di
memori API dan otomatis kembali ke kondisi awal setiap `npm run demo:api` dijalankan ulang.

### 4.1 Prasyarat

- **Node.js 22 atau lebih baru** (cek dengan `node -v`)
- npm (biasanya sudah termasuk Node.js)
- Tidak perlu Docker, tidak perlu PostgreSQL/Redis lokal untuk mode demo

### 4.2 Instalasi pertama kali

Jalankan dari root repo:

```powershell
npm run setup
```

Perintah itu menginstal dependency untuk `apps/api`, `apps/worker`, `apps/web`, dan `tools`.

Lalu pastikan file `apps/web/.env.local` ada dan isinya seperti ini (buat kalau belum ada):

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_AUTH_MODE=dev
NEXT_PUBLIC_WORKER_URL=http://localhost:8081
```

> File `.env.local` tidak ikut di-commit (masuk `.gitignore`). Kalau clone repo baru, buat ulang
> file ini secara manual.

### 4.3 Jalankan dua terminal

```powershell
# Terminal 1 — API + worker in-process + seed data (http://localhost:8080)
npm run demo:api

# Terminal 2 — storefront + Kitchen Console (http://localhost:3000)
npm run dev:web
```

Kalau port bentrok, pastikan tidak ada proses lain di port 8080/3000, lalu jalankan ulang.

### 4.4 Alamat yang bisa dibuka

| Alamat | Isi |
| --- | --- |
| `http://localhost:3000` | Storefront — menu, keranjang, checkout |
| `http://localhost:3000/register` | Daftar akun — pilih *Customer* atau *Kitchen staff* |
| `http://localhost:3000/login` | Masuk dengan akun yang sudah didaftarkan |
| `http://localhost:3000/akun` | Profil dan riwayat pesanan (harus login) |
| `http://localhost:3000/admin` | Kitchen Console — **wajib daftar staf dulu** lewat `/register?role=staff`, lalu login |
| `http://localhost:3000/track` | Cari kode pickup |
| `http://localhost:3000/track/K5-7Q2M` | Contoh tracking status **Received** |
| `http://localhost:3000/track/K5-9XK4` | Contoh tracking status **Preparing** |
| `http://localhost:3000/track/K5-3HTR` | Contoh tracking status **Ready** |
| `http://localhost:3000/track/K5-8WFD` | Contoh tracking status **Completed** |
| `http://localhost:3000/health` | Health check web (`{"status":"ok",...}`) |
| `http://localhost:8080/health` | Health check API |
| `http://localhost:8080/api/status` | Status ringkas API + database + Redis |
| `http://localhost:8080/api/menu` | Data menu (19 item, 4 kategori) |

### 4.5 Alur cek cepat di localhost

1. Buka `http://localhost:3000` → tambahkan 1–2 menu ke keranjang → buka keranjang → isi nama →
   *Place order* → salin kode pickup `K5-XXXX`.
2. Klik *Track my order live* → status tampil dan berubah otomatis setelah ada perubahan.
3. Buka `/register`, daftar sebagai **Customer** → otomatis masuk ke `/akun` → pesan lagi dari
   beranda → pesanan baru muncul di riwayat `/akun` (karena sedang login).
4. Buka `/admin` tanpa login → muncul halaman login staf. Klik *Register a staff account first* →
   daftar dengan peran **Kitchen staff** → di mode demo langsung masuk konsol.
5. Di papan pesanan: *Start preparing* → tab tracking berubah ke **Preparing** tanpa refresh →
   *Mark as ready* → track menampilkan **Ready** → *Complete pickup*.
6. Buka tab **System** → lihat status API, PostgreSQL, Redis, worker/queue dan heartbeat; coba
   tombol **Download CSV**.
7. Buka tab **Menu** → coba toggle ketersediaan *Martabak Mini* (awalnya *sold out*), lalu klik
   **Add menu item** → unggah file PNG (maks 5 MB) → preview muncul → simpan → item baru tampil di
   storefront.
8. Cek `http://localhost:8080/health` dan `http://localhost:3000/health`.

**Catatan mode demo:**

- Seed awal berisi 4 kategori dan 19 menu; *Martabak Mini* sengaja dimulai dalam keadaan habis.
- Akun, pesanan, dan perubahan status hanya tersimpan di memori — **hilang saat `demo:api`
  di-restart**. Akun demo tetap bisa dipakai selama API belum di-restart.
- Upload PNG lokal disimpan di `apps/api/.data/uploads/` dan dilayani di `/uploads/<uuid>.png`.
- Worker berjalan di dalam proses API demo, jadi tidak perlu menjalankan `npm run dev:worker`
  terpisah untuk demo.

### 4.6 Perintah tambahan yang berguna

```powershell
npm run typecheck      # cek tipe TypeScript di api, worker, web
npm test               # 21 tes API + 6 tes worker = 27 tes
npm run build          # build produksi ketiga aplikasi
npm run docs:report    # bangun ulang laporan PDF 12 halaman
npm run docs:slides    # bangun ulang slide PDF 14 halaman
npm run e2e            # uji end-to-end Playwright (server harus sudah berjalan)
```

Untuk **e2e** atau mengecek build produksi di lokal:

```powershell
# Terminal 1
npm run demo:api

# Terminal 2 — build lalu jalankan web produksi di port 3000
npm --prefix apps/web run build
npm --prefix apps/web run start

# Terminal 3
node tools\e2e.mjs
```

E2E membutuhkan Chrome di `C:/Program Files/Google/Chrome/Application/chrome.exe` (bisa diatur
lewat env `CHROME_PATH`). E2E dan screenshot mengubah data API, jadi restart `demo:api` sebelum
menjalankan ulang.

### 4.7 (Opsional) Uji dengan Supabase asli dari laptop

Kalau ingin mencoba alur produksi sebelum deploy:

1. Salin `apps/api/.env.example` menjadi `apps/api/.env`, isi `DATABASE_URL`, `DATABASE_SSL=true`,
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=menu-images`,
   `AUTH_MODE=supabase`, dan `REDIS_URL` dari Upstash.
2. Salin `apps/worker/.env.example` menjadi `apps/worker/.env` dan isi `DATABASE_URL` (sama),
   `DATABASE_SSL=true`, serta `REDIS_URL` dari Upstash.
3. Di `apps/web/.env.local`, ubah menjadi:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8080
   NEXT_PUBLIC_AUTH_MODE=supabase
   NEXT_PUBLIC_WORKER_URL=http://localhost:8081
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   ```
4. Jalankan `npm run dev:api`, `npm run dev:worker`, dan `npm run dev:web` di terminal terpisah
   (kalau `dev:web` sudah berjalan, restart agar env baru terbaca).
5. Alur staf sekarang mengikuti produksi: daftar staf dulu di `/register?role=staff`, baru masukkan
   emailnya ke `STAFF_EMAILS` di `apps/api/.env`, lalu login `/admin`.

Untuk demo lokal biasa, **tidak perlu** langkah ini.

---

## 5. Mengisi data tim dan membuat ulang laporan/slide

Laporan dan slide masih memakai placeholder `«Member 1 — Full Name»`, `«NIM»`, `«@github»` karena
nama tim belum diisi. Sebelum submit:

1. Buka `tools/report-config.mjs`:
   - Ganti 4 baris `members` dengan nama lengkap, NIM, dan username GitHub asli (tanpa `@`).
   - Ganti `hasPlaceholders: true` menjadi `false`.
   - Periksa `liveUrl`, `apiUrl`, `workerUrl`, dan `repoUrl` — pastikan sama dengan nama repo/domain
     final kalian.
2. Isi `docs/CONTRIBUTION_LOG.md` dengan pembagian kerja nyata dan hash commit masing-masing.
3. Atur identitas Git masing-masing anggota sebelum commit (nilai individu 15% dinilai dari commit
   dan jawaban Q&A):
   ```powershell
   git config user.name "Nama Asli"
   git config user.email "email-github@example.com"
   ```
4. Bangun ulang kedua PDF:
   ```powershell
   npm run docs:report
   npm run docs:slides
   ```
   Hasil:
   - `docs/report/Kantin-Online-Group5-Report.pdf` (A4, 12 halaman)
   - `docs/report/Kantin-Online-Group5-Slides.pdf` (16:9, 14 slide)

Catatan penting:

- Builder memakai Chrome di `C:/Program Files/Google/Chrome/Application/chrome.exe` (bisa diganti
  lewat env `CHROME_PATH`), font Google (butuh internet), dan `tools/node_modules` (terpasang oleh
  `npm run setup`).
- **Halaman 11 laporan (Contribution Log) mengambil hash commit terbaru per area secara otomatis
  dari `git log`.** Karena itu, lakukan regenerate **setelah** commit data tim dan perubahan final.
- Kalau placeholder belum diisi, builder akan mencetak peringatan; setelah diisi dan
  `hasPlaceholders: false`, peringatan hilang.
- Builder menjaga laporan tetap **12 halaman A4** dan slide **14 slide 16:9**, serta memperingatkan
  jika ada layout overflow.
- Pratinjau halaman ada di `tools/_report-build/preview/` (tidak di-commit). Set `PREVIEW=0` untuk
  melewatinya.
- Setelah regenerate, commit PDF baru dan push lagi.

---

## 6. GitHub dan riwayat kontribusi

1. Pastikan akun GitHub kalian sudah menerima undangan organisasi **`klaud-ubbg`** (akses Write), atau
   minta ketua tim membuat repo di sana.
2. Buat repo kosong `grup-5-kantin-online` di organisasi tersebut (atau pakai nama yang diberikan
   dosen; samakan dengan `tools/report-config.mjs`, `render.yaml`, dan README bila berbeda).
3. Dari root repo lokal:

   ```powershell
   git remote add origin https://github.com/klaud-ubbg/grup-5-kantin-online.git
   git push -u origin main
   ```

   Jika `origin` sudah ada, ganti dengan `git remote set-url origin ...`.

4. Setiap anggota sebaiknya clone repo, mengatur identitas GitHub masing-masing, lalu membuat commit
   nyata untuk bagiannya (perbaikan kecil, dokumentasi, review, data kontribusi, dsb.). Jangan hanya
   menambah nama tanpa commit.
5. Setelah push ke `main`, GitHub Actions menjalankan 4 job CI: `api` (typecheck + 21 tes + build),
   `worker` (typecheck + 6 tes + build), `web` (typecheck + `next build`), dan `docker` (build kedua
   image). Cek tab **Actions** dan pastikan hijau.
6. Push ke `main` juga memicu auto-deploy Render dan Vercel.
7. Setelah repo siap, perbarui tabel di `docs/CONTRIBUTION_LOG.md` dengan hash commit asli.

Catatan: jangan commit file `.env` / `.env.local` berisi nilai asli. Yang boleh di-commit hanya
`.env.example` (nama variabel saja). Repo harus bisa diakses penguji (publik atau dosen diberi akses).

---

## 7. Supabase: database, akun, dan penyimpanan foto

Semua langkah di bagian ini dilakukan di dashboard <https://supabase.com>. Cukup buat akun dengan
**Continue with GitHub**, tanpa kartu kredit.

### 7.1 Buat proyek

1. Klik **New project**.
2. Isi:
   - **Name:** `kantin-online-g5`
   - **Database password:** klik generate, lalu **simpan di password manager / catatan tim** (jangan
     hilang; dipakai di `DATABASE_URL`)
   - **Region:** **Southeast Asia (Singapore)** — paling dekat ke Indonesia dan region Render
   - **Plan:** **Free**
3. Tunggu ±1 menit sampai proyek selesai disiapkan.

### 7.2 Jalankan skema dan seed

1. Buka **SQL Editor → New query**.
2. Salin seluruh isi `supabase/migrations/0001_init.sql` → klik **Run**. Ini membuat 6 tabel
   (`categories`, `menu_items`, `orders`, `order_items`, `order_events`, `notifications`), 8 indeks,
   dan mengaktifkan RLS di semua tabel.
3. Buat query baru lagi, salin seluruh isi `supabase/seed.sql` → **Run**. Ini mengisi 4 kategori dan
   19 menu (foto seed memakai path `/menu/<slug>.png` dari aplikasi web). *Martabak Mini* sengaja
   dimulai dengan status habis.
4. Opsional — verifikasi di SQL Editor:
   ```sql
   select count(*) as kategori from categories;  -- harus 4
   select count(*) as menu from menu_items;      -- harus 19
   ```

### 7.3 Pengaturan Auth (akun customer dan staf)

1. Buka **Authentication → Providers → Email** dan pastikan **Allow new users to sign up** aktif
   (karena `/register` dipakai customer dan staf untuk mendaftar sendiri).
2. Pertimbangkan **Confirm email**:
   - Jika aktif (bawaan), pengguna harus membuka tautan konfirmasi di email sebelum bisa login;
     halaman `/register` sudah menampilkan kartu "check your email".
   - Untuk mempercepat demo, kalian boleh mematikan **Confirm email** di halaman yang sama, sehingga
     akun langsung aktif setelah daftar.
   - Alternatif membuat akun manual: **Authentication → Users → Add user** dengan opsi
     *Auto Confirm User* dicentang.
3. **Alur staf (penting):** staf **wajib mendaftar dulu** lewat `/register?role=staff` atau tombol
   *Kitchen staff*. Akun itu belum otomatis menjadi staf. Setelah email terverifikasi, masukkan
   email tersebut ke `STAFF_EMAILS` di Render (`kantin-api-g5`) agar bisa membuka `/admin`.
   Jika `STAFF_EMAILS` kosong, **tidak ada siapa pun yang menjadi staf** (fail closed).

### 7.4 Buat bucket Storage untuk foto upload

1. Buka **Storage → New bucket**.
2. Nama: `menu-images`.
3. Centang **Public bucket** → **Create**.
4. Tidak perlu policy tambahan: browser tidak pernah upload langsung ke Storage; API di Render
   memakai `SUPABASE_SERVICE_ROLE_KEY` (khusus server) untuk menulis file ke folder `menu/<uuid>.png`.
5. File yang diupload bisa diakses di:
   `https://<project-ref>.supabase.co/storage/v1/object/public/menu-images/menu/<uuid>.png`
6. 19 foto menu bawaan tidak disimpan di bucket ini, melainkan di dalam aplikasi web
   (`apps/web/public/menu/`), jadi bucket boleh mulai kosong.

### 7.5 Ambil kunci API dan URL

Buka **Project Settings → API** (di dashboard Supabase baru bisa bernama **Project Settings → API
Keys**):

| Nilai | Dipakai sebagai | Catatan |
| --- | --- | --- |
| `https://<project-ref>.supabase.co` | `SUPABASE_URL` (Render API) dan `NEXT_PUBLIC_SUPABASE_URL` (Vercel) | URL proyek |
| `anon` / `public` key | `SUPABASE_ANON_KEY` (Render API) dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Vercel) | Aman untuk browser karena RLS; jangan pernah isi `service_role` di sini |
| `service_role` / secret key | `SUPABASE_SERVICE_ROLE_KEY` (hanya Render API) | **Rahasia server** — jangan ditaruh di `NEXT_PUBLIC_*`, Git, chat, atau screenshot |
| Nama bucket | `SUPABASE_STORAGE_BUCKET=menu-images` | Sudah diatur di `render.yaml`, boleh diisi manual juga |

### 7.6 Ambil connection string database

1. Klik tombol **Connect** di bagian atas dashboard proyek.
2. Pilih **Connection string → Session pooler → URI**.
3. Ganti `[YOUR-PASSWORD]` dengan password database yang dibuat di langkah 7.1. Contoh hasil:
   ```text
   postgresql://postgres.<project-ref>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   ```
4. **Pakai Session pooler (port 5432)** untuk API dan worker. **Jangan** pakai transaction pooler
   (port `6543`) karena aplikasi ini memakai koneksi berumur panjang.
5. Isi juga `DATABASE_SSL=true` (sudah disetel di `render.yaml`).
6. Kalau password mengandung karakter khusus seperti `@`, `#`, `/`, atau `:`, URL-encode dulu atau
   buat ulang password dengan kombinasi huruf/angka agar URL tidak rusak.

**Peringatan paket gratis Supabase:** proyek Free bisa di-pause setelah ±1 minggu tanpa aktivitas.
Buka dashboard proyek atau aplikasi live minimal seminggu sekali dan sebelum presentasi. Kalau
di-pause, restore dari dashboard; sebelum itu `/health` API akan mengembalikan `503` dengan
`checks.database.ok=false`.

---

## 8. Upstash Redis: antrean dan pub/sub

1. Buka <https://console.upstash.com> → login dengan GitHub → **Create Database**.
2. Isi:
   - **Name:** `kantin-redis-g5`
   - **Type:** **Regional**
   - **Region:** **ap-southeast-1 (Singapore)**
   - **TLS:** aktif
   - **Plan:** **Free** (tanpa kartu kredit)
3. Setelah dibuat, buka database → **Connect** → pilih **ioredis** (atau **TLS URL**) → salin URL:
   ```text
   rediss://default:<UPSTASH_PASSWORD>@<endpoint>.upstash.io:6379
   ```
   Pastikan skemanya `rediss://` (memakai TLS).
4. Simpan sebagai `REDIS_URL` untuk Render.
5. Tidak perlu membuat apa pun di dalam Redis. API otomatis membuat stream `kantin:orders:jobs`;
   worker membuat consumer group `kitchen-workers`, heartbeat `kantin:worker:heartbeat`, dan counter
   `kantin:worker:processed` / `kantin:worker:failed` saat pertama kali jalan.

Catatan: kalau Redis sedang tidak bisa dihubungi saat checkout, pesanan tetap tersimpan di Postgres
dengan status antrean `pending`; outbox sweeper di worker akan memasukkannya ke antrean begitu Redis
kembali normal. Kalau API `/health` menunjukkan `checks.redis.ok=false` (HTTP 503), periksa kembali
`REDIS_URL` dan pastikan memakai `rediss://`.

---

## 9. Render: deploy API dan worker

Render membaca file `render.yaml` di root repo dan membuat dua Web Service Docker sekaligus:
**`kantin-api-g5`** dan **`kantin-worker-g5`**.

### 9.1 Langkah Blueprint

1. Login di <https://dashboard.render.com> dengan GitHub.
2. Klik **New + → Blueprint** → hubungkan GitHub → pilih repo
   `klaud-ubbg/grup-5-kantin-online` → branch **`main`** → **Connect**.
3. Render menampilkan form blueprint. Isi nilai yang ditandai `sync: false` di `render.yaml`:

| Grup env / layanan | Variabel | Isi |
| --- | --- | --- |
| `kantin-shared-g5` | `DATABASE_URL` | URI Session pooler Supabase (langkah 7.6) |
| `kantin-shared-g5` | `DATABASE_SSL` | `true` (sudah diatur di `render.yaml`) |
| `kantin-shared-g5` | `REDIS_URL` | URL Upstash `rediss://…` (langkah 8) |
| `kantin-api-g5` | `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `kantin-api-g5` | `SUPABASE_ANON_KEY` | anon/public key Supabase |
| `kantin-api-g5` | `SUPABASE_SERVICE_ROLE_KEY` | service_role/secret key (khusus server) |
| `kantin-api-g5` | `SUPABASE_STORAGE_BUCKET` | `menu-images` (sudah diatur di `render.yaml`) |
| `kantin-api-g5` | `STAFF_EMAILS` | Daftar email staf dipisah koma (boleh dikosongkan dulu, diisi setelah staf mendaftar) |

Variabel yang sudah otomatis diatur `render.yaml` antara lain: `NODE_ENV=production`,
`PORT=8080` (API) / `8081` (worker), `AUTH_MODE=supabase`, `SUPABASE_STORAGE_BUCKET=menu-images`,
`CORS_ORIGINS=https://g5.cloud-projects.web.id`, `ALLOW_VERCEL_PREVIEWS=true`, `LOG_LEVEL=info`,
`APP_VERSION=1.0.0`.

4. Klik **Apply**. Render membuat:
   - `kantin-api-g5` — Web Service Docker, Free, Singapore, root `apps/api`, health check `/health`,
     auto-deploy tiap commit ke `main`.
   - `kantin-worker-g5` — Web Service Docker, Free, Singapore, root `apps/worker`, health check
     `/health`, auto-deploy tiap commit ke `main`.
5. Build Docker pertama memakan waktu ±3–6 menit per layanan.

> **Kenapa worker berbentuk Web Service, bukan Background Worker?** Paket gratis Render hanya
> mencakup Web Service, dan panduan tugas mewajibkan `/health` di setiap layanan. Karena itu
> container worker menjalankan consumer Redis Streams **dan** server HTTP health kecil di
> `PORT=8081` (`apps/worker/src/health.ts`).

### 9.2 Verifikasi setelah deploy

Gunakan URL bawaan Render dulu:

```powershell
curl.exe -s https://kantin-api-g5.onrender.com/health
curl.exe -s https://kantin-worker-g5.onrender.com/health
```

- API harus mengembalikan `"status":"ok"` dengan `checks.database.ok=true` dan `checks.redis.ok=true`.
  Kalau salah satu `false`, HTTP menjadi `503` — perbaiki env sebelum lanjut.
- Worker harus mengembalikan `"worker":{"running":true,...}` beserta heartbeat dan counter.
- Permintaan pertama setelah lama menganggur bisa ±50–60 detik (free instance tidur setelah 15
  menit tanpa trafik).

### 9.3 Lengkapi env setelah deploy

Setelah layanan hidup, buka **Environment** di masing-masing service:

- **`kantin-api-g5`**
  - `STAFF_EMAILS` — isi daftar email staf yang **sudah mendaftar** lewat `/register?role=staff`,
    dipisah koma, contoh: `chef@kantin.ubbg.ac.id,staff2@kantin.ubbg.ac.id`. Kosong berarti tidak ada
    yang bisa membuka `/admin`.
  - `SUPABASE_SERVICE_ROLE_KEY` dan `SUPABASE_STORAGE_BUCKET=menu-images` — pastikan terisi supaya
    upload PNG tersimpan di Supabase Storage, bukan di disk sementara Render. Tanpa service role
    key, API memberi peringatan dan menyimpan upload ke disk lokal yang hilang saat restart.
  - `CORS_ORIGINS` — bawaan `https://g5.cloud-projects.web.id`. Kalau perlu menambah origin lain,
    pisahkan dengan koma tanpa garis miring di akhir.
- **`kantin-worker-g5`**
  - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (opsional, stretch goal). Kalau kosong, worker tetap
    mencatat baris `notifications` berstatus `skipped` dan menulis alert ke log.
- Menyimpan perubahan env otomatis memicu redeploy.

### 9.4 Custom domain di Render

Di masing-masing service → **Settings → Custom Domains → Add Custom Domain**:

- `kantin-api-g5` → `api-g5.cloud-projects.web.id` (target CNAME yang ditampilkan Render biasanya
  `kantin-api-g5.onrender.com`)
- `kantin-worker-g5` → `worker-g5.cloud-projects.web.id` (target biasanya
  `kantin-worker-g5.onrender.com`)

Catat persis target yang ditampilkan dashboard — itu yang diminta ke portal (Bagian 11). Sertifikat
TLS dibuat otomatis setelah DNS diarahkan.

---

## 10. Vercel: deploy web storefront dan konsol

1. Buka <https://vercel.com/new> → login dengan GitHub → **Import Git Repository** →
   pilih `klaud-ubbg/grup-5-kantin-online`.
2. Di layar konfigurasi:
   - **Root Directory** → **Edit** → pilih **`apps/web`** (wajib; root repo bukan aplikasi Next.js).
   - **Framework Preset:** Next.js (terdeteksi otomatis). Build command `next build`, install
     command `npm install` — biarkan bawaan.
   - **Environment Variables** (tambahkan untuk Production dan Preview):

     | Variabel | Nilai |
     | --- | --- |
     | `NEXT_PUBLIC_API_URL` | `https://api-g5.cloud-projects.web.id` (sementara boleh `https://kantin-api-g5.onrender.com` sebelum DNS aktif) |
     | `NEXT_PUBLIC_AUTH_MODE` | `supabase` |
     | `NEXT_PUBLIC_WORKER_URL` | `https://worker-g5.cloud-projects.web.id` (sementara boleh `https://kantin-worker-g5.onrender.com`) |
     | `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
     | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon/public key Supabase |
     | `NEXT_PUBLIC_SITE_URL` | `https://g5.cloud-projects.web.id` |

   > Variabel `NEXT_PUBLIC_*` ditanam ke bundle browser saat build. **Jangan pernah** menaruh
   > `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, atau password apa pun di sini. Setiap kali nilai
   > `NEXT_PUBLIC_*` diubah, wajib **Redeploy** agar berlaku.

3. Klik **Deploy** → tunggu ±1–2 menit → dapat URL `https://<project>.vercel.app`.
4. Cek URL tersebut:
   - `/` menampilkan menu (kalau kosong, periksa `NEXT_PUBLIC_API_URL` dan `CORS_ORIGINS`).
   - `/health` mengembalikan `{"status":"ok","service":"kantin-web-g5",...}`.
   - `/admin` menampilkan gerbang **Staff sign in** (karena `NEXT_PUBLIC_AUTH_MODE=supabase`), bukan
     konsol demo otomatis.
   - `/register` bisa membuat akun customer/staf lewat Supabase Auth; setelah konfirmasi email,
     login di `/login` dan cek riwayat di `/akun`.
5. **Custom domain:** Project → **Settings → Domains → Add** → `g5.cloud-projects.web.id`. Vercel
   menampilkan target CNAME (biasanya `cname.vercel-dns.com`); gunakan yang tertulis di dashboard.

Catatan CORS: API menerima panggilan browser dari `https://g5.cloud-projects.web.id` dan (karena
`ALLOW_VERCEL_PREVIEWS=true`) dari `*.vercel.app`. Kalau deploy Vercel sebelum DNS aktif dan URL
`*.vercel.app` tidak diterima, tambahkan URL itu ke `CORS_ORIGINS` di Render. Setelah DNS aktif,
perbarui env Vercel yang masih memakai domain `onrender.com` menjadi domain `api-g5` / `worker-g5`
lalu **Redeploy**.

---

## 11. Domain dan CNAME di portal Klaud

Zona DNS `cloud-projects.web.id` dikelola dosen lewat portal <https://cloud-projects.web.id>. Login
dengan GitHub, lalu buka world tim **G5**.

1. Kirim informasi milestone di portal:
   - **Repository URL:** `https://github.com/klaud-ubbg/grup-5-kantin-online`
   - **Live URL:** `https://g5.cloud-projects.web.id` (aktif setelah record DNS dibuat)
   - **Target CNAME** (ganti dengan persis yang ditampilkan dashboard Vercel/Render):

     | Hostname | Tipe | Target | Mengarah ke |
     | --- | --- | --- | --- |
     | `g5` | CNAME | `cname.vercel-dns.com` | Storefront Vercel |
     | `api-g5` | CNAME | `kantin-api-g5.onrender.com` | API Render |
     | `worker-g5` | CNAME | `kantin-worker-g5.onrender.com` | Worker Render |

   - **Catatan:** "Kantin Online — Next.js on Vercel, Express API + worker on Render, Supabase
     Postgres, Upstash Redis; health endpoints at `/health` on all three."
2. Tunggu dosen/admin membuat record DNS. Propagasi biasanya cepat; sertifikat TLS diterbitkan
   otomatis oleh Vercel dan Render.
3. Verifikasi ketiga domain:

   ```powershell
   curl.exe -sI https://g5.cloud-projects.web.id/health
   curl.exe -s  https://api-g5.cloud-projects.web.id/health
   curl.exe -s  https://worker-g5.cloud-projects.web.id/health
   ```

   Ketiganya harus merespons `200`/`ok` lewat HTTPS. Jika Vercel/Render menampilkan status domain
   "verification pending", tunggu beberapa menit sampai DNS terbaca.
4. Kalau sebelumnya deploy memakai domain `onrender.com` / `.vercel.app`, perbarui env Vercel
   (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WORKER_URL`, `NEXT_PUBLIC_SITE_URL`) ke domain custom lalu
   **Redeploy**. Render `CORS_ORIGINS` sudah berisi `https://g5.cloud-projects.web.id`.
5. Jika nama repo atau subdomain berbeda dari asumsi di atas, perbarui `tools/report-config.mjs`,
   `render.yaml`, `docs/`, dan README, lalu regenerate PDF.

---

## 12. Uji coba menyeluruh setelah deploy

Lakukan berurutan di URL live (bukan localhost) setelah DNS aktif:

1. **Health ketiga layanan** → semua `200` dengan `status: "ok"`:
   - `https://g5.cloud-projects.web.id/health`
   - `https://api-g5.cloud-projects.web.id/health` → `checks.database.ok=true`, `checks.redis.ok=true`
   - `https://worker-g5.cloud-projects.web.id/health` → heartbeat segar, counter.
2. **Storefront** → buka `/` → menu tampil dengan foto asli → tambah *Mie Aceh Daging* ke keranjang.
3. **Akun customer** → `/register` → daftar sebagai **Customer** → login `/login` → pesan dengan nama
   "Demo Student" → dapat kode `K5-XXXX` → klik *Track my order live* → ETA muncul (berarti worker
   memproses job Redis) dan indikator koneksi *Live*. Buka `/akun`: pesanan tercatat di riwayat akun.
4. **Gerbang staf** → `/admin` dalam keadaan belum login menampilkan **Staff sign in** dan tautan
   "Register a staff account first".
5. **Daftar staf & `STAFF_EMAILS`** → daftar lewat `/register?role=staff` (atau tautan dari
   `/admin`) → salin email terverifikasi ke `STAFF_EMAILS` di Render `kantin-api-g5` → tunggu
   redeploy → login `/admin` → pesanan tadi muncul di **New orders**.
6. **Alur status** → *Start preparing* → halaman tracking berubah ke **Preparing** tanpa refresh →
   *Mark as ready* → tracking menampilkan **Ready** dan selebrasi → *Complete pickup* → tracking
   menjadi **Completed**, pesanan pindah ke riwayat.
7. **Tab System** → kartu API, PostgreSQL, Redis, dan worker berwarna hijau/Operational; counter
   `processed` > 0; heartbeat beberapa detik; coba **Download CSV** (file `kantin-orders-today-….csv`,
   berisi BOM UTF-8 dan baris pesanan, tanpa email akun).
8. **Tab Menu** → toggle *Martabak Mini* menjadi tersedia → muncul di storefront; kembalikan ke
   habis. Klik **Add menu item** → unggah PNG (misalnya `apps/web/public/menu/pisang-goreng-keju.png`,
   maks 5 MB) → preview dan URL Supabase Storage (`…/storage/v1/object/public/menu-images/menu/…`)
   muncul → simpan → item baru tampil di storefront dengan foto hasil upload.
9. **Keamanan API** → tanpa token, `GET https://api-g5.cloud-projects.web.id/api/admin/summary`
   mengembalikan `401`; dengan token customer mengembalikan `403`. Upload non-PNG atau > 5 MB ditolak.
10. **Tampilan mobile** → buka dari ponsel (atau mode perangkat di browser) di lebar ±360–390 px:
    home, menu, keranjang, tracking, login/register, dan `/admin` tidak meluber ke samping.

**Catatan penting presentasi:** di stack produksi, database mulai dengan **nol pesanan** (hanya menu
yang di-seed). Buat beberapa pesanan dummy lebih dulu sampai papan `/admin` punya kartu di kolom
New orders / Preparing / Ready sebelum tampil, sehingga demo terlihat hidup.

---

## 13. Akun, login, peran, dan upload PNG

| Mode | Perilaku |
| --- | --- |
| **Demo lokal (`AUTH_MODE=dev`, `NEXT_PUBLIC_AUTH_MODE=dev`)** | Akun dibuat dan disimpan di memori API (password di-hash scrypt, token acak). Daftar staf lewat `/register?role=staff` langsung membuka `/admin`. Semua akun hilang saat API di-restart. |
| **Produksi (`AUTH_MODE=supabase`, `NEXT_PUBLIC_AUTH_MODE=supabase`)** | Register/login memakai Supabase Auth di browser; API memverifikasi token Bearer ke `{SUPABASE_URL}/auth/v1/user`. Semua staf wajib terdaftar lewat `/register?role=staff`, lalu emailnya harus ada di `STAFF_EMAILS` (daftar fail-closed: kosong = tidak ada staf). |

**Alur staf produksi (ringkas):**

1. Buka `/register?role=staff` (atau dari `/admin` klik *Register a staff account first*).
2. Isi nama, email, password → daftar. Jika konfirmasi email aktif, buka email dan klik tautannya.
3. Admin menambahkan email tersebut ke `STAFF_EMAILS` di Render API → simpan (redeploy otomatis).
4. Login di `/admin` dengan email dan password tadi → konsol terbuka.

**Upload foto menu (tab Menu di `/admin`):**

- Hanya staf terautentikasi; body berupa PNG asli (magic bytes diperiksa), maksimal **5 MB**.
- Di produksi: file disimpan ke Supabase Storage bucket publik `menu-images` di folder `menu/`
  dengan nama `<uuid>.png`; URL disimpan di `menu_items.image_url` dan dipakai di kartu menu.
- Di lokal/demo: file disimpan di `apps/api/.data/uploads/` dan dilayani API di `/uploads/<uuid>.png`.
- Foto seed bawaan ada di `apps/web/public/menu/` dan di database tercatat sebagai `/menu/<slug>.png`.
- JPG/WebP memang ditolak; siapkan file `.png` < 5 MB.

**Privasi data:** email customer tidak ditampilkan di DTO publik dan tidak diekspor di CSV; CSV
hanya berisi satu baris per item dengan total, status, dan waktu WIB.

---

## 14. Presentasi 15 menit

Rincian naskah dan bank tanya-jawab ada di `docs/DEMO_SCRIPT.md`. Ringkasnya:
**8 menit demo dari URL live (bukan localhost) + 4 menit arsitektur/cloud + 3 menit Q&A**; setiap
anggota wajib berbicara dan menjawab minimal satu pertanyaan.

| Pembicara | Durasi | Isi |
| --- | --- | --- |
| Anggota 1 | 3,5 menit | Pembukaan + perjalanan mahasiswa (pesan, kode pickup, tracking live) |
| Anggota 2 | 2,5 menit | Kitchen Console: papan order, kelola menu, upload PNG, tab System, CSV |
| Anggota 3 | 2,5 menit | Arsitektur, Redis Streams, penanganan kegagalan, worker & heartbeat |
| Anggota 4 | 2,5 menit | Pemetaan AWS/GCP/Azure, estimasi biaya $103,50 vs $0, CI/CD, penutup |
| Semua | 3 menit | Q&A |

Checklist 10 menit sebelum tampil:

- [ ] Buka `https://g5.cloud-projects.web.id`, `/register`, `/login`, `/akun`, `/admin`, `/health`
      web, API, worker, dan satu halaman `/track/...` untuk membangunkan layanan gratis.
- [ ] Pastikan email staf sudah terdaftar lewat `/register?role=staff` **dan** tercantum di
      `STAFF_EMAILS`; login `/admin` berhasil dan ada beberapa order dummy di papan.
- [ ] Siapkan tab: storefront, tracking, `/admin`, PDF slide (bagian arsitektur & biaya), repo GitHub.
- [ ] Latihan sekali dengan stopwatch; pastikan setiap anggota bisa menjelaskan bagiannya dan
      menjawab pertanyaan dasar (lihat bank Q&A di `docs/DEMO_SCRIPT.md`).

**Telegram opsional (stretch goal):** buat bot lewat @BotFather → dapatkan token → masukkan bot ke
grup dapur dan kirim satu pesan → ambil chat id dari `https://api.telegram.org/bot<TOKEN>/getUpdates`
(id grup biasanya negatif, mis. `-1001234567890`) → isi `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`
di service worker Render → simpan. Tanpa ini pun aplikasi tetap jalan normal.

---

## 15. Solusi masalah umum

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| Halaman pertama kali lambat (±1 menit) | Render Free tidur setelah 15 menit tanpa trafik | Buka `/health` lebih dulu, tunggu sampai `200`; lakukan sebelum presentasi |
| Proyek Supabase tidak merespons / `/health` `503` | Proyek Free di-pause karena lama tidak aktif | Restore proyek dari dashboard Supabase, lalu cek `/health` API |
| API `/health` `503`, `checks.database.ok=false` | `DATABASE_URL` salah, password tidak ter-encode, atau Supabase pause | Pakai URI **Session pooler** (port 5432), ganti password bila perlu, pastikan `DATABASE_SSL=true` |
| API `/health` `503`, `checks.redis.ok=false` | `REDIS_URL` masih `redis://` atau password salah | Salin ulang URL TLS Upstash (`rediss://…`) |
| Error CORS di browser / menu kosong | Origin belum ada di `CORS_ORIGINS` atau `NEXT_PUBLIC_API_URL` salah | Set `CORS_ORIGINS=https://g5.cloud-projects.web.id` (tanpa slash), perbaiki env Vercel lalu redeploy |
| `/admin` langsung menampilkan konsol tanpa login | Build Vercel memakai `NEXT_PUBLIC_AUTH_MODE=dev` | Set `NEXT_PUBLIC_AUTH_MODE=supabase` di Vercel **lalu redeploy** |
| Login berhasil tapi API menjawab `401` | Token ditolak: `SUPABASE_URL`/`SUPABASE_ANON_KEY` salah di Render, atau email belum dikonfirmasi | Perbaiki env Render; konfirmasi akun / aktifkan ulang / matikan *Confirm email* |
| `/admin` menampilkan "This account isn't kitchen staff yet" (`403`) | Email belum ada di `STAFF_EMAILS` (kosong = fail closed), atau staf belum mendaftar | Daftar dulu di `/register?role=staff`, lalu tambahkan email terverifikasi ke `STAFF_EMAILS` di Render |
| Register muncul "check your email" lalu login gagal | Fitur konfirmasi email Supabase aktif | Klik tautan di email, atau matikan *Confirm email* di Supabase → Authentication → Providers → Email |
| Upload PNG gagal `400`/`413` | File bukan PNG asli atau lebih dari 5 MB | Gunakan `.png` < 5 MB; JPG/WebP memang ditolak |
| Upload berhasil tapi foto hilang setelah restart | `SUPABASE_SERVICE_ROLE_KEY` kosong sehingga API menulis ke disk lokal | Isi service role key di Render API dan buat bucket publik `menu-images` |
| Foto seed atau hasil upload `404` | Path foto salah, atau bucket belum **Public** | Foto seed harus `/menu/<slug>.png`; upload harus memakai bucket publik `menu-images` |
| Order tetap `Received`, ETA tidak muncul | Worker mati/tertidur atau heartbeat kedaluwarsa | Cek `/health` worker dan log Render worker; pastikan `REDIS_URL` sama dengan API |
| Ubah status ditolak `409` | Loncatan status tidak sah (mis. `Received → Ready`) | Ikuti urutan `Received → Preparing → Ready → Completed`; batal hanya sebelum `Ready` |
| Tracking tidak update otomatis | SSE terputus atau worker mati | Halaman tetap polling; cek worker dan tab System |
| Halaman putih setelah deploy Vercel | Root Directory salah atau env `NEXT_PUBLIC_*` kosong | Set Root Directory `apps/web`, isi env, lalu redeploy |
| Build Vercel gagal "No Next.js version detected" | Root Directory belum diatur | Project Settings → Root Directory = `apps/web`, redeploy |
| Build Vercel gagal saat `npm ci`/lockfile | `package-lock.json` tidak sinkron | Jalankan `npm install` di `apps/web`, commit lockfile yang berubah |
| Perubahan env Vercel tidak berefek | `NEXT_PUBLIC_*` ditanam saat build | Lakukan **Redeploy** setelah mengubah env |
| Render lambat deploy setelah env diubah | Simpan env memicu redeploy | Tunggu log deploy selesai sebelum menguji |
| `docs:report` gagal memuat font/Chrome | Tidak ada internet atau Chrome tidak di path | Online-kan laptop atau set env `CHROME_PATH` |
| PDF masih menampilkan `«Member …»` | `tools/report-config.mjs` belum diisi / belum regenerate | Isi config, jalankan `npm run docs:report` dan `npm run docs:slides` |
| Akun demo hilang setelah restart lokal | Mode demo menyimpan akun di memori | Daftar ulang; untuk data permanen gunakan Supabase (Bagian 4.7) |
| Port 8080/3000 sudah dipakai saat lokal | Ada proses lain di port tersebut | Tutup proses lama atau hentikan server sebelumnya (`Ctrl+C`) |

---

## 16. Periksa ulang sebelum submit ke SPADA

- [ ] 4 nama, NIM, dan GitHub asli sudah ada di laporan, slide, dan `docs/CONTRIBUTION_LOG.md`.
- [ ] `https://g5.cloud-projects.web.id` + dua URL `/health` (API & worker) merespons lewat HTTPS
      dan tetap hidup sampai pengumuman nilai.
- [ ] Repo di `klaud-ubbg` sudah bisa diakses penguji, branch `main` hijau di CI, `.env.example`
      hanya berisi nama variabel, tidak ada secret di riwayat Git.
- [ ] Akun customer dan staf bisa daftar/login di URL live; `STAFF_EMAILS` berisi email staf; upload
      PNG di tab Menu tersimpan di bucket `menu-images` (bukan disk Render).
- [ ] Commit atas nama masing-masing anggota sudah ada dan cocok dengan contribution log.
- [ ] Laporan PDF tetap 12 halaman, slide PDF 14 halaman versi terbaru, link live & repo tercantum
      di SPADA.
- [ ] CNAME di portal `cloud-projects.web.id` sudah terdaftar dan status domain terverifikasi.
- [ ] Sudah menghubungi dosen soal tenggat yang terlewat dan mengikuti arahannya.

---

## 17. Pertanyaan yang sering muncul

**Supabase dulu atau Vercel dulu?**
Supabase dulu. Vercel dan Render butuh URL/key Supabase di env. Push ke GitHub boleh lebih dulu
supaya repo tersedia saat membuat Render/Vercel.

**Harus pakai AWS?**
Tidak. Aturan dosen memberi tiga pilihan database cloud: AWS RDS, Neon, atau Supabase. Kita memilih
Supabase (managed PostgreSQL + Auth + Storage). AWS RDS tetap dipakai sebagai pembanding biaya di
laporan ($13,98/bulan untuk RDS PostgreSQL; estimasi total AWS $103,50/bulan vs biaya nyata $0).

**Apakah logo web sudah dibuat?**
Sudah. Lihat Bagian 3; file lengkap ada di folder `brand/` dan sudah terpasang di web, favicon, OG
image, login/register, serta admin.

**Kenapa data di localhost kembali kosong setelah restart?**
Mode `npm run demo:api` memang in-memory agar bisa dicoba tanpa Docker/Postgres/Redis. Data
permanen ada di Supabase saat produksi.

**Kalau mau ganti nama tim, kapan harus regenerate PDF?**
Setelah semua data tim di `tools/report-config.mjs`, `docs/CONTRIBUTION_LOG.md`, dan commit final
selesai. Lalu jalankan `npm run docs:report` dan `npm run docs:slides`, commit PDF barunya.

**Apakah Docker wajib di laptop?**
Tidak untuk demo lokal. Dockerfile API dan worker dipakai Render untuk build di cloud. Kalau tetap
ingin Postgres/Redis lokal tanpa Supabase/Upstash, lihat lampiran di `docs/DEPLOYMENT.md`.

**Ke mana foto yang diupload admin?**
Di produksi ke Supabase Storage bucket publik `menu-images` (folder `menu/`), URL-nya disimpan di
`menu_items.image_url`. Di demo lokal ke `apps/api/.data/uploads/` dan dilayani di `/uploads/…`.

---

## 18. Rujukan dokumen lain

| Dokumen | Bahasa | Isi |
| --- | --- | --- |
| `docs/DEPLOYMENT.md` | Inggris | Runbook deployment teknis + checklist portal (versi lebih rinci untuk operasional) |
| `docs/DEMO_SCRIPT.md` | Inggris | Naskah presentasi 15 menit + bank Q&A |
| `docs/architecture.md` + `docs/architecture.png` | Inggris | Arsitektur, alur data, model data, penanganan kegagalan |
| `docs/cloud-mapping.md` | Inggris | Pemetaan AWS/GCP/Azure + estimasi biaya |
| `docs/CONTRIBUTION_LOG.md` | Inggris | Tabel kontribusi dan bukti commit |
| `brand/README.md` | Inggris | Palet warna, tipografi, aturan pemakaian logo |
| `README.md` | Inggris | Ringkasan proyek, cara menjalankan, daftar env |
| `.env.example`, `apps/*/.env.example` | Inggris | Daftar nama variabel env (tanpa nilai rahasia) |
