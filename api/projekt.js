// Projektraum tim (Deutsch): POST /api/projekt
// Dilindungi password tim (FRUEHLINGSFEST_PASSWORD, atau PROJEKT_PASSWORD). Data di Upstash Redis.
//   { password, action: "load" }                          -> semua data proyek
//   { password, action: "save", collection, item }        -> tambah/ubah item
//   { password, action: "remove", collection, id }        -> hapus item
//   { password, action: "settings", settings }            -> simpan pengaturan proyek
//   { password, action: "summarize", text, author }       -> AI merangkum catatan rapat
//   { password, action: "presentation", minutes }         -> AI membuat presentasi dari data proyek
//   { password, action: "savePresentation", presentation } -> simpan hasil edit presentasi
import Anthropic from "@anthropic-ai/sdk";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { cmd, pipeline, pairsToJsonList } from "./_store.js";
import { readJsonBody, sendJson } from "./werkstatt.js";

const NS = "pj:fs"; // namespace Frühlingsfest
const DEFAULT_TEAM = ["Charlie", "Silvia", "Yusril", "Aya"];
const teamOf = (s) => ((s.team || []).some(Boolean) ? s.team.filter(Boolean) : DEFAULT_TEAM);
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
  if (depth > 6) return null; // presentasi: objek > slides > slide > bullets > teks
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

const PRESENTATION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "subtitle", "slides"],
  properties: {
    title: { type: "string" },
    subtitle: { type: "string" },
    slides: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "emoji", "bullets", "speaker", "notes"],
        properties: {
          title: { type: "string" },
          emoji: { type: "string" },
          bullets: { type: "array", items: { type: "string" } },
          speaker: { type: "string" },
          notes: { type: "string" },
        },
      },
    },
  },
};

const PHASE_LABELS = {
  idee: "Projektidee", planung: "Projektplanung", durchfuehrung: "Projektdurchführung",
  abschluss: "Projektabschluss", auswertung: "Projektauswertung",
};

// Ringkas semua data proyek menjadi teks untuk AI (tanpa id/teknis)
function projectDigest(d) {
  const s = d.settings || {};
  const phaseDone = Object.entries(s.phases || {}).filter(([, v]) => v).map(([k]) => k);
  const phases = Object.entries(PHASE_LABELS).map(([key, label]) => {
    const n = phaseDone.filter((k) => k.startsWith(key + "-")).length;
    return `${label}: ${n} Teilschritte abgehakt`;
  });
  const lines = [
    `Teammitglieder: ${teamOf(s).join(", ")}`,
    `Fest-Datum: ${s.festDate || "[offen]"} · Ort: ${s.place || "[offen]"} · Budget: ${s.budget ?? "[offen]"} €`,
    `Projektziel: ${s.goal || "[noch nicht formuliert]"}`,
    `Projektphasen: ${phases.join("; ")}`,
    "",
    "AUFGABEN:",
    ...d.tasks.map((t) => `- [${t.status || "open"}] ${t.title}${t.who ? " (" + t.who + ")" : ""}${t.due ? " bis " + t.due : ""}${t.phase ? " · " + t.phase : ""}${t.withClients ? " · gemeinsam mit Klient:innen" : ""}`),
    "",
    "MATERIAL & KOSTEN:",
    ...d.budget.map((b) => `- ${b.qty} × ${b.name}: ${(b.qty * b.price).toFixed(2)} €${b.bought ? " (gekauft)" : ""}${b.who ? " · " + b.who : ""}`),
    `Summe geplant: ${d.budget.reduce((a, b) => a + b.qty * b.price, 0).toFixed(2)} €`,
    "",
    "IDEEN & WÜNSCHE (Stimmen):",
    ...d.ideas.map((i) => `- ${i.text} · von ${i.from || "?"} · ${(i.votes || []).length} Stimmen`),
    "",
    "PROTOKOLLE:",
    ...d.notes.map((n) => `- ${String(n.createdAt).slice(0, 10)}: ${n.summary}${(n.decisions || []).length ? " | Beschlüsse: " + n.decisions.join("; ") : ""}${(n.openQuestions || []).length ? " | Offene Fragen: " + n.openQuestions.join("; ") : ""}`),
  ];
  return lines.join("\n").slice(0, 20000);
}

