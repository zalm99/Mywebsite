// HEP25 (publik, DE/ID): POST /api/hep25
// Server TIDAK menyimpan isi apa pun. Semua data pengguna ada di localStorage browser.
// Endpoint ini hanya meneruskan teks ke Claude untuk fitur bantuan belajar:
//   { action: "quiz",    topic, notes, count }  -> soal pilihan ganda untuk latihan ujian
//   { action: "cards",   topic, notes, count }  -> Lernkarten (Vorderseite/Rückseite)
//   { action: "bericht", text, kind }           -> Berichtsheft-Eintrag sprachlich überarbeiten + Feedback
//   { action: "begriff", term }                 -> Fachbegriff einfach erklären (DE + Übersetzung ID)
//   { action: "podcast", topic, notes, minutes, lang, style, hosts } -> Skript Lern-Podcast (2 Stimmen)
// quiz/cards/podcast menerima juga "materialId": materi yang sudah disetujui (teks, PDF atau foto) dipakai sebagai sumber.
// "ui": "de" | "id" -> bahasa penjelasan/masukan AI dan pesan error. Konten belajar tetap Jerman.
// Batas: per IP (di-hash) 30 permintaan per jam, bila database tersedia.
import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import { pipeline } from "./_store.js";
import { readJsonBody, sendJson } from "./werkstatt.js";
import { loadApprovedMaterial } from "./hep25-materials.js";

const client = new Anthropic({
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID
    ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID }
    : undefined,
});

const AI_PER_HOUR = 30;

const BASE_RULES = `Du unterstützt Auszubildende in der Heilerziehungspflege (HEP) in Deutschland beim Lernen.
Schreibe in klarem, korrektem Deutsch auf Ausbildungsniveau, sofern unten keine andere Sprache verlangt ist. Fachlich korrekt und vorsichtig: Wenn etwas je nach Bundesland, Schule oder Einrichtung unterschiedlich geregelt ist, sage das.
Verwende eine wertschätzende, personenzentrierte Sprache (z. B. „Menschen mit Behinderung“, „Klient:innen“).
Datenschutz: Nenne niemals echte Namen von Klient:innen. Falls der Text Namen von Personen enthält, ersetze sie durch Kürzel wie „Klient:in A“ oder „Kollegin B“.
Schreibe reinen Text ohne Markdown (keine **Sternchen**, keine # Überschriften).`;

const QUIZ_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "options", "correct", "explanation"],
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correct: { type: "integer" },
          explanation: { type: "string" },
        },
      },
    },
  },
};

const CARDS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["cards"],
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["front", "back"],
        properties: { front: { type: "string" }, back: { type: "string" } },
      },
    },
  },
};

const BERICHT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["improved", "feedback", "reflectionQuestions"],
  properties: {
    improved: { type: "string" },
    feedback: { type: "array", items: { type: "string" } },
    reflectionQuestions: { type: "array", items: { type: "string" } },
  },
};

const BEGRIFF_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["term", "definition", "example", "indonesian", "related"],
  properties: {
    term: { type: "string" },
    definition: { type: "string" },
    example: { type: "string" },
    indonesian: { type: "string" },
    related: { type: "array", items: { type: "string" } },
  },
};

const PODCAST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "lines"],
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    lines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["speaker", "lang", "text"],
        properties: {
          speaker: { type: "integer" },
          lang: { type: "string", enum: ["de", "id"] },
          text: { type: "string" },
        },
      },
    },
  },
};

const POD_STYLES = {
  locker: "locker und freundlich erklärt, mit Alltagsvergleichen",
  pruefung: "zur Prüfungsvorbereitung: Definitionen, typische Prüfungsfragen, Merksätze, am Ende eine kurze Wiederholung",
  praxis: "anhand eines erfundenen, anonymen Fallbeispiels aus dem HEP-Alltag (Kürzel statt Namen), mit Theoriebezug",
};
const POD_LANGS = {
  de: "Die ganze Folge ist auf Deutsch. \"lang\" ist immer \"de\".",
  id: "Die ganze Folge ist auf Indonesisch (Bahasa Indonesia, natürlich und locker). Deutsche Fachbegriffe bleiben auf Deutsch und werden kurz auf Indonesisch erklärt. \"lang\" ist immer \"id\".",
  mix: "Zweisprachig für Lernende mit Indonesisch als Erstsprache: Stimme 1 spricht Deutsch (lang \"de\"), Stimme 2 fasst wichtige Punkte kurz auf Indonesisch zusammen oder erklärt schwierige Wörter (lang \"id\"). Etwa zwei Drittel des Textes auf Deutsch.",
};

