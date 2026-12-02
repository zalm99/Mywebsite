// Endpoint publik Werkstatt: POST /api/werkstatt
//   { action: "list" }                         -> postingan yang sudah disetujui
//   { action: "submit", type, ...fields }      -> kirim proyek/feedback (menunggu moderasi)
//   { action: "react", id, emoji }             -> tambah reaksi 👍 ❤️ 💡
// Semua kiriman baru masuk antrean moderasi dan baru tampil setelah disetujui di Studio.
import { createHash, randomUUID } from "node:crypto";
import { cmd, pipeline, pairsToObject, usingMemory } from "./_store.js";

export const CATEGORIES = ["Praxisbesuch", "Material & Bildkarten", "Methode & Aktivität", "Sonstiges"];
export const FEEDBACK_TOPICS = ["Bildkarten-Generator", "Gliederung Praxisbesuch", "Werkstatt allgemein"];
export const EMOJIS = ["👍", "❤️", "💡"];

const LIMITS = { submitPerHour: 5, reactPerHour: 60 };

function clean(value, max) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function cleanMultiline(value, max) {
  return typeof value === "string" ? value.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "";
}
function validLink(value) {
  if (!value) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.href.slice(0, 300) : null;
  } catch {
    return null;
  }
}

function clientKey(req) {
  // IP hanya dipakai sebagai hash untuk membatasi spam, tidak disimpan mentah
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return createHash("sha256").update(ip + (process.env.STUDIO_PASSWORD || "salt")).digest("hex").slice(0, 24);
}

async function rateLimited(req, kind, max) {
  const key = `ws:rl:${kind}:${clientKey(req)}`;
  const [count] = await pipeline([["INCR", key], ["EXPIRE", key, 3600]]);
  return Number(count) > max;
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

export function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

// Ambil item berdasarkan daftar id, beserta jumlah reaksinya
export async function loadItems(ids) {
  if (!ids.length) return [];
  const raw = await cmd("MGET", ...ids.map((id) => `ws:item:${id}`));
  const items = raw.map((r) => (r ? JSON.parse(r) : null)).filter(Boolean);
  const reacts = await pipeline(items.map((it) => ["HGETALL", `ws:react:${it.id}`]));
  return items.map((it, i) => ({ ...it, reactions: pairsToObject(reacts[i]) }));
}

function publicView(item) {
  // Jangan kirim data internal ke publik
  const { id, type, title, description, category, link, name, message, topic, createdAt, reactions } = item;
  return { id, type, title, description, category, link, name, message, topic, createdAt, reactions };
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
    if (body.action === "list") {
      const ids = await cmd("LRANGE", "ws:approved", 0, 199);
      const items = await loadItems(ids || []);
      return sendJson(res, 200, { items: items.map(publicView), demo: usingMemory });
    }

    if (body.action === "submit") {
      if (body.website) return sendJson(res, 200, { ok: true }); // perangkap bot (honeypot)
      if (body.noClientData !== true) {
        return sendJson(res, 400, { error: "Bitte bestätige, dass keine Daten von Klient*innen enthalten sind." });
      }
      if (await rateLimited(req, "submit", LIMITS.submitPerHour)) {
        return sendJson(res, 429, { error: "Zu viele Beiträge. Bitte versuche es später noch einmal." });
      }

      const base = { id: randomUUID(), createdAt: new Date().toISOString(), name: clean(body.name, 40) };
      let item;
      if (body.type === "project") {
        const title = clean(body.title, 80);
        const description = cleanMultiline(body.description, 600);
        const category = CATEGORIES.includes(body.category) ? body.category : "Sonstiges";
        const link = validLink(body.link);
        if (!title || !description) return sendJson(res, 400, { error: "Titel und Beschreibung sind Pflichtfelder." });
        if (link === null) return sendJson(res, 400, { error: "Der Link muss mit https:// beginnen." });
        item = { ...base, type: "project", title, description, category, link };
      } else if (body.type === "feedback") {
        const message = cleanMultiline(body.message, 600);
        const topic = FEEDBACK_TOPICS.includes(body.topic) ? body.topic : "Werkstatt allgemein";
        if (!message) return sendJson(res, 400, { error: "Bitte schreibe eine Nachricht." });
        item = { ...base, type: "feedback", message, topic };
      } else {
        return sendJson(res, 400, { error: "Unbekannter Beitragstyp." });
      }

      await pipeline([["SET", `ws:item:${item.id}`, JSON.stringify(item)], ["LPUSH", "ws:pending", item.id]]);
      return sendJson(res, 200, { ok: true });
    }

    if (body.action === "react") {
      const id = clean(body.id, 64);
      if (!EMOJIS.includes(body.emoji) || !id) return sendJson(res, 400, { error: "Ungültige Reaktion." });
      const exists = await cmd("GET", `ws:item:${id}`);
      if (!exists) return sendJson(res, 404, { error: "Beitrag nicht gefunden." });
      if (await rateLimited(req, "react", LIMITS.reactPerHour)) {
        return sendJson(res, 429, { error: "Zu viele Reaktionen. Bitte später erneut versuchen." });
      }
      const count = await cmd("HINCRBY", `ws:react:${id}`, body.emoji, 1);
      return sendJson(res, 200, { ok: true, count: Number(count) });
    }

    return sendJson(res, 400, { error: "Unbekannte Aktion." });
  } catch (err) {
    if (err.notConfigured) return sendJson(res, 503, { error: "Die Werkstatt-Datenbank ist noch nicht eingerichtet. / Database belum diatur." });
    console.error("Werkstatt error:", err.message);
    return sendJson(res, 500, { error: "Serverfehler. Bitte später erneut versuchen." });
  }
}
