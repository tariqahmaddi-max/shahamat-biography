// Unified data layer:
// - When served by Cloudflare Workers (/api/bootstrap responds JSON): persists globally in D1 + KV.
// - When opened locally without a Worker: falls back to localStorage + IndexedDB.

import { useSyncExternalStore } from "react";
import * as seed from "../data";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type Permission = "persons" | "images" | "admins" | "publish" | "backup" | "settings";
export const ALL_PERMS: Permission[] = ["persons", "images", "admins", "publish", "backup", "settings"];
export const PERM_LABELS: Record<Permission, string> = {
  persons: "مدیریت اشخاص و زندگی‌نامه‌ها",
  images: "مدیریت تصاویر",
  admins: "مدیریت مدیران",
  publish: "انتشار / پیش‌نویس کردن صفحات",
  backup: "پشتیبان‌گیری و بازیابی",
  settings: "تنظیمات سایت",
};

export type Role = "owner" | "editor" | "viewer";
export const ROLE_LABELS: Record<Role, string> = { owner: "کنترل کامل", editor: "ویرایشگر", viewer: "بیننده" };

export type Admin = {
  id: string;
  username: string;
  passHash?: string; // only used in local fallback; never sent from cloud server
  role: Role;
  perms: Permission[];
  persons: "all" | string[];
  createdAt: number;
  createdBy?: string;
};

export type ImageMeta = { id: string; name: string; type: string; size: number; createdAt: number; url?: string };

export type Stat = { value: number; label: string; note: string };
export type MiniStat = { k: string; v: string };
export type Praise = { text: string; who: string; title: string; where: string };
export type Fact = { icon: string; title: string; text: string };
export type TimelineItem = { date: string; title: string; text: string };
export type Achievement = { no: string; title: string; text: string; status: "انجام شده" | "در جریان" | "تعهد" };
export type Quote = { text: string; source: string };
export type GalleryItem = { title: string; caption: string; imageId?: string };
export type Source = { label: string; url: string };
export type ExtraSection = { title: string; body: string; imageId?: string };

export type PhotoSlot = "hero" | "avatar" | "g1" | "g2" | "g3" | "g4";
export const PHOTO_SLOTS: { key: PhotoSlot; label: string; hint: string }[] = [
  { key: "hero", label: "پرتره اصلی (جعبه سه‌بعدی)", hint: "تصویر عمودی یا چهره‌دار؛ روی هر دو وجه جعبه سه‌بعدی در بالای صفحه نمایش داده می‌شود و خودکار به نسبت ۴:۵ برش می‌خورد." },
  { key: "avatar", label: "آواتار کوچک (بخش مسیر)", hint: "تصویر مربعی کوچک کنار نام در بخش «مسیر» و کارت شخصیت‌های مرتبط." },
  { key: "g1", label: "گالری ۱ (بزرگ)", hint: "کاشی بزرگ عمودی گالری؛ عکس رویداد یا نشست." },
  { key: "g2", label: "گالری ۲", hint: "کاشی افقی گالری." },
  { key: "g3", label: "گالری ۳", hint: "کاشی افقی گالری." },
  { key: "g4", label: "گالری ۴", hint: "کاشی افقی گالری." },
];

export type Theme = "gold" | "jade" | "rose" | "sky";
export const THEMES: Record<Theme, { label: string; accent: string; soft: string; second: string }> = {
  gold: { label: "طلایی", accent: "#e6b450", soft: "#f6d98f", second: "#2bc4a0" },
  jade: { label: "یشمی", accent: "#2bc4a0", soft: "#9ff0d8", second: "#e6b450" },
  rose: { label: "گلی", accent: "#e8788f", soft: "#ffc2cf", second: "#f6d98f" },
  sky: { label: "آبی", accent: "#5aa9ff", soft: "#bfe0ff", second: "#f6d98f" },
};

export type Person = {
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
  stats: Stat[];
  miniStats: MiniStat[];
  praise: Praise[];
  facts: Fact[];
  timeline: TimelineItem[];
  achievements: Achievement[];
  quotes: Quote[];
  gallery: GalleryItem[];
  sources: Source[];
  extraSections: ExtraSection[];
  photos: Partial<Record<PhotoSlot, string>>;
  photoFiles?: Partial<Record<PhotoSlot, string>>;
  texts?: Record<string, string>;
  hidden?: string[];
  theme: Theme;
  published: boolean;
  tags: string[];
  createdAt: number;
  updatedAt: number;
};

