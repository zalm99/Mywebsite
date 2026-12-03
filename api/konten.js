// Endpoint backend: /api/konten
// "Kantor Konten": tim AI untuk akun Instagram BARU (terpisah dari akun pribadi Yusril),
// audiens Indonesia, tujuan: tumbuh cepat lalu menghasilkan uang.
// POST (password = STUDIO_PASSWORD): semua aksi dari halaman /konten.
// GET  (Vercel Cron, sekali sehari): tim bekerja sendiri -> brief Manajer + paket konten baru.
import Anthropic from "@anthropic-ai/sdk";
import { createHash, timingSafeEqual, randomUUID } from "node:crypto";
import { cmd, pipeline, pairsToJsonList } from "./_store.js";

const client = new Anthropic({
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID
    ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID }
    : undefined,
});
const MODEL = "claude-opus-5-5";

const K = {
  settings: "konten:settings",
  ideas: "konten:ideas", // hash id -> JSON
  items: "konten:items", // hash id -> JSON (paket konten)
  brief: "konten:brief", // JSON {text, createdAt, by}
  analysis: "konten:analysis",
  money: "konten:money",
  cronLock: (day) => `konten:cron:${day}`,
};

// ---------- Niche ----------
// Default: psikologi & relate. Alasannya: konten "ini aku banget" paling sering DIKIRIM ke teman,
// dan kiriman (shares/sends) adalah sinyal terkuat Instagram untuk menjangkau non-follower.
export const NICHES = {
  psikologi: {
    label: "Psikologi & relate sehari-hari",
    text: "Fakta psikologi ringan dan hal relate sehari-hari anak muda Indonesia: overthinking, pertemanan, hubungan, keluarga, kerja/kuliah, kebiasaan kecil. Tujuan utama: penonton merasa 'ini aku banget' lalu mengirim ke teman.",
    pillars: ["Tanda kamu…", "Fakta psikologi 1 menit", "Kirim ke temanmu yang…", "Mitos vs fakta", "Trik kecil biar hidup lebih tenang"],
  },
  horor: {
    label: "Cerita horor & misteri Nusantara",
    text: "Cerita horor dan misteri pendek bernuansa Indonesia (kos, KKN, desa, urban legend), dinarasikan dengan suara, bersambung (part 1, part 2) supaya orang follow.",
    pillars: ["Cerita pengikut (kiriman DM)", "Urban legend daerah", "Cerita bersambung", "Fakta di balik mitos"],
  },
  uang: {
    label: "Uang & karier anak muda",
    text: "Keuangan dan karier anak muda Indonesia: gaji UMR, nabung, budgeting, side hustle, kerja ke luar negeri, kesalahan finansial umum. Praktis, angka nyata, tanpa janji cepat kaya.",
    pillars: ["Simulasi gaji UMR", "Kesalahan uang anak muda", "Side hustle realistis", "Hemat tanpa menderita"],
  },
  unik: {
    label: "Fakta unik dunia & Indonesia",
    text: "Fakta unik dan 'kok bisa?' tentang dunia, sejarah, dan Indonesia yang bikin penasaran dan ditonton sampai habis.",
    pillars: ["Kok bisa?", "Fakta yang jarang orang tahu", "Indonesia vs negara lain", "Sejarah di balik benda sehari-hari"],
  },
};

const DEFAULT_SETTINGS = {
  accountName: "",
  niche: "psikologi",
  customNiche: "",
  style: "faceless-teks", // faceless-teks | faceless-suara | wajah
  postsPerWeek: 5,
  followers: 0,
  notes: "",
  autopilot: true,
};

const STYLES = {
  "faceless-teks": "Tanpa wajah dan tanpa suara asli: klip/stock footage atau gambar sederhana + teks besar di layar + musik/audio tren. Paling mudah dibuat di HP dengan CapCut.",
  "faceless-suara": "Tanpa wajah, ada narasi suara (suara sendiri atau text-to-speech CapCut bahasa Indonesia) di atas footage/stock + subtitle besar.",
  wajah: "Tampil di kamera, bicara bahasa Indonesia, kalimat pendek, subtitle besar.",
};

