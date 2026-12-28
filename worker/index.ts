// Cloudflare Worker backend: D1 SQLite for structured CMS data + KV for image blobs.
// Automatically creates tables and seeds initial data on first request.

import * as seed from "../src/data";

/* ---------- Minimal Workers runtime types (no external @cloudflare/workers-types needed) ---------- */

interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}
interface KVNamespace {
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
  getWithMetadata<M = unknown>(key: string, type: "arrayBuffer"): Promise<{ value: ArrayBuffer | null; metadata: M | null }>;
  put(key: string, value: ArrayBuffer | ArrayBufferView | string, options?: { metadata?: unknown }): Promise<void>;
  delete(key: string): Promise<void>;
}
interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}
export interface Env {
  DB: D1Database;
  IMAGES: KVNamespace;
  ASSETS: Fetcher;
}

/* ---------- Domain types ---------- */

type Permission = "persons" | "images" | "admins" | "publish" | "backup" | "settings";
const ALL_PERMS: Permission[] = ["persons", "images", "admins", "publish", "backup", "settings"];
type Role = "owner" | "editor" | "viewer";
type PhotoSlot = "hero" | "avatar" | "g1" | "g2" | "g3" | "g4";
const PHOTO_SLOTS: PhotoSlot[] = ["hero", "avatar", "g1", "g2", "g3", "g4"];
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE_NAME = "bio_sess";
const SEED_ID = "shahamat";

interface AdminRow {
  id: string;
  username: string;
  pass_hash: string;
  role: Role;
  perms: string;
  persons: string;
  created_at: number;
  created_by: string | null;
}
interface AdminPublic {
  id: string;
  username: string;
  role: Role;
  perms: Permission[];
  persons: "all" | string[];
  createdAt: number;
  createdBy?: string;
}
interface PersonRecord {
  id: string;
  slug: string;
  honorific: string;
  name: string;
  fullName: string;
  role: string;
  country: string;
  tagline: string;
  bio: string[];
  epigraph: { lines: string[]; note: string } | null;
  stats: { value: number; label: string; note: string }[];
  miniStats: { k: string; v: string }[];
  praise: { text: string; who: string; title: string; where: string }[];
  facts: { icon: string; title: string; text: string }[];
  timeline: { date: string; title: string; text: string }[];
  achievements: { no: string; title: string; text: string; status: "انجام شده" | "در جریان" | "تعهد" }[];
  quotes: { text: string; source: string }[];
  gallery: { title: string; caption: string; imageId?: string }[];
  sources: { label: string; url: string }[];
  extraSections: { title: string; body: string; imageId?: string }[];
  photos: Partial<Record<PhotoSlot, string>>;
  photoFiles?: Partial<Record<PhotoSlot, string>>;
  texts?: Record<string, string>;
  hidden?: string[];
  theme: "gold" | "jade" | "rose" | "sky";
  published: boolean;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}
interface Settings {
  siteName: string;
  featuredId: string | null;
  footerNote: string;
  showAdminLink: boolean;
  ctaUrl: string;
  ctaLabel: string;
}

const DEFAULT_SETTINGS: Settings = {
  siteName: "دانشنامه شخصیت‌ها",
  featuredId: SEED_ID,
  footerNote: "",
  showAdminLink: true,
  ctaUrl: "https://tveta.gov.af",
  ctaLabel: "وب‌سایت رسمی TVETA",
};

/* ---------- Crypto helpers (Web Crypto API) ---------- */

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}
function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}
function uid(): string {
  return randomHex(6);
}
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return toHex(digest);
}
async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const iterations = 100000;
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${iterations}$${toHex(salt)}$${toHex(bits)}`;
}
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 1000) return false;
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return constantTimeEqual(new Uint8Array(bits), expected);
}

/* ---------- General helpers ---------- */

function slugify(s: string): string {
  const base = s
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "person-" + uid().slice(0, 6);
}

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function errorJson(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function getCookie(req: Request, name: string): string | null {
  const header = req.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

function sessionCookie(token: string, reqUrl: URL, clear = false): string {
  const parts = [
    `${COOKIE_NAME}=${clear ? "" : encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${clear ? 0 : Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (reqUrl.protocol === "https:") parts.push("Secure");
  return parts.join("; ");
}

function toAdminPublic(row: AdminRow): AdminPublic {
  let perms: Permission[] = [];
  let persons: "all" | string[] = "all";
  try {
    perms = JSON.parse(row.perms);
  } catch {
    perms = [];
  }
  try {
    persons = JSON.parse(row.persons);
  } catch {
    persons = "all";
  }
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    perms: row.role === "owner" ? [...ALL_PERMS] : row.role === "viewer" ? [] : perms,
    persons: row.role === "owner" ? "all" : persons,
    createdAt: row.created_at,
    createdBy: row.created_by ?? undefined,
  };
}

function can(admin: AdminPublic | null, perm: Permission): boolean {
  return !!admin && (admin.role === "owner" || admin.perms.includes(perm));
}