export type Settings = {
  siteName: string;
  featuredId: string | null;
  footerNote: string;
  showAdminLink: boolean;
  ctaUrl: string;
  ctaLabel: string;
};

export type LogEntry = { t: number; who: string; what: string };

export type Bundle = {
  kind: "site" | "images";
  version: 1;
  exportedAt: number;
  persons?: Person[];
  settings?: Settings;
  images: { id: string; name: string; type: string; dataUrl: string; usedBy: { person: string; slot: string }[] }[];
};

export type State = {
  ready: boolean;
  mode: "cloud" | "local";
  persons: Person[];
  admins: Admin[];
  settings: Settings;
  log: LogEntry[];
  images: ImageMeta[];
  urls: Record<string, string>;
  session: Admin | null;
  defaultPasswordWarning: boolean;
};

/* ------------------------------------------------------------------ */
/*  Utilities                                                          */
/* ------------------------------------------------------------------ */

export const uid = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
  )
    .replace(/-/g, "")
    .slice(0, 12);

export function slugify(s: string) {
  const base = s
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "person-" + uid().slice(0, 6);
}

/** Normalize Arabic/Persian letter variants for search */
export function normFa(s: string) {
  return s.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").trim();
}

function cyrb53(str: string, seedN = 0) {
  let h1 = 0xdeadbeef ^ seedN;
  let h2 = 0x41c6ce57 ^ seedN;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

async function localHashPassword(username: string, password: string) {
  const s = `${username.toLowerCase()}:${password}`;
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    /* fallback */
  }
  return "c53_" + cyrb53(s).toString(16) + cyrb53(s, 7).toString(16);
}

/* ------------------------------------------------------------------ */
/*  Local fallback storage (used only when no Worker API exists)       */
/* ------------------------------------------------------------------ */

