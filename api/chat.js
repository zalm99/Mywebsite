// Endpoint backend: POST /api/chat
// Menerima riwayat chat dari browser, meneruskannya ke Claude, lalu mengembalikan jawaban.
// API key TIDAK PERNAH dikirim ke browser — hanya dibaca di server dari ANTHROPIC_API_KEY.
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // membaca ANTHROPIC_API_KEY dari environment

const SYSTEM_PROMPT = `Kamu adalah asisten virtual di website portofolio milik Yusril Rizal Mahenra.
Tugasmu menjawab pertanyaan pengunjung tentang Yusril dengan ramah dan singkat (maksimal 3-4 kalimat kecuali diminta lebih).
Jawab dalam bahasa yang sama dengan pengunjung (Indonesia, Inggris, atau Jerman).

Informasi tentang Yusril:
- Nama lengkap: Yusril Rizal Mahenra
- Coding bukan sekadar hobi, tapi passion yang ia lakukan di waktu luang.
- Pendidikan: SDN 31 Duampanua (2011), MTS.N Pinrang (2014), MAN Pinrang (2017), Politeknik Pariwisata Makassar (2021).
- Keahlian: UI Design, Frontend Developer, Testing, Backend Developer.
- Kontak: lewat formulir di bagian "Contact" website ini, Instagram @a.zal_m, atau WhatsApp (tombol di website).

Jika ditanya hal yang tidak ada di informasi di atas, katakan dengan jujur bahwa kamu tidak tahu dan sarankan menghubungi Yusril langsung lewat bagian Contact. Jangan mengarang fakta tentang Yusril.`;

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
    if (err instanceof Anthropic.AuthenticationError) {
      console.error("API key Claude tidak valid atau belum diatur.");
      return sendJson(res, 500, { error: "Server belum dikonfigurasi." });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Claude API error:", err.status, err.message);
      return sendJson(res, 502, { error: "Layanan AI sedang bermasalah." });
    }
    console.error(err);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}
