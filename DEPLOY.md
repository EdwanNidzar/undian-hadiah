# Panduan Deploy ke Vercel (`undian.syihabstore.id`)

Panduan langkah demi langkah dari **commit pertama di lokal (Windows PowerShell)** sampai **`https://undian.syihabstore.id`** siap dipakai menggunakan **GitHub Actions + Vercel**.

---

## Tahap 1: Buat Repo di GitHub

1. Login ke [github.com](https://github.com) → klik **New repository**.
2. Isi nama repo, misal: `undian-hadiah`.
3. Pilih **Private** (agar aman).
4. **Jangan centang** *Add a README / .gitignore / license* (biarkan kosong).
5. Klik **Create repository**, lalu salin URL repo-nya (contoh: `https://github.com/USERNAME/undian-hadiah.git`).

---

## Tahap 2: Init Git & Commit Pertama di Laptop

Buka PowerShell di folder project `c:\Users\ADVAN\Herd\undian-hadiah`, lalu jalankan berurutan:

```powershell
# 1. Inisialisasi git dengan branch utama "main"
git init -b main

# 2. (Lewati kalau git user.name & user.email sudah pernah diset)
git config user.name "Nama Kamu"
git config user.email "emailkamu@gmail.com"

# 3. Masukkan semua file ke staging (node_modules, dist, .vercel otomatis di-ignore)
git add .

# 4. Cek daftar file yang akan di-commit (opsional)
git status

# 5. Buat commit pertama
git commit -m "feat: aplikasi undian hadiah dengan admin PIN dan videotron 1920x1440"

# 6. Hubungkan ke repo GitHub kamu
git remote add origin https://github.com/USERNAME/undian-hadiah.git
```

> **Catatan:** Jangan `git push` dulu sebelum memasang 3 Secrets Vercel di Tahap 3–4 supaya saat push pertama, GitHub Actions (`.github/workflows/deploy-vercel.yml`) langsung hijau dan auto-deploy.

---

## Tahap 3: Hubungkan Project ke Vercel & Ambil ID

Masih di PowerShell folder `c:\Users\ADVAN\Herd\undian-hadiah`:

```powershell
# Login ke Vercel (akan membuka browser untuk konfirmasi login)
npx vercel login

# Link folder lokal ke project Vercel baru
npx vercel link
```

Saat `npx vercel link` bertanya di terminal:

- **Set up and develop?** → `Y`
- **Which scope?** → pilih akun/team Vercel kamu
- **Link to existing project?** → `N`
- **What's your project's name?** → ketik `undian-hadiah` (Enter)
- **In which directory is your code located?** → `./` (Enter)

Setelah selesai, lihat isi `.vercel\project.json` (file ini tidak akan ikut ter-commit karena sudah masuk `.gitignore`):

```powershell
Get-Content .vercel\project.json
```

Catat 2 nilai ini:

- `orgId` → untuk **`VERCEL_ORG_ID`**
- `projectId` → untuk **`VERCEL_PROJECT_ID`**

Lalu buat **Vercel Token**:

1. Buka [vercel.com/account/tokens](https://vercel.com/account/tokens).
2. Klik **Create** → beri nama `github-actions-undian` → pilih Scope akun kamu → atur Expiration (misal *No Expiration* atau *1 Year*).
3. Salin token-nya → untuk **`VERCEL_TOKEN`**.

---

## Tahap 4: Pasang 3 Secrets di GitHub

1. Buka repo `undian-hadiah` di GitHub.
2. Masuk ke **Settings → Secrets and variables → Actions**.
3. Klik **New repository secret** sebanyak 3 kali untuk menambahkan:
   - `VERCEL_TOKEN` = token dari Vercel
   - `VERCEL_ORG_ID` = `orgId` dari `.vercel\project.json`
   - `VERCEL_PROJECT_ID` = `projectId` dari `.vercel\project.json`

> **Tips:** Jika kamu sudah memakai GitHub Actions untuk deploy, matikan auto-deploy bawaan dari Git Integration di dashboard Vercel (kalau sempat terhubung) agar tidak terjadi deploy ganda setiap kali push.

---

## Tahap 5: Push ke GitHub (Auto-Deploy Jalan)

Kembali ke PowerShell, lalu jalankan:

```powershell
git push -u origin main
```

1. Buka tab **Actions** di repo GitHub kamu.
2. Pantau workflow **CI & Deploy to Vercel**:
   - Job **Lint & Build** berjalan lebih dulu (`npm ci` → `npm run lint` → `npm run build`).
   - Setelah lolos, job **Deploy to Vercel Production** langsung deploy ke Vercel.
3. Tunggu ±1–2 menit sampai kedua job berstatus centang hijau.

---

## Tahap 6: Pasang Subdomain `undian.syihabstore.id` (Vercel + hPanel Hostinger)

### Di Vercel

1. Buka Vercel Dashboard → pilih project **`undian-hadiah`**.
2. Masuk ke **Settings → Domains** → ketik `undian.syihabstore.id` → klik **Add**.
3. Vercel akan menampilkan instruksi DNS berupa record **CNAME** (catat nilai **Target/Value**-nya, biasanya `cname.vercel-dns.com` atau target khusus dari Vercel).

### Di hPanel Hostinger

1. Login ke hPanel → buka **Domains → `syihabstore.id` → DNS / Nameservers**.
2. Pada bagian **Manage DNS records**, tambahkan record baru:
   - **Type:** `CNAME`
   - **Name:** `undian`
   - **Target:** tempel nilai target dari Vercel
   - **TTL:** `14400` (atau default)
3. Klik **Add Record**.
4. Kembali ke Vercel → **Settings → Domains** → tunggu 1–10 menit (atau klik **Refresh**) sampai status berubah menjadi **Valid Configuration** dan SSL aktif.

---

## Tahap 7: Checklist Siap Pakai

- [ ] Buka **`https://undian.syihabstore.id`** → layar undian tampil bersih di mode **Videotron 1920×1440**.
- [ ] Buka **`https://undian.syihabstore.id/admin`** → coba **Refresh (F5)** untuk memastikan tidak muncul 404 (ditangani oleh `vercel.json`).
- [ ] Login dengan PIN bawaan **`1234`**, lalu segera ganti PIN di tab **Tampilan → Keamanan Halaman Admin (PIN)**.
- [ ] Upload daftar peserta Excel, hadiah, serta Background / Frame Overlay 1920×1440 — cek layar `/` di tab sebelah ikut ter-update otomatis.
- [ ] **Catatan hari-H:** Karena data disimpan di **IndexedDB browser** (offline-ready, tanpa database server), jalankan `/` (videotron) dan `/admin` (operator) di **laptop dan browser yang sama** (mode *Extended Display*) agar sinkronisasi real-time berjalan lancar bahkan saat internet drop.

---

## Cheat Sheet: Update Kode Selanjutnya

Setiap kali ada perubahan kode di lokal, cukup jalankan:

```powershell
git add .
git commit -m "update: jelaskan perubahan singkat"
git push
```

GitHub Actions akan otomatis menjalankan lint, build, dan deploy versi terbaru ke **`https://undian.syihabstore.id`**.