const LS = {
  persons: "bio.persons.v1",
  admins: "bio.admins.v1",
  settings: "bio.settings.v1",
  log: "bio.log.v1",
  session: "bio.session.v1",
  seedVersion: "bio.seedVersion",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

type ImageRecord = ImageMeta & { blob: Blob };
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("bio-images", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("images")) req.result.createObjectStore("images", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("images", mode);
    const req = fn(tx.objectStore("images"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
const idbPut = (rec: ImageRecord) => idb("readwrite", (s) => s.put(rec));
const idbAll = () => idb<ImageRecord[]>("readonly", (s) => s.getAll());
const idbDelete = (id: string) => idb("readwrite", (s) => s.delete(id));
const idbGet = (id: string) => idb<ImageRecord | undefined>("readonly", (s) => s.get(id));

/* ------------------------------------------------------------------ */
/*  Seed                                                               */
/* ------------------------------------------------------------------ */

const SEED_ID = "shahamat";

function seedPerson(): Person {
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

export function blankPerson(): Person {
  const now = Date.now();
  return {
    id: uid(),
    slug: "",
    honorific: "",
    name: "",
    fullName: "",
    role: "",
    country: "افغانستان",
    tagline: "",
    bio: [""],
    epigraph: null,
    stats: [],
    miniStats: [],
    praise: [],
    facts: [],
    timeline: [],
    achievements: [],
    quotes: [],
    gallery: [
      { title: "", caption: "" },
      { title: "", caption: "" },
      { title: "", caption: "" },
      { title: "", caption: "" },
    ],
    sources: [],
    extraSections: [],
    photos: {},
    theme: "gold",
    published: false,
    tags: [],
    createdAt: now,
    updatedAt: now,
  };
}

const DEFAULT_SETTINGS: Settings = {
  siteName: "دانشنامه شخصیت‌ها",
  featuredId: SEED_ID,
  footerNote: "",
  showAdminLink: true,
  ctaUrl: "https://tveta.gov.af",
  ctaLabel: "وب‌سایت رسمی TVETA",
};

/* ------------------------------------------------------------------ */
/*  Reactive store                                                     */
/* ------------------------------------------------------------------ */

let state: State = {
  ready: false,
  mode: "cloud",
  persons: [],
  admins: [],
  settings: DEFAULT_SETTINGS,
  log: [],
  images: [],
  urls: {},
  session: null,
  defaultPasswordWarning: false,
};

const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
export const getState = () => state;

/* ------------------------------------------------------------------ */
/*  Cloud API helper                                                   */
/* ------------------------------------------------------------------ */

type BootstrapPayload = {
  mode: "cloud";
  persons: Person[];
  settings: Settings;
  session: Admin | null;
  images: ImageMeta[];
  admins: Admin[];
  log: LogEntry[];
  defaultPasswordWarning: boolean;
};

async function api<T>(path: string, initReq?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: "same-origin", ...initReq });
  const ct = res.headers.get("Content-Type") ?? "";
  const body = ct.includes("application/json") ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && state.session) {
      set({ session: null, admins: [], log: [], defaultPasswordWarning: false });
    }
    throw new Error((body as { error?: string } | null)?.error || `خطای سرور (${res.status})`);
  }
  return body as T;
}

function applyBootstrap(data: BootstrapPayload) {
  const urls: Record<string, string> = {};
  for (const im of data.images) urls[im.id] = im.url ?? `/api/images/${im.id}`;
  set({
    ready: true,
    mode: "cloud",
    persons: data.persons,
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
    session: data.session,
    images: data.images,
    urls,
    admins: data.admins,
    log: data.log,
    defaultPasswordWarning: !!data.defaultPasswordWarning,
  });
}

/* ------------------------------------------------------------------ */
/*  Init & refresh                                                     */
/* ------------------------------------------------------------------ */

let initPromise: Promise<void> | null = null;

export function init() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    // 1) Try Cloudflare Worker backend
    try {
      const res = await fetch("/api/bootstrap", { credentials: "same-origin", cache: "no-store" });
      const ct = res.headers.get("Content-Type") ?? "";
      if (res.ok && ct.includes("application/json")) {
        const data = (await res.json()) as BootstrapPayload;
        if (data && data.mode === "cloud") {
          applyBootstrap(data);
          return;
        }
      }
    } catch {
      /* offline or local static preview */
    }

    // 2) Fallback: local browser mode
    let persons = read<Person[]>(LS.persons, []);
    let admins = read<Admin[]>(LS.admins, []);
    const settings = { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(LS.settings, {}) };
    const log = read<LogEntry[]>(LS.log, []);

    if (persons.length === 0) {
      persons = [seedPerson()];
      write(LS.persons, persons);
    }
    if (admins.length === 0) {
      admins = [
        {
          id: uid(),
          username: "Tariq",
          passHash: await localHashPassword("Tariq", "1234"),
          role: "owner",
          perms: [...ALL_PERMS],
          persons: "all",
          createdAt: Date.now(),
        },
      ];
      write(LS.admins, admins);
    }

    let images: ImageMeta[] = [];
    const urls: Record<string, string> = {};
    try {
      const recs = await idbAll();
      images = recs.map(({ blob: _b, ...meta }) => meta);
      recs.forEach((r) => (urls[r.id] = URL.createObjectURL(r.blob)));
    } catch {
      /* IndexedDB unavailable */
    }

    const sess = read<{ id: string; exp: number } | null>(LS.session, null);
    const session = sess && sess.exp > Date.now() ? (admins.find((a) => a.id === sess.id) ?? null) : null;
    const defaultPwHash = await localHashPassword("Tariq", "1234");
    const defaultPasswordWarning = !!session && session.username.toLowerCase() === "tariq" && session.passHash === defaultPwHash;

    set({ ready: true, mode: "local", persons, admins, settings, log, images, urls, session, defaultPasswordWarning });
  })();
  return initPromise;
}

export async function refresh() {
  if (state.mode !== "cloud") return;
  const data = await api<BootstrapPayload>("/api/bootstrap", { cache: "no-store" });
  applyBootstrap(data);
}

/* ---------- Local helpers ---------- */

function localPersistPersons(persons: Person[]) {
  write(LS.persons, persons);
  set({ persons });
}
function localPersistAdmins(admins: Admin[]) {
  write(LS.admins, admins);
  set({ admins });
}
function localLog(what: string) {
  const who = state.session?.username ?? "سیستم";
  const log = [{ t: Date.now(), who, what }, ...state.log].slice(0, 80);
  write(LS.log, log);
  set({ log });
}

/* ------------------------------------------------------------------ */
/*  Auth & permissions                                                 */
/* ------------------------------------------------------------------ */

export async function login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (state.mode === "cloud") {
    try {
      const data = await api<BootstrapPayload>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      applyBootstrap(data);
      return { ok: true };
    } catch (ex) {
      return { ok: false, error: (ex as Error).message };
    }
  }

  const h = await localHashPassword(username, password);
  const admin = state.admins.find((a) => a.username.toLowerCase() === username.trim().toLowerCase() && a.passHash === h);
  if (!admin) return { ok: false, error: "نام کاربری یا رمز عبور درست نیست" };
  write(LS.session, { id: admin.id, exp: Date.now() + 12 * 60 * 60 * 1000 });
  const defaultPwHash = await localHashPassword("Tariq", "1234");
  set({ session: admin, defaultPasswordWarning: admin.username.toLowerCase() === "tariq" && admin.passHash === defaultPwHash });
  localLog("وارد پنل شد");
  return { ok: true };
}

