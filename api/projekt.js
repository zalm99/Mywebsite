// Projektraum tim (Deutsch): POST /api/projekt
// Dilindungi password tim (FRUEHLINGSFEST_PASSWORD, atau PROJEKT_PASSWORD). Data di Upstash Redis.
//   { password, action: "load" }                          -> semua data proyek
//   { password, action: "save", collection, item }        -> tambah/ubah item
//   { password, action: "remove", collection, id }        -> hapus item
//   { password, action: "settings", settings }            -> simpan pengaturan proyek
//   { password, action: "summarize", text, author }       -> AI merangkum catatan rapat
import Anthropic from "@anthropic-ai/sdk";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { cmd, pipeline, pairsToJsonList } from "./_store.js";
import { readJsonBody, sendJson } from "./werkstatt.js";

const NS = "pj:fs"; // namespace Frühlingsfest
const COLLECTIONS = ["tasks", "budget", "ideas", "notes"];
const MAX_ITEMS = 300;
const MAX_ITEM_BYTES = 6000;

const client = new Anthropic({
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID
    ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID }
    : undefined,
});

function sameSecret(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

// Bersihkan item: hanya string/number/boolean/objek sederhana, panjang dibatasi
function sanitize(value, depth = 0) {
  if (depth > 3) return null;
  if (typeof value === "string") return value.slice(0, 2000);
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => sanitize(v, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value).slice(0, 40)) out[String(k).slice(0, 40)] = sanitize(v, depth + 1);
    return out;
  }
  return null;
}

const SUMMARY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "decisions", "openQuestions", "tasks"],
  properties: {
    summary: { type: "string" },
    decisions: { type: "array", items: { type: "string" } },
    openQuestions: { type: "array", items: { type: "string" } },
    tasks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "who", "due"],
        properties: {
          title: { type: "string" },
          who: { type: "string" },
          due: { type: "string" },
        },
      },
    },
  },
};

function summarySystem(settings) {
  const team = (settings.team || []).filter(Boolean).join(", ") || "unbekannt";
  return `Du bist die Projektassistenz eines Teams von vier Auszubildenden der Heilerziehungspflege (IWK, Fachschule). Das Team plant ein Frühlingsfest gemeinsam mit fünf Klient:innen einer Einrichtung. Teammitglieder: ${team}. Fest-Datum: ${settings.festDate || "noch offen"}.
Fasse Besprechungsnotizen oder einen kopierten WhatsApp-Chat sachlich auf Deutsch zusammen:
- summary: 2–4 Sätze, was besprochen wurde.
- decisions: getroffene Entscheidungen (kurz, je ein Satz).
- openQuestions: offene Fragen, die noch geklärt werden müssen.
- tasks: konkrete Aufgaben. "who" nur mit einem Namen aus dem Team füllen, wenn es eindeutig ist, sonst leerer String. "due" als Datum JJJJ-MM-TT, wenn eindeutig genannt, sonst leerer String.
Erfinde nichts, was nicht im Text steht. Nenne Klient:innen nur mit Kürzel (z. B. "Klient:in A"), niemals mit Namen, Diagnosen oder anderen persönlichen Daten; lasse solche Angaben weg.`;
}

async function loadAll() {
  const results = await pipeline([["GET", `${NS}:settings`], ...COLLECTIONS.map((c) => ["HGETALL", `${NS}:${c}`])]);
  const data = { settings: results[0] ? JSON.parse(results[0]) : {} };
  COLLECTIONS.forEach((c, i) => {
    data[c] = pairsToJsonList(results[i + 1]).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  });
  return data;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const teamPassword = process.env.FRUEHLINGSFEST_PASSWORD || process.env.PROJEKT_PASSWORD;
  if (!teamPassword) {
    return sendJson(res, 500, { error: "Projektraum ist noch nicht eingerichtet (FRUEHLINGSFEST_PASSWORD fehlt)." });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "Ungültige Anfrage." });
  }
  if (!sameSecret(body.password || "", teamPassword)) {
    return sendJson(res, 401, { error: "Falsches Passwort." });
  }

  try {
    if (body.action === "load") return sendJson(res, 200, await loadAll());

    if (body.action === "settings") {
      const settings = sanitize(body.settings || {});
      if (JSON.stringify(settings).length > MAX_ITEM_BYTES) return sendJson(res, 400, { error: "Einstellungen zu groß." });
      await cmd("SET", `${NS}:settings`, JSON.stringify(settings));
      return sendJson(res, 200, { ok: true, settings });
    }

    if (body.action === "save" || body.action === "remove") {
      if (!COLLECTIONS.includes(body.collection)) return sendJson(res, 400, { error: "Unbekannte Liste." });
      const key = `${NS}:${body.collection}`;
      if (body.action === "remove") {
        await cmd("HDEL", key, String(body.id || "").slice(0, 64));
        return sendJson(res, 200, { ok: true });
      }
      const item = sanitize(body.item || {});
      item.id = typeof item.id === "string" && item.id ? item.id.slice(0, 64) : randomUUID();
      item.createdAt = item.createdAt || new Date().toISOString();
      item.updatedAt = new Date().toISOString();
      const json = JSON.stringify(item);
      if (json.length > MAX_ITEM_BYTES) return sendJson(res, 400, { error: "Eintrag zu groß." });
      if (Number(await cmd("HLEN", key)) >= MAX_ITEMS) return sendJson(res, 400, { error: "Liste ist voll." });
      await cmd("HSET", key, item.id, json);
      return sendJson(res, 200, { ok: true, item });
    }

    if (body.action === "summarize") {
      const text = typeof body.text === "string" ? body.text.trim().slice(0, 12000) : "";
      if (text.length < 20) return sendJson(res, 400, { error: "Bitte mehr Text einfügen." });
      const settings = (await loadAll()).settings;
      const response = await client.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 4000,
        output_config: { effort: "low", format: { type: "json_schema", schema: SUMMARY_SCHEMA } },
        system: summarySystem(settings),
        messages: [{ role: "user", content: text }],
      });
      if (response.stop_reason === "refusal") return sendJson(res, 200, { error: "Die KI konnte diesen Text nicht zusammenfassen." });
      const raw = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      let result;
      try {
        result = JSON.parse(raw);
      } catch {
        return sendJson(res, 502, { error: "Die KI-Antwort war unvollständig. Bitte erneut versuchen." });
      }
      // Simpan sebagai protokol. Teks asli TIDAK disimpan (bisa berisi data pribadi dari chat).
      const note = sanitize({
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        author: typeof body.author === "string" ? body.author.slice(0, 40) : "",
        summary: result.summary,
        decisions: result.decisions,
        openQuestions: result.openQuestions,
        tasks: result.tasks,
      });
      await cmd("HSET", `${NS}:notes`, note.id, JSON.stringify(note));
      return sendJson(res, 200, { ok: true, note });
    }

    return sendJson(res, 400, { error: "Unbekannte Aktion." });
  } catch (err) {
    if (err.notConfigured) return sendJson(res, 503, { error: "Die Datenbank ist noch nicht eingerichtet." });
    if (err instanceof Anthropic.APIError) {
      console.error("Projekt: Claude API error:", err.status, err.message, "request-id:", err.requestID);
      return sendJson(res, 502, { error: "KI-Dienst gerade nicht erreichbar." });
    }
    console.error("Projekt error:", err.message);
    return sendJson(res, 500, { error: "Serverfehler." });
  }
}
