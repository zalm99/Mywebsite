# CLAUDE.md

Website pribadi Yusril Rizal Mahenra: https://yusril-mahenra.vercel.app
Tanpa framework (HTML/CSS/JS biasa) + fungsi serverless Node di `api/`, di-host di Vercel.

## Cara bekerja dengan pemilik
- **Jawab dalam bahasa Indonesia**, singkat dan jelas. Pemilik tinggal di Jerman (Ausbildung Heilerziehungspflege), memakai iPad.
- Alur perubahan: kerjakan di branch → commit (pesan commit bahasa Indonesia) → **buat PR hanya bila diminta** → pemilik merge → Vercel deploy otomatis ke Production dalam 1–2 menit.
- Setelah mengubah tampilan, tes dengan Playwright (laptop 1366px + iPhone 13) dan kirim tangkapan layar.
- Variabel environment baru di Vercel baru berlaku setelah **deploy ulang**.

## Struktur
| Halaman | File | Bahasa | Catatan |
|---|---|---|---|
| `/` | `index.html`, `style.css`, `script.js`, `i18n.js` | ID/EN/DE | Profil sesuai CV, chat AI, banner Werkstatt & Projektraum, Kantor AI |
| `/werkstatt` | `werkstatt.*` | DE | Publik: alat, proyek komunitas, Feedback-Pinnwand (dimoderasi) |
| `/karten` | `karten.*` | DE | Cetak Bildkarten/Ampelkarten/Auftragskarte, data hanya di localStorage |
| `/studio` | `studio.*` | ID | Pribadi: tim AI konten Instagram + moderasi Werkstatt |
| `/projekt` | `projekt.*` | DE | Tim Frühlingsfest (Charlie, Silvia, Yusril, Aya): tugas, budget, ide, protokol AI, presentasi AI |
| `/hep25` | `hep25.*`, `hep25-i18n.js`, `hep25-spiele.js` | DE/ID | Publik, tanpa nama pemilik: Lernkarten (Leitner) + KI-Quiz, Berichtsheft + KI-Feedback, Lern-Podcast (naskah AI, dibacakan `speechSynthesis`), Spiele (Bingo, Quiz-Duell, Tagesquiz), Termine, Glossar. Data hanya di localStorage (`hep25-v1`), backup JSON. Bahasa sendiri (`hep25-lang`), konten belajar tetap Jerman |
| `/konten` | `konten.*` | ID | Pribadi (`STUDIO_PASSWORD`): "Kantor Konten" untuk akun IG **baru** audiens Indonesia (bukan akun pribadi). Tim AI: Manajer, Periset Ide, Produser, Analis, Monetisasi, Admin Komunitas. Tab **Editor** (`konten-editor.js`) merakit Reels 1080×1920 (canvas + MediaRecorder, MP4 di Safari) atau PNG carousel 1080×1350 di browser, tanpa upload. Link dari Studio |
| `/datenschutz` | `datenschutz.html`, `legal.css` | DE | **Perbarui bila ada layanan/fitur baru yang memproses data** |

