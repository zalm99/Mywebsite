// HEP25 Spiele (publik): POST /api/hep25-spiele
// Ruang game sementara di Redis (otomatis terhapus setelah 6 jam), tanpa login.
// Pemain hanya memakai nama panggilan. Waktu soal dihitung dari jam server (startAt),
// sehingga klien tidak perlu terus-menerus bertanya ke server selama soal berjalan.
//
//   { action: "create", type: "quiz"|"bingo", name, ... }     -> { code, pid, host, state }
//        quiz:  source "bank" (cat, count) atau questions[] (dari KI, lihat /api/hep25 action quiz), qTime 10|20|30
//        bingo: cat atau terms[] (daftar sendiri), size 4|5
//   { action: "join", code, name }                -> { pid, state }
//   { action: "state", code, pid }                -> state
//   { action: "start" | "end" | "reset", code, host }   (reset = Bingo ronde baru)
//   { action: "answer", code, pid, i, choice }   -> { ok }
//   { action: "bingo", code, pid, marked: [index] } -> { ok, place }
// Tagesquiz (10 soal yang sama untuk semua orang per hari, zona waktu Berlin):
//   { action: "daily", did }                     -> { date, topic, questions (tanpa kunci), board, me }
//   { action: "dailyAnswer", did, i, choice }    -> { correct, right, explanation } (jawaban pertama yang berlaku; waktu mulai = jawaban soal 1)
//   { action: "dailyFinish", did, name }         -> { me, board }
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { pipeline, cmd } from "./_store.js";
import { readJsonBody, sendJson } from "./werkstatt.js";
import { BEGRIFFE, KATEGORIEN, begriffeFor, bankQuestions, rng, shuffle } from "./_hep25-begriffe.js";

const NS = "hep25:sp";
const ROOM_TTL = 6 * 3600;
const DAILY_TTL = 3 * 86400;
const MAX_PLAYERS = 60;
const REVEAL_SEC = 7;
const LEAD_SEC = 5;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DAILY_COUNT = 10;
const DAILY_TOPICS = [
  "Teilhabe und Inklusion", "Unterstützte Kommunikation", "Prophylaxen in der Pflege", "Das Bundesteilhabegesetz und SGB IX",
  "Die ICF", "Herausforderndes Verhalten und Deeskalation", "Epilepsie im Alltag", "Autismus-Spektrum",
  "Lerntheorien (Konditionierung, Lernen am Modell)", "Beobachten und Dokumentieren", "Gesprächsführung nach Carl Rogers",
  "Hygiene und Infektionsschutz", "Basale Stimulation", "Rechtliche Betreuung und Aufsichtspflicht", "Biografiearbeit",
  "Entwicklungspsychologie", "Ernährung und Schluckstörungen", "Professionelle Haltung, Nähe und Distanz",
  "Pädagogische Planung und SMART-Ziele", "Trisomie 21 und Infantile Zerebralparese", "Medikamente sicher stellen und verabreichen",
  "Erste Hilfe im Alltag der Eingliederungshilfe", "Freizeitgestaltung und Sozialraumorientierung", "Sexualität und Selbstbestimmung",
];

// Pesan error (de, id)
const M = {
  bad: ["Ungültige Anfrage.", "Permintaan tidak valid."],
  unknown: ["Unbekannte Aktion.", "Aksi tidak dikenal."],
  name: ["Bitte einen Spielnamen eingeben.", "Isi nama panggilan dulu."],
  room: ["Raum nicht gefunden. Code prüfen.", "Ruangan tidak ditemukan. Cek kodenya."],
  full: ["Der Raum ist voll.", "Ruangan sudah penuh."],
  host: ["Nur wer den Raum erstellt hat, kann das.", "Hanya pembuat ruangan yang bisa melakukan ini."],
  player: ["Du bist nicht in diesem Raum. Bitte neu beitreten.", "Kamu belum ada di ruangan ini. Silakan gabung lagi."],
  late: ["Zu spät, die Zeit ist abgelaufen.", "Terlambat, waktunya sudah habis."],
  noBingo: ["Noch kein Bingo: Es fehlt eine volle Reihe.", "Belum Bingo: belum ada satu baris penuh."],
  terms: ["Zu wenige Begriffe für diese Kartengröße (mind. {n}).", "Istilah terlalu sedikit untuk ukuran kartu ini (min. {n})."],
  questions: ["Keine gültigen Fragen.", "Tidak ada soal yang valid."],
  limit: ["Zu viele Versuche. Bitte später erneut.", "Terlalu banyak percobaan. Coba lagi nanti."],
  db: ["Die Datenbank ist noch nicht eingerichtet.", "Database belum diatur."],
  server: ["Serverfehler.", "Terjadi kesalahan server."],
  started: ["Das Spiel läuft schon.", "Permainan sudah berjalan."],
};
const msg = (ui, key, n) => M[key][ui === "id" ? 1 : 0].replace("{n}", n ?? "");
class GameError extends Error {
  constructor(status, key, n) { super(key); this.status = status; this.key = key; this.n = n; }
}

