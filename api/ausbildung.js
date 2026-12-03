// Ausbildungsraum (Deutsch, publik): POST /api/ausbildung
// Server TIDAK menyimpan isi apa pun. Semua data pengguna ada di localStorage browser.
// Endpoint ini hanya meneruskan teks ke Claude untuk fitur bantuan belajar:
//   { action: "quiz",    topic, notes, count }  -> soal pilihan ganda untuk latihan ujian
//   { action: "cards",   topic, notes, count }  -> Lernkarten (Vorderseite/Rückseite)
//   { action: "bericht", text, kind }           -> Berichtsheft-Eintrag sprachlich überarbeiten + Feedback
//   { action: "begriff", term }                 -> Fachbegriff einfach erklären (DE + Übersetzung ID)
// Batas: per IP (di-hash) 30 permintaan per jam, bila database tersedia.
import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import { pipeline } from "./_store.js";
import { readJsonBody, sendJson } from "./werkstatt.js";

const client = new Anthropic({
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID
    ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID }
    : undefined,
});

const AI_PER_HOUR = 30;

const BASE_RULES = `Du unterstützt Auszubildende in der Heilerziehungspflege (HEP) in Deutschland beim Lernen.
Schreibe in klarem, korrektem Deutsch auf Ausbildungsniveau. Fachlich korrekt und vorsichtig: Wenn etwas je nach Bundesland, Schule oder Einrichtung unterschiedlich geregelt ist, sage das.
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

const BERICHT_KINDS = {
  tagesbericht: "Tagesbericht (Ausbildungsnachweis/Berichtsheft)",
  wochenbericht: "Wochenbericht (Ausbildungsnachweis/Berichtsheft)",
  reflexion: "Reflexion einer Praxissituation",
  beobachtung: "Beobachtungsprotokoll (sachlich, ohne Interpretation im Beobachtungsteil)",
};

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
    const key = `ab:rl:${clientKey(req)}`;
    const [count] = await pipeline([["INCR", key], ["EXPIRE", key, 3600]]);
    return Number(count) > AI_PER_HOUR;
  } catch (err) {
    if (!err.notConfigured) console.error("Ausbildung: Rate-Limit nicht prüfbar:", err.message);
    return false;
  }
}

async function ask({ system, user, schema, maxTokens }) {
  const response = await client.messages.create({
    model: "claude-opus-5-5",
    max_tokens: maxTokens,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") return { error: "Die KI kann diese Anfrage nicht bearbeiten." };
  if (response.stop_reason === "max_tokens") return { error: "Die Antwort war zu lang. Bitte weniger Inhalt wählen." };
  try {
    return { data: JSON.parse(response.content.filter((b) => b.type === "text").map((b) => b.text).join("")) };
  } catch {
    return { error: "Die KI-Antwort war unvollständig. Bitte erneut versuchen." };
  }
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
    return sendJson(res, 400, { error: "Ungültige Anfrage." });
  }
  if (!["quiz", "cards", "bericht", "begriff"].includes(body.action)) {
    return sendJson(res, 400, { error: "Unbekannte Aktion." });
  }
  if (!process.env.ANTHROPIC_API_KEY) return sendJson(res, 500, { error: "Der KI-Dienst ist noch nicht eingerichtet." });
  if (await rateLimited(req)) {
    return sendJson(res, 429, { error: "Stündliches KI-Limit erreicht. Bitte später erneut versuchen." });
  }

  try {
    if (body.action === "quiz" || body.action === "cards") {
      const topic = clean(body.topic, 120);
      const notes = clean(body.notes, 8000);
      if (!topic && notes.length < 20) return sendJson(res, 400, { error: "Bitte ein Thema oder Notizen angeben." });
      const isQuiz = body.action === "quiz";
      const count = countOf(body.count, 3, isQuiz ? 10 : 15, isQuiz ? 5 : 8);
      const system = isQuiz
        ? `${BASE_RULES}
Erstelle genau ${count} Multiple-Choice-Fragen zur Prüfungsvorbereitung. Jede Frage hat genau 4 Antwortoptionen, davon genau eine richtig. "correct" ist der Index (0–3) der richtigen Option; verteile die richtige Antwort zufällig auf die Positionen. Die Falschantworten sollen plausibel sein. "explanation" erklärt in 1–3 Sätzen, warum die Antwort richtig ist. Mische Wissens-, Verständnis- und Praxisfragen (kurze Fallbeispiele mit Kürzeln statt Namen).
Wenn Notizen mitgeschickt werden, stütze dich vor allem darauf.`
        : `${BASE_RULES}