function nicheText(s) {
  if (s.niche === "custom" && s.customNiche) return s.customNiche;
  const n = NICHES[s.niche] || NICHES.psikologi;
  return `${n.text}\nPilar konten: ${n.pillars.join(" · ")}`;
}

function playbook(s) {
  return `AKUN: akun Instagram BARU ${s.accountName ? "(" + s.accountName + ") " : ""}untuk audiens Indonesia (18–30 tahun), terpisah dari akun pribadi pemilik. Pemilik tinggal di luar negeri dan sibuk, jadi produksi harus cepat (maks. 30–45 menit per konten, cukup HP + CapCut).
NICHE: ${nicheText(s)}
GAYA PRODUKSI: ${STYLES[s.style] || STYLES["faceless-teks"]}
TARGET: ${s.postsPerWeek || 5} posting per minggu. Follower sekarang: ${s.followers || 0}.
${s.notes ? "CATATAN PEMILIK: " + s.notes : ""}

CARA KERJA ALGORITME INSTAGRAM (pegangan tim):
- Reels menjangkau non-follower. Sinyal terpenting: penonton bertahan di 3 detik pertama, ditonton sampai habis/diulang, DIKIRIM ke teman (sends), disimpan (saves).
- Hook harus menghentikan scroll dalam 1–3 detik: teks besar di layar + visual yang bergerak. Jangan buka dengan salam/perkenalan.
- Durasi ideal 7–30 detik untuk konten fakta/relate; akhir video mengalir ke awal (loop) bila bisa.
- Carousel (5–10 slide) bagus untuk saves; slide 1 = hook, slide terakhir = ajakan simpan/kirim.
- Konten harus ORISINAL: jangan repost video TikTok/orang lain, jangan ada watermark aplikasi lain.
- Caption berisi kata kunci yang dicari orang (SEO Instagram), 3–5 hashtag spesifik, bukan 30 hashtag.
- Konsisten lebih penting daripada sempurna. Uji format baru dengan fitur Trial Reels (tampil ke non-follower dulu).
- Jam ramai Indonesia: 11.30–13.00 WIB dan 19.00–22.00 WIB.

ATURAN ETIKA & HUKUM:
- Jangan mengarang fakta, angka, atau "penelitian". Tulis hanya hal yang umum diketahui benar; kalau ragu, pakai kata "sering", "banyak orang", atau jangan dipakai. Tandai klaim yang perlu dicek pemilik.
- Bukan nasihat medis/psikologis profesional. Untuk topik berat (depresi, bunuh diri, kekerasan) jangan dibuat konten hiburan; arahkan ke bantuan profesional.
- Jangan clickbait yang menipu, jangan SARA, jangan mengejek kelompok, jangan pakai lagu/footage berhak cipta di luar audio yang disediakan Instagram atau stock gratis (Pexels, Pixabay) dan rekaman sendiri.
- Endorse/affiliate wajib ditandai jelas (#iklan / label paid partnership).`;
}

const OUTPUT_RULES = `Jawab dalam bahasa Indonesia yang santai tapi jelas. Teks biasa yang rapi: baris baru, nomor, emoji sebagai penanda. Jangan pakai Markdown (**tebal**, # judul, tabel).`;

// ---------- Skema structured output ----------
const IDEA = {
  type: "object",
  properties: {
    title: { type: "string" },
    pillar: { type: "string" },
    format: { type: "string", enum: ["reels", "carousel"] },
    hook: { type: "string", description: "Teks hook di layar, maks. 10 kata" },
    why: { type: "string", description: "Kenapa orang akan menonton sampai habis / mengirim ke teman (1 kalimat)" },
  },
  required: ["title", "pillar", "format", "hook", "why"],
  additionalProperties: false,
};
const IDEAS_SCHEMA = {
  type: "object",
  properties: { ideas: { type: "array", items: IDEA } },
  required: ["ideas"],
  additionalProperties: false,
};