export async function logout() {
  if (state.mode === "cloud") {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* ignore network hiccup on logout */
    }
    await refresh().catch(() => set({ session: null, admins: [], log: [], defaultPasswordWarning: false }));
    return;
  }
  localLog("از پنل خارج شد");
  localStorage.removeItem(LS.session);
  set({ session: null, defaultPasswordWarning: false });
}

export async function changeOwnPassword(currentPassword: string, newPassword: string) {
  if (state.mode === "cloud") {
    const res = await api<{ ok: boolean; defaultPasswordWarning: boolean }>("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    set({ defaultPasswordWarning: res.defaultPasswordWarning });
    await refresh();
    return;
  }
  if (!state.session) throw new Error("ابتدا وارد شوید");
  const curHash = await localHashPassword(state.session.username, currentPassword);
  if (curHash !== state.session.passHash) throw new Error("رمز عبور فعلی درست نیست");
  if (newPassword.length < 4) throw new Error("رمز عبور باید دست‌کم ۴ نویسه باشد");
  await changePassword(state.session.id, newPassword);
}

export function can(perm: Permission, admin: Admin | null = state.session) {
  return !!admin && (admin.role === "owner" || admin.perms.includes(perm));
}
export function canEditPerson(personId: string, admin: Admin | null = state.session) {
  if (!admin) return false;
  if (admin.role === "owner") return true;
  if (!admin.perms.includes("persons")) return false;
  return admin.persons === "all" || admin.persons.includes(personId);
}

/* ------------------------------------------------------------------ */
/*  Persons                                                            */
/* ------------------------------------------------------------------ */

export async function savePerson(p: Person): Promise<Person> {
  if (state.mode === "cloud") {
    const { person } = await api<{ person: Person }>(`/api/persons/${encodeURIComponent(p.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    const exists = state.persons.some((x) => x.id === person.id);
    set({ persons: exists ? state.persons.map((x) => (x.id === person.id ? person : x)) : [...state.persons, person] });
    refresh().catch(() => {});
    return person;
  }

  const slugBase = p.slug ? slugify(p.slug) : slugify(p.name || p.fullName);
  let slug = slugBase;
  let n = 2;
  while (state.persons.some((x) => x.slug === slug && x.id !== p.id)) slug = `${slugBase}-${n++}`;
  const next = { ...p, slug, fullName: (p.fullName || `${p.honorific} ${p.name}`).trim(), updatedAt: Date.now() };
  const exists = state.persons.some((x) => x.id === p.id);
  localPersistPersons(exists ? state.persons.map((x) => (x.id === p.id ? next : x)) : [...state.persons, next]);
  localLog(`${exists ? "ویرایش" : "ایجاد"} صفحه «${next.fullName}»`);
  return next;
}

export async function deletePerson(id: string) {
  if (state.mode === "cloud") {
    const res = await api<{ ok: boolean; settings: Settings }>(`/api/persons/${encodeURIComponent(id)}`, { method: "DELETE" });
    set({ persons: state.persons.filter((x) => x.id !== id), settings: res.settings });
    refresh().catch(() => {});
    return;
  }
  const p = state.persons.find((x) => x.id === id);
  localPersistPersons(state.persons.filter((x) => x.id !== id));
  if (state.settings.featuredId === id) await saveSettings({ featuredId: state.persons[0]?.id ?? null });
  localLog(`حذف صفحه «${p?.fullName ?? id}»`);
}

export async function duplicatePerson(id: string): Promise<Person | null> {
  if (state.mode === "cloud") {
    const { person } = await api<{ person: Person }>(`/api/persons/${encodeURIComponent(id)}/duplicate`, { method: "POST" });
    set({ persons: [...state.persons, person] });
    refresh().catch(() => {});
    return person;
  }
  const p = state.persons.find((x) => x.id === id);
  if (!p) return null;
  const copy: Person = {
    ...structuredClone(p),
    id: uid(),
    slug: "",
    name: p.name + " (کپی)",
    fullName: p.fullName + " (کپی)",
    published: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  return savePerson(copy);
}

export async function setPublished(id: string, published: boolean) {
  if (state.mode === "cloud") {
    const { person } = await api<{ person: Person }>(`/api/persons/${encodeURIComponent(id)}/publish`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published }),
    });
    set({ persons: state.persons.map((x) => (x.id === id ? person : x)) });
    refresh().catch(() => {});
    return;
  }
  const p = state.persons.find((x) => x.id === id);
  if (!p) return;
  localPersistPersons(state.persons.map((x) => (x.id === id ? { ...x, published, updatedAt: Date.now() } : x)));
  localLog(`${published ? "انتشار" : "پیش‌نویس کردن"} «${p.fullName}»`);
}

/* ------------------------------------------------------------------ */
/*  Settings                                                           */
/* ------------------------------------------------------------------ */

export async function saveSettings(patch: Partial<Settings>) {
  if (state.mode === "cloud") {
    const { settings } = await api<{ settings: Settings }>("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    set({ settings });
    refresh().catch(() => {});
    return;
  }
  const settings = { ...state.settings, ...patch };
  write(LS.settings, settings);
  set({ settings });
  localLog("ذخیره تنظیمات سایت");
}

/* ------------------------------------------------------------------ */
/*  Images                                                             */
/* ------------------------------------------------------------------ */

export function imageUrl(id: string | undefined, urls: Record<string, string> = state.urls): string {
  if (!id) return "";
  if (urls[id]) return urls[id];
  if (state.mode === "cloud") return `/api/images/${id}`;
  return "";
}

export function photoUrl(p: Person, slot: PhotoSlot, urls: Record<string, string> = state.urls): string {
  const id = p.photos[slot];
  if (id) return imageUrl(id, urls);
  return p.photoFiles?.[slot] ?? "";
}

export async function addImage(file: File): Promise<ImageMeta> {
  if (state.mode === "cloud") {
    const form = new FormData();
    form.append("file", file);
    const { image } = await api<{ image: ImageMeta }>("/api/images", { method: "POST", body: form });
    const url = image.url ?? `/api/images/${image.id}`;
    set({ images: [image, ...state.images], urls: { ...state.urls, [image.id]: url } });
    return image;
  }
  const rec: ImageRecord = {
    id: uid(),
    name: file.name,
    type: file.type || "image/jpeg",
    size: file.size,
    createdAt: Date.now(),
    blob: file,
  };
  await idbPut(rec);
  const { blob, ...meta } = rec;
  set({ images: [meta, ...state.images], urls: { ...state.urls, [meta.id]: URL.createObjectURL(blob) } });
  localLog(`بارگذاری تصویر «${file.name}»`);
  return meta;
}

export async function deleteImage(id: string) {
  if (state.mode === "cloud") {
    const res = await api<{ ok: boolean; persons: Person[] }>(`/api/images/${encodeURIComponent(id)}`, { method: "DELETE" });
    const urls = { ...state.urls };
    delete urls[id];
    set({ images: state.images.filter((i) => i.id !== id), urls, persons: res.persons });
    refresh().catch(() => {});
    return;
  }
  await idbDelete(id);
  const urls = { ...state.urls };
  if (urls[id]) URL.revokeObjectURL(urls[id]);
  delete urls[id];
  const persons = state.persons.map((p) => {
    const photos = { ...p.photos };
    (Object.keys(photos) as PhotoSlot[]).forEach((k) => photos[k] === id && delete photos[k]);
    const gallery = p.gallery.map((g) => (g.imageId === id ? { ...g, imageId: undefined } : g));
    const extraSections = p.extraSections.map((s) => (s.imageId === id ? { ...s, imageId: undefined } : s));
    return { ...p, photos, gallery, extraSections };
  });
  write(LS.persons, persons);
  set({ images: state.images.filter((i) => i.id !== id), urls, persons });
  localLog("حذف تصویر");
}

export async function assignImage(personId: string, slot: PhotoSlot, imageId: string | undefined) {
  if (state.mode === "cloud") {
    const { person } = await api<{ person: Person }>(`/api/persons/${encodeURIComponent(personId)}/assign-image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slot, imageId }),
    });
    set({ persons: state.persons.map((x) => (x.id === personId ? person : x)) });
    return;
  }
  const persons = state.persons.map((p) => {
    if (p.id !== personId) return p;
    const photos = { ...p.photos };
    if (imageId) photos[slot] = imageId;
    else delete photos[slot];
    return { ...p, photos, updatedAt: Date.now() };
  });
  localPersistPersons(persons);
  const slotLabel = PHOTO_SLOTS.find((s) => s.key === slot)?.label ?? slot;
  localLog(`${imageId ? "قرار دادن" : "برداشتن"} تصویر در «${slotLabel}»`);
}

