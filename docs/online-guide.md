# Panduan: membuat Aeterna online

Untuk pemilik. Semua langkah gratis dan tidak perlu kartu kredit. Kerjakan berurutan; langkah 1-3 sudah cukup untuk main lawan teman sebagai tamu, langkah 4-5 menambah login Google dan Discord.

**Jangan kirim kata sandi, connection string, atau "secret" ke siapa pun, termasuk ke chat Claude.** Semuanya hanya ditempel di halaman Render.

Alamat game tetap `https://aeterna-experiment.pages.dev`, jadi dek yang sudah tersimpan di browser pemain tidak hilang.

## 1. Database (Neon)
1. Buka https://neon.com, daftar dengan akun GitHub.
2. Buat project: nama `aeterna`, region **Singapore**.
3. Tekan **Connect**, matikan **Connection pooling**, lalu salin teks yang dimulai dengan `postgresql://`. Ini dipakai di langkah 2.

## 2. Server (Render)
1. Buka https://render.com, daftar dengan akun GitHub.
2. **New > Blueprint**, pilih repo `aeterna-experiment`. Render membaca `render.yaml` sendiri.
3. Isi kolom yang diminta:

   | Kolom | Isi |
   |---|---|
   | `ORIGIN` | `https://aeterna-experiment.pages.dev` |
   | `DATABASE_URL` | teks dari Neon |
   | `GOOGLE_...` dan `DISCORD_...` | kosongkan dulu; kalau Render menolak kolom kosong, isi `-` lalu ganti nanti |

4. Tekan **Deploy Blueprint** dan tunggu sampai statusnya **Live**.
5. Salin alamat servernya, contoh `https://aeterna-server.onrender.com`. Buka alamat itu ditambah `/health`. Harus tampil `{"ok":true}`.

## 3. Sambungkan ke situs (Cloudflare)
1. Buka https://dash.cloudflare.com > **Workers & Pages** > `aeterna-experiment` > **Settings** > **Variables and Secrets**.
2. Tambah variabel untuk **Production**: nama `AETERNA_SERVER`, isi alamat server dari langkah 2.
3. Buka GitHub > **Actions** > **Deploy Pages** > **Run workflow**, supaya variabelnya terpakai.
4. Tes: buka https://aeterna-experiment.pages.dev/api/config. Harus dimulai dengan `{"ok":true`.
5. Buka game > **Online** > **Create**, kirim link undangannya ke teman, lalu main.

## 4. Login Google
1. Buka https://console.cloud.google.com, buat project `Aeterna`.
2. Buka **Google Auth Platform** > **Get started**. Nama aplikasi `Aeterna`, pilih **External**, isi email Anda.
3. Di **Branding**, isi halaman utama `https://aeterna-experiment.pages.dev` dan kebijakan privasi `https://aeterna-experiment.pages.dev/privacy.html`.
4. Di **Clients** > **Create client**: jenis **Web application**. Di **Authorized redirect URIs** isi persis:

   `https://aeterna-experiment.pages.dev/api/login/google/callback`

5. Salin **Client ID** dan **Client secret** ke Render > `aeterna-server` > **Environment**: `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`. Simpan.
6. Di **Audience**, tekan **Publish app** supaya semua orang bisa masuk, bukan hanya akun tes.

## 5. Login Discord
1. Buka https://discord.com/developers/applications > **New Application**, nama `Aeterna`.
2. Di **OAuth2** > **Redirects** isi persis:

   `https://aeterna-experiment.pages.dev/api/login/discord/callback`

3. Salin **Client ID** dan **Client Secret** ke Render: `DISCORD_CLIENT_ID` dan `DISCORD_CLIENT_SECRET`. Simpan.

Setelah Render selesai memulai ulang, tombol **Continue with Google** dan **Continue with Discord** muncul sendiri di Online. Akun pemain dibuat otomatis saat pertama kali masuk.

## Batas versi gratis
- Server tidur setelah 15 menit tanpa pemain. Pemain pertama menunggu sekitar satu menit.
- Satu orang paling banyak punya 2 ruang sekaligus, supaya server tidak dipenuhi satu orang.
- Paling banyak 8 pertandingan bersamaan (`MAX_ROOMS`). Batas ini bisa dinaikkan nanti kalau servernya kuat.
- Server mulai ulang saat versi baru dirilis, dan pertandingan yang sedang berjalan hilang. Rilis sebaiknya saat sepi.

## Kalau ada masalah
| Yang terlihat | Penyebab |
|---|---|
| "Online play does not answer right now" | Server sedang bangun (tunggu satu menit), atau `AETERNA_SERVER` belum diisi atau belum di-deploy ulang |
| `redirect_uri_mismatch` di Google, atau "Invalid OAuth2 redirect_uri" di Discord | Alamat redirect tidak persis sama dengan yang di atas |
| Tombol Google atau Discord tidak muncul | ID atau secret-nya belum diisi di Render |
| Render gagal mulai, log menyebut `DATABASE_URL` atau `password` | Connection string salah salin |

Kirim tulisan errornya ke Claude, tanpa secret-nya. Penjelasan teknis: `docs/ai/online-hosting.md`.