const BERICHT_KINDS = {
  tagesbericht: "Tagesbericht (Ausbildungsnachweis/Berichtsheft)",
  wochenbericht: "Wochenbericht (Ausbildungsnachweis/Berichtsheft)",
  reflexion: "Reflexion einer Praxissituation",
  beobachtung: "Beobachtungsprotokoll (sachlich, ohne Interpretation im Beobachtungsteil)",
};

// Pesan error dalam bahasa antarmuka
const M = {
  unknown: ["Unbekannte Aktion.", "Aksi tidak dikenal."],
  noKey: ["Der KI-Dienst ist noch nicht eingerichtet.", "Layanan AI belum diatur."],
  limit: ["Stündliches KI-Limit erreicht. Bitte später erneut versuchen.", "Batas AI per jam tercapai. Coba lagi nanti."],
  topic: ["Bitte ein Thema oder Notizen angeben.", "Isi tema atau catatan dulu."],
  more: ["Bitte etwas mehr Text eingeben.", "Tulis teks yang sedikit lebih panjang."],
  consent: ["Bitte bestätige, dass keine Namen oder Daten von Klient:innen enthalten sind.", "Centang dulu bahwa tidak ada nama atau data klien."],
  term: ["Bitte einen Begriff eingeben.", "Masukkan sebuah istilah."],
  refusal: ["Die KI kann diese Anfrage nicht bearbeiten.", "AI tidak bisa memproses permintaan ini."],
  tooLong: ["Die Antwort war zu lang. Bitte weniger Inhalt wählen.", "Jawaban terlalu panjang. Pilih isi yang lebih sedikit."],
  broken: ["Die KI-Antwort war unvollständig. Bitte erneut versuchen.", "Jawaban AI tidak lengkap. Silakan coba lagi."],
  busy: ["Der KI-Dienst ist ausgelastet. Bitte kurz warten.", "Layanan AI sedang sibuk. Tunggu sebentar."],
  down: ["KI-Dienst gerade nicht erreichbar.", "Layanan AI sedang tidak bisa dihubungi."],
  server: ["Serverfehler.", "Terjadi kesalahan server."],
  bad: ["Ungültige Anfrage.", "Permintaan tidak valid."],
  material: ["Material nicht gefunden.", "Materi tidak ditemukan."],
};
const msg = (ui, key) => M[key][ui === "id" ? 1 : 0];
const explainLang = (ui) =>
  ui === "id"
    ? "Schreibe Erklärungen, Hinweise und Reflexionsfragen auf Indonesisch (Bahasa Indonesia), deutsche Fachbegriffe dabei auf Deutsch lassen."
    : "Schreibe alles auf Deutsch.";