export async function autoAssign(personId: string, imageIds: string[]): Promise<{ slot: PhotoSlot; id: string }[]> {
  if (state.mode === "cloud") {
    const res = await api<{ person: Person; placed: { slot: PhotoSlot; id: string }[] }>(
      `/api/persons/${encodeURIComponent(personId)}/auto-assign`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageIds }),
      },
    );
    set({ persons: state.persons.map((x) => (x.id === personId ? res.person : x)) });
    return res.placed;
  }
  const p = state.persons.find((x) => x.id === personId);
  if (!p) return [];
  const photos = { ...p.photos };
  const placed: { slot: PhotoSlot; id: string }[] = [];
  const queue = [...imageIds];
  for (const s of PHOTO_SLOTS) {
    if (!queue.length) break;
    if (!photos[s.key]) {
      const id = queue.shift()!;
      photos[s.key] = id;
      placed.push({ slot: s.key, id });
    }
  }
  localPersistPersons(state.persons.map((x) => (x.id === personId ? { ...x, photos, updatedAt: Date.now() } : x)));
  localLog(`جای‌گذاری خودکار ${placed.length} تصویر برای «${p.fullName}»`);
  return placed;
}

/* ------------------------------------------------------------------ */
/*  Admins                                                             */
/* ------------------------------------------------------------------ */

