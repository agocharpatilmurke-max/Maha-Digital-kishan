// Local server for browser tests: the real app code with in-memory storage.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createApp } from "../netlify/lib/app.mjs";
import { memoryStore } from "./memory-store.mjs";

const env = { MDK_FILE_KEY: "local-test-key-0123456789-0123456789", MDK_ADMIN_EMAIL: "admin@example.com", MDK_ADMIN_PASSWORD: "admin-password-1", MDK_UPI_ID: "test@upi" };
const qr = async (text) => { try { return await (await import("qrcode")).default.toString(text, { type: "svg", margin: 0 }); } catch { return '<svg viewBox="0 0 10 10"><path d="M0 0h4v4H0zM6 0h4v4H6zM0 6h4v4H0zM5 5h3v3H5z"/></svg>'; } };
const app = createApp({ store: memoryStore(), env, qr });
const types = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", jpg: "image/jpeg", png: "image/png", webmanifest: "application/manifest+json" };
const root = new URL("../web/", import.meta.url);

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:8888");
  if (url.pathname.startsWith("/api/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await app(new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer()));
  }
  try {
    const path = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    const body = await readFile(new URL(path, root));
    res.writeHead(200, { "Content-Type": types[path.split(".").pop()] ?? "application/octet-stream" }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(8888);