const PACKAGE = {
  type: "object",
  properties: {
    title: { type: "string" },
    pillar: { type: "string" },
    format: { type: "string", enum: ["reels", "carousel"] },
    hook: { type: "string", description: "Teks hook di layar (detik 0–3 atau slide 1)" },
    duration: { type: "string", description: "Mis. '15 detik' atau '7 slide'" },
    scenes: {
      type: "array",
      description: "Urutan adegan (reels) atau slide (carousel)",
      items: {
        type: "object",
        properties: {
          time: { type: "string", description: "Mis. '0–3 dtk' atau 'Slide 1'" },
          visual: { type: "string", description: "Apa yang tampil / dicari di stock footage (kata kunci bahasa Inggris untuk Pexels)" },
          text: { type: "string", description: "Teks di layar, maks. 12 kata" },
          voice: { type: "string", description: "Narasi suara; kosong bila tanpa suara" },
        },
        required: ["time", "visual", "text", "voice"],
        additionalProperties: false,
      },
    },
    audio: { type: "string", description: "Jenis musik/audio yang cocok (cari di Instagram/CapCut)" },
    cover: { type: "string", description: "Teks cover/thumbnail" },
    caption: { type: "string", description: "Caption dengan kata kunci + ajakan kirim/simpan/komentar" },
    hashtags: { type: "array", items: { type: "string" } },
    postTime: { type: "string", description: "Saran jam posting WIB" },
    check: { type: "string", description: "Klaim yang wajib dicek pemilik sebelum posting, atau 'Tidak ada'" },
    editing: { type: "string", description: "Langkah edit singkat di CapCut (3–5 langkah)" },
  },
  required: ["title", "pillar", "format", "hook", "duration", "scenes", "audio", "cover", "caption", "hashtags", "postTime", "check", "editing"],
  additionalProperties: false,
};
const PACKAGE_SCHEMA = {
  type: "object",
  properties: { packages: { type: "array", items: PACKAGE } },
  required: ["packages"],
  additionalProperties: false,
};
const RUN_SCHEMA = {
  type: "object",
  properties: {
    brief: { type: "string", description: "Brief harian Manajer, teks biasa tanpa Markdown" },
    packages: { type: "array", items: PACKAGE },
  },
  required: ["brief", "packages"],
  additionalProperties: false,
};

// ---------- Utilitas ----------
function sameSecret(a, b) {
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

function str(v, max = 500) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function num(v, max = 1e9) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
}

// Bersihkan JSON dari AI/klien: hanya tipe sederhana, panjang dibatasi
function clean(value, depth = 0) {
  if (depth > 5) return null;
  if (typeof value === "string") return value.slice(0, 3000);
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 30).map((v) => clean(v, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value).slice(0, 30)) out[String(k).slice(0, 40)] = clean(v, depth + 1);
    return out;
  }
  return null;
}

function jakartaDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(date);
}