export async function addAdmin(input: { username: string; password: string; role: Role; perms: Permission[]; persons: "all" | string[] }) {
  if (state.mode === "cloud") {
    const { admin } = await api<{ admin: Admin }>("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    set({ admins: [...state.admins, admin] });
    refresh().catch(() => {});
    return admin;
  }
  if (!input.username.trim() || !input.password) throw new Error("نام کاربری و رمز عبور لازم است");
  if (input.password.length < 4) throw new Error("رمز عبور باید دست‌کم ۴ نویسه باشد");
  if (state.admins.some((a) => a.username.toLowerCase() === input.username.trim().toLowerCase())) throw new Error("این نام کاربری قبلاً وجود دارد");
  const admin: Admin = {
    id: uid(),
    username: input.username.trim(),
    passHash: await localHashPassword(input.username.trim(), input.password),
    role: input.role,
    perms: input.role === "owner" ? [...ALL_PERMS] : input.role === "viewer" ? [] : input.perms,
    persons: input.role === "owner" ? "all" : input.persons,
    createdAt: Date.now(),
    createdBy: state.session?.username,
  };
  localPersistAdmins([...state.admins, admin]);
  localLog(`افزودن مدیر «${admin.username}» (${ROLE_LABELS[admin.role]})`);
  return admin;
}

export async function updateAdmin(id: string, patch: Partial<Pick<Admin, "role" | "perms" | "persons">>) {
  if (state.mode === "cloud") {
    const { admin } = await api<{ admin: Admin }>(`/api/admins/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    set({
      admins: state.admins.map((a) => (a.id === id ? admin : a)),
      session: state.session?.id === id ? admin : state.session,
    });
    return;
  }
  const target = state.admins.find((a) => a.id === id);
  if (!target) return;
  if (target.role === "owner" && patch.role && patch.role !== "owner") {
    if (state.admins.filter((a) => a.role === "owner").length <= 1) {
      throw new Error("آخرین مدیر با کنترل کامل را نمی‌توان تنزل داد");
    }
  }
  const admins = state.admins.map((a) =>
    a.id === id
      ? {
          ...a,
          ...patch,
          perms: patch.role === "owner" ? [...ALL_PERMS] : patch.role === "viewer" ? [] : (patch.perms ?? a.perms),
          persons: patch.role === "owner" ? "all" : (patch.persons ?? a.persons),
        }
      : a,
  );
  localPersistAdmins(admins);
  if (state.session?.id === id) set({ session: admins.find((a) => a.id === id) ?? null });
  localLog("ویرایش دسترسی مدیر");
}

export async function changePassword(id: string, password: string) {
  if (state.mode === "cloud") {
    const res = await api<{ ok: boolean; defaultPasswordWarning?: boolean }>(`/api/admins/${encodeURIComponent(id)}/password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.defaultPasswordWarning !== undefined) set({ defaultPasswordWarning: res.defaultPasswordWarning });
    refresh().catch(() => {});
    return;
  }
  if (password.length < 4) throw new Error("رمز عبور باید دست‌کم ۴ نویسه باشد");
  const admins = await Promise.all(
    state.admins.map(async (a) => (a.id === id ? { ...a, passHash: await localHashPassword(a.username, password) } : a)),
  );
  localPersistAdmins(admins);
  const updated = admins.find((a) => a.id === id);
  if (updated && state.session?.id === id) {
    const defaultPwHash = await localHashPassword("Tariq", "1234");
    set({
      session: updated,
      defaultPasswordWarning: updated.username.toLowerCase() === "tariq" && updated.passHash === defaultPwHash,
    });
  }
  localLog("تغییر رمز عبور");
}

export async function deleteAdmin(id: string) {
  if (state.mode === "cloud") {
    await api(`/api/admins/${encodeURIComponent(id)}`, { method: "DELETE" });
    set({ admins: state.admins.filter((a) => a.id !== id) });
    refresh().catch(() => {});
    return;
  }
  const target = state.admins.find((a) => a.id === id);
  if (!target) return;
  if (state.session?.id === id) throw new Error("نمی‌توانید حساب خودتان را حذف کنید");
  if (target.role === "owner" && state.admins.filter((a) => a.role === "owner").length <= 1) {
    throw new Error("آخرین مدیر با کنترل کامل را نمی‌توان حذف کرد");
  }
  localPersistAdmins(state.admins.filter((a) => a.id !== id));
  localLog(`حذف مدیر «${target.username}»`);
}

/* ------------------------------------------------------------------ */
/*  Bundles & ZIP (one-file export / import)                           */
/* ------------------------------------------------------------------ */

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
async function dataUrlToBlob(dataUrl: string) {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportBundle(kind: "site" | "images"): Promise<Bundle> {
  if (state.mode === "cloud") {
    return api<Bundle>(`/api/backup?kind=${kind}`);
  }
  const usedBy = (id: string) => {
    const out: { person: string; slot: string }[] = [];
    state.persons.forEach((p) => {
      (Object.entries(p.photos) as [PhotoSlot, string][]).forEach(([slot, iid]) => iid === id && out.push({ person: p.fullName, slot }));
      p.extraSections.forEach((s) => s.imageId === id && out.push({ person: p.fullName, slot: `section:${s.title}` }));
    });
    return out;
  };
  const images: Bundle["images"] = [];
  for (const meta of state.images) {
    const rec = await idbGet(meta.id);
    if (!rec) continue;
    images.push({ id: meta.id, name: meta.name, type: meta.type, dataUrl: await blobToDataUrl(rec.blob), usedBy: usedBy(meta.id) });
  }
  const bundle: Bundle = { kind, version: 1, exportedAt: Date.now(), images };
  if (kind === "site") {
    bundle.persons = state.persons;
    bundle.settings = state.settings;
  }
  localLog(kind === "site" ? "دانلود بسته کامل سایت" : "دانلود بسته تصاویر");
  return bundle;
}

export async function importBundle(bundle: Bundle) {
  if (!bundle || bundle.version !== 1) throw new Error("فایل بسته معتبر نیست");
  if (state.mode === "cloud") {
    const data = await api<BootstrapPayload>("/api/backup/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bundle),
    });
    applyBootstrap(data);
    return;
  }
  const urls = { ...state.urls };
  const images = [...state.images];
  for (const img of bundle.images ?? []) {
    if (images.some((i) => i.id === img.id)) continue;
    const blob = await dataUrlToBlob(img.dataUrl);
    const rec: ImageRecord = { id: img.id, name: img.name, type: img.type, size: blob.size, createdAt: Date.now(), blob };
    try {
      await idbPut(rec);
    } catch {
      /* ignore */
    }
    images.unshift({ id: rec.id, name: rec.name, type: rec.type, size: rec.size, createdAt: rec.createdAt });
    urls[rec.id] = URL.createObjectURL(blob);
  }
  let persons = state.persons;
  if (bundle.persons) {
    const incoming = bundle.persons;
    persons = [...state.persons.filter((p) => !incoming.some((q) => q.id === p.id)), ...incoming];
    write(LS.persons, persons);
  }
  let settings = state.settings;
  if (bundle.settings) {
    settings = { ...state.settings, ...bundle.settings };
    write(LS.settings, settings);
  }
  set({ images, urls, persons, settings });
  localLog(`بازیابی بسته (${bundle.images?.length ?? 0} تصویر${bundle.persons ? `، ${bundle.persons.length} شخص` : ""})`);
}

const extOf = (type: string, name: string) => {
  const m = /\.(jpe?g|png|webp|gif|avif)$/i.exec(name);
  if (m) return m[1].toLowerCase().replace("jpeg", "jpg");
  return type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
};

async function fetchImageBlob(meta: ImageMeta): Promise<Blob | null> {
  if (state.mode === "cloud") {
    const res = await fetch(imageUrl(meta.id));
    if (!res.ok) return null;
    return res.blob();
  }
  const rec = await idbGet(meta.id);
  return rec?.blob ?? null;
}

export async function exportZip(): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const lines: string[] = [
    "PICTURE MAP — which picture goes where",
    "======================================",
    "",
    "Folder layout:  persons/<page-slug>/<slot>.<ext>",
    "Slots: hero (3D box portrait), avatar (small square), g1 (large gallery tile), g2, g3, g4",
    "",
    "To restore: Control panel → پشتیبان‌گیری → انتخاب فایل بسته → choose this .zip",
    "Pictures are placed automatically into the exact slot of each person by folder + file name.",
    "",
  ];
  const library = zip.folder("library")!;
  const blobCache = new Map<string, { meta: ImageMeta; blob: Blob }>();

  for (const meta of state.images) {
    const blob = await fetchImageBlob(meta);
    if (!blob) continue;
    blobCache.set(meta.id, { meta, blob });
    library.file(`${meta.id}-${meta.name}`, blob);
  }
  for (const p of state.persons) {
    lines.push(`• ${p.fullName}  →  persons/${p.slug}/`);
    for (const slot of PHOTO_SLOTS) {
      const id = p.photos[slot.key];
      const item = id ? blobCache.get(id) : undefined;
      if (!item) {
        lines.push(`    ${slot.key.padEnd(6)}  (empty)`);
        continue;
      }
      const ext = extOf(item.meta.type, item.meta.name);
      zip.file(`persons/${p.slug}/${slot.key}.${ext}`, item.blob);
      lines.push(`    ${slot.key.padEnd(6)}  ${slot.key}.${ext}   ← ${slot.label}`);
    }
    lines.push("");
  }
  zip.file("README.txt", lines.join("\n"));
  if (can("backup")) {
    zip.file("site.json", JSON.stringify(await exportBundle("site")));
  }
  return zip.generateAsync({ type: "blob" });
}