// ---------- Hilfen ----------
const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const cleanName = (v) => str(v, 20);
const cleanCode = (v) => (typeof v === "string" ? v.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "");
const cleanId = (v) => (typeof v === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(v) ? v : "");
function sameSecret(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}
function clientKey(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return createHash("sha256").update(ip + (process.env.STUDIO_PASSWORD || "salt")).digest("hex").slice(0, 24);
}
async function limited(req, name, max) {
  const key = `${NS}:rl:${name}:${clientKey(req)}`;
  const [count] = await pipeline([["INCR", key], ["EXPIRE", key, 3600]]);
  return Number(count) > max;
}
// HGETALL: REST memberi array [field, value, ...], klien redis bisa memberi objek
function hash(raw) {
  if (!raw) return {};
  if (!Array.isArray(raw)) return { ...raw };
  const out = {};
  for (let i = 0; i + 1 < raw.length; i += 2) out[raw[i]] = raw[i + 1];
  return out;
}
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

// Tanggal hari ini di Jerman (YYYY-MM-DD)
function berlinDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// ---------- Raum ----------
const keys = (code) => ({
  room: `${NS}:${code}`,
  pl: `${NS}:${code}:pl`,
  sc: `${NS}:${code}:sc`,
  ans: `${NS}:${code}:ans`,
  cnt: `${NS}:${code}:cnt`,
  won: `${NS}:${code}:won`,
  win: `${NS}:${code}:win`,
});
const touch = (code) => Object.values(keys(code)).map((k) => ["EXPIRE", k, ROOM_TTL]);

async function loadRoom(code) {
  if (code.length !== 4) throw new GameError(404, "room");
  const raw = await cmd("GET", keys(code).room);
  const room = raw ? parse(raw) : null;
  if (!room) throw new GameError(404, "room");
  return room;
}
async function saveRoom(room) {
  await pipeline([["SET", keys(room.code).room, JSON.stringify(room), "EX", ROOM_TTL], ...touch(room.code)]);
}

// Bingo: kartu ditentukan dari kode, pemain dan ronde, jadi server bisa memeriksanya lagi tanpa menyimpannya
function bingoCard(room, pid) {
  const n = room.size * room.size;
  const free = room.size === 5;
  const picked = shuffle(room.terms.map((_, i) => i), rng(`${room.code}:${pid}:${room.round}`)).slice(0, free ? n - 1 : n);
  if (free) picked.splice(Math.floor(n / 2), 0, -1);
  return picked; // -1 = Joker (Mitte)
}
function bingoLines(size) {
  const lines = [];
  for (let r = 0; r < size; r++) lines.push([...Array(size)].map((_, c) => r * size + c));
  for (let c = 0; c < size; c++) lines.push([...Array(size)].map((_, r) => r * size + c));
  lines.push([...Array(size)].map((_, i) => i * size + i));
  lines.push([...Array(size)].map((_, i) => i * size + (size - 1 - i)));
  return lines;
}

function quizTiming(room) {
  const slot = (room.qTime + REVEAL_SEC) * 1000;
  return {
    qStart: (i) => room.startAt + i * slot,
    qEnd: (i) => room.startAt + i * slot + room.qTime * 1000,
    end: room.startAt + room.questions.length * slot,
  };
}
function quizStatus(room, now) {
  if (room.ended) return "done";
  if (!room.startAt) return "lobby";
  if (now < room.startAt) return "countdown";
  return now >= quizTiming(room).end ? "done" : "playing";
}

