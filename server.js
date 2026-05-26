const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
const DB_FILE = path.join(DATA_DIR, "leads.json");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

async function ensureDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify({ leads: [] }, null, 2));
  }
}

async function readDb() {
  await ensureDb();
  const raw = await fs.readFile(DB_FILE, "utf8");
  return JSON.parse(raw);
}

async function writeDb(db) {
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
}

function send(res, status, body, contentType = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function sendJson(res, status, data) {
  send(res, status, JSON.stringify(data), "application/json; charset=utf-8");
}

function isAdmin(req) {
  return req.headers["x-admin-password"] === ADMIN_PASSWORD;
}

function safeText(value) {
  return String(value || "").trim().slice(0, 1000);
}

async function readBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  const contentType = req.headers["content-type"] || "";

  if (contentType.includes("application/json")) {
    return raw ? JSON.parse(raw) : {};
  }

  const params = new URLSearchParams(raw);
  return Object.fromEntries(params.entries());
}

async function createLead(type, payload) {
  const now = new Date().toISOString();
  const lead = {
    id: crypto.randomUUID(),
    type,
    name: safeText(payload.name || payload["full-name"]),
    phone: safeText(payload.phone),
    goal: safeText(payload["fitness-goal"]),
    plan: safeText(payload["preferred-plan"]),
    message: safeText(payload.message),
    createdAt: now
  };

  const db = await readDb();
  db.leads.unshift(lead);
  await writeDb(db);
  return lead;
}

async function handleApi(req, res, pathname) {
  if (req.method === "POST" && pathname === "/api/contact") {
    const payload = await readBody(req);
    const lead = await createLead("contact", payload);
    return sendJson(res, 201, { ok: true, lead });
  }

  if (req.method === "POST" && pathname === "/api/join") {
    const payload = await readBody(req);
    const lead = await createLead("join", payload);
    return sendJson(res, 201, { ok: true, lead });
  }

  if (req.method === "GET" && pathname === "/api/leads") {
    if (!isAdmin(req)) {
      return sendJson(res, 401, { ok: false, error: "Invalid admin password." });
    }

    const db = await readDb();
    return sendJson(res, 200, { ok: true, leads: db.leads });
  }

  if (req.method === "DELETE" && pathname.startsWith("/api/leads/")) {
    if (!isAdmin(req)) {
      return sendJson(res, 401, { ok: false, error: "Invalid admin password." });
    }

    const id = decodeURIComponent(pathname.replace("/api/leads/", ""));
    const db = await readDb();
    const before = db.leads.length;
    db.leads = db.leads.filter((lead) => lead.id !== id);
    await writeDb(db);

    return sendJson(res, 200, { ok: true, deleted: before !== db.leads.length });
  }

  return sendJson(res, 404, { ok: false, error: "API route not found." });
}

async function serveStatic(req, res, pathname) {
  let filePath = pathname === "/" ? path.join(ROOT, "index.html") : path.join(ROOT, pathname);
  const resolved = path.resolve(filePath);

  if (!resolved.startsWith(ROOT)) {
    return send(res, 403, "Forbidden", "text/plain; charset=utf-8");
  }

  try {
    const stat = await fs.stat(resolved);

    if (stat.isDirectory()) {
      filePath = path.join(resolved, "index.html");
    }

    const ext = path.extname(filePath).toLowerCase();
    const content = await fs.readFile(filePath);
    send(res, 200, content, mimeTypes[ext] || "application/octet-stream");
  } catch {
    if (pathname === "/") {
      return send(
        res,
        200,
        "<!doctype html><title>IRON PULSE FITNESS Backend</title><h1>Backend is running</h1><p>Place index.html in this folder to serve the website.</p><p><a href='/admin.html'>Open Admin Dashboard</a></p>",
        "text/html; charset=utf-8"
      );
    }

    send(res, 404, "Not found", "text/plain; charset=utf-8");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname.startsWith("/api/")) {
      return await handleApi(req, res, url.pathname);
    }

    await serveStatic(req, res, decodeURIComponent(url.pathname));
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { ok: false, error: "Server error." });
  }
});

ensureDb().then(() => {
  server.listen(PORT, () => {
    console.log(`IRON PULSE FITNESS backend running at http://localhost:${PORT}`);
    console.log(`Admin dashboard: http://localhost:${PORT}/admin.html`);
    console.log(`Default admin password: ${ADMIN_PASSWORD}`);
  });
});
