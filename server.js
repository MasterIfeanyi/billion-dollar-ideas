const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "projects.json");
const sessions = new Set();
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => { body += chunk; });
    request.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); }
      catch { reject(new Error("Invalid JSON")); }
    });
    request.on("error", reject);
  });
}

function getSession(request) {
  const cookie = request.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)tracker_session=([a-f0-9]+)/);
  return match && sessions.has(match[1]) ? match[1] : null;
}

function readProjects() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeProjects(projects) {
  fs.writeFileSync(DATA_FILE, `${JSON.stringify(projects, null, 2)}\n`, "utf8");
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (url.pathname === "/api/projects" && request.method === "GET") {
    return sendJson(response, 200, readProjects());
  }

  if (url.pathname === "/api/login" && request.method === "POST") {
    if (!ADMIN_PASSWORD) return sendJson(response, 503, { error: "Set ADMIN_PASSWORD before starting the server." });
    try {
      const body = await readBody(request);
      const supplied = Buffer.from(String(body.password || ""));
      const expected = Buffer.from(ADMIN_PASSWORD);
      if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
        return sendJson(response, 401, { error: "That password did not match." });
      }
      const token = crypto.randomBytes(32).toString("hex");
      sessions.add(token);
      response.setHeader("Set-Cookie", `tracker_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`);
      return sendJson(response, 200, { ok: true });
    } catch {
      return sendJson(response, 400, { error: "Please send valid JSON." });
    }
  }

  if (url.pathname === "/api/logout" && request.method === "POST") {
    const token = getSession(request);
    if (token) sessions.delete(token);
    response.setHeader("Set-Cookie", "tracker_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
    return sendJson(response, 200, { ok: true });
  }

  if (url.pathname === "/api/session" && request.method === "GET") {
    return sendJson(response, 200, { authenticated: Boolean(getSession(request)) });
  }

  if (url.pathname === "/api/projects" && request.method === "PUT") {
    if (!getSession(request)) return sendJson(response, 401, { error: "Please sign in first." });
    try {
      const projects = await readBody(request);
      if (!Array.isArray(projects) || projects.some((project) =>
        typeof project.title !== "string" || typeof project.url !== "string" || typeof project.tag !== "string")) {
        return sendJson(response, 400, { error: "Each project needs a title, URL, and tag." });
      }
      writeProjects(projects);
      return sendJson(response, 200, { ok: true });
    } catch {
      return sendJson(response, 400, { error: "Please send a valid project list." });
    }
  }

  if (url.pathname === "/admin.html") {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return response.end("Not found");
  }
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname === "/admin" ? "/admin.html" : url.pathname;
  const filePath = path.resolve(ROOT, `.${decodeURIComponent(requestedPath)}`);
  if (!filePath.startsWith(`${ROOT}${path.sep}`)) {
    response.writeHead(403);
    return response.end("Forbidden");
  }
  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return response.end("Not found");
    }
    response.writeHead(200, { "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream" });
    response.end(contents);
  });
});

server.listen(PORT, () => {
  console.log(`Projects Tracker is running at http://localhost:${PORT}`);
  if (!ADMIN_PASSWORD) console.log("Set ADMIN_PASSWORD to enable the admin page login.");
});