Erstelle genau ${count} Lernkarten. "front" ist eine kurze Frage oder ein Begriff, "back" eine knappe, korrekte Antwort (höchstens 3 Sätze). Wenn Notizen mitgeschickt werden, stütze dich vor allem darauf.`;
      const user = `Thema: ${topic || "(siehe Notizen)"}${notes ? `\n\nMeine Notizen:\n${notes}` : ""}`;
      const { data, error } = await ask({ system, user, schema: isQuiz ? QUIZ_SCHEMA : CARDS_SCHEMA, maxTokens: 6000 });
      if (error) return sendJson(res, 502, { error });
      if (isQuiz) {
        const questions = (data.questions || [])
          .map((q) => ({
            question: str(q.question, 500),
            options: strList(q.options, 4, 300),
            correct: Number(q.correct),
            explanation: str(q.explanation, 800),
          }))
          .filter((q) => q.question && q.options.length === 4 && q.correct >= 0 && q.correct <= 3);
        return sendJson(res, 200, { questions });
      }
      const cards = (data.cards || [])
        .map((c) => ({ front: str(c.front, 300), back: str(c.back, 800) }))
        .filter((c) => c.front && c.back);
      return sendJson(res, 200, { cards });
    }

    if (body.action === "bericht") {
      const text = clean(body.text, 6000);
      if (text.length < 30) return sendJson(res, 400, { error: "Bitte etwas mehr Text eingeben." });
      if (body.noClientData !== true) {
        return sendJson(res, 400, { error: "Bitte bestätige, dass keine Namen oder Daten von Klient:innen enthalten sind." });
      }
      const kind = BERICHT_KINDS[body.kind] || BERICHT_KINDS.tagesbericht;
      const system = `${BASE_RULES}
Die Person schreibt einen Text der Art: ${kind}. Deutsch ist eventuell nicht ihre Erstsprache.
Aufgabe:
1. "improved": Überarbeite den Text sprachlich (Grammatik, Rechtschreibung, Fachsprache, sachlicher Stil). Behalte Inhalt, Reihenfolge und Ich-Perspektive bei. Erfinde KEINE neuen Fakten oder Ereignisse. Wo Informationen für diese Textart fehlen, setze einen Platzhalter in eckigen Klammern, z. B. „[ergänzen: Ziel der Maßnahme]“.
2. "feedback": 3–5 kurze, konkrete Hinweise, was gut ist und was verbessert werden kann (z. B. Trennung von Beobachtung und Interpretation, Fachbegriffe, Bezug zu Teilhabe und Selbstbestimmung).
3. "reflectionQuestions": 2–3 Fragen, die beim Weiterdenken helfen.`;
      const { data, error } = await ask({ system, user: text, schema: BERICHT_SCHEMA, maxTokens: 6000 });
      if (error) return sendJson(res, 502, { error });
      return sendJson(res, 200, {
        improved: str(data.improved, 8000),
        feedback: strList(data.feedback, 6, 500),
        reflectionQuestions: strList(data.reflectionQuestions, 4, 300),
      });
    }

    // begriff
    const term = clean(body.term, 80).replace(/\s+/g, " ");
    if (term.length < 2) return sendJson(res, 400, { error: "Bitte einen Begriff eingeben." });
    const system = `${BASE_RULES}
Erkläre einen Fachbegriff aus der Heilerziehungspflege bzw. Behindertenhilfe.
"term": der Begriff in korrekter Schreibweise (mit Artikel bei Nomen, z. B. „die Teilhabe“).
"definition": verständliche Erklärung in 2–4 Sätzen.
"example": ein kurzes Praxisbeispiel aus dem HEP-Alltag (Kürzel statt Namen).
"indonesian": kurze Übersetzung und Erklärung auf Indonesisch (1–2 Sätze).
"related": 2–4 verwandte Fachbegriffe.
Falls der Begriff nicht existiert oder unklar ist, sage das ehrlich in "definition".`;
    const { data, error } = await ask({ system, user: term, schema: BEGRIFF_SCHEMA, maxTokens: 2000 });
    if (error) return sendJson(res, 502, { error });
    return sendJson(res, 200, {
      term: str(data.term, 100) || term,
      definition: str(data.definition, 1200),
      example: str(data.example, 600),
      indonesian: str(data.indonesian, 600),
      related: strList(data.related, 5, 60),
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return sendJson(res, 429, { error: "Der KI-Dienst ist ausgelastet. Bitte kurz warten." });
    if (err instanceof Anthropic.APIError) {
      console.error("Ausbildung: Claude API error:", err.status, err.message, "request-id:", err.requestID);
      return sendJson(res, 502, { error: "KI-Dienst gerade nicht erreichbar." });
    }
    console.error("Ausbildung error:", err.message);
    return sendJson(res, 500, { error: "Serverfehler." });
  }
}