async function loadSettings() {
  const raw = await cmd("GET", K.settings);
  try {
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function loadJson(key) {
  const raw = await cmd("GET", key);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

async function loadItems() {
  const [ideas, items] = await pipeline([["HGETALL", K.ideas], ["HGETALL", K.items]]);
  const byDate = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  return {
    ideas: pairsToJsonList(ideas).sort(byDate),
    items: pairsToJsonList(items).sort(byDate),
  };
}

function textOf(response) {
  return response.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
}

async function askJson({ system, user, schema, effort = "medium", max_tokens = 8000 }) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens,
    output_config: { effort, format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw Object.assign(new Error("AI menolak permintaan ini. Coba ubah topiknya."), { status: 200 });
  try {
    return JSON.parse(textOf(response));
  } catch {
    throw Object.assign(new Error("Jawaban AI terpotong. Coba lagi."), { status: 502 });
  }
}

async function askText({ system, user, effort = "low", max_tokens = 4000 }) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens,
    output_config: { effort },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") return "Maaf, permintaan ini tidak bisa dibantu. Coba ubah kalimatnya.";
  return textOf(response) || "(Tidak ada jawaban.)";
}

// Ringkasan performa untuk Manajer/Analis
function performanceSummary(items) {
  const posted = items.filter((i) => i.status === "posted" && i.stats).slice(0, 20);
  if (!posted.length) return "Belum ada data performa (akun masih baru).";
  return posted
    .map((i) => {
      const s = i.stats;
      return `- "${i.title}" [${i.format}, ${i.pillar}] views ${s.views || 0}, likes ${s.likes || 0}, komentar ${s.comments || 0}, kirim ${s.shares || 0}, simpan ${s.saves || 0}, follow ${s.follows || 0}`;
    })
    .join("\n");
}

function packageToItem(p, source) {
  const pkg = clean(p);
  return {
    ...pkg,
    hashtags: Array.isArray(pkg.hashtags) ? pkg.hashtags.slice(0, 8) : [],
    scenes: Array.isArray(pkg.scenes) ? pkg.scenes : [],
    id: randomUUID(),
    status: "siap", // siap -> direkam -> posted
    source,
    createdAt: new Date().toISOString(),
  };
}

// ---------- Tim bekerja sendiri (cron harian atau tombol) ----------
const QUEUE_LIMIT = 6; // kalau antrean "siap" sudah penuh, Produser istirahat (hemat kredit)

async function runTeam(by) {
  const settings = await loadSettings();
  const { items } = await loadItems();
  const waiting = items.filter((i) => i.status === "siap" || i.status === "direkam").length;
  const count = Math.max(0, Math.min(2, QUEUE_LIMIT - waiting));
  const recentTitles = items.slice(0, 30).map((i) => "- " + i.title).join("\n") || "(belum ada)";

  const system = `Kamu adalah tim konten AI yang bekerja untuk satu akun Instagram: MANAJER (strategi) dan PRODUSER (paket konten siap rekam).
${playbook(settings)}

Tugas MANAJER (field "brief", teks biasa tanpa Markdown, maks. 180 kata): sapa singkat, sebutkan fokus hari ini, apa yang harus diposting hari ini dan jam berapa, 1 pelajaran dari data performa (kalau ada), dan 1 target kecil minggu ini. Jujur bila data belum cukup.
Tugas PRODUSER (field "packages"): buat tepat ${count} paket konten BARU yang berbeda dari judul yang sudah ada, siap direkam/diedit di HP. Variasikan pilar dan format (utamakan reels; boleh 1 carousel). Kata kunci "visual" dalam bahasa Inggris supaya mudah dicari di Pexels/Pixabay.`;

  const user = `Tanggal: ${jakartaDay()} (WIB).
Antrean konten yang belum diposting: ${waiting}.
Judul yang sudah ada (jangan diulang):
${recentTitles}

Data performa:
${performanceSummary(items)}`;

  const result = await askJson({ system, user, schema: RUN_SCHEMA, effort: "medium", max_tokens: count ? 12000 : 2000 });
  const newItems = (result.packages || []).slice(0, count).map((p) => packageToItem(p, by));
  const brief = { text: str(result.brief, 3000), createdAt: new Date().toISOString(), by, made: newItems.length };
  const cmds = [["SET", K.brief, JSON.stringify(brief)]];
  newItems.forEach((it) => cmds.push(["HSET", K.items, it.id, JSON.stringify(it)]));
  await pipeline(cmds);
  return { brief, made: newItems.length };
}

// ---------- Handler ----------
export default async function handler(req, res) {
  try {
    if (req.method === "GET") return await handleCron(req, res);
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return sendJson(res, 405, { error: "Method not allowed" });
    }
    return await handlePost(req, res);
  } catch (err) {
    if (err.notConfigured) return sendJson(res, 503, { error: "Database belum diatur di Vercel (Redis)." });
    if (err instanceof Anthropic.RateLimitError) return sendJson(res, 429, { error: "Terlalu banyak permintaan, coba lagi sebentar." });
    if (err instanceof Anthropic.APIError) {
      console.error("Konten: Claude API error:", err.status, err.message, "request-id:", err.requestID);
      return sendJson(res, 502, { error: "Layanan AI sedang bermasalah." });
    }
    if (err.status) return sendJson(res, err.status, { error: err.message });
    console.error(err);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}

// Vercel Cron memanggil GET sekali sehari. Bila CRON_SECRET diatur, Vercel mengirim
// "Authorization: Bearer <CRON_SECRET>". Kunci harian di Redis memastikan tim hanya
// bekerja sekali per hari, siapa pun yang memanggil URL ini.
async function handleCron(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && !sameSecret(req.headers.authorization || "", `Bearer ${secret}`)) {
    return sendJson(res, 401, { error: "Unauthorized" });
  }
  const settings = await loadSettings();
  if (settings.autopilot === false) return sendJson(res, 200, { ok: true, skipped: "autopilot mati" });
  const lock = await cmd("SET", K.cronLock(jakartaDay()), "1", "NX", "EX", 36 * 3600);
  if (lock === null) return sendJson(res, 200, { ok: true, skipped: "sudah jalan hari ini" });
  let result;
  try {
    result = await runTeam("otomatis");
  } catch (err) {
    await cmd("DEL", K.cronLock(jakartaDay())).catch(() => {}); // gagal: boleh dicoba lagi hari ini
    throw err;
  }
  return sendJson(res, 200, { ok: true, made: result.made });
}

async function handlePost(req, res) {
  if (!process.env.STUDIO_PASSWORD) {
    return sendJson(res, 500, { error: "Belum dikonfigurasi (STUDIO_PASSWORD belum diatur di Vercel)." });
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
  if (body.check) return sendJson(res, 200, { ok: true });

  const action = body.action;

  if (action === "state") {
    const [settings, lists, brief, analysis, money] = await Promise.all([
      loadSettings(), loadItems(), loadJson(K.brief), loadJson(K.analysis), loadJson(K.money),
    ]);
    const niches = Object.fromEntries(Object.entries(NICHES).map(([k, v]) => [k, { label: v.label, pillars: v.pillars }]));
    return sendJson(res, 200, { settings, ...lists, brief, analysis, money, niches });
  }

  if (action === "settings") {
    const s = body.settings || {};
    const settings = {
      accountName: str(s.accountName, 60),
      niche: NICHES[s.niche] || s.niche === "custom" ? s.niche : "psikologi",
      customNiche: str(s.customNiche, 600),
      style: STYLES[s.style] ? s.style : "faceless-teks",
      postsPerWeek: Math.min(14, Math.max(1, num(s.postsPerWeek) || 5)),
      followers: num(s.followers),
      notes: str(s.notes, 800),
      autopilot: s.autopilot !== false,
    };
    await cmd("SET", K.settings, JSON.stringify(settings));
    return sendJson(res, 200, { settings });
  }

  if (action === "run") {
    const result = await runTeam("manual");
    return sendJson(res, 200, result);
  }

  if (action === "ideas") {
    const settings = await loadSettings();
    const { items, ideas } = await loadItems();
    const topic = str(body.topic, 600);
    const existing = [...ideas, ...items].slice(0, 40).map((i) => "- " + i.title).join("\n") || "(belum ada)";
    const result = await askJson({
      system: `Kamu adalah PERISET IDE di tim konten Instagram. Buat 10 ide konten yang paling mungkin ditonton sampai habis dan dikirim ke teman oleh audiens Indonesia. Hook harus spesifik dan bikin penasaran, bukan generik. Campur pilar dan format (sebagian besar reels, 2–3 carousel).
Kamu tidak bisa melihat tren hari ini; kalau pemilik menuliskan tren/audio/topik yang sedang ramai, manfaatkan itu.
${playbook(settings)}`,
      user: `${topic ? "Arahan/tren dari pemilik: " + topic + "\n" : ""}Ide/judul yang sudah ada (jangan diulang):\n${existing}`,
      schema: IDEAS_SCHEMA,
      effort: "low",
      max_tokens: 4000,
    });
    const now = Date.now();
    const newIdeas = (result.ideas || []).slice(0, 12).map((idea, i) => ({
      ...clean(idea),
      id: randomUUID(),
      createdAt: new Date(now - i).toISOString(),
    }));
    if (newIdeas.length) await cmd("HSET", K.ideas, ...newIdeas.flatMap((i) => [i.id, JSON.stringify(i)]));
    return sendJson(res, 200, { ideas: newIdeas });
  }

  if (action === "produce") {
    const settings = await loadSettings();
    let brief = str(body.topic, 1500);
    let ideaId = "";
    if (body.ideaId) {
      const raw = await cmd("HGET", K.ideas, str(body.ideaId, 60));
      const idea = raw ? JSON.parse(raw) : null;
      if (!idea) return sendJson(res, 404, { error: "Ide tidak ditemukan." });
      ideaId = idea.id;
      brief = `Judul: ${idea.title}\nPilar: ${idea.pillar}\nFormat: ${idea.format}\nHook: ${idea.hook}\nAlasan: ${idea.why}${brief ? "\nCatatan pemilik: " + brief : ""}`;
    }
    if (!brief) return sendJson(res, 400, { error: "Tulis topik atau pilih ide dulu." });
    const result = await askJson({
      system: `Kamu adalah PRODUSER di tim konten Instagram. Ubah ide menjadi tepat 1 paket konten siap rekam/edit di HP: adegan per detik (atau slide per slide), teks layar, narasi (bila gaya memakai suara), audio, cover, caption, hashtag, jam posting, klaim yang harus dicek, dan langkah edit CapCut. Kata kunci "visual" dalam bahasa Inggris untuk Pexels/Pixabay.
${playbook(settings)}`,
      user: brief,
      schema: PACKAGE_SCHEMA,
      effort: "medium",
      max_tokens: 6000,
    });
    const pkg = (result.packages || [])[0];
    if (!pkg) return sendJson(res, 502, { error: "Produser tidak menghasilkan paket. Coba lagi." });
    const item = packageToItem(pkg, "manual");
    const cmds = [["HSET", K.items, item.id, JSON.stringify(item)]];
    if (ideaId) cmds.push(["HDEL", K.ideas, ideaId]);
    await pipeline(cmds);
    return sendJson(res, 200, { item });
  }

  if (action === "item-update") {
    const id = str(body.id, 60);
    const raw = await cmd("HGET", K.items, id);
    if (!raw) return sendJson(res, 404, { error: "Konten tidak ditemukan." });
    const item = JSON.parse(raw);
    if (["siap", "direkam", "posted"].includes(body.status)) {
      item.status = body.status;
      if (body.status === "posted" && !item.postedAt) item.postedAt = new Date().toISOString();
    }
    if (body.stats && typeof body.stats === "object") {
      const s = body.stats;
      item.stats = {
        views: num(s.views), likes: num(s.likes), comments: num(s.comments),
        shares: num(s.shares), saves: num(s.saves), follows: num(s.follows),
      };
    }
    await cmd("HSET", K.items, id, JSON.stringify(item));
    return sendJson(res, 200, { item });
  }

  if (action === "item-delete") {
    await cmd("HDEL", K.items, str(body.id, 60));
    return sendJson(res, 200, { ok: true });
  }
  if (action === "idea-delete") {
    await cmd("HDEL", K.ideas, str(body.id, 60));
    return sendJson(res, 200, { ok: true });
  }

  if (action === "analyze") {
    const settings = await loadSettings();
    const { items } = await loadItems();
    const text = await askText({
      system: `Kamu adalah ANALIS di tim konten Instagram. Baca data performa dan beri evaluasi singkat yang bisa langsung dipakai: 1) konten terbaik dan kenapa (lihat rasio kirim/simpan/follow per view, bukan hanya views), 2) pola yang gagal, 3) 3 keputusan untuk minggu depan (lanjutkan / hentikan / uji), 4) apakah niche perlu disesuaikan. Jika data kurang dari 5 posting, katakan dengan jujur dan beri saran apa yang harus diuji dulu.
${playbook(settings)}
${OUTPUT_RULES}`,
      user: `Data performa:\n${performanceSummary(items)}\n${str(body.note, 800) ? "Catatan pemilik: " + str(body.note, 800) : ""}`,
      effort: "medium",
      max_tokens: 4000,
    });
    const analysis = { text, createdAt: new Date().toISOString() };
    await cmd("SET", K.analysis, JSON.stringify(analysis));
    return sendJson(res, 200, { analysis });
  }

  if (action === "money") {
    const settings = await loadSettings();
    const text = await askText({
      system: `Kamu adalah MANAJER MONETISASI untuk akun Instagram audiens Indonesia. Buat rencana penghasilan yang realistis dan jujur (tanpa janji cepat kaya) berdasarkan jumlah follower sekarang:
1) Tahap sekarang dan target follower berikutnya.
2) Sumber penghasilan yang masuk akal di tahap ini, misalnya: affiliate (Shopee Affiliate/Tokopedia, link di bio), endorse/paid promote dengan rate card, produk digital sederhana, fitur Instagram (Gifts/Subscriptions/bonus) HANYA bila tersedia untuk akun Indonesia (minta pemilik cek di menu Profesional karena berubah-ubah).
3) Contoh rate card awal dalam Rupiah dengan rentang wajar, dan template DM untuk brand.
4) Produk affiliate yang cocok dengan niche (kategori, bukan merek palsu).
5) Catatan penting: pemilik tinggal di Jerman dengan izin tinggal untuk Ausbildung, jadi sebelum menerima uang ia perlu cek ke Ausländerbehörde apakah kegiatan wiraswasta/sampingan diizinkan, serta kewajiban pajak di Jerman (Finanzamt). Sebutkan singkat tanpa menakut-nakuti.
${playbook(settings)}
${OUTPUT_RULES}`,
      user: `Follower sekarang: ${settings.followers}.\nPerforma terakhir:\n${performanceSummary((await loadItems()).items)}\n${str(body.note, 800) ? "Pertanyaan pemilik: " + str(body.note, 800) : ""}`,
      effort: "medium",
      max_tokens: 5000,
    });
    const money = { text, createdAt: new Date().toISOString() };
    await cmd("SET", K.money, JSON.stringify(money));
    return sendJson(res, 200, { money });
  }

  if (action === "reply") {
    const settings = await loadSettings();
    const input = str(body.input, 2000);
    if (!input) return sendJson(res, 400, { error: "Tempel komentar atau DM-nya dulu." });
    const text = await askText({
      system: `Kamu adalah ADMIN KOMUNITAS akun Instagram ini. Dari komentar/DM yang ditempel, buat 3 pilihan balasan singkat (santai, ramah, bahasa gaul secukupnya) yang memancing obrolan lanjut. Jika ada yang cocok dijadikan konten berikutnya, beri 1 ide video balasan. Jika komentarnya kasar/spam, sarankan abaikan/sembunyikan. Jika ada tanda krisis (misalnya ingin menyakiti diri), sarankan balasan empatik yang mengarahkan ke bantuan profesional (psikolog, layanan kesehatan jiwa, atau orang terdekat yang dipercaya), tanpa menyebut nomor yang belum pasti.
${playbook(settings)}
${OUTPUT_RULES}`,
      user: input,
      effort: "low",
      max_tokens: 1500,
    });
    return sendJson(res, 200, { output: text });
  }

  return sendJson(res, 400, { error: "Aksi tidak dikenal." });
}
