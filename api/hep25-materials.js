// Materi pelajaran HEP25: POST /api/hep25-materials
// Publik:
//   { action: "list" }                         -> materi yang sudah disetujui (tanpa isi teks penuh)
//   { action: "get", id }                      -> satu materi lengkap dengan teksnya
//   { action: "submit", title, topic, description, text, file?, name, noClientData, rightsOk }
//        file = { name, type, data (base64) }  -> masuk antrean moderasi
// Moderasi (password Studio, STUDIO_PASSWORD):
//   { password, action: "pending" | "approved" }  -> daftar lengkap
//   { password, action: "approve", id }           -> tampilkan ke publik
//   { password, action: "delete", id }            -> hapus permanen (termasuk file di Blob)
// Teks disimpan di Redis, file (PDF/foto) di Vercel Blob (BLOB_READ_WRITE_TOKEN).
// URL file memakai akhiran acak dan baru dikirim ke publik setelah disetujui.
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { cmd, pipeline, usingMemory } from "./_store.js";
import { readJsonBody, sendJson } from "./werkstatt.js";

const NS = "hep25:mat";
const MAX_FILE_BYTES = 3 * 1024 * 1024; // base64 + JSON tetap di bawah batas 4,5 MB Vercel
const MAX_TEXT = 20000;
const MAX_PENDING = 100;
const SUBMIT_PER_HOUR = 5;
const FILE_TYPES = {
  "application/pdf": { ext: "pdf", magic: (b) => b.subarray(0, 4).toString("latin1") === "%PDF" },
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", magic: (b) => b.subarray(0, 4).toString("hex") === "89504e47" },
  "image/webp": { ext: "webp", magic: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" },
};

function sameSecret(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}
function clean(value, max) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function cleanMultiline(value, max) {
  return typeof value === "string" ? value.replace(/\r/g, "").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, max) : "";
}
function clientKey(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return createHash("sha256").update(ip + (process.env.STUDIO_PASSWORD || "salt")).digest("hex").slice(0, 24);
}

// ---------- Penyimpanan file ----------
const blobReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
async function storeFile(id, file) {
  if (blobReady()) {
    const { put } = await import("@vercel/blob");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 60) || "datei";
    const blob = await put(`hep25/${id}/${safeName}`, file.buffer, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
    });
    return blob.url;
  }
  // Lokal tanpa Blob: simpan sebagai data URL (hanya untuk development)
  return `data:${file.type};base64,${file.buffer.toString("base64")}`;
}
async function removeFile(url) {
  if (!url || url.startsWith("data:") || !blobReady()) return;
  try {
    const { del } = await import("@vercel/blob");
    await del(url);
  } catch (err) {
    console.error("HEP25 Material: Datei nicht gelöscht:", err.message);
  }
}

// Dekode dan periksa file kiriman. Mengembalikan { file } atau { error }.
function parseFile(raw) {
  if (!raw) return { file: null };
  const type = String(raw.type || "");
  const spec = FILE_TYPES[type];
  if (!spec) return { error: "Erlaubt sind PDF, JPG, PNG oder WebP. / Hanya PDF, JPG, PNG, atau WebP." };
  const data = typeof raw.data === "string" ? raw.data.replace(/^data:[^,]*,/, "") : "";
  if (data.length > Math.ceil((MAX_FILE_BYTES * 4) / 3) + 8) return { error: "Datei zu groß (max. 3 MB). / File terlalu besar (maks. 3 MB)." };
  const buffer = Buffer.from(data, "base64");
  if (!buffer.length || buffer.length > MAX_FILE_BYTES) return { error: "Datei zu groß (max. 3 MB). / File terlalu besar (maks. 3 MB)." };
  if (!spec.magic(buffer)) return { error: "Die Datei passt nicht zu ihrem Dateityp. / Isi file tidak sesuai jenisnya." };
  const name = clean(raw.name, 80) || `material.${spec.ext}`;
  return { file: { name, type, buffer, size: buffer.length } };
}

