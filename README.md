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

## Bildkarten (`/karten`)
Halaman cetak kartu untuk Praxis: Bildkarten-Checkliste (4 bagian), Ampelkarten, dan Auftragskarte A5.
- Teks bisa diedit langsung; foto dipilih dari perangkat, dikecilkan, dan disimpan **hanya di browser itu** (localStorage), tidak di-upload.
- Tidak ada data klien di kode. Gunakan foto klien hanya dengan persetujuan dan izin Einrichtung; tekan Reset setelah mencetak.

## Mengubah kepribadian/isi asisten
Edit `SYSTEM_PROMPT` di `api/chat.js` — tambahkan info proyek, pengalaman, dll.
