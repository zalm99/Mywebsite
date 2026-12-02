# Website Portofolio Yusril + Asisten AI Claude

Website statis (HTML/CSS/JS) dengan widget chat "Tanya AI tentang Yusril" yang memakai Claude API.

## Struktur
- `index.html`, `style.css`, `script.js` — tampilan website + widget chat
- `api/chat.js` — backend (serverless function) yang memanggil Claude. API key hanya ada di server.
- `server.js` — server lokal untuk mencoba di komputer sendiri

## Menjalankan secara lokal
1. Install Node.js 20+.
2. `npm install`
3. Salin `.env.example` menjadi `.env`, isi `ANTHROPIC_API_KEY` (buat di https://console.anthropic.com).
4. `npm run dev` lalu buka http://localhost:3000

## Deploy (Vercel)
1. Import repo ini di https://vercel.com/new.
2. Di Settings → Environment Variables tambahkan `ANTHROPIC_API_KEY`.
3. Deploy. Vercel otomatis menyajikan file statis dan `api/chat.js` sebagai `/api/chat`.

Website live: https://yusril-mahenra.vercel.app

### Alur update
- Perubahan dikerjakan di branch kerja, lalu digabung ke `main` lewat Pull Request.
- Setiap merge ke `main` otomatis di-deploy Vercel ke Production.
- `vercel.json` mematikan deploy Preview untuk branch kerja Claude (`claude/website-claude-integration-sbstig`). Tanpa ini, Vercel sudah membangun kode yang sama sebagai Preview sebelum merge, lalu melewati deploy Production untuk `main`.
- Jika deploy Production tidak muncul setelah merge: Vercel → Deployments → ⋯ → Redeploy / Promote to Production.

> Catatan: GitHub Pages hanya bisa file statis, jadi chat AI tidak akan jalan di sana — butuh hosting yang mendukung backend (Vercel, Netlify Functions, dll).

## Tampilan
- Warna diatur lewat variabel CSS di awal `style.css` (`--primary` teal, `--accent` oranye). Mode gelap memakai variabel yang sama di blok `[data-theme="dark"]`.
- Tombol 🌙/☀️ di header mengganti mode terang/gelap; pilihan disimpan di browser, kunjungan pertama mengikuti pengaturan perangkat.
- Animasi muncul saat scroll, penghitung angka, dan animasi mengetik ada di `script.js`; semuanya otomatis dimatikan bila perangkat meminta "kurangi gerakan".

## Bahasa (ID / EN / DE)
Tombol ID / EN / DE di header mengganti bahasa. Pilihan pengunjung disimpan di browser; kunjungan pertama mengikuti bahasa browser (default Inggris).
- Teks terjemahan ada di `i18n.js` (`TRANSLATIONS`). Teks Inggris juga tertulis di `index.html` sebagai cadangan.
- Elemen yang diterjemahkan ditandai `data-i18n="kunci"` (isi), `data-i18n-placeholder`, `data-i18n-value`, atau `data-i18n-aria`.
- Kata-kata animasi "I'm a ..." per bahasa ada di kunci `home.roles` di `i18n.js` (dipisah dengan `|`).

## Studio (kantor AI pribadi)
Halaman pribadi di `/studio` untuk membuat konten Instagram dengan tim AI:
- **Manager**: rencana & kalender konten · **Sutradara**: shot list + naskah · **Asisten**: caption Indonesia + Jerman & hashtag · **Editor**: segera hadir (Tahap 2).
- Semua mengikuti "Gaya Video Yusril" (`STYLE_GUIDE` di `api/studio.js`).
- Dilindungi password: tambahkan `STUDIO_PASSWORD` di Vercel → Environment Variables (Production), lalu Redeploy.
- Isian (misalnya jadwal perjalanan) hanya disimpan di browser pemakai, tidak di repo atau server.

## Praxis-Werkstatt (`/werkstatt`, Deutsch, öffentlich)
Halaman komunitas untuk teman kelas & kolega HEP:
- **Werkzeuge**: Bildkarten-Generator (`/karten`) dan Gliederung Praxisbesuch (template umum, tanpa data klien).
- **Projekte teilen** dan **Feedback-Pinnwand**: kiriman masuk antrean dan baru tampil setelah disetujui di Studio → tab **Werkstatt**.
- Perlindungan: centang wajib "tanpa data klien", honeypot anti-bot, batas 5 kiriman/jam per orang (IP disimpan sebagai hash), reaksi 👍 ❤️ 💡.
- Data disimpan di **Upstash Redis** (Vercel → Storage). Variabel yang dibaca: `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` atau `KV_REST_API_URL`/`KV_REST_API_TOKEN`. Tanpa itu: lokal memakai memori sementara, di Vercel tampil pesan "Datenbank ist noch nicht eingerichtet".

## Projektraum Frühlingsfest (`/projekt`, Deutsch, privat)
Ruang kerja tim (4 orang) untuk Projektarbeit IWK, disusun mengikuti 5 Projektphasen:
- **Übersicht**: hitung mundur ke hari H, data pokok (tanggal, tempat, budget, tim, tujuan SMART), checklist Projektphasen dengan progres.
- **Aufgaben**: papan Offen → In Arbeit → Erledigt, penanggung jawab, tenggat, fase, tanda "gemeinsam mit Klient:innen".
- **Material**: daftar belanja dengan harga, siapa yang membeli, status terbeli, sisa budget.
- **Ideen**: ide & keinginan (juga dari Klient:innen A–E) dengan voting.
- **Protokolle**: tempel catatan/chat WA → Claude merangkum keputusan, pertanyaan terbuka, dan tugas (bisa langsung diambil jadi Aufgabe). Teks asli tidak disimpan.
- Dilindungi `FRUEHLINGSFEST_PASSWORD` (atau `PROJEKT_PASSWORD`) di Vercel → Environment Variables. Data di Upstash Redis (namespace `pj:fs:`). Halaman diperbarui otomatis tiap 20 detik.
- Klient:innen hanya dengan kode A–E, tanpa nama, foto, atau diagnosis.
- **Präsentation**: AI membuat presentasi (10/15/20 menit) dari semua data proyek mengikuti Projektphasen IWK, dengan poin, teks pembicara, dan pembagian ke 4 anggota tim. Info yang belum ada ditandai kuning `[ergänzen: …]`. Bisa diedit langsung, dipresentasikan layar penuh (panah kiri/kanan, `N` = teks pembicara, Esc = keluar), dan disimpan sebagai PDF (satu slide per halaman, opsional dengan teks pembicara).
- Halaman utama punya banner "Frühlingsfest" (3 bahasa) dan link footer ke `/projekt`.

## Bildkarten (`/karten`)
Halaman cetak kartu untuk Praxis: Bildkarten-Checkliste (4 bagian), Ampelkarten, dan Auftragskarte A5.
- Teks bisa diedit langsung; foto dipilih dari perangkat, dikecilkan, dan disimpan **hanya di browser itu** (localStorage), tidak di-upload.
- Tidak ada data klien di kode. Gunakan foto klien hanya dengan persetujuan dan izin Einrichtung; tekan Reset setelah mencetak.

## Impressum & Datenschutz
- `/datenschutz` (Deutsch) sudah tayang. **Impressum ditunda** sampai alamat siap; draf lengkapnya ada di riwayat git (commit 354497b, `impressum.html`) dan bisa dipasang kembali dengan menambahkan alamat.
- Datenschutzerklärung menjelaskan pemrosesan yang benar-benar terjadi: hosting Vercel, localStorage, Web3Forms, Claude (Anthropic), Werkstatt/Projektraum (Redis), Bildkarten (hanya lokal). **Perbarui bila ada fitur atau layanan baru.**
- Font Poppins (`/fonts`) dan ikon Boxicons (`/vendor/boxicons`) disajikan dari server sendiri: website tidak memuat apa pun dari Google Fonts/CDN.
- Link Impressum/Datenschutz ada di footer semua halaman; catatan privasi di form kontak, chat, dan form Werkstatt.

## Mengubah kepribadian/isi asisten
Edit `SYSTEM_PROMPT` di `api/chat.js` — tambahkan info proyek, pengalaman, dll.