function canEditPerson(admin: AdminPublic | null, personId: string): boolean {
  if (!admin) return false;
  if (admin.role === "owner") return true;
  if (!admin.perms.includes("persons")) return false;
  return admin.persons === "all" || admin.persons.includes(personId);
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64DataUrlToBytes(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  if (!ALLOWED_MIMES.has(mime)) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { mime, bytes };
}

function buildSeedPerson(): PersonRecord {
  const now = Date.now();
  return {
    id: SEED_ID,
    slug: "ghulam-haidar-shahamat",
    honorific: seed.person.honorific,
    name: seed.person.name,
    fullName: seed.person.fullName,
    role: seed.person.role,
    country: seed.person.country,
    tagline: seed.person.tagline,
    bio: [
      `${seed.person.fullName} رئیس عمومی اداره تعلیمات تخنیکی و مسلکی افغانستان است؛ نهادی که در کنار وزارت‌های معارف و تحصیلات عالی، مسئولیت تربیه نیروی کار ماهر کشور را بر عهده دارد. او از آغاز مسئولیتش، هر سال در برنامه «حساب‌دهی دولت به ملت» رو در روی خبرنگاران نشسته و کارنامه اداره را با عدد و رقم گزارش داده است.`,
      "نگاه او به آموزش، نگاهی اقتصادی است: فقر را با مهارت می‌توان شکست. به همین دلیل بر نصاب هفتاد درصد عملی، هماهنگی رشته‌ها با نیاز بازار کار، و شراکت با بخش خصوصی پافشاری می‌کند. در دوره او برای نخستین بار استراتژی پنج‌ساله اداره نوشته شد، صدها هزار جلد کتاب درسی با بودجه داخلی چاپ گردید و معاش معلمان به صد درصد رسید.",
      "او همان‌قدر که از دستاوردها می‌گوید، از کمبودها نیز پرده برنمی‌دارد: کمبود بودجه، نبود استادان مسلکی در برخی ولایات و نیاز معادن، خط ریل و توریزم به هزاران نیروی ماهر؛ صراحتی که او را در میان مقام‌های آموزشی متمایز کرده است.",
    ],
    epigraph: seed.epigraph,
    stats: seed.stats,
    miniStats: seed.miniStats,
    praise: seed.praise,
    facts: seed.facts,
    timeline: seed.timeline,
    achievements: seed.achievements,
    quotes: seed.quotes,
    gallery: seed.gallery.map((g) => ({ title: g.title, caption: g.caption })),
    sources: seed.sources,
    extraSections: seed.extraSections,
    photos: {},
    photoFiles: {},
    theme: "gold",
    published: true,
    tags: ["افغانستان", "آموزش", "TVETA"],
    createdAt: now,
    updatedAt: now,
  };
}

/* ---------- Schema init & seed ---------- */

let initialized = false;

async function ensureInit(env: Env): Promise<void> {
  if (initialized) return;
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS persons (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        data TEXT NOT NULL,
        published INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS admins (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL COLLATE NOCASE,
        pass_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        perms TEXT NOT NULL,
        persons TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        created_by TEXT
      )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS images (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        mime TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        t INTEGER NOT NULL,
        who TEXT NOT NULL,
        what TEXT NOT NULL
      )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS rate_limits (
        ip TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      )`,
    ),
  ]);

  const pCount = await env.DB.prepare("SELECT COUNT(*) as c FROM persons").first<{ c: number }>();
  if (!pCount || pCount.c === 0) {
    const p = buildSeedPerson();
    await env.DB.prepare(
      "INSERT OR IGNORE INTO persons (id, slug, data, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(p.id, p.slug, JSON.stringify(p), 1, p.createdAt, p.updatedAt)
      .run();
  }

  const aCount = await env.DB.prepare("SELECT COUNT(*) as c FROM admins").first<{ c: number }>();
  if (!aCount || aCount.c === 0) {
    const hash = await hashPassword("1234");
    await env.DB.prepare(
      "INSERT OR IGNORE INTO admins (id, username, pass_hash, role, perms, persons, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(uid(), "Tariq", hash, "owner", JSON.stringify(ALL_PERMS), JSON.stringify("all"), Date.now(), null)
      .run();
  }

  const sRow = await env.DB.prepare("SELECT value FROM settings WHERE key = 'main'").first<{ value: string }>();
  if (!sRow) {
    await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('main', ?)")
      .bind(JSON.stringify(DEFAULT_SETTINGS))
      .run();
  }

  initialized = true;
}

/* ---------- DB access helpers ---------- */

async function addLog(env: Env, who: string, what: string): Promise<void> {
  await env.DB.prepare("INSERT INTO logs (t, who, what) VALUES (?, ?, ?)").bind(Date.now(), who, what).run();
  // Keep log table bounded
  await env.DB.prepare("DELETE FROM logs WHERE id NOT IN (SELECT id FROM logs ORDER BY id DESC LIMIT 120)").run();
}

async function getSettings(env: Env): Promise<Settings> {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'main'").first<{ value: string }>();
  if (!row) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function getAllPersons(env: Env, onlyPublished: boolean): Promise<PersonRecord[]> {
  const q = onlyPublished
    ? env.DB.prepare("SELECT data FROM persons WHERE published = 1 ORDER BY created_at ASC")
    : env.DB.prepare("SELECT data FROM persons ORDER BY created_at ASC");
  const res = await q.all<{ data: string }>();
  return res.results.map((r) => JSON.parse(r.data) as PersonRecord);
}

async function getSessionAdmin(env: Env, req: Request): Promise<{ admin: AdminPublic; row: AdminRow; tokenHash: string } | null> {
  const token = getCookie(req, COOKIE_NAME);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const sess = await env.DB.prepare("SELECT admin_id, expires_at FROM sessions WHERE token_hash = ?")
    .bind(tokenHash)
    .first<{ admin_id: string; expires_at: number }>();
  if (!sess) return null;
  if (sess.expires_at < now) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  const row = await env.DB.prepare("SELECT * FROM admins WHERE id = ?").bind(sess.admin_id).first<AdminRow>();
  if (!row) return null;
  return { admin: toAdminPublic(row), row, tokenHash };
}

async function buildBootstrap(env: Env, auth: { admin: AdminPublic; row: AdminRow } | null) {
  const isAuthed = !!auth;
  const persons = await getAllPersons(env, !isAuthed);
  const settings = await getSettings(env);

  if (!auth) {
    return {
      mode: "cloud" as const,
      persons,
      settings,
      session: null,
      images: [],
      admins: [],
      log: [],
      defaultPasswordWarning: false,
    };
  }

  const imgsRes = await env.DB.prepare("SELECT id, name, mime, size, created_at FROM images ORDER BY created_at DESC").all<{
    id: string;
    name: string;
    mime: string;
    size: number;
    created_at: number;
  }>();
  const images = imgsRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.mime,
    size: r.size,
    createdAt: r.created_at,
    url: `/api/images/${r.id}`,
  }));

  const logsRes = await env.DB.prepare("SELECT t, who, what FROM logs ORDER BY id DESC LIMIT 80").all<{
    t: number;
    who: string;
    what: string;
  }>();

  let admins: AdminPublic[] = [];
  if (can(auth.admin, "admins")) {
    const aRes = await env.DB.prepare("SELECT * FROM admins ORDER BY created_at ASC").all<AdminRow>();
    admins = aRes.results.map(toAdminPublic);
  }

  const defaultPasswordWarning =
    auth.row.username.toLowerCase() === "tariq" && (await verifyPassword("1234", auth.row.pass_hash));

  return {
    mode: "cloud" as const,
    persons,
    settings,
    session: auth.admin,
    images,
    admins,
    log: logsRes.results,
    defaultPasswordWarning,
  };
}

/* ---------- CSRF same-origin check ---------- */

function checkOrigin(req: Request, reqUrl: URL): boolean {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origin = req.headers.get("Origin");
  if (origin && origin !== reqUrl.origin) return false;
  const sfs = req.headers.get("Sec-Fetch-Site");
  if (sfs && sfs !== "same-origin" && sfs !== "none") return false;
  return true;
}

/* ---------- Login rate limiting ---------- */

async function checkRateLimit(env: Env, ip: string): Promise<boolean> {
  const now = Date.now();
  const row = await env.DB.prepare("SELECT count, reset_at FROM rate_limits WHERE ip = ?")
    .bind(ip)
    .first<{ count: number; reset_at: number }>();
  if (!row || row.reset_at < now) return true;
  return row.count < 15;
}
async function recordFailedLogin(env: Env, ip: string): Promise<void> {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const row = await env.DB.prepare("SELECT count, reset_at FROM rate_limits WHERE ip = ?")
    .bind(ip)
    .first<{ count: number; reset_at: number }>();
  if (!row || row.reset_at < now) {
    await env.DB.prepare("INSERT OR REPLACE INTO rate_limits (ip, count, reset_at) VALUES (?, 1, ?)").bind(ip, now + windowMs).run();
  } else {
    await env.DB.prepare("UPDATE rate_limits SET count = count + 1 WHERE ip = ?").bind(ip).run();
  }
}
async function clearRateLimit(env: Env, ip: string): Promise<void> {
  await env.DB.prepare("DELETE FROM rate_limits WHERE ip = ?").bind(ip).run();
}

/* ---------- Person save helper ---------- */

async function upsertPerson(env: Env, incoming: PersonRecord, who: string, isNewAllowed: boolean, admin: AdminPublic): Promise<{ person?: PersonRecord; error?: string; status?: number }> {
  const id = incoming.id || uid();
  const existingRow = await env.DB.prepare("SELECT data FROM persons WHERE id = ?").bind(id).first<{ data: string }>();
  const existing = existingRow ? (JSON.parse(existingRow.data) as PersonRecord) : null;

  if (existing && !canEditPerson(admin, id)) return { error: "اجازه ویرایش این صفحه را ندارید", status: 403 };
  if (!existing && !isNewAllowed) return { error: "اجازه ایجاد صفحه جدید را ندارید", status: 403 };
  if (!incoming.name || !incoming.name.trim()) return { error: "نام نمی‌تواند خالی باشد", status: 400 };

  const published = can(admin, "publish") ? !!incoming.published : (existing?.published ?? false);
  const slugBase = incoming.slug ? slugify(incoming.slug) : slugify(incoming.name || incoming.fullName);
  let slug = slugBase;
  let n = 2;
  for (;;) {
    const clash = await env.DB.prepare("SELECT id FROM persons WHERE slug = ? AND id != ?").bind(slug, id).first<{ id: string }>();
    if (!clash) break;
    slug = `${slugBase}-${n++}`;
  }

  const now = Date.now();
  const next: PersonRecord = {
    ...incoming,
    id,
    slug,
    fullName: (incoming.fullName || `${incoming.honorific || ""} ${incoming.name}`).trim(),
    published,
    createdAt: existing?.createdAt ?? incoming.createdAt ?? now,
    updatedAt: now,
  };

  await env.DB.prepare(
    "INSERT OR REPLACE INTO persons (id, slug, data, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(next.id, next.slug, JSON.stringify(next), next.published ? 1 : 0, next.createdAt, next.updatedAt)
    .run();

  await addLog(env, who, `${existing ? "ویرایش" : "ایجاد"} صفحه «${next.fullName}»`);
  return { person: next };
}

/* ---------- Main API Router ---------- */

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  await ensureInit(env);

  if (!checkOrigin(req, url)) return errorJson("درخواست نامعتبر است", 403);

  const path = url.pathname;
  const method = req.method;

  /* --- Public image serving --- */
  const imgGet = /^\/api\/images\/([a-zA-Z0-9_-]+)$/.exec(path);
  if (imgGet && (method === "GET" || method === "HEAD")) {
    const id = imgGet[1];
    const { value, metadata } = await env.IMAGES.getWithMetadata<{ mime?: string }>(id, "arrayBuffer");
    if (!value) return new Response("Not found", { status: 404 });
    const mime = metadata?.mime && ALLOWED_MIMES.has(metadata.mime) ? metadata.mime : "image/jpeg";
    return new Response(method === "HEAD" ? null : value, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  /* --- Bootstrap --- */
  if (path === "/api/bootstrap" && method === "GET") {
    const auth = await getSessionAdmin(env, req);
    return json(await buildBootstrap(env, auth));
  }

  /* --- Auth --- */
  if (path === "/api/auth/login" && method === "POST") {
    const ip = req.headers.get("CF-Connecting-IP") ?? "local";
    if (!(await checkRateLimit(env, ip))) {
      return errorJson("تعداد تلاش‌های ناموفق زیاد است؛ لطفاً چند دقیقه دیگر دوباره امتحان کنید", 429);
    }
    const body = (await req.json().catch(() => null)) as { username?: string; password?: string } | null;
    const username = body?.username?.trim() ?? "";
    const password = body?.password ?? "";
    if (!username || !password) return errorJson("نام کاربری و رمز عبور لازم است", 400);

    const row = await env.DB.prepare("SELECT * FROM admins WHERE username = ? COLLATE NOCASE").bind(username).first<AdminRow>();
    const valid = row ? await verifyPassword(password, row.pass_hash) : false;
    if (!row || !valid) {
      await recordFailedLogin(env, ip);
      return errorJson("نام کاربری یا رمز عبور درست نیست", 401);
    }

    await clearRateLimit(env, ip);
    // Clean up expired sessions opportunistically
    await env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(Date.now()).run();

    const token = randomHex(32);
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare("INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)")
      .bind(tokenHash, row.id, Date.now() + SESSION_TTL_MS)
      .run();

    await addLog(env, row.username, "وارد پنل شد");
    const admin = toAdminPublic(row);
    const payload = await buildBootstrap(env, { admin, row });
    return json(payload, 200, { "Set-Cookie": sessionCookie(token, url) });
  }

  if (path === "/api/auth/logout" && method === "POST") {
    const auth = await getSessionAdmin(env, req);
    if (auth) {
      await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(auth.tokenHash).run();
      await addLog(env, auth.admin.username, "از پنل خارج شد");
    }
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", url, true) });
  }

  /* --- Authenticated routes below --- */
  const auth = await getSessionAdmin(env, req);
  if (!auth) return errorJson("ابتدا وارد پنل شوید", 401);
  const { admin, row: adminRow, tokenHash } = auth;

  /* --- Change own password (available to ANY logged-in admin) --- */
  if (path === "/api/auth/password" && method === "POST") {
    const body = (await req.json().catch(() => null)) as { currentPassword?: string; newPassword?: string } | null;
    if (!body?.currentPassword || !body?.newPassword) return errorJson("رمز فعلی و رمز جدید لازم است", 400);
    if (body.newPassword.length < 4) return errorJson("رمز عبور باید دست‌کم ۴ نویسه باشد", 400);
    if (!(await verifyPassword(body.currentPassword, adminRow.pass_hash))) return errorJson("رمز عبور فعلی درست نیست", 400);
    const hash = await hashPassword(body.newPassword);
    await env.DB.prepare("UPDATE admins SET pass_hash = ? WHERE id = ?").bind(hash, admin.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE admin_id = ? AND token_hash != ?").bind(admin.id, tokenHash).run();
    await addLog(env, admin.username, "رمز عبور خود را تغییر داد");
    return json({ ok: true, defaultPasswordWarning: adminRow.username.toLowerCase() === "tariq" && body.newPassword === "1234" });
  }

  /* --- Persons --- */
  const personMatch = /^\/api\/persons\/([a-zA-Z0-9_-]+)$/.exec(path);
  if (personMatch && method === "PUT") {
    const body = (await req.json().catch(() => null)) as PersonRecord | null;
    if (!body) return errorJson("داده نامعتبر است", 400);
    const res = await upsertPerson(env, { ...body, id: personMatch[1] }, admin.username, can(admin, "persons"), admin);
    if (res.error) return errorJson(res.error, res.status ?? 400);
    return json({ person: res.person });
  }

  if (personMatch && method === "DELETE") {
    const id = personMatch[1];
    if (!canEditPerson(admin, id)) return errorJson("اجازه حذف این صفحه را ندارید", 403);
    const countRow = await env.DB.prepare("SELECT COUNT(*) as c FROM persons").first<{ c: number }>();
    if (!countRow || countRow.c <= 1) return errorJson("آخرین صفحه را نمی‌توان حذف کرد", 400);
    const existingRow = await env.DB.prepare("SELECT data FROM persons WHERE id = ?").bind(id).first<{ data: string }>();
    if (!existingRow) return errorJson("صفحه یافت نشد", 404);
    const existing = JSON.parse(existingRow.data) as PersonRecord;
    await env.DB.prepare("DELETE FROM persons WHERE id = ?").bind(id).run();
    const settings = await getSettings(env);
    if (settings.featuredId === id) {
      const first = await env.DB.prepare("SELECT id FROM persons ORDER BY created_at ASC LIMIT 1").first<{ id: string }>();
      settings.featuredId = first?.id ?? null;
      await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('main', ?)").bind(JSON.stringify(settings)).run();
    }
    await addLog(env, admin.username, `حذف صفحه «${existing.fullName}»`);
    return json({ ok: true, settings });
  }

  const dupMatch = /^\/api\/persons\/([a-zA-Z0-9_-]+)\/duplicate$/.exec(path);
  if (dupMatch && method === "POST") {
    if (!can(admin, "persons")) return errorJson("اجازه ایجاد صفحه ندارید", 403);
    const existingRow = await env.DB.prepare("SELECT data FROM persons WHERE id = ?").bind(dupMatch[1]).first<{ data: string }>();
    if (!existingRow) return errorJson("صفحه یافت نشد", 404);
    const orig = JSON.parse(existingRow.data) as PersonRecord;
    const now = Date.now();
    const copy: PersonRecord = {
      ...orig,
      id: uid(),
      slug: "",
      name: orig.name + " (کپی)",
      fullName: orig.fullName + " (کپی)",
      published: false,
      createdAt: now,
      updatedAt: now,
    };
    const res = await upsertPerson(env, copy, admin.username, true, admin);
    if (res.error) return errorJson(res.error, res.status ?? 400);
    return json({ person: res.person });
  }

  const pubMatch = /^\/api\/persons\/([a-zA-Z0-9_-]+)\/publish$/.exec(path);
  if (pubMatch && method === "PATCH") {
    if (!can(admin, "publish")) return errorJson("اجازه انتشار ندارید", 403);
    const id = pubMatch[1];
    if (admin.role !== "owner" && admin.persons !== "all" && !admin.persons.includes(id)) {
      return errorJson("اجازه تغییر این صفحه را ندارید", 403);
    }
    const body = (await req.json().catch(() => null)) as { published?: boolean } | null;
    const existingRow = await env.DB.prepare("SELECT data FROM persons WHERE id = ?").bind(id).first<{ data: string }>();
    if (!existingRow) return errorJson("صفحه یافت نشد", 404);
    const p = JSON.parse(existingRow.data) as PersonRecord;
    p.published = !!body?.published;
    p.updatedAt = Date.now();
    await env.DB.prepare("UPDATE persons SET data = ?, published = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(p), p.published ? 1 : 0, p.updatedAt, id)
      .run();
    await addLog(env, admin.username, `${p.published ? "انتشار" : "پیش‌نویس کردن"} «${p.fullName}»`);
    return json({ person: p });
  }

  const assignMatch = /^\/api\/persons\/([a-zA-Z0-9_-]+)\/assign-image$/.exec(path);
  if (assignMatch && method === "POST") {
    const id = assignMatch[1];
    if (!can(admin, "images") || !canEditPerson(admin, id)) return errorJson("دسترسی ندارید", 403);
    const body = (await req.json().catch(() => null)) as { slot?: PhotoSlot; imageId?: string } | null;
    if (!body?.slot || !PHOTO_SLOTS.includes(body.slot)) return errorJson("جایگاه نامعتبر است", 400);
    const existingRow = await env.DB.prepare("SELECT data FROM persons WHERE id = ?").bind(id).first<{ data: string }>();
    if (!existingRow) return errorJson("صفحه یافت نشد", 404);
    const p = JSON.parse(existingRow.data) as PersonRecord;
    if (body.imageId) p.photos[body.slot] = body.imageId;
    else delete p.photos[body.slot];
    p.updatedAt = Date.now();
    await env.DB.prepare("UPDATE persons SET data = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(p), p.updatedAt, id).run();
    await addLog(env, admin.username, `${body.imageId ? "قرار دادن" : "برداشتن"} تصویر در جایگاه ${body.slot} (${p.name})`);
    return json({ person: p });
  }

  const autoMatch = /^\/api\/persons\/([a-zA-Z0-9_-]+)\/auto-assign$/.exec(path);
  if (autoMatch && method === "POST") {
    const id = autoMatch[1];
    if (!can(admin, "images") || !canEditPerson(admin, id)) return errorJson("دسترسی ندارید", 403);
    const body = (await req.json().catch(() => null)) as { imageIds?: string[] } | null;
    const queue = [...(body?.imageIds ?? [])];
    const existingRow = await env.DB.prepare("SELECT data FROM persons WHERE id = ?").bind(id).first<{ data: string }>();
    if (!existingRow) return errorJson("صفحه یافت نشد", 404);
    const p = JSON.parse(existingRow.data) as PersonRecord;
    const placed: { slot: PhotoSlot; id: string }[] = [];
    for (const slot of PHOTO_SLOTS) {
      if (!queue.length) break;
      if (!p.photos[slot]) {
        const iid = queue.shift()!;
        p.photos[slot] = iid;
        placed.push({ slot, id: iid });
      }
    }
    p.updatedAt = Date.now();
    await env.DB.prepare("UPDATE persons SET data = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(p), p.updatedAt, id).run();
    await addLog(env, admin.username, `جای‌گذاری خودکار ${placed.length} تصویر برای «${p.fullName}»`);
    return json({ person: p, placed });
  }

  /* --- Images upload & delete --- */
  if (path === "/api/images" && method === "POST") {
    if (!can(admin, "images")) return errorJson("اجازه بارگذاری تصویر ندارید", 403);
    const ct = req.headers.get("Content-Type") ?? "";
    let buf: ArrayBuffer;
    let mime = "image/jpeg";
    let name = "image.jpg";

    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return errorJson("فایلی ارسال نشد", 400);
      mime = (file.type || "image/jpeg").toLowerCase();
      name = file.name || "image.jpg";
      buf = await file.arrayBuffer();
    } else {
      mime = ct.split(";")[0].trim().toLowerCase() || "image/jpeg";
      const rawName = req.headers.get("X-File-Name");
      if (rawName) {
        try {
          name = decodeURIComponent(rawName);
        } catch {
          name = rawName;
        }
      }
      buf = await req.arrayBuffer();
    }

    if (!ALLOWED_MIMES.has(mime)) return errorJson("فقط فایل‌های JPG، PNG، WebP، GIF یا AVIF مجازند", 400);
    if (buf.byteLength === 0) return errorJson("فایل خالی است", 400);
    if (buf.byteLength > MAX_IMAGE_BYTES) return errorJson("حجم هر تصویر نباید بیش از ۵ مگابایت باشد", 413);

    const id = uid();
    const now = Date.now();
    await env.IMAGES.put(id, buf, { metadata: { mime, name } });
    await env.DB.prepare("INSERT INTO images (id, name, mime, size, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, name, mime, buf.byteLength, now)
      .run();
    await addLog(env, admin.username, `بارگذاری تصویر «${name}»`);
    return json({ image: { id, name, type: mime, size: buf.byteLength, createdAt: now, url: `/api/images/${id}` } });
  }

  if (imgGet && method === "DELETE") {
    if (!can(admin, "images")) return errorJson("اجازه حذف تصویر ندارید", 403);
    const id = imgGet[1];
    await env.IMAGES.delete(id);
    await env.DB.prepare("DELETE FROM images WHERE id = ?").bind(id).run();
    // Unlink from all persons
    const all = await getAllPersons(env, false);
    const stmts: D1PreparedStatement[] = [];
    for (const p of all) {
      let changed = false;
      for (const slot of PHOTO_SLOTS) {
        if (p.photos[slot] === id) {
          delete p.photos[slot];
          changed = true;
        }
      }
      for (const g of p.gallery) {
        if (g.imageId === id) {
          delete g.imageId;
          changed = true;
        }
      }
      for (const sec of p.extraSections) {
        if (sec.imageId === id) {
          delete sec.imageId;
          changed = true;
        }
      }
      if (changed) {
        p.updatedAt = Date.now();
        stmts.push(env.DB.prepare("UPDATE persons SET data = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(p), p.updatedAt, p.id));
      }
    }
    if (stmts.length) await env.DB.batch(stmts);
    await addLog(env, admin.username, "حذف تصویر");
    return json({ ok: true, persons: await getAllPersons(env, false) });
  }

  /* --- Admins --- */
  if (path === "/api/admins" && method === "POST") {
    if (!can(admin, "admins")) return errorJson("اجازه مدیریت مدیران ندارید", 403);
    const body = (await req.json().catch(() => null)) as {
      username?: string;
      password?: string;
      role?: Role;
      perms?: Permission[];
      persons?: "all" | string[];
    } | null;
    const username = body?.username?.trim() ?? "";
    const password = body?.password ?? "";
    const role: Role = body?.role === "owner" || body?.role === "editor" || body?.role === "viewer" ? body.role : "editor";
    if (!username || !password) return errorJson("نام کاربری و رمز عبور لازم است", 400);
    if (password.length < 4) return errorJson("رمز عبور باید دست‌کم ۴ نویسه باشد", 400);
    if (role === "owner" && admin.role !== "owner") return errorJson("فقط مدیر با کنترل کامل می‌تواند کنترل کامل بدهد", 403);

    const dup = await env.DB.prepare("SELECT id FROM admins WHERE username = ? COLLATE NOCASE").bind(username).first();
    if (dup) return errorJson("این نام کاربری قبلاً وجود دارد", 409);

    const perms = role === "owner" ? [...ALL_PERMS] : role === "viewer" ? [] : (body?.perms ?? []).filter((x) => ALL_PERMS.includes(x));
    const persons = role === "owner" ? "all" : body?.persons === "all" || Array.isArray(body?.persons) ? body!.persons : "all";
    const id = uid();
    const now = Date.now();
    const hash = await hashPassword(password);

    await env.DB.prepare(
      "INSERT INTO admins (id, username, pass_hash, role, perms, persons, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(id, username, hash, role, JSON.stringify(perms), JSON.stringify(persons), now, admin.username)
      .run();

    await addLog(env, admin.username, `افزودن مدیر «${username}»`);
    const created: AdminPublic = { id, username, role, perms, persons, createdAt: now, createdBy: admin.username };
    return json({ admin: created });
  }

  const adminMatch = /^\/api\/admins\/([a-zA-Z0-9_-]+)$/.exec(path);
  if (adminMatch && method === "PATCH") {
    if (!can(admin, "admins")) return errorJson("اجازه مدیریت مدیران ندارید", 403);
    const id = adminMatch[1];
    const target = await env.DB.prepare("SELECT * FROM admins WHERE id = ?").bind(id).first<AdminRow>();
    if (!target) return errorJson("مدیر یافت نشد", 404);

    const body = (await req.json().catch(() => null)) as { role?: Role; perms?: Permission[]; persons?: "all" | string[] } | null;
    const nextRole: Role = body?.role === "owner" || body?.role === "editor" || body?.role === "viewer" ? body.role : target.role;

    if ((target.role === "owner" || nextRole === "owner") && admin.role !== "owner") {
      return errorJson("فقط مدیر با کنترل کامل می‌تواند نقش کنترل کامل را تغییر دهد", 403);
    }
    if (target.role === "owner" && nextRole !== "owner") {
      const owners = await env.DB.prepare("SELECT COUNT(*) as c FROM admins WHERE role = 'owner'").first<{ c: number }>();
      if (!owners || owners.c <= 1) return errorJson("آخرین مدیر با کنترل کامل را نمی‌توان تنزل داد", 400);
    }

    const cur = toAdminPublic(target);
    const nextPerms =
      nextRole === "owner"
        ? [...ALL_PERMS]
        : nextRole === "viewer"
          ? []
          : body?.perms
            ? body.perms.filter((x) => ALL_PERMS.includes(x))
            : cur.perms;
    const nextPersons = nextRole === "owner" ? "all" : body?.persons !== undefined ? body.persons : cur.persons;

    await env.DB.prepare("UPDATE admins SET role = ?, perms = ?, persons = ? WHERE id = ?")
      .bind(nextRole, JSON.stringify(nextPerms), JSON.stringify(nextPersons), id)
      .run();
    await addLog(env, admin.username, `ویرایش دسترسی مدیر «${target.username}»`);
    const updatedRow = await env.DB.prepare("SELECT * FROM admins WHERE id = ?").bind(id).first<AdminRow>();
    return json({ admin: toAdminPublic(updatedRow!) });
  }

  if (adminMatch && method === "DELETE") {
    if (!can(admin, "admins")) return errorJson("اجازه مدیریت مدیران ندارید", 403);
    const id = adminMatch[1];
    if (id === admin.id) return errorJson("نمی‌توانید حساب خودتان را حذف کنید", 400);
    const target = await env.DB.prepare("SELECT * FROM admins WHERE id = ?").bind(id).first<AdminRow>();
    if (!target) return errorJson("مدیر یافت نشد", 404);
    if (target.role === "owner") {
      if (admin.role !== "owner") return errorJson("فقط مدیر با کنترل کامل می‌تواند مالک دیگری را حذف کند", 403);
      const owners = await env.DB.prepare("SELECT COUNT(*) as c FROM admins WHERE role = 'owner'").first<{ c: number }>();
      if (!owners || owners.c <= 1) return errorJson("آخرین مدیر با کنترل کامل را نمی‌توان حذف کرد", 400);
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM admins WHERE id = ?").bind(id),
      env.DB.prepare("DELETE FROM sessions WHERE admin_id = ?").bind(id),
    ]);
    await addLog(env, admin.username, `حذف مدیر «${target.username}»`);
    return json({ ok: true });
  }

  const adminPwMatch = /^\/api\/admins\/([a-zA-Z0-9_-]+)\/password$/.exec(path);
  if (adminPwMatch && method === "POST") {
    if (!can(admin, "admins")) return errorJson("اجازه مدیریت مدیران ندارید", 403);
    const id = adminPwMatch[1];
    const target = await env.DB.prepare("SELECT * FROM admins WHERE id = ?").bind(id).first<AdminRow>();
    if (!target) return errorJson("مدیر یافت نشد", 404);
    if (target.role === "owner" && admin.role !== "owner") return errorJson("دسترسی ندارید", 403);
    const body = (await req.json().catch(() => null)) as { password?: string } | null;
    if (!body?.password || body.password.length < 4) return errorJson("رمز عبور باید دست‌کم ۴ نویسه باشد", 400);
    const hash = await hashPassword(body.password);
    await env.DB.prepare("UPDATE admins SET pass_hash = ? WHERE id = ?").bind(hash, id).run();
    if (id !== admin.id) await env.DB.prepare("DELETE FROM sessions WHERE admin_id = ?").bind(id).run();
    await addLog(env, admin.username, `تغییر رمز عبور «${target.username}»`);
    return json({
      ok: true,
      defaultPasswordWarning:
        id === admin.id ? adminRow.username.toLowerCase() === "tariq" && body.password === "1234" : undefined,
    });
  }

  /* --- Settings --- */
  if (path === "/api/settings" && method === "PUT") {
    if (!can(admin, "settings")) return errorJson("اجازه تغییر تنظیمات ندارید", 403);
    const body = (await req.json().catch(() => null)) as Partial<Settings> | null;
    if (!body) return errorJson("داده نامعتبر است", 400);
    const current = await getSettings(env);
    const next: Settings = { ...current, ...body };
    await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('main', ?)").bind(JSON.stringify(next)).run();
    await addLog(env, admin.username, "ذخیره تنظیمات سایت");
    return json({ settings: next });
  }

  /* --- Backup export / import --- */
  if (path === "/api/backup" && method === "GET") {
    if (!can(admin, "backup")) return errorJson("اجازه پشتیبان‌گیری ندارید", 403);
    const kind = url.searchParams.get("kind") === "images" ? "images" : "site";
    const persons = await getAllPersons(env, false);
    const settings = await getSettings(env);
    const imgsRes = await env.DB.prepare("SELECT id, name, mime FROM images ORDER BY created_at DESC").all<{
      id: string;
      name: string;
      mime: string;
    }>();

    const images = [];
    for (const im of imgsRes.results) {
      const buf = await env.IMAGES.get(im.id, "arrayBuffer");
      if (!buf) continue;
      const usedBy: { person: string; slot: string }[] = [];
      for (const p of persons) {
        for (const slot of PHOTO_SLOTS) {
          if (p.photos[slot] === im.id) usedBy.push({ person: p.fullName, slot });
        }
        p.extraSections.forEach((sec) => {
          if (sec.imageId === im.id) usedBy.push({ person: p.fullName, slot: `section:${sec.title}` });
        });
      }
      images.push({
        id: im.id,
        name: im.name,
        type: im.mime,
        dataUrl: `data:${im.mime};base64,${arrayBufferToBase64(buf)}`,
        usedBy,
      });
    }

    await addLog(env, admin.username, kind === "site" ? "دانلود بسته کامل سایت" : "دانلود بسته تصاویر");
    return json({
      kind,
      version: 1,
      exportedAt: Date.now(),
      ...(kind === "site" ? { persons, settings } : {}),
      images,
    });
  }

  if (path === "/api/backup/import" && method === "POST") {
    if (!can(admin, "backup")) return errorJson("اجازه بازیابی ندارید", 403);
    const bundle = (await req.json().catch(() => null)) as {
      version?: number;
      persons?: PersonRecord[];
      settings?: Partial<Settings>;
      images?: { id: string; name: string; type: string; dataUrl: string }[];
    } | null;
    if (!bundle || bundle.version !== 1) return errorJson("فایل بسته معتبر نیست", 400);

    let imgCount = 0;
    for (const im of bundle.images ?? []) {
      const parsed = base64DataUrlToBytes(im.dataUrl);
      if (!parsed || parsed.bytes.byteLength > MAX_IMAGE_BYTES) continue;
      const id = im.id && /^[a-zA-Z0-9_-]{3,40}$/.test(im.id) ? im.id : uid();
      await env.IMAGES.put(id, parsed.bytes, { metadata: { mime: parsed.mime, name: im.name || "image.jpg" } });
      await env.DB.prepare("INSERT OR REPLACE INTO images (id, name, mime, size, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, im.name || "image.jpg", parsed.mime, parsed.bytes.byteLength, Date.now())
        .run();
      imgCount++;
    }

    let personCount = 0;
    for (const p of bundle.persons ?? []) {
      if (!p.id || !p.name) continue;
      const slug = p.slug ? slugify(p.slug) : slugify(p.name);
      await env.DB.prepare(
        "INSERT OR REPLACE INTO persons (id, slug, data, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
        .bind(p.id, slug, JSON.stringify({ ...p, slug }), p.published ? 1 : 0, p.createdAt || Date.now(), Date.now())
        .run();
      personCount++;
    }

    if (bundle.settings) {
      const next = { ...(await getSettings(env)), ...bundle.settings };
      await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('main', ?)").bind(JSON.stringify(next)).run();
    }

    await addLog(env, admin.username, `بازیابی بسته (${imgCount} تصویر، ${personCount} شخص)`);
    return json(await buildBootstrap(env, { admin, row: adminRow }));
  }

  /* --- Reset (owner only) --- */
  if (path === "/api/reset" && method === "POST") {
    if (admin.role !== "owner") return errorJson("فقط مدیر با کنترل کامل می‌تواند بازنشانی کند", 403);
    const seedP = buildSeedPerson();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM persons"),
      env.DB.prepare("INSERT INTO persons (id, slug, data, published, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)").bind(
        seedP.id,
        seedP.slug,
        JSON.stringify(seedP),
        seedP.createdAt,
        seedP.updatedAt,
      ),
      env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('main', ?)").bind(JSON.stringify(DEFAULT_SETTINGS)),
    ]);
    await addLog(env, admin.username, "بازنشانی صفحات و تنظیمات به حالت اولیه");
    return json(await buildBootstrap(env, { admin, row: adminRow }));
  }

  return errorJson("مسیر یافت نشد", 404);
}

/* ---------- Worker entry ---------- */

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(req, env, url);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "خطای داخلی سرور";
        return errorJson(msg, 500);
      }
    }
    return env.ASSETS.fetch(req);
  },
};
