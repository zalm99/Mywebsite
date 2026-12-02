// Moderasi Werkstatt (khusus pemilik): POST /api/werkstatt-admin
//   { password, action: "pending" }            -> daftar kiriman yang menunggu
//   { password, action: "approved" }           -> daftar yang sudah tampil
//   { password, action: "approve", id }        -> tampilkan ke publik
//   { password, action: "delete", id }         -> hapus permanen
// Memakai password yang sama dengan Studio (STUDIO_PASSWORD).
import { createHash, timingSafeEqual } from "node:crypto";
import { cmd, pipeline, usingMemory } from "./_store.js";
import { loadItems, readJsonBody, sendJson } from "./werkstatt.js";

function sameSecret(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  if (!process.env.STUDIO_PASSWORD) return sendJson(res, 500, { error: "STUDIO_PASSWORD belum diatur." });

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "JSON tidak valid" });
  }
  if (!sameSecret(body.password || "", process.env.STUDIO_PASSWORD)) {
    return sendJson(res, 401, { error: "Password salah." });
  }

  try {
    if (body.action === "pending" || body.action === "approved") {
      const ids = await cmd("LRANGE", `ws:${body.action}`, 0, 199);
      return sendJson(res, 200, { items: await loadItems(ids || []), demo: usingMemory });
    }

    const id = typeof body.id === "string" ? body.id.slice(0, 64) : "";
    if (!id) return sendJson(res, 400, { error: "ID tidak valid." });

    if (body.action === "approve") {
      const removed = await cmd("LREM", "ws:pending", 0, id);
      if (!Number(removed)) return sendJson(res, 404, { error: "Kiriman tidak ditemukan di antrean." });
      await cmd("LPUSH", "ws:approved", id);
      return sendJson(res, 200, { ok: true });
    }
    if (body.action === "delete") {
      await pipeline([
        ["LREM", "ws:pending", 0, id],
        ["LREM", "ws:approved", 0, id],
        ["DEL", `ws:item:${id}`],
        ["DEL", `ws:react:${id}`],
      ]);
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 400, { error: "Aksi tidak dikenal." });
  } catch (err) {
    if (err.notConfigured) return sendJson(res, 503, { error: "Die Werkstatt-Datenbank ist noch nicht eingerichtet. / Database belum diatur." });
    console.error("Werkstatt admin error:", err.message);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}
