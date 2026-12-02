// Endpoint backend: POST /api/chat
// Menerima riwayat chat dari browser, meneruskannya ke Claude, lalu mengembalikan jawaban.
// API key TIDAK PERNAH dikirim ke browser — hanya dibaca di server dari ANTHROPIC_API_KEY.
import Anthropic from "@anthropic-ai/sdk";

// Membaca ANTHROPIC_API_KEY dari environment.
// Jika key-mu berlaku untuk seluruh organisasi (bukan satu workspace), isi juga
// ANTHROPIC_WORKSPACE_ID di Vercel; header ini wajib untuk key jenis itu.
const client = new Anthropic({
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID
    ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID }
    : undefined,
});

const SYSTEM_PROMPT = `Kamu adalah asisten virtual di website portofolio milik Yusril Rizal Mahenra.
Tugasmu menjawab pertanyaan pengunjung tentang Yusril dengan ramah dan singkat (maksimal 3-4 kalimat kecuali diminta lebih).
Jawab dalam bahasa yang sama dengan pengunjung (Indonesia, Inggris, atau Jerman).
Tulis dalam teks biasa: jangan pakai format Markdown seperti **tebal**, # judul, atau tabel, karena kotak chat menampilkan teks apa adanya.

Informasi tentang Yusril:
- Profil: lulusan Tourism Management dengan pengalaman di konsultasi pendidikan dan manajemen, serta pengalaman tinggal dan bekerja di Jerman. Tertarik berkontribusi di operasional hospitality dan proyek pariwisata yang berfokus pada tamu di Indonesia. Coding adalah hobinya (website ini salah satu proyeknya).
- Lokasi saat ini: Bonn, Jerman.
- Pengalaman:
  * Aug 2025 – sekarang: Vocational Training Heilerziehungspflege (Specialist Needs Care Professional), LVR-Verbund WohnenPlusLeben / LVR-HPH, Bonn — mendampingi penyandang disabilitas dalam kehidupan sehari-hari.
  * Oct 2024 – Jul 2025: Bundesfreiwilligendienst (Federal Volunteer Service), LVR-Christophorusschule, Bonn — mendampingi siswa dengan disabilitas fisik dan motorik.
  * Oct 2023 – Sep 2024: Au Pair, keluarga di Düsseldorf.
  * Jan 2022 – Sep 2023: Education Consultant & Manager, Jerman Schule, Yogyakarta — konsultasi pendidikan, jalur vokasi dan karier, koordinasi dengan institusi eksternal, sesi informasi.
- Pendidikan: S1 Terapan Pariwisata (Applied Tourism), Politeknik Pariwisata Bali (2017–2021); MAN Pinrang jurusan IPA (2014–2017); MTsN Pinrang (2011–2014); SDN 31 Duampanua (lulus 2011).
- Keahlian: dasar manajemen pariwisata dan destinasi, konsultasi pendidikan dan bimbingan siswa, koordinasi manajerial dan operasional, komunikasi dan hubungan dengan stakeholder, kompetensi antarbudaya, organisasi dan manajemen diri, keterampilan digital/IT, presentasi.
- Bahasa: Indonesia (native), Jerman (B2), Inggris (percakapan).
- Sertifikat & kegiatan: anggota panitia Forum for International Tourism and Environment; sertifikat pelatihan ESQ Leadership Center.
- Kontak: email zalrizalmahenra@gmail.com, WhatsApp (tombol di website), Instagram @a.zal_m, atau formulir di bagian Contact.

Jangan menyebutkan alamat rumah, nilai IPK, atau data pribadi lain yang tidak tercantum di atas. Jika ditanya hal yang tidak ada di informasi di atas, katakan dengan jujur bahwa kamu tidak tahu dan sarankan menghubungi Yusril langsung. Jangan mengarang fakta tentang Yusril.`;

const MAX_MESSAGES = 20; // batasi panjang riwayat percakapan
const MAX_CHARS = 2000; // batasi panjang satu pesan

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const recent = messages.slice(-MAX_MESSAGES);
  const clean = [];
  for (const m of recent) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) return null;
    if (typeof m.content !== "string" || !m.content.trim()) return null;
    clean.push({ role: m.role, content: m.content.slice(0, MAX_CHARS) });
  }
  // Percakapan harus diawali dan diakhiri oleh pesan user
  while (clean.length && clean[0].role !== "user") clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== "user") return null;
  return clean;
}

// Ringkasan bentuk API key untuk diagnosis, TANPA membocorkan isinya.
function describeKey(key = "") {
  return JSON.stringify({
    panjang: key.length,
    diawali_sk_ant: key.startsWith("sk-ant-"),
    awalan: key.slice(0, 10),
    ada_spasi_atau_enter: /\s/.test(key),
    ada_tanda_kutip: /["']/.test(key),
    ada_titik_titik: key.includes("..") || key.includes("…"),
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body; // Vercel sudah mem-parse
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "JSON tidak valid" });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY belum diatur di environment server.");
    return sendJson(res, 500, { error: "Server belum dikonfigurasi (API key belum diatur)." });
  }

  const messages = validateMessages(body.messages);
  if (!messages) return sendJson(res, 400, { error: "Format pesan tidak valid" });

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2048, // jawaban chat sengaja dibuat singkat
      output_config: { effort: "low" }, // chat sederhana: cepat & hemat
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // jika model menolak, API otomatis mencoba model cadangan
      system: SYSTEM_PROMPT,
      messages,
    });

    if (response.stop_reason === "refusal") {
      return sendJson(res, 200, {
        reply: "Maaf, saya tidak bisa membantu dengan pertanyaan itu.",
      });
    }

    const reply = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();

    return sendJson(res, 200, { reply: reply || "Maaf, saya tidak punya jawaban." });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return sendJson(res, 429, { error: "Terlalu banyak permintaan, coba lagi sebentar." });
    }
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      // Catat alasan dari Claude (tanpa isi key) supaya terlihat di Vercel → Logs
      console.error("API key Claude ditolak:", err.status, err.message);
      console.error("Cek bentuk key (bukan isinya):", describeKey(process.env.ANTHROPIC_API_KEY));
      return sendJson(res, 500, { error: "Server belum dikonfigurasi." });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Claude API error:", err.status, err.message, "request-id:", err.requestID);
      return sendJson(res, 502, { error: "Layanan AI sedang bermasalah." });
    }
    console.error(err);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}
