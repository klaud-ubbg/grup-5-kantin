# Deploy ke Vercel (tanpa Render)

Buat **2 project** Vercel dari repo yang sama.

## 1. Project API (Root Directory: `apps/api`)
Framework Preset: **Other**. Isi Environment Variables (salin nilainya dari `apps/api/.env` dan `apps/worker/.env` yang lama):

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Supabase **Transaction pooler** (port 6543) |
| `DATABASE_SSL` | `true` |
| `REDIS_URL` | Upstash, `rediss://...` |
| `AUTH_MODE` | `supabase` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | dari Supabase |
| `SUPABASE_STORAGE_BUCKET` | `menu-images` |
| `ADMIN_EMAILS`, `STAFF_EMAILS` | email admin/staf |
| `CORS_ORIGINS` | alamat web, mis. `https://nama-web.vercel.app` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | opsional |
| `NODEJS_HELPERS` | `0` (body request ditangani Express) |

Deploy, lalu buka `https://<api>.vercel.app/health`. Harus `"status":"ok"`.

## 2. Project Web (Root Directory: `apps/web`)

| Variabel | Nilai |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://<api>.vercel.app` |
| `NEXT_PUBLIC_WORKER_URL` | sama dengan di atas (opsional) |
| `NEXT_PUBLIC_AUTH_MODE` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | dari Supabase |

Kalau variabel `NEXT_PUBLIC_*` diubah, web harus di-redeploy.

## Yang berubah
- Worker digabung ke API: order diproses langsung saat dibuat.
- Pengecekan order tertunda/terlambat jalan saat ada yang membuka status, tracking, atau admin (bukan terus-menerus).
- Live tracking (SSE) diputus Vercel tiap 60 detik; web otomatis pindah ke polling lalu menyambung lagi.
- Batas upload gambar turun dari 5 MB ke 4 MB (batas request Vercel 4,5 MB).
- `apps/worker` tidak perlu di-deploy. `render.yaml` dihapus.
- Dokumen lain di `docs/` dan README masih menyebut Render.
