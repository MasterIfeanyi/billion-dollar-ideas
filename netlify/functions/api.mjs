import { timingSafeEqual, createHmac } from "node:crypto";
import { getStore } from "@netlify/blobs";

const store = getStore("projects-tracker");
const PROJECTS_KEY = "projects";
const COOKIE_NAME = "tracker_session";
const SESSION_LIFETIME_SECONDS = 60 * 60 * 12;

// Seed values preserve the projects already in projects.json until the first save to Blobs.
const INITIAL_PROJECTS = [
  { title: "THOR", url: "https://ifeanyi-thor.netlify.app", tag: "hardcore" },
  { title: "GIST", url: "https://ifeanyi-gist.netlify.app", tag: "hardcore" }
];

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function sessionSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

function sign(value) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function isAuthenticated(request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookie = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!cookie || !sessionSecret()) return false;

  const token = cookie.slice(COOKIE_NAME.length + 1);
  const [expiresAt, signature] = token.split(".");
  if (!expiresAt || !signature || Number(expiresAt) < Date.now()) return false;

  const expected = Buffer.from(sign(expiresAt));
  const supplied = Buffer.from(signature);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

function sessionCookie() {
  const expiresAt = String(Date.now() + SESSION_LIFETIME_SECONDS * 1000);
  const secure = process.env.NETLIFY ? "; Secure" : "";
  return `${COOKIE_NAME}=${expiresAt}.${sign(expiresAt)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_LIFETIME_SECONDS}${secure}`;
}

function clearSessionCookie() {
  const secure = process.env.NETLIFY ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

async function readProjects() {
  return await store.get(PROJECTS_KEY, { type: "json" }) ?? INITIAL_PROJECTS;
}

function validateProjects(projects) {
  return Array.isArray(projects) && projects.every((project) => {
    if (!project || typeof project.title !== "string" || typeof project.tag !== "string" || typeof project.url !== "string") return false;
    try {
      const url = new URL(project.url);
      return ["http:", "https:"].includes(url.protocol) && project.title.trim() && project.tag.trim();
    } catch {
      return false;
    }
  });
}

export default async function handler(request) {
  const url = new URL(request.url);
  const path = url.pathname;

  try {
    if (path === "/api/projects" && request.method === "GET") {
      return json(await readProjects());
    }

    if (path === "/api/login" && request.method === "POST") {
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword || !sessionSecret()) {
        return json({ error: "Set ADMIN_PASSWORD and SESSION_SECRET in Netlify environment variables." }, 503);
      }

      let body;
      try { body = await request.json(); }
      catch { return json({ error: "Please send valid JSON." }, 400); }

      const expected = Buffer.from(adminPassword);
      const supplied = Buffer.from(String(body.password || ""));
      if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
        return json({ error: "That password did not match." }, 401);
      }

      return json({ ok: true }, 200, { "Set-Cookie": sessionCookie() });
    }

    if (path === "/api/logout" && request.method === "POST") {
      return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
    }

    if (path === "/api/session" && request.method === "GET") {
      return json({ authenticated: isAuthenticated(request) });
    }

    if (path === "/api/projects" && request.method === "PUT") {
      if (!isAuthenticated(request)) return json({ error: "Please sign in first." }, 401);

      let projects;
      try { projects = await request.json(); }
      catch { return json({ error: "Please send valid JSON." }, 400); }
      if (!validateProjects(projects)) {
        return json({ error: "Each project needs a title, an HTTP or HTTPS URL, and a tag." }, 400);
      }

      await store.setJSON(PROJECTS_KEY, projects);
      return json({ ok: true });
    }

    return json({ error: "Not found." }, 404);
  } catch (error) {
    console.error("Projects Tracker API error:", error);
    return json({ error: "The project service could not complete that request." }, 500);
  }
}

export const config = {
  path: "/api/*"
};