function presentationSystem(minutes) {
  return `Du erstellst eine Präsentation für ein Team von vier Auszubildenden der Heilerziehungspflege (IWK Berufskolleg). Sie stellen ihre Projektarbeit „Frühlingsfest mit fünf Klient:innen“ im Kurs vor. Dauer: höchstens ${minutes} Minuten.
Orientiere dich an den Projektphasen des Informationsblatts: Projektidee (Bedarf, Ideen, Ziele) → Projektplanung (Ziele konkretisieren, Aufgaben verteilen, Zeitplan, Material und Kosten) → Durchführung (Maßnahmen, Koordination, Probleme lösen) → Abschluss → Auswertung (Wurden die Ziele erreicht? Was lief gut? Was sollte beim nächsten Mal verändert werden?). Zeige ausdrücklich, wie Selbstbestimmung, Partizipation, Inklusion und Empowerment der Klient:innen umgesetzt wurden.
Regeln:
- ${Math.round(minutes * 0.75)} bis ${minutes} Folien, erste Folie = Titel, letzte Folie = Fazit/Dank.
- Pro Folie höchstens 5 kurze Stichpunkte (je höchstens 12 Wörter), dazu ein passendes Emoji.
- "speaker": verteile die Folien gleichmäßig auf die Teammitglieder (Name genau wie angegeben).
- "notes": 2–4 Sätze Sprechertext in einfacher, natürlicher Sprache, die die Person vortragen kann.
- Verwende NUR Fakten aus den Projektdaten. Wo Informationen fehlen (z. B. Ergebnisse der Auswertung), schreibe einen Platzhalter in eckigen Klammern, z. B. „[ergänzen: Wie haben die Klient:innen reagiert?]“. Erfinde keine Ergebnisse.
- Klient:innen nur als „Klient:in A–E“, niemals mit Namen, Diagnosen oder Fotos.
- Sprache: Deutsch.`;
}

function summarySystem(settings) {
  const team = teamOf(settings).join(", ");
  return `Du bist die Projektassistenz eines Teams von vier Auszubildenden der Heilerziehungspflege (IWK, Fachschule). Das Team plant ein Frühlingsfest gemeinsam mit fünf Klient:innen einer Einrichtung. Teammitglieder: ${team}. Fest-Datum: ${settings.festDate || "noch offen"}.
Fasse Besprechungsnotizen oder einen kopierten WhatsApp-Chat sachlich auf Deutsch zusammen:
- summary: 2–4 Sätze, was besprochen wurde.
- decisions: getroffene Entscheidungen (kurz, je ein Satz).
- openQuestions: offene Fragen, die noch geklärt werden müssen.
- tasks: konkrete Aufgaben. "who" nur mit einem Namen aus dem Team füllen, wenn es eindeutig ist, sonst leerer String. "due" als Datum JJJJ-MM-TT, wenn eindeutig genannt, sonst leerer String.
Erfinde nichts, was nicht im Text steht. Nenne Klient:innen nur mit Kürzel (z. B. "Klient:in A"), niemals mit Namen, Diagnosen oder anderen persönlichen Daten; lasse solche Angaben weg.`;
}

async function loadAll() {
  const results = await pipeline([
    ["GET", `${NS}:settings`],
    ["GET", `${NS}:presentation`],
    ...COLLECTIONS.map((c) => ["HGETALL", `${NS}:${c}`]),
  ]);
  const data = {
    settings: results[0] ? JSON.parse(results[0]) : {},
    presentation: results[1] ? JSON.parse(results[1]) : null,
  };
  COLLECTIONS.forEach((c, i) => {
    data[c] = pairsToJsonList(results[i + 2]).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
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

    if (body.action === "presentation") {
      const minutes = [10, 15, 20].includes(Number(body.minutes)) ? Number(body.minutes) : 15;
      const d = await loadAll();
      const response = await client.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 12000,
        output_config: { effort: "medium", format: { type: "json_schema", schema: PRESENTATION_SCHEMA } },
        system: presentationSystem(minutes),
        messages: [{ role: "user", content: "Projektdaten:\n" + projectDigest(d) }],
      });
      if (response.stop_reason === "refusal") return sendJson(res, 200, { error: "Die KI konnte keine Präsentation erstellen." });
      if (response.stop_reason === "max_tokens") return sendJson(res, 502, { error: "Präsentation zu lang. Bitte erneut versuchen." });
      let pres;
      try {
        pres = JSON.parse(response.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
      } catch {
        return sendJson(res, 502, { error: "Die KI-Antwort war unvollständig. Bitte erneut versuchen." });
      }
      pres = sanitize({ ...pres, minutes, createdAt: new Date().toISOString() });
      await cmd("SET", `${NS}:presentation`, JSON.stringify(pres));
      return sendJson(res, 200, { ok: true, presentation: pres });
    }

    if (body.action === "savePresentation") {
      const pres = sanitize(body.presentation || {});
      const json = JSON.stringify(pres);
      if (json.length > 60000) return sendJson(res, 400, { error: "Präsentation zu groß." });
      await cmd("SET", `${NS}:presentation`, json);
      return sendJson(res, 200, { ok: true });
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