export async function loadMaterial(id) {
  const raw = await cmd("GET", `${NS}:item:${id}`);
  return raw ? JSON.parse(raw) : null;
}
// Hanya materi yang sudah disetujui boleh dipakai publik (mis. untuk AI)
export async function loadApprovedMaterial(id) {
  const ids = await cmd("LRANGE", `${NS}:approved`, 0, 499);
  return (ids || []).includes(id) ? loadMaterial(id) : null;
}
async function loadMany(ids) {
  if (!ids.length) return [];
  const raw = await cmd("MGET", ...ids.map((id) => `${NS}:item:${id}`));
  return raw.map((r) => (r ? JSON.parse(r) : null)).filter(Boolean);
}
function summary(item) {
  const { id, title, topic, description, name, createdAt, file } = item;
  return {
    id, title, topic, description, name, createdAt,
    hasText: Boolean(item.text),
    textLength: (item.text || "").length,
    file: file ? { url: file.url, name: file.name, type: file.type, size: file.size } : null,
  };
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
    return sendJson(res, 400, { error: "Ungültige Anfrage." });
  }

  try {
    // ---------- Moderasi ----------
    if (body.password !== undefined) {
      if (!process.env.STUDIO_PASSWORD) return sendJson(res, 500, { error: "STUDIO_PASSWORD belum diatur." });
      if (!sameSecret(body.password || "", process.env.STUDIO_PASSWORD)) return sendJson(res, 401, { error: "Password salah." });
      if (body.action === "pending" || body.action === "approved") {
        const ids = await cmd("LRANGE", `${NS}:${body.action}`, 0, 499);
        const items = await loadMany(ids || []);
        return sendJson(res, 200, { items, demo: usingMemory, blob: blobReady() });
      }
      const id = clean(body.id, 64);
      if (!id) return sendJson(res, 400, { error: "ID tidak valid." });
      if (body.action === "approve") {
        const removed = await cmd("LREM", `${NS}:pending`, 0, id);
        if (!Number(removed)) return sendJson(res, 404, { error: "Kiriman tidak ditemukan di antrean." });
        await cmd("LPUSH", `${NS}:approved`, id);
        return sendJson(res, 200, { ok: true });
      }
      if (body.action === "delete") {
        const item = await loadMaterial(id);
        await removeFile(item?.file?.url);
        await pipeline([
          ["LREM", `${NS}:pending`, 0, id],
          ["LREM", `${NS}:approved`, 0, id],
          ["DEL", `${NS}:item:${id}`],
        ]);
        return sendJson(res, 200, { ok: true });
      }
      return sendJson(res, 400, { error: "Aksi tidak dikenal." });
    }

    // ---------- Publik ----------
    if (body.action === "list") {
      const ids = await cmd("LRANGE", `${NS}:approved`, 0, 499);
      const items = await loadMany(ids || []);
      return sendJson(res, 200, { items: items.map(summary), demo: usingMemory });
    }

    if (body.action === "get") {
      const item = await loadApprovedMaterial(clean(body.id, 64));
      if (!item) return sendJson(res, 404, { error: "Material nicht gefunden. / Materi tidak ditemukan." });
      return sendJson(res, 200, { item: { ...summary(item), text: item.text || "" } });
    }

    if (body.action === "submit") {
      if (body.website) return sendJson(res, 200, { ok: true }); // honeypot
      if (body.noClientData !== true || body.rightsOk !== true) {
        return sendJson(res, 400, { error: "Bitte beide Bestätigungen ankreuzen. / Centang kedua pernyataan." });
      }
      const title = clean(body.title, 100);
      const text = cleanMultiline(body.text, MAX_TEXT);
      if (!title) return sendJson(res, 400, { error: "Bitte einen Titel angeben. / Isi judul dulu." });
      const { file, error } = parseFile(body.file);
      if (error) return sendJson(res, 400, { error });
      if (!file && text.length < 20) return sendJson(res, 400, { error: "Bitte Text einfügen oder eine Datei wählen. / Isi teks atau pilih file." });
      if (file && !blobReady() && process.env.VERCEL) {
        return sendJson(res, 503, { error: "Der Datei-Speicher ist noch nicht eingerichtet. Text geht schon. / Penyimpanan file belum diatur, teks sudah bisa." });
      }

      const key = `${NS}:rl:${clientKey(req)}`;
      const [count] = await pipeline([["INCR", key], ["EXPIRE", key, 3600]]);
      if (Number(count) > SUBMIT_PER_HOUR) return sendJson(res, 429, { error: "Zu viele Uploads. Bitte später erneut. / Terlalu banyak upload, coba lagi nanti." });
      const pendingCount = Number(await cmd("LLEN", `${NS}:pending`));
      if (pendingCount >= MAX_PENDING) return sendJson(res, 429, { error: "Die Warteschlange ist voll. Bitte später erneut. / Antrean penuh, coba lagi nanti." });

      const id = randomUUID();
      const item = {
        id,
        title,
        topic: clean(body.topic, 60) || "Allgemein",
        description: cleanMultiline(body.description, 600),
        text,
        name: clean(body.name, 40),
        createdAt: new Date().toISOString(),
        file: null,
      };
      if (file) item.file = { url: await storeFile(id, file), name: file.name, type: file.type, size: file.size };
      await pipeline([["SET", `${NS}:item:${id}`, JSON.stringify(item)], ["LPUSH", `${NS}:pending`, id]]);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 400, { error: "Unbekannte Aktion." });
  } catch (err) {
    if (err.notConfigured) return sendJson(res, 503, { error: "Die Datenbank ist noch nicht eingerichtet. / Database belum diatur." });
    console.error("HEP25 Material error:", err.message);
    return sendJson(res, 500, { error: "Serverfehler. / Kesalahan server." });
  }
}