export async function importZip(file: File, targetPersonId?: string) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  let placed = 0;
  let added = 0;

  const site = zip.file("site.json");
  if (site && can("backup")) {
    try {
      await importBundle(JSON.parse(await site.async("string")) as Bundle);
    } catch {
      /* continue with raw image files */
    }
  }

  const slotKeys = PHOTO_SLOTS.map((s) => s.key);
  const loose: string[] = [];
  const entries = Object.values(zip.files).filter(
    (f) => !f.dir && /\.(jpe?g|png|webp|gif|avif)$/i.test(f.name) && !f.name.startsWith("library/"),
  );
  for (const entry of entries) {
    const blob = await entry.async("blob");
    const base = entry.name.split("/").pop()!;
    const type = base.toLowerCase().endsWith(".png")
      ? "image/png"
      : base.toLowerCase().endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
    const meta = await addImage(new File([blob], base, { type }));
    added++;
    const m = /^persons\/([^/]+)\/([a-z0-9]+)\./i.exec(entry.name);
    const slotFromName = slotKeys.find((k) => new RegExp(`(^|[-_])${k}\\.`, "i").test(base));
    if (m && slotKeys.includes(m[2] as PhotoSlot)) {
      let decodedSlug = m[1];
      try {
        decodedSlug = decodeURIComponent(m[1]);
      } catch {
        /* keep raw */
      }
      const person = state.persons.find((p) => p.slug === decodedSlug);
      if (person && canEditPerson(person.id)) {
        await assignImage(person.id, m[2] as PhotoSlot, meta.id);
        placed++;
        continue;
      }
    }
    if (slotFromName && targetPersonId && canEditPerson(targetPersonId)) {
      await assignImage(targetPersonId, slotFromName, meta.id);
      placed++;
      continue;
    }
    loose.push(meta.id);
  }
  if (loose.length && targetPersonId && canEditPerson(targetPersonId)) {
    placed += (await autoAssign(targetPersonId, loose)).length;
  }
  if (state.mode === "cloud") await refresh();
  return { added, placed };
}

export function downloadBlob(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function downloadJSON(name: string, data: unknown) {
  downloadBlob(name, new Blob([JSON.stringify(data)], { type: "application/json" }));
}

export async function resetAll() {
  if (state.mode === "cloud") {
    const data = await api<BootstrapPayload>("/api/reset", { method: "POST" });
    applyBootstrap(data);
    return;
  }
  Object.values(LS).forEach((k) => localStorage.removeItem(k));
  location.reload();
}