async function roomState(room, pid) {
  const k = keys(room.code);
  const [plRaw, scRaw, extra] = await pipeline([
    ["HGETALL", k.pl],
    ["HGETALL", k.sc],
    room.type === "quiz" ? ["HGETALL", k.cnt] : ["LRANGE", k.win, 0, 199],
  ]);
  const pl = hash(plRaw);
  const sc = hash(scRaw);
  const now = Date.now();
  const players = Object.entries(pl)
    .map(([id, v]) => ({ id, name: parse(v)?.name || "?", score: Number(sc[id] || 0) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map(({ id, name, score }) => ({ name, score, me: id === pid }));
  const base = {
    code: room.code,
    type: room.type,
    hostName: room.hostName,
    serverNow: now,
    players,
    joined: Boolean(pid && pl[pid]),
  };

  if (room.type === "bingo") {
    const winners = (extra || [])
      .map(parse)
      .filter((w) => w && w.round === room.round)
      .reverse();
    const state = {
      ...base,
      status: room.ended ? "done" : "playing",
      round: room.round,
      size: room.size,
      winners: winners.map((w, n) => ({ name: w.name, place: n + 1, terms: w.terms, me: w.pid === pid })),
    };
    if (pid && pl[pid]) {
      state.card = bingoCard(room, pid).map((i) => (i === -1 ? null : room.terms[i]));
      if (room.defs) state.defs = room.defs;
    }
    return state;
  }

  const status = quizStatus(room, now);
  const state = { ...base, status, qTime: room.qTime, reveal: REVEAL_SEC, startAt: room.startAt || null, count: room.questions.length, title: room.title };
  if (status !== "lobby") {
    const timing = quizTiming(room);
    const cnt = hash(extra);
    state.questions = room.questions.map((q) => ({ question: q.question, options: q.options }));
    state.revealed = room.questions
      .map((q, i) => (status === "done" || now >= timing.qEnd(i) ? { i, correct: q.correct, explanation: q.explanation, counts: [0, 1, 2, 3].map((c) => Number(cnt[`${i}:${c}`] || 0)) } : null))
      .filter(Boolean);
  }
  return state;
}

function newCode() {
  const bytes = randomBytes(4);
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

function validQuestions(list) {
  return (Array.isArray(list) ? list : [])
    .map((q) => ({
      question: str(q?.question, 500),
      options: Array.isArray(q?.options) ? q.options.map((o) => str(o, 300)).filter(Boolean).slice(0, 4) : [],
      correct: Number(q?.correct),
      explanation: str(q?.explanation, 800),
    }))
    .filter((q) => q.question && q.options.length === 4 && Number.isInteger(q.correct) && q.correct >= 0 && q.correct <= 3)
    .slice(0, 15);
}

async function createRoom(body, req) {
  const name = cleanName(body.name);
  if (!name) throw new GameError(400, "name");
  if (await limited(req, "create", 40)) throw new GameError(429, "limit");
  const room = { type: body.type === "bingo" ? "bingo" : "quiz", hostName: name, host: randomUUID(), createdAt: Date.now() };

  if (room.type === "bingo") {
    room.size = Number(body.size) === 5 ? 5 : 4;
    const need = room.size === 5 ? 24 : 16;
    let terms = [];
    if (Array.isArray(body.terms) && body.terms.length) {
      terms = [...new Set(body.terms.map((x) => str(x, 40)).filter(Boolean))].slice(0, 80);
      room.title = str(body.title, 60) || "Eigene Begriffe";
    } else {
      const list = begriffeFor(body.cat);
      terms = list.map((b) => b.t);
      room.defs = Object.fromEntries(list.map((b) => [b.t, b.d]));
      room.title = KATEGORIEN[body.cat] || "Alle Themen";
    }
    if (terms.length < need) throw new GameError(400, "terms", need);
    room.terms = terms;
    room.round = 1;
  } else {
    room.qTime = [10, 20, 30].includes(Number(body.qTime)) ? Number(body.qTime) : 20;
    if (Array.isArray(body.questions)) {
      room.questions = validQuestions(body.questions);
      room.title = str(body.title, 80) || "KI-Quiz";
    } else {
      const count = [5, 10, 15].includes(Number(body.count)) ? Number(body.count) : 10;
      room.questions = bankQuestions(rng(randomUUID()), count, body.cat);
      room.title = KATEGORIEN[body.cat] || "Alle Themen";
    }
    if (!room.questions.length) throw new GameError(400, "questions");
    room.startAt = null;
  }

  // Kode unik
  for (let n = 0; n < 6; n++) {
    const code = newCode();
    const ok = await cmd("SET", keys(code).room, JSON.stringify({ ...room, code }), "NX", "EX", ROOM_TTL);
    if (ok) {
      room.code = code;
      break;
    }
  }
  if (!room.code) throw new Error("Kein freier Raumcode");
  const pid = randomUUID();
  const k = keys(room.code);
  await pipeline([["HSET", k.pl, pid, JSON.stringify({ name, at: Date.now() })], ["HSET", k.sc, pid, "0"], ...touch(room.code)]);
  return { code: room.code, pid, host: room.host, state: await roomState(room, pid) };
}

async function joinRoom(body) {
  const code = cleanCode(body.code);
  const room = await loadRoom(code);
  let name = cleanName(body.name);
  if (!name) throw new GameError(400, "name");
  const k = keys(code);
  const pl = hash(await cmd("HGETALL", k.pl));
  // Kembali ke ruangan dengan pid lama
  const old = cleanId(body.pid);
  if (old && pl[old]) return { pid: old, state: await roomState(room, old) };
  if (Object.keys(pl).length >= MAX_PLAYERS) throw new GameError(409, "full");
  const taken = new Set(Object.values(pl).map((v) => parse(v)?.name?.toLowerCase()));
  for (let n = 2; taken.has(name.toLowerCase()) && n < 99; n++) name = `${cleanName(body.name).slice(0, 17)} ${n}`;
  const pid = randomUUID();
  await pipeline([["HSET", k.pl, pid, JSON.stringify({ name, at: Date.now() })], ["HSETNX", k.sc, pid, "0"], ...touch(code)]);
  return { pid, state: await roomState(room, pid) };
}

async function hostAction(body) {
  const room = await loadRoom(cleanCode(body.code));
  if (!sameSecret(body.host || "", room.host)) throw new GameError(403, "host");
  if (body.action === "end") room.ended = true;
  if (body.action === "start") {
    if (room.type !== "quiz") throw new GameError(400, "bad");
    if (room.startAt) throw new GameError(409, "started");
    room.startAt = Date.now() + LEAD_SEC * 1000;
  }
  if (body.action === "reset") {
    if (room.type !== "bingo") throw new GameError(400, "bad");
    room.round += 1;
    room.ended = false;
  }
  await saveRoom(room);
  return roomState(room, cleanId(body.pid));
}

async function answer(body) {
  const room = await loadRoom(cleanCode(body.code));
  const pid = cleanId(body.pid);
  const i = Number(body.i);
  const choice = Number(body.choice);
  if (room.type !== "quiz" || !Number.isInteger(i) || !room.questions[i] || ![0, 1, 2, 3].includes(choice)) throw new GameError(400, "bad");
  const k = keys(room.code);
  if (!pid || !(await cmd("HGET", k.pl, pid))) throw new GameError(403, "player");
  const now = Date.now();
  const timing = quizTiming(room);
  if (room.ended || !room.startAt || now < timing.qStart(i) - 1000 || now > timing.qEnd(i) + 1500) throw new GameError(409, "late");
  const first = await cmd("HSETNX", k.ans, `${pid}:${i}`, String(choice));
  if (!Number(first)) return { ok: true, again: true };
  const elapsed = Math.min(1, Math.max(0, (now - timing.qStart(i)) / (room.qTime * 1000)));
  const points = choice === room.questions[i].correct ? Math.round(1000 - 500 * elapsed) : 0;
  await pipeline([["HINCRBY", k.sc, pid, points], ["HINCRBY", k.cnt, `${i}:${choice}`, 1], ...touch(room.code)]);
  return { ok: true };
}

async function claimBingo(body) {
  const room = await loadRoom(cleanCode(body.code));
  const pid = cleanId(body.pid);
  if (room.type !== "bingo" || room.ended) throw new GameError(400, "bad");
  const k = keys(room.code);
  const me = parse(await cmd("HGET", k.pl, pid || "-"));
  if (!me) throw new GameError(403, "player");
  const card = bingoCard(room, pid);
  const marked = new Set((Array.isArray(body.marked) ? body.marked : []).map(Number).filter((n) => Number.isInteger(n)));
  card.forEach((v, idx) => { if (v === -1) marked.add(idx); });
  const line = bingoLines(room.size).find((l) => l.every((idx) => marked.has(idx)));
  if (!line) throw new GameError(400, "noBingo");
  const first = await cmd("HSETNX", k.won, `${room.round}:${pid}`, "1");
  if (Number(first)) {
    const terms = line.map((idx) => card[idx]).filter((v) => v !== -1).map((v) => room.terms[v]);
    await pipeline([
      ["LPUSH", k.win, JSON.stringify({ pid, name: me.name, round: room.round, terms, at: Date.now() })],
      ["HINCRBY", k.sc, pid, 1],
      ...touch(room.code),
    ]);
  }
  return roomState(room, pid);
}

// ---------- Tagesquiz ----------
const dailyKeys = (date) => ({
  q: `hep25:daily:${date}:q`,
  t: `hep25:daily:${date}:t`,
  a: `hep25:daily:${date}:a`,
  b: `hep25:daily:${date}:b`,
});

async function generateDaily(date) {
  const dayIndex = Math.floor(Date.parse(date + "T12:00:00Z") / 86400000);
  const topic = DAILY_TOPICS[dayIndex % DAILY_TOPICS.length];
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const { askQuiz } = await import("./hep25.js");
      const questions = validQuestions(await askQuiz({ topic, count: DAILY_COUNT, daily: true })).slice(0, DAILY_COUNT);
      if (questions.length >= 5) return { topic, questions, source: "ki" };
    } catch (err) {
      console.error("HEP25 Tagesquiz: KI nicht verfügbar:", err.message);
    }
  }
  return { topic: "Fachbegriffe gemischt", questions: bankQuestions(rng(`daily:${date}`), DAILY_COUNT), source: "bank" };
}

// Soal hari ini: dibuat sekali (KI, cadangan dari bank istilah) lalu disimpan untuk semua orang
const dailyPending = new Map();
async function dailyQuestions(date) {
  const k = dailyKeys(date);
  const cached = parse(await cmd("GET", k.q));
  if (cached) return cached;
  if (!dailyPending.has(date)) {
    dailyPending.set(date, (async () => {
      const set = await generateDaily(date);
      await cmd("SET", k.q, JSON.stringify(set), "NX", "EX", DAILY_TTL);
      return parse(await cmd("GET", k.q)) || set;
    })().finally(() => dailyPending.delete(date)));
  }
  return dailyPending.get(date);
}

async function dailyBoard(date, did) {
  const k = dailyKeys(date);
  const entries = Object.entries(hash(await cmd("HGETALL", k.b)))
    .map(([id, v]) => ({ id, ...(parse(v) || {}) }))
    .filter((e) => e.name)
    .sort((a, b) => b.score - a.score || a.ms - b.ms);
  const rows = entries.map((e, n) => ({ rank: n + 1, name: e.name, score: e.score, correct: e.correct, ms: e.ms, me: e.id === did }));
  return { board: rows.slice(0, 20), total: rows.length, me: rows.find((r) => r.me) || null };
}

async function daily(body) {
  const date = berlinDate();
  const did = cleanId(body.did);
  const set = await dailyQuestions(date);
  const k = dailyKeys(date);
  const [answersRaw] = await pipeline([["HGETALL", k.a]]);
  const answers = hash(answersRaw);
  const board = await dailyBoard(date, did);
  const mine = {};
  set.questions.forEach((q, i) => {
    const v = answers[`${did}:${i}`];
    if (v !== undefined && did) mine[i] = { choice: Number(v), right: q.correct, explanation: q.explanation };
  });
  return {
    date,
    topic: set.topic,
    questions: set.questions.map((q) => ({ question: q.question, options: q.options })),
    answered: mine,
    ...board,
  };
}

async function dailyAnswer(body, req) {
  const date = berlinDate();
  const did = cleanId(body.did);
  if (!did) throw new GameError(400, "bad");
  const set = await dailyQuestions(date);
  const i = Number(body.i);
  const choice = Number(body.choice);
  const q = set.questions[i];
  if (!q || ![0, 1, 2, 3].includes(choice)) throw new GameError(400, "bad");
  const k = dailyKeys(date);
  const [first] = await pipeline([["HSETNX", k.a, `${did}:${i}`, String(choice)], ["EXPIRE", k.a, DAILY_TTL]]);
  let used = choice;
  if (!Number(first)) used = Number(await cmd("HGET", k.a, `${did}:${i}`));
  else if (i === 0) {
    if (await limited(req, "daily", 120)) throw new GameError(429, "limit");
    await pipeline([["HSETNX", k.t, did, String(Date.now())], ["EXPIRE", k.t, DAILY_TTL]]);
  }
  return { choice: used, correct: used === q.correct, right: q.correct, explanation: q.explanation };
}

async function dailyFinish(body) {
  const date = berlinDate();
  const did = cleanId(body.did);
  const name = cleanName(body.name);
  if (!did) throw new GameError(400, "bad");
  if (!name) throw new GameError(400, "name");
  const set = await dailyQuestions(date);
  const k = dailyKeys(date);
  const [answersRaw, startRaw] = await pipeline([["HGETALL", k.a], ["HGET", k.t, did]]);
  const answers = hash(answersRaw);
  let correct = 0;
  let answered = 0;
  set.questions.forEach((q, i) => {
    const v = answers[`${did}:${i}`];
    if (v !== undefined) { answered++; if (Number(v) === q.correct) correct++; }
  });
  if (answered < set.questions.length) throw new GameError(400, "bad");
  const ms = Math.max(1000, Date.now() - Number(startRaw || Date.now()));
  const bonus = correct ? Math.max(0, 100 - Math.floor(ms / 3000)) : 0;
  const entry = { name, score: correct * 100 + bonus, correct, ms, at: Date.now() };
  await pipeline([["HSETNX", k.b, did, JSON.stringify(entry)], ["EXPIRE", k.b, DAILY_TTL]]);
  return { count: set.questions.length, ...(await dailyBoard(date, did)) };
}

// Daftar istilah untuk antarmuka (pilihan topik Bingo/Quiz)
function catalog() {
  const counts = {};
  BEGRIFFE.forEach((b) => { counts[b.cat] = (counts[b.cat] || 0) + 1; });
  return { categories: Object.entries(KATEGORIEN).map(([id, label]) => ({ id, label, count: counts[id] || 0 })), total: BEGRIFFE.length };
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
    return sendJson(res, 400, { error: msg("de", "bad") });
  }
  const ui = body.ui === "id" ? "id" : "de";
  try {
    switch (body.action) {
      case "catalog": return sendJson(res, 200, catalog());
      case "create": return sendJson(res, 200, await createRoom(body, req));
      case "join": return sendJson(res, 200, await joinRoom(body));
      case "state": {
        const room = await loadRoom(cleanCode(body.code));
        return sendJson(res, 200, await roomState(room, cleanId(body.pid)));
      }
      case "start":
      case "end":
      case "reset": return sendJson(res, 200, await hostAction(body));
      case "answer": return sendJson(res, 200, await answer(body));
      case "bingo": return sendJson(res, 200, await claimBingo(body));
      case "daily": return sendJson(res, 200, await daily(body));
      case "dailyAnswer": return sendJson(res, 200, await dailyAnswer(body, req));
      case "dailyFinish": return sendJson(res, 200, await dailyFinish(body));
      default: return sendJson(res, 400, { error: msg(ui, "unknown") });
    }
  } catch (err) {
    if (err instanceof GameError) return sendJson(res, err.status, { error: msg(ui, err.key, err.n), code: err.key });
    if (err.notConfigured) return sendJson(res, 503, { error: msg(ui, "db") });
    console.error("HEP25 Spiele error:", err.message);
    return sendJson(res, 500, { error: msg(ui, "server") });
  }
}
