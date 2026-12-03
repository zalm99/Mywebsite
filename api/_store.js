// Penyimpanan data di Redis: Upstash lewat REST API, atau Redis biasa lewat REDIS_URL.
// File diawali "_" sehingga Vercel tidak menjadikannya endpoint.
// Tanpa konfigurasi Redis (misalnya saat development lokal), data disimpan
// sementara di memori dan hilang saat server dimatikan.

// Cari variabel koneksi Upstash, termasuk yang diberi awalan oleh Vercel
// (misalnya STORAGE_KV_REST_API_URL). Token read-only tidak dipakai.
function findEnv(suffixes) {
  for (const suffix of suffixes) if (process.env[suffix]) return process.env[suffix];
  const key = Object.keys(process.env).find(
    (k) => suffixes.some((s) => k.endsWith("_" + s)) && !k.includes("READ_ONLY") && process.env[k]
  );
  return key ? process.env[key] : undefined;
}
const URL_ = findEnv(["UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"]);
const TOKEN = findEnv(["UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN"]);
// Alternatif: koneksi Redis langsung (mis. Redis dari Vercel Marketplace -> REDIS_URL)
const REDIS_URL = URL_ && TOKEN ? undefined : findEnv(["REDIS_URL", "KV_URL"]);

export const usingMemory = !(URL_ && TOKEN) && !REDIS_URL;

// Klien Redis dipakai ulang antar permintaan selama fungsi serverless masih hidup
let redisClientPromise = null;
async function getRedisClient() {
  if (!redisClientPromise) {
    redisClientPromise = (async () => {
      const { createClient } = await import("redis");
      const client = createClient({ url: REDIS_URL, socket: { connectTimeout: 5000 } });
      client.on("error", (err) => console.error("Redis error:", err.message));
      await client.connect();
      return client;
    })().catch((err) => {
      redisClientPromise = null; // coba sambung lagi di permintaan berikutnya
      throw err;
    });
  }
  return redisClientPromise;
}

// ---------- Penyimpanan sementara di memori (hanya untuk lokal) ----------
const mem = new Map();
const memExpiry = new Map();
function memGet(key) {
  const exp = memExpiry.get(key);
  if (exp && exp < Date.now()) { mem.delete(key); memExpiry.delete(key); }
  return mem.get(key);
}
function runMemory([cmd, key, ...args]) {
  switch (cmd.toUpperCase()) {
    case "GET": return memGet(key) ?? null;
    case "SET": {
      // Mendukung opsi NX dan EX detik, seperti Redis
      const opts = args.slice(1).map((x) => String(x).toUpperCase());
      if (opts.includes("NX") && memGet(key) !== undefined) return null;
      mem.set(key, args[0]);
      const ex = opts.indexOf("EX");
      if (ex !== -1) memExpiry.set(key, Date.now() + Number(args[ex + 2]) * 1000);
      else memExpiry.delete(key);
      return "OK";
    }
    case "DEL": return mem.delete(key) ? 1 : 0;
    case "INCR": { const v = Number(memGet(key) || 0) + 1; mem.set(key, String(v)); return v; }
    case "EXPIRE": memExpiry.set(key, Date.now() + Number(args[0]) * 1000); return 1;
    case "LPUSH": { const l = memGet(key) || []; l.unshift(...args.reverse()); mem.set(key, l); return l.length; }
    case "LRANGE": { const l = memGet(key) || []; const end = Number(args[1]); return l.slice(Number(args[0]), end === -1 ? undefined : end + 1); }
    case "LREM": { const l = memGet(key) || []; const n = l.filter((x) => x !== args[1]); mem.set(key, n); return l.length - n.length; }
    case "HINCRBY": { const h = memGet(key) || {}; h[args[0]] = (h[args[0]] || 0) + Number(args[1]); mem.set(key, h); return h[args[0]]; }
    case "HGETALL": { const h = memGet(key) || {}; return Object.entries(h).flat().map(String); }
    case "HSET": { const h = memGet(key) || {}; for (let i = 0; i + 1 < args.length; i += 2) h[args[i]] = args[i + 1]; mem.set(key, h); return 1; }
    case "HSETNX": { const h = memGet(key) || {}; if (args[0] in h) return 0; h[args[0]] = args[1]; mem.set(key, h); return 1; }
    case "HGET": { const h = memGet(key) || {}; return h[args[0]] ?? null; }
    case "HDEL": { const h = memGet(key) || {}; let n = 0; for (const f of args) { if (f in h) { delete h[f]; n++; } } mem.set(key, h); return n; }
    case "HLEN": { const h = memGet(key) || {}; return Object.keys(h).length; }
    case "LLEN": return (memGet(key) || []).length;
    case "MGET": return [key, ...args].map((k) => memGet(k) ?? null);
    default: throw new Error("Perintah memori tidak didukung: " + cmd);
  }
}

// ---------- API ----------
// pipeline([[cmd, ...args], ...]) -> [hasil, ...]
export async function pipeline(commands) {
  if (commands.length === 0) return [];
  if (usingMemory && process.env.VERCEL) {
    // Di Vercel memori tidak bertahan antar permintaan: jangan pura-pura menyimpan
    const err = new Error("Datenbank ist noch nicht eingerichtet.");
    err.notConfigured = true;
    throw err;
  }
  if (usingMemory) return commands.map((c) => runMemory(c.map(String)));
  if (REDIS_URL) {
    const client = await getRedisClient();
    const multi = client.multi();
    commands.forEach((c) => multi.addCommand(c.map(String)));
    return multi.exec();
  }
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands.map((c) => c.map(String))),
  });
  if (!res.ok) throw new Error(`Redis error ${res.status}`);
  const data = await res.json();
  return data.map((r) => {
    if (r.error) throw new Error(`Redis: ${r.error}`);
    return r.result;
  });
}

export async function cmd(...args) {
  const [result] = await pipeline([args]);
  return result;
}

// HGETALL dari REST berupa array [field, value, ...] -> objek
export function pairsToObject(arr) {
  const out = {};
  for (let i = 0; i + 1 < (arr || []).length; i += 2) out[arr[i]] = Number(arr[i + 1]);
  return out;
}

// HGETALL dengan nilai JSON -> array objek
export function pairsToJsonList(arr) {
  const out = [];
  for (let i = 0; i + 1 < (arr || []).length; i += 2) {
    try { out.push(JSON.parse(arr[i + 1])); } catch { /* lewati data rusak */ }
  }
  return out;
}