API (`api/`):
- `chat.js`: chat publik. `SYSTEM_PROMPT` berisi data CV.
- `studio.js`: tim AI. `STYLE_GUIDE` = "Gaya Video Yusril".
- `werkstatt.js` dan `werkstatt-admin.js`: kiriman publik dan moderasinya.
- `hep25-materials.js`: arsip materi HEP25 (publik upload → moderasi di tab HEP25 Studio dengan `STUDIO_PASSWORD`). Teks di Redis (`hep25:mat:*`), file PDF/foto maks. 3 MB di **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`, URL acak, baru publik setelah disetujui). Tanpa token: lokal pakai data URL, di Vercel upload file ditolak 503 (teks tetap jalan).
- `hep25.js`: AI HEP25 (quiz, cards, bericht, begriff, podcast), tidak menyimpan teks; `materialId` memakai materi yang disetujui (teks/PDF/foto) sebagai sumber; `ui: "id"` membuat penjelasan & error berbahasa Indonesia; batas 30/jam per IP (hash) bila Redis ada; podcast memakai effort `medium` (sama seperti presentasi Projektraum, tanpa `maxDuration` khusus).
- `hep25-spiele.js`: game HEP25 tanpa login (nama panggilan). Ruangan kode 4 huruf di Redis (`hep25:sp:*`, TTL 6 jam): Quiz-Duell (waktu soal dihitung dari `startAt` server, klien hanya polling saat lobby/jawaban keluar) dan Fachbegriff-Bingo (kartu dihitung ulang dari kode+pemain+ronde, server memeriksa baris). Tagesquiz: 10 soal per hari (zona Berlin) dibuat sekali oleh AI (`askQuiz` di `hep25.js`), cadangan dari bank istilah; disimpan `hep25:daily:<tanggal>:*` selama 3 hari. Bank istilah ada di `_hep25-begriffe.js` (definisi tidak boleh memuat istilahnya). Link undangan: `/hep25?spiel=KODE`.
- `konten.js`: Kantor Konten. Data di Redis (`konten:*`: settings, ideas, items, brief, analysis, money). Niche default `psikologi` (preset lain: horor, uang, unik, custom). Paket konten memakai structured output. **Cron Vercel** (`vercel.json`, `0 3 * * *` UTC = 10.00 WIB, paket Hobby maks. 1×/hari) memanggil `GET /api/konten`: Manajer menulis brief + Produser membuat ≤2 paket bila antrean < 6. Kunci harian `konten:cron:<tanggal>` mencegah jalan dua kali (dihapus lagi bila gagal). Bila `CRON_SECRET` diatur, header Bearer wajib cocok. Autopilot bisa dimatikan di tab Akun.
- `projekt.js`: Projektraum, termasuk structured output untuk protokol dan presentasi.
- `_store.js`: Redis lewat REST Upstash **atau** `REDIS_URL` (paket `redis`). Tanpa variabel database: memori untuk lokal, dan 503 di Vercel.

## Multibahasa (halaman utama)
- Setiap teks punya kunci di `i18n.js` (`TRANSLATIONS`, nilai `en`/`de`/`id`). Elemennya memakai `data-i18n`, `data-i18n-placeholder`, `data-i18n-value`, atau `data-i18n-aria`.
- Teks Inggris juga tertulis langsung di `index.html` sebagai cadangan. **Saat mengubah teks, ubah keduanya.**
- Kata animasi "I'm a …" ada di kunci `home.roles`, dipisah dengan `|`.
- Bahasa awal mengikuti browser pengunjung, lalu pilihan disimpan di localStorage.

## Variabel environment (Vercel)
- `ANTHROPIC_API_KEY`: wajib, key pribadi `sk-ant-usr…`. Opsional: `ANTHROPIC_WORKSPACE_ID`.
- `STUDIO_PASSWORD`: untuk Studio dan moderasi Werkstatt.
- `FRUEHLINGSFEST_PASSWORD` (atau `PROJEKT_PASSWORD`): untuk Projektraum.
- File HEP25: Vercel Blob (`BLOB_READ_WRITE_TOKEN`, otomatis setelah Blob store dihubungkan ke proyek).
- Database: Redis dari Vercel Marketplace (`REDIS_URL`), atau Upstash REST (`KV_REST_API_*` / `UPSTASH_REDIS_REST_*`, awalan apa pun dikenali).

## Model AI
- `claude-opus-5-5` lewat `@anthropic-ai/sdk`.
- Chat publik memakai `client.beta.messages.create` dengan `fallbacks: "default"`.
- Effort: `low` untuk chat dan caption, `medium` untuk rencana dan presentasi.
- Jawaban AI harus teks biasa tanpa Markdown, karena widget menampilkan `textContent`.

## Aturan penting
- **Privasi klien:** Klient:innen hanya ditulis sebagai kode A–E. Tidak boleh ada nama, foto, diagnosis, atau alamat di kode maupun database. Repo GitHub ini **publik**.
- **Tanpa CDN eksternal:** font Poppins (`/fonts/poppins.css`) dan Boxicons (`/vendor/boxicons/`) dihosting sendiri. Jangan tambahkan Google Fonts/unpkg (alasan DSGVO).
- **Keamanan tampilan:** konten dari pengguna atau AI selalu dirender dengan `textContent`, bukan `innerHTML`. Pengecualian: teks terjemahan dari `i18n.js` sendiri.
- **Impressum ditunda** sampai pemilik punya alamat. Drafnya ada di commit `354497b` (`impressum.html`). Saat dipasang kembali, tambahkan juga link di footer semua halaman.
- `vercel.json` mematikan deploy Preview untuk branch `claude/website-claude-integration-sbstig`, `cleanUrls` mengaktifkan alamat tanpa `.html`, dan domain kedua `hep25-lernraum.vercel.app` (tanpa nama pemilik, untuk dibagikan ke kelas) mengalihkan `/` ke `/hep25`.
- Biaya: pemilik tidak mau layanan berbayar tambahan. Tetap di paket gratis Vercel dan Redis.

## Development & tes
```bash
npm install
ANTHROPIC_API_KEY=x STUDIO_PASSWORD=test FRUEHLINGSFEST_PASSWORD=test PORT=3123 npm run dev
# Redis lokal (opsional): redis-server --port 6390 --daemonize yes, lalu tambahkan REDIS_URL=redis://localhost:6390
```
- `server.js` meniru Vercel untuk lokal: file statis, `cleanUrls`, dan semua route `api/*`.
- Panggilan Claude dengan key palsu akan gagal (401). Di Playwright, gunakan `page.route` untuk respons AI tiruan.

## Jebakan yang pernah terjadi
- `sanitize()` di `api/projekt.js`: batas kedalaman harus cukup untuk struktur presentasi (sekarang 6). Kalau terlalu kecil, poin slide menjadi `null`.
- `.js .reveal.visible` menimpa `transform` saat hover. Komponen yang perlu efek angkat butuh aturan `.js .X.reveal.visible:hover`.
- Foto hero punya atribut `width`/`height`, jadi CSS-nya butuh `height: auto` supaya tidak lonjong.
- Menu desktop berubah menjadi ☰ di ≤1360px; di 1361–1440px jarak menu dirapatkan supaya item HEP25 muat. Cek ulang kalau menambah item menu (tes dalam 3 bahasa, terutama DE dan ID).
- Di Playwright, foto hero dan kartu yang bergerak terus perlu `click({ force: true })`.