function clean(value, max) {
  return typeof value === "string" ? value.replace(/\r/g, "").trim().slice(0, max) : "";
}
function countOf(value, min, max, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function clientKey(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return createHash("sha256").update(ip + (process.env.STUDIO_PASSWORD || "salt")).digest("hex").slice(0, 24);
}

// Tanpa database (lokal), batas tidak diterapkan supaya fitur tetap bisa dites.
async function rateLimited(req) {
  try {
    const key = `hep25:rl:${clientKey(req)}`;
    const [count] = await pipeline([["INCR", key], ["EXPIRE", key, 3600]]);
    return Number(count) > AI_PER_HOUR;
  } catch (err) {
    if (!err.notConfigured) console.error("HEP25: Rate-Limit nicht prüfbar:", err.message);
    return false;
  }
}

// Susun isi pesan: teks pengguna + (opsional) materi dari arsip HEP25
async function withMaterial(user, materialId) {
  const id = typeof materialId === "string" ? materialId.slice(0, 64) : "";
  if (!id) return { content: user };
  const item = await loadApprovedMaterial(id);
  if (!item) return { error: "material" };
  const blocks = [];
  const f = item.file;
  if (f) {
    const isData = f.url.startsWith("data:");
    const source = isData
      ? { type: "base64", media_type: f.type, data: f.url.replace(/^data:[^,]*,/, "") }
      : { type: "url", url: f.url };
    blocks.push({ type: f.type === "application/pdf" ? "document" : "image", source });
  }
  const parts = [`Lernmaterial aus dem HEP25-Archiv: „${item.title}“ (Thema: ${item.topic}).`];
  if (item.description) parts.push(`Beschreibung: ${item.description}`);
  if (item.text) parts.push(`Text des Materials:\n${item.text}`);
  if (f) parts.push("Die angehängte Datei gehört zu diesem Material.");
  parts.push("Stütze dich vor allem auf dieses Material.", "", user);
  blocks.push({ type: "text", text: parts.join("\n") });
  return { content: blocks, title: item.title };
}

async function ask({ system, user, schema, maxTokens, ui, effort = "low" }) {
  const response = await client.messages.create({
    model: "claude-opus-5-5",
    max_tokens: maxTokens,
    output_config: { effort, format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") return { error: msg(ui, "refusal") };
  if (response.stop_reason === "max_tokens") return { error: msg(ui, "tooLong") };
  try {
    return { data: JSON.parse(response.content.filter((b) => b.type === "text").map((b) => b.text).join("")) };
  } catch {
    return { error: msg(ui, "broken") };
  }
}

function quizSystem(count, ui, extra = "") {
  return `${BASE_RULES}
Erstelle genau ${count} Multiple-Choice-Fragen zur Prüfungsvorbereitung. Jede Frage hat genau 4 Antwortoptionen, davon genau eine richtig. "correct" ist der Index (0–3) der richtigen Option; verteile die richtige Antwort zufällig auf die Positionen. Die Falschantworten sollen plausibel sein. Fragen und Antwortoptionen auf Deutsch (Prüfungssprache). "explanation" erklärt in 1–3 Sätzen, warum die Antwort richtig ist. Sprache von "explanation": ${ui === "id" ? "Indonesisch (Bahasa Indonesia), Fachbegriffe auf Deutsch" : "Deutsch"}. Mische Wissens-, Verständnis- und Praxisfragen (kurze Fallbeispiele mit Kürzeln statt Namen).
Wenn Notizen mitgeschickt werden, stütze dich vor allem darauf.${extra ? "\n" + extra : ""}`;
}
function cleanQuestions(data) {
  return (data.questions || [])
    .map((q) => ({
      question: str(q.question, 500),
      options: strList(q.options, 4, 300),
      correct: Number(q.correct),
      explanation: str(q.explanation, 800),
    }))
    .filter((q) => q.question && q.options.length === 4 && q.correct >= 0 && q.correct <= 3);
}

// Untuk Tagesquiz di /api/hep25-spiele: soal hari ini tentang satu tema (tanpa batas per IP, hanya sekali sehari)
export async function askQuiz({ topic, count }) {
  const system = quizSystem(count, "de", "Die Fragen sind für ein tägliches Klassen-Quiz auf dem Handy: abwechslungsreich, eindeutig, mittlerer Schwierigkeitsgrad. Fragen höchstens 30 Wörter, Antwortoptionen höchstens 12 Wörter.");
  const { data, error } = await ask({ system, user: `Thema: ${topic}`, schema: QUIZ_SCHEMA, maxTokens: 6000, ui: "de" });
  if (error) throw new Error(error);
  return cleanQuestions(data);
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strList = (v, n, max) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: msg("de", "bad") });
  }
  const ui = body.ui === "id" ? "id" : "de";
  if (!["quiz", "cards", "bericht", "begriff", "podcast"].includes(body.action)) {
    return sendJson(res, 400, { error: msg(ui, "unknown") });
  }
  if (!process.env.ANTHROPIC_API_KEY) return sendJson(res, 500, { error: msg(ui, "noKey") });
  if (await rateLimited(req)) return sendJson(res, 429, { error: msg(ui, "limit") });

  try {
    if (body.action === "quiz" || body.action === "cards") {
      const topic = clean(body.topic, 120);
      const notes = clean(body.notes, 8000);
      if (!topic && notes.length < 20 && !body.materialId) return sendJson(res, 400, { error: msg(ui, "topic") });
      const isQuiz = body.action === "quiz";
      const count = countOf(body.count, 3, isQuiz ? 10 : 15, isQuiz ? 5 : 8);
      const system = isQuiz
        ? quizSystem(count, ui)
        : `${BASE_RULES}
Erstelle genau ${count} Lernkarten auf Deutsch (Prüfungssprache). "front" ist eine kurze Frage oder ein Begriff, "back" eine knappe, korrekte Antwort (höchstens 3 Sätze). Wenn Notizen mitgeschickt werden, stütze dich vor allem darauf.`;
      const mat = await withMaterial(`Thema: ${topic || "(siehe Material/Notizen)"}${notes ? `\n\nMeine Notizen:\n${notes}` : ""}`, body.materialId);
      if (mat.error) return sendJson(res, 404, { error: msg(ui, "material") });
      const { data, error } = await ask({ system, user: mat.content, schema: isQuiz ? QUIZ_SCHEMA : CARDS_SCHEMA, maxTokens: 6000, ui });
      if (error) return sendJson(res, 502, { error });
      if (isQuiz) return sendJson(res, 200, { questions: cleanQuestions(data) });
      const cards = (data.cards || [])
        .map((c) => ({ front: str(c.front, 300), back: str(c.back, 800) }))
        .filter((c) => c.front && c.back);
      return sendJson(res, 200, { cards });
    }

    if (body.action === "bericht") {
      const text = clean(body.text, 6000);
      if (text.length < 30) return sendJson(res, 400, { error: msg(ui, "more") });
      if (body.noClientData !== true) {
        return sendJson(res, 400, { error: msg(ui, "consent") });
      }
      const kind = BERICHT_KINDS[body.kind] || BERICHT_KINDS.tagesbericht;
      const system = `${BASE_RULES}
Die Person schreibt einen Text der Art: ${kind}. Deutsch ist eventuell nicht ihre Erstsprache.
Aufgabe:
1. "improved": Überarbeite den Text sprachlich (Grammatik, Rechtschreibung, Fachsprache, sachlicher Stil). Behalte Inhalt, Reihenfolge und Ich-Perspektive bei. Erfinde KEINE neuen Fakten oder Ereignisse. Wo Informationen für diese Textart fehlen, setze einen Platzhalter in eckigen Klammern, z. B. „[ergänzen: Ziel der Maßnahme]“.
2. "feedback": 3–5 kurze, konkrete Hinweise, was gut ist und was verbessert werden kann (z. B. Trennung von Beobachtung und Interpretation, Fachbegriffe, Bezug zu Teilhabe und Selbstbestimmung).
3. "reflectionQuestions": 2–3 Fragen, die beim Weiterdenken helfen.
Sprache: "improved" immer auf Deutsch. "feedback" und "reflectionQuestions": ${explainLang(ui)}`;
      const { data, error } = await ask({ system, user: text, schema: BERICHT_SCHEMA, maxTokens: 6000, ui });
      if (error) return sendJson(res, 502, { error });
      return sendJson(res, 200, {
        improved: str(data.improved, 8000),
        feedback: strList(data.feedback, 6, 500),
        reflectionQuestions: strList(data.reflectionQuestions, 4, 300),
      });
    }

    if (body.action === "podcast") {
      const topic = clean(body.topic, 120);
      const notes = clean(body.notes, 8000);
      if (!topic && notes.length < 20 && !body.materialId) return sendJson(res, 400, { error: msg(ui, "topic") });
      const minutes = [5, 10, 15].includes(Number(body.minutes)) ? Number(body.minutes) : 10;
      const lang = POD_LANGS[body.lang] ? body.lang : "de";
      const style = POD_STYLES[body.style] || POD_STYLES.locker;
      const hosts = (Array.isArray(body.hosts) ? body.hosts : [])
        .map((h) => clean(h, 20).replace(/[^\p{L}\p{N} .'-]/gu, ""))
        .concat(["Mia", "Jonas"])
        .filter(Boolean)
        .slice(0, 2);
      const words = minutes * 135;
      const system = `${BASE_RULES}
Du schreibst das Skript für eine Folge des Lern-Podcasts „HEP25“ für Auszubildende in der Heilerziehungspflege.
Zwei Stimmen: speaker 0 heißt „${hosts[0]}“, speaker 1 heißt „${hosts[1]}“. Beide sind Auszubildende bzw. Lernbegleiter (keine echten Personen). Sie sprechen sich gelegentlich mit Namen an.
Stil: ${style}.
Sprache: ${POD_LANGS[lang]}
Länge: etwa ${words} Wörter insgesamt (ca. ${minutes} Minuten Sprechzeit). Kurze, gut vorlesbare Redebeiträge (1–4 Sätze pro Zeile), lebendiger Dialog mit Rückfragen.
Aufbau: kurze Begrüßung mit Thema → Erklärung in Schritten mit Beispielen aus dem HEP-Alltag → typische Missverständnisse → 3 Merksätze zum Schluss → Verabschiedung.
Die Zeilen werden von einer Sprachausgabe vorgelesen: keine Regieanweisungen, keine Geräusche in Klammern, keine Emojis, keine Aufzählungszeichen, Abkürzungen beim ersten Mal ausschreiben.
Wenn Notizen mitgeschickt werden, stütze dich vor allem darauf und erfinde keine Fakten. Bei rechtlichen Details vorsichtig formulieren.
"title": kurzer Folgentitel. "summary": 1–2 Sätze, worum es geht (${ui === "id" ? "auf Indonesisch" : "auf Deutsch"}).`;
      const mat = await withMaterial(`Thema: ${topic || "(siehe Material/Notizen)"}${notes ? `\n\nNotizen:\n${notes}` : ""}`, body.materialId);
      if (mat.error) return sendJson(res, 404, { error: msg(ui, "material") });
      const { data, error } = await ask({ system, user: mat.content, schema: PODCAST_SCHEMA, maxTokens: 12000, ui, effort: "medium" });
      if (error) return sendJson(res, 502, { error });
      const lines = (data.lines || [])
        .map((l) => ({ speaker: Number(l.speaker) === 1 ? 1 : 0, lang: l.lang === "id" ? "id" : "de", text: str(l.text, 1200) }))
        .filter((l) => l.text)
        .slice(0, 400);
      if (!lines.length) return sendJson(res, 502, { error: msg(ui, "broken") });
      return sendJson(res, 200, { title: str(data.title, 120), summary: str(data.summary, 400), lines });
    }

    // begriff
    const term = clean(body.term, 80).replace(/\s+/g, " ");
    if (term.length < 2) return sendJson(res, 400, { error: msg(ui, "term") });
    const system = `${BASE_RULES}
Erkläre einen Fachbegriff aus der Heilerziehungspflege bzw. Behindertenhilfe.
"term": der Begriff in korrekter Schreibweise (mit Artikel bei Nomen, z. B. „die Teilhabe“).
"definition": verständliche Erklärung in 2–4 Sätzen.
"example": ein kurzes Praxisbeispiel aus dem HEP-Alltag (Kürzel statt Namen).
"indonesian": kurze Übersetzung und Erklärung auf Indonesisch (1–2 Sätze).
"related": 2–4 verwandte Fachbegriffe.
Falls der Begriff nicht existiert oder unklar ist, sage das ehrlich in "definition".`;
    const { data, error } = await ask({ system, user: term, schema: BEGRIFF_SCHEMA, maxTokens: 2000, ui });
    if (error) return sendJson(res, 502, { error });
    return sendJson(res, 200, {
      term: str(data.term, 100) || term,
      definition: str(data.definition, 1200),
      example: str(data.example, 600),
      indonesian: str(data.indonesian, 600),
      related: strList(data.related, 5, 60),
    });
  } catch (err) {
    if (err.notConfigured) return sendJson(res, 503, { error: msg(ui, "material") });
    if (err instanceof Anthropic.RateLimitError) return sendJson(res, 429, { error: msg(ui, "busy") });
    if (err instanceof Anthropic.APIError) {
      console.error("HEP25: Claude API error:", err.status, err.message, "request-id:", err.requestID);
      return sendJson(res, 502, { error: msg(ui, "down") });
    }
    console.error("HEP25 error:", err.message);
    return sendJson(res, 500, { error: msg(ui, "server") });
  }
}
