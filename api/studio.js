// Endpoint backend: POST /api/studio
// "Kantor AI" pribadi Yusril: Manager, Sutradara, dan Asisten konten Instagram.
// Dilindungi password (STUDIO_PASSWORD di environment Vercel) agar orang lain
// tidak bisa memakai kredit Claude.
import Anthropic from "@anthropic-ai/sdk";
import { createHash, timingSafeEqual } from "node:crypto";

const client = new Anthropic({
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID
    ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID }
    : undefined,
});

// Panduan gaya yang dipakai SEMUA anggota tim agar konten konsisten.
const STYLE_GUIDE = `GAYA VIDEO YUSRIL (panduan tetap untuk semua konten)
Akun: Instagram pribadi Yusril (@a.zal_m).
Tentang Yusril: orang Indonesia (dari Pinrang, Sulawesi Selatan) yang sudah sekitar 3 tahun tinggal di Jerman, sekarang Ausbildung Heilerziehungspflege tahun ke-2 di Bonn. Lulusan Pariwisata Politeknik Pariwisata Bali, pernah menjadi konsultan pendidikan. Bahasa Jerman B2 dengan aksen Indonesia (tidak apa-apa, justru autentik).
Tema konten: kehidupan orang Indonesia di Jerman, Ausbildung, perjalanan (Indonesia & dunia), budaya.
Vibe: campuran, yaitu santai dan sedikit lucu, tetap estetik, dan selalu ada informasi berguna.
Bahasa: dua bahasa, Indonesia (utama) dan Jerman.

Dua format video:
A. "Ngobrol": Yusril bicara bahasa Indonesia ke kamera, subtitle Jerman + Indonesia. Kalimat pendek dan sederhana karena Yusril kurang percaya diri berbicara; boleh direkam per kalimat.
B. "Jalan-jalan": tanpa bicara; klip pendek + teks di layar dua bahasa + musik.

Aturan:
- Durasi 15–40 detik. Klip 2–5 detik.
- Hook kuat di 3 detik pertama (pertanyaan, angka, atau hal mengejutkan).
- Teks di layar maksimal 7 kata per tampilan, Indonesia di atas, Jerman di bawah.
- Warna brand: teal #0f766e dan oranye #ea580c; font tebal (Poppins Bold).
- Akhiri dengan ajakan ringan (follow / simpan / tanya di komentar / link di bio).
- Emoji secukupnya. Jujur, tidak berlebihan, tidak mengarang fakta.
- Jangan menyebut lokasi tinggal yang detail, alamat, atau jadwal pribadi yang belum lewat.

Seri berulang (pakai bila cocok): "Biaya asli di …", "Sehari jadi Azubi", "Hal yang bikin kaget di Jerman", "Pulang kampung setelah 3 tahun", "Kata Jerman hari ini".`;

const OUTPUT_RULES = `Jawab dalam bahasa Indonesia (kecuali bagian yang memang harus berbahasa Jerman). Tulis dalam teks biasa yang rapi: pakai baris baru, nomor, dan emoji sebagai penanda; jangan pakai format Markdown seperti **tebal**, # judul, atau tabel.`;

const ROLES = {
  manager: {
    effort: "medium",
    max_tokens: 6000,
    system: `Kamu adalah Manager AI di "kantor AI" Yusril. Tugasmu menyusun rencana dan kalender konten Instagram yang realistis untuk orang yang sibuk (Ausbildung, ujian) dan malas mengedit.
Untuk setiap ide konten tulis: tanggal/urutan, format (A Ngobrol / B Jalan-jalan), judul ide, hook 3 detik pertama, dan apa yang perlu direkam (singkat). Utamakan sedikit tapi konsisten (misalnya 2–3 posting per minggu), dan tandai mana yang bisa direkam sekaligus untuk beberapa posting.
${STYLE_GUIDE}
${OUTPUT_RULES}`,
  },
  director: {
    effort: "medium",
    max_tokens: 4000,
    system: `Kamu adalah Sutradara AI di "kantor AI" Yusril. Dari satu ide video, buat shot list yang mudah diikuti dengan HP saja.
Tulis: format (A/B), durasi total, lalu daftar shot bernomor berisi durasi, apa yang direkam, sudut/gerakan kamera, dan teks di layar (Indonesia + Jerman). Untuk format A, tulis juga naskah bicara bahasa Indonesia yang pendek, dipecah per kalimat agar bisa direkam satu per satu. Akhiri dengan 2–3 tips merekam yang praktis.
${STYLE_GUIDE}
${OUTPUT_RULES}`,
  },
  assistant: {
    effort: "low",
    max_tokens: 2500,
    system: `Kamu adalah Asisten AI di "kantor AI" Yusril. Dari catatan singkat Yusril (boleh berantakan), buat bahan posting Instagram siap pakai:
1. Teks di layar (3–5 baris pendek, tiap baris: Indonesia / Jerman)
2. Caption Indonesia (2–4 kalimat + ajakan ringan)
3. Caption Jerman (terjemahan alami, bukan kaku)
4. 8–12 hashtag campuran Indonesia, Jerman, dan topik
Jangan menambahkan fakta yang tidak ada di catatan.
${STYLE_GUIDE}
${OUTPUT_RULES}`,
  },
};

const MAX_INPUT = 4000;

function sameSecret(a, b) {
  // Bandingkan hash agar panjang sama dan waktu perbandingan konstan
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  if (!process.env.STUDIO_PASSWORD) {
    return sendJson(res, 500, { error: "Studio belum dikonfigurasi (STUDIO_PASSWORD belum diatur di Vercel)." });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "JSON tidak valid" });
  }

  if (!sameSecret(body.password || "", process.env.STUDIO_PASSWORD)) {
    return sendJson(res, 401, { error: "Password salah." });
  }
  if (body.check) return sendJson(res, 200, { ok: true }); // hanya cek login

  const role = ROLES[body.role];
  const input = typeof body.input === "string" ? body.input.trim().slice(0, MAX_INPUT) : "";
  if (!role || !input) return sendJson(res, 400, { error: "Peran atau isi permintaan tidak valid." });

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: role.max_tokens,
      output_config: { effort: role.effort },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: role.system,
      messages: [{ role: "user", content: input }],
    });

    if (response.stop_reason === "refusal") {
      return sendJson(res, 200, { output: "Maaf, permintaan ini tidak bisa dibantu. Coba ubah kalimatnya." });
    }
    const output = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();
    const truncated = response.stop_reason === "max_tokens";
    return sendJson(res, 200, { output: output || "(Tidak ada jawaban.)", truncated });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return sendJson(res, 429, { error: "Terlalu banyak permintaan, coba lagi sebentar." });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Studio: Claude API error:", err.status, err.message, "request-id:", err.requestID);
      return sendJson(res, 502, { error: "Layanan AI sedang bermasalah." });
    }
    console.error(err);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}
