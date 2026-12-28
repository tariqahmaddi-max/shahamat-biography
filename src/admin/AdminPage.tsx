import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  ALL_PERMS,
  PERM_LABELS,
  PHOTO_SLOTS,
  ROLE_LABELS,
  THEMES,
  addAdmin,
  addImage,
  assignImage,
  autoAssign,
  blankPerson,
  can,
  canEditPerson,
  changeOwnPassword,
  changePassword,
  deleteAdmin,
  deleteImage,
  deletePerson,
  downloadBlob,
  downloadJSON,
  duplicatePerson,
  exportBundle,
  exportZip,
  imageUrl,
  importBundle,
  importZip,
  login,
  logout,
  normFa,
  photoUrl,
  refresh,
  resetAll,
  savePerson,
  saveSettings,
  setPublished,
  updateAdmin,
  useStore,
  type Achievement,
  type Admin,
  type Bundle,
  type Permission,
  type Person,
  type PhotoSlot,
  type Role,
  type Theme,
} from "../store/db";
import { toFa } from "../data";

/* ------------------------------------------------------------------ */
/*  Shared UI bits                                                     */
/* ------------------------------------------------------------------ */

const inp =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-bone outline-none transition placeholder:text-bone/30 focus:border-gold/60 focus:bg-white/[0.06]";
const btn =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40";
const btnGold = `${btn} bg-gold text-ink hover:bg-gold-soft`;
const btnGhost = `${btn} border border-white/10 bg-white/[0.04] text-bone hover:bg-white/10`;
const btnDanger = `${btn} border border-red-400/30 bg-red-500/10 text-red-200 hover:bg-red-500/20`;

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-bone/70">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-bone/40">{hint}</span>}
    </label>
  );
}

function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`glass rounded-3xl p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          {title && <h3 className="text-lg font-black">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Toast({ toast }: { toast: { msg: string; err?: boolean } | null }) {
  if (!toast) return null;
  return (
    <div
      role="status"
      className={`fixed bottom-6 start-1/2 z-[80] -translate-x-1/2 rounded-full px-5 py-3 text-sm font-bold shadow-2xl ${
        toast.err ? "border border-red-400/40 bg-red-950/95 text-red-100" : "bg-gold text-ink"
      }`}
    >
      {toast.msg}
    </div>
  );
}

function useToast() {
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const t = useRef<number | null>(null);
  const show = (msg: string, err = false) => {
    setToast({ msg, err });
    if (t.current) window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setToast(null), err ? 4000 : 2600);
  };
  return { toast, show };
}

type SelectOption = string | { value: string; label: string };
type FieldSpec<T> = {
  key: keyof T & string;
  label: string;
  type?: "text" | "textarea" | "number" | "select";
  options?: SelectOption[];
  full?: boolean;
};

function ArrayEditor<T extends Record<string, unknown>>({
  items,
  onChange,
  schema,
  blank,
  addLabel = "افزودن مورد",
  max,
  renderPreview,
}: {
  items: T[];
  onChange: (next: T[]) => void;
  schema: FieldSpec<T>[];
  blank: () => T;
  addLabel?: string;
  max?: number;
  renderPreview?: (item: T) => ReactNode;
}) {
  const update = (i: number, key: keyof T, value: unknown) => onChange(items.map((it, k) => (k === i ? { ...it, [key]: value } : it)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-gold">مورد {toFa(i + 1)}</span>
            <div className="flex gap-1">
              <button type="button" disabled={i === 0} className={`${btnGhost} px-2 py-1 text-xs`} onClick={() => move(i, -1)} aria-label="بالا">↑</button>
              <button type="button" disabled={i === items.length - 1} className={`${btnGhost} px-2 py-1 text-xs`} onClick={() => move(i, 1)} aria-label="پایین">↓</button>
              <button type="button" className={`${btnDanger} px-2 py-1 text-xs`} onClick={() => onChange(items.filter((_, k) => k !== i))}>حذف</button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {schema.map((f) => (
              <div key={f.key} className={f.full || f.type === "textarea" ? "md:col-span-2" : ""}>
                <Field label={f.label}>
                  {f.type === "textarea" ? (
                    <textarea className={`${inp} min-h-[84px]`} value={String(it[f.key] ?? "")} onChange={(e) => update(i, f.key, e.target.value)} />
                  ) : f.type === "select" ? (
                    <select className={inp} value={String(it[f.key] ?? "")} onChange={(e) => update(i, f.key, e.target.value)}>
                      {f.options?.map((o) => {
                        const val = typeof o === "string" ? o : o.value;
                        const lbl = typeof o === "string" ? o : o.label;
                        return (
                          <option key={val} value={val}>
                            {lbl}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <input
                      className={inp}
                      type={f.type === "number" ? "number" : "text"}
                      min={f.type === "number" ? 0 : undefined}
                      value={String(it[f.key] ?? "")}
                      onChange={(e) => update(i, f.key, f.type === "number" ? Math.max(0, Number(e.target.value) || 0) : e.target.value)}
                    />
                  )}
                </Field>
              </div>
            ))}
          </div>
          {renderPreview?.(it)}
        </div>
      ))}
      <button type="button" className={btnGhost} disabled={!!max && items.length >= max} onClick={() => onChange([...items, blank()])}>
        ＋ {addLabel}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Login                                                              */
/* ------------------------------------------------------------------ */

function Login() {
  const s = useStore();
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const res = await login(u, p);
    setBusy(false);
    if (!res.ok) setErr(res.error || "نام کاربری یا رمز عبور درست نیست");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-4 text-bone">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(230,180,80,0.14),transparent_60%)]" />
      <form onSubmit={submit} className="glass relative w-full max-w-md rounded-[2rem] p-8">
        <div className="mb-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-gold to-[#8a5d17] text-xl font-black text-ink">✦</span>
          <h1 className="mt-4 text-2xl font-black">پنل کنترل</h1>
          <p className="mt-1 text-sm text-bone/50">برای مدیریت صفحات، تصاویر و مدیران وارد شوید</p>
          <span className={`mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] ${s.mode === "cloud" ? "border-jade/30 bg-jade/10 text-jade" : "border-gold/30 bg-gold/10 text-gold"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${s.mode === "cloud" ? "bg-jade" : "bg-gold"}`} />
            {s.mode === "cloud" ? "متصل به سرور ابری" : "حالت محلی مرورگر"}
          </span>
        </div>
        <div className="space-y-4">
          <Field label="نام کاربری">
            <input className={inp} dir="ltr" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" required />
          </Field>
          <Field label="رمز عبور">
            <input className={inp} dir="ltr" type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
          </Field>
          {err && <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{err}</p>}
          <button className={`${btnGold} w-full py-3`} disabled={busy}>
            {busy ? "در حال بررسی…" : "ورود"}
          </button>
        </div>
        <a href="#/" className="mt-6 block text-center text-xs text-bone/40 hover:text-gold">← بازگشت به سایت</a>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Own password card (for every admin)                                */
/* ------------------------------------------------------------------ */

function OwnPasswordCard({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 4) return toast("رمز عبور جدید باید دست‌کم ۴ نویسه باشد", true);
    if (next !== confirmPw) return toast("تکرار رمز عبور یکسان نیست", true);
    setBusy(true);
    try {
      await changeOwnPassword(cur, next);
      setCur("");
      setNext("");
      setConfirmPw("");
      toast("رمز عبور شما با موفقیت تغییر کرد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در تغییر رمز عبور", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="تغییر رمز عبور من">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-4 md:items-end">
        <Field label="رمز فعلی">
          <input className={inp} dir="ltr" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required />
        </Field>
        <Field label="رمز جدید">
          <input className={inp} dir="ltr" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
        </Field>
        <Field label="تکرار رمز جدید">
          <input className={inp} dir="ltr" type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} autoComplete="new-password" required />
        </Field>
        <button className={btnGold} disabled={busy || !cur || !next || !confirmPw}>
          {busy ? "در حال ثبت…" : "ذخیره رمز جدید"}
        </button>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Dashboard                                                          */
/* ------------------------------------------------------------------ */

function Dashboard({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const published = s.persons.filter((p) => p.published).length;
  const withHero = s.persons.filter((p) => p.photos.hero).length;
  const tiles = [
    { k: toFa(s.persons.length), v: "صفحه شخصیت", sub: `${toFa(published)} منتشرشده` },
    { k: toFa(s.images.length), v: "تصویر در کتابخانه", sub: `${toFa(withHero)} صفحه با پرتره` },
    { k: can("admins") ? toFa(s.admins.length) : "—", v: "مدیر", sub: can("admins") ? `${toFa(s.admins.filter((a) => a.role === "owner").length)} کنترل کامل` : ROLE_LABELS[s.session!.role] },
    { k: s.log[0] ? new Date(s.log[0].t).toLocaleDateString("fa-AF") : "—", v: "آخرین فعالیت", sub: s.log[0]?.what ?? "" },
  ];

  return (
    <div className="space-y-6">
      {s.defaultPasswordWarning && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-gold/40 bg-gold/10 p-5">
          <div>
            <p className="font-black text-gold">توصیه امنیتی: رمز پیش‌فرض «1234» هنوز فعال است</p>
            <p className="mt-1 text-xs leading-6 text-bone/75">
              سایت اکنون روی سرور ابری برای همه باز است؛ از بخش «تغییر رمز عبور من» در پایین، یک رمز قوی تنظیم کنید.
            </p>
          </div>
          <a href="#own-password" onClick={(e) => { e.preventDefault(); document.getElementById("own-password")?.scrollIntoView({ behavior: "smooth" }); }} className={btnGold}>
            تغییر رمز
          </a>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.v} className="glass rounded-3xl p-6">
            <p className="text-3xl font-black text-gold">{t.k}</p>
            <p className="mt-2 font-bold">{t.v}</p>
            <p className="mt-1 truncate text-xs text-bone/50">{t.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="شروع سریع" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { h: "#/edit", t: "ویرایش روی صفحه", d: "صفحه را ببینید و روی هر متن یا عکس بزنید تا ویرایش شود", on: can("persons") },
              { h: "#/admin/persons/new", t: "افزودن شخصیت جدید", d: "صفحه زندگی‌نامه تازه با همان طراحی", on: can("persons") },
              { h: "#/admin/images", t: "بارگذاری تصاویر", d: "عکس‌ها را بالا بگذارید و در جای درست بنشانید", on: can("images") },
              { h: "#/admin/admins", t: "افزودن مدیر", d: "با سطح دسترسی دلخواه", on: can("admins") },
              { h: "#/admin/backup", t: "دانلود بسته کامل", d: "همه صفحات و تصاویر در یک فایل", on: can("backup") },
              { h: "#/admin/guide", t: "راهنما", d: "کدام عکس کجا می‌رود و مدیریت دانشنامه", on: true },
            ]
              .filter((x) => x.on)
              .map((x) => (
                <a key={x.h} href={x.h} className="edge-light rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:bg-white/[0.06]">
                  <p className="font-bold">{x.t}</p>
                  <p className="mt-1 text-xs text-bone/50">{x.d}</p>
                </a>
              ))}
          </div>
        </Card>
        <Card title="فعالیت‌های اخیر">
          <ul className="space-y-3 text-sm">
            {s.log.slice(0, 8).map((l, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                <span>
                  <span className="block">{l.what}</span>
                  <span className="text-[11px] text-bone/40">
                    {l.who} · {new Date(l.t).toLocaleString("fa-AF")}
                  </span>
                </span>
              </li>
            ))}
            {!s.log.length && <li className="text-bone/40">هنوز فعالیتی ثبت نشده است.</li>}
          </ul>
        </Card>
      </div>

      <div id="own-password">
        <OwnPasswordCard toast={toast} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Persons list                                                       */
/* ------------------------------------------------------------------ */

function PersonsList({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const nq = normFa(q);
  const list = s.persons.filter((p) => !nq || normFa(p.fullName + " " + p.role + " " + p.tags.join(" ")).includes(nq));

  const run = async (id: string, fn: () => Promise<unknown>, okMsg: string) => {
    setBusyId(id);
    try {
      await fn();
      toast(okMsg);
    } catch (ex) {
      toast((ex as Error).message || "عملیات انجام نشد", true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input className={`${inp} max-w-xs`} placeholder="جست‌وجو…" value={q} onChange={(e) => setQ(e.target.value)} />
        {can("persons") && <a href="#/admin/persons/new" className={btnGold}>＋ شخصیت جدید</a>}
      </div>
      <div className="grid gap-4">
        {list.map((p) => {
          const hero = photoUrl(p, "hero", s.urls);
          const editable = canEditPerson(p.id);
          const busy = busyId === p.id;
          return (
            <div key={p.id} className="glass flex flex-wrap items-center gap-4 rounded-3xl p-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-ink-3">
                {hero ? (
                  <img src={hero} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-xl font-black text-gold">{p.name.slice(0, 1) || "✦"}</span>
                )}
              </div>
              <div className="min-w-[200px] flex-1">
                <p className="font-black">{p.fullName || "(بدون نام)"}</p>
                <p className="truncate text-xs text-bone/50">{p.role}</p>
                <p className="mt-1 flex flex-wrap gap-2 text-[11px]">
                  <span className={`rounded-full px-2 py-0.5 ${p.published ? "bg-jade/15 text-jade" : "bg-white/10 text-bone/60"}`}>
                    {p.published ? "منتشرشده" : "پیش‌نویس"}
                  </span>
                  {s.settings.featuredId === p.id && <span className="rounded-full bg-gold/15 px-2 py-0.5 text-gold">صفحه اصلی</span>}
                  <span className="text-bone/40" dir="ltr">/#/p/{p.slug}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={`#/p/${p.slug}`} className={btnGhost}>مشاهده</a>
                {editable && <a href={`#/edit/${p.id}`} className={btnGold}>ویرایش روی صفحه</a>}
                {editable && <a href={`#/admin/persons/${p.id}`} className={btnGhost}>فرم کامل</a>}
                {can("publish") && editable && (
                  <button
                    type="button"
                    disabled={busy}
                    className={btnGhost}
                    onClick={() => run(p.id, () => setPublished(p.id, !p.published), p.published ? "پیش‌نویس شد" : "منتشر شد")}
                  >
                    {p.published ? "پیش‌نویس کن" : "منتشر کن"}
                  </button>
                )}
                {can("settings") && s.settings.featuredId !== p.id && (
                  <button
                    type="button"
                    disabled={busy}
                    className={btnGhost}
                    onClick={() => run(p.id, () => saveSettings({ featuredId: p.id }), "به‌عنوان صفحه اصلی تنظیم شد")}
                  >
                    صفحه اصلی
                  </button>
                )}
                {can("persons") && (
                  <button type="button" disabled={busy} className={btnGhost} onClick={() => run(p.id, () => duplicatePerson(p.id), "کپی ساخته شد")}>
                    کپی
                  </button>
                )}
                {editable && s.persons.length > 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    className={btnDanger}
                    onClick={() => {
                      if (confirm(`صفحه «${p.fullName}» حذف شود؟`)) run(p.id, () => deletePerson(p.id), "حذف شد");
                    }}
                  >
                    حذف
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {!list.length && <p className="text-sm text-bone/50">موردی یافت نشد.</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Person full editor                                                 */
/* ------------------------------------------------------------------ */

const TABS = [
  ["basic", "پایه"],
  ["bio", "زندگی‌نامه"],
  ["more", "اطلاعات بیشتر"],
  ["photos", "تصاویر و گالری"],
  ["stats", "آمار"],
  ["praise", "ستایش‌ها"],
  ["facts", "نکته‌ها"],
  ["timeline", "مسیر"],
  ["achievements", "دستاوردها"],
  ["quotes", "سخنان"],
  ["sources", "منابع"],
] as const;
type Tab = (typeof TABS)[number][0];

function SlotPicker({
  slot,
  label,
  hint,
  value,
  onChange,
  toast,
}: {
  slot: PhotoSlot;
  label: string;
  hint: string;
  value?: string;
  onChange: (id?: string) => void;
  toast: (m: string, err?: boolean) => void;
}) {
  const s = useStore();
  const url = imageUrl(value, s.urls);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const meta = await addImage(f);
      onChange(meta.id);
      toast("تصویر بارگذاری و در این جایگاه قرار گرفت");
    } catch (ex) {
      toast((ex as Error).message || "خطا در بارگذاری تصویر", true);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  return (
    <div className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div className={`h-24 shrink-0 overflow-hidden rounded-xl bg-ink-3 ${slot === "hero" ? "w-20" : "w-24"}`}>
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-xs text-bone/30">خالی</span>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{label}</p>
        <p className="mt-1 text-[11px] leading-5 text-bone/45">{hint}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className={`${inp} max-w-[220px] py-1.5`} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
            <option value="">— انتخاب از کتابخانه —</option>
            {s.images.map((im) => (
              <option key={im.id} value={im.id}>
                {im.name}
              </option>
            ))}
          </select>
          {can("images") && (
            <button type="button" disabled={busy} className={`${btnGhost} py-1.5`} onClick={() => fileRef.current?.click()}>
              {busy ? "…" : "بارگذاری"}
            </button>
          )}
          {value && (
            <button type="button" className={`${btnDanger} py-1.5`} onClick={() => onChange(undefined)}>
              برداشتن
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
        </div>
      </div>
    </div>
  );
}

function PersonEditor({ id, toast }: { id: string; toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const isNew = id === "new";
  const existing = isNew ? undefined : s.persons.find((p) => p.id === id);

  // All hooks declared unconditionally before any early returns
  const [draft, setDraft] = useState<Person>(() => existing ?? blankPerson());
  const [tagsText, setTagsText] = useState(() => (existing?.tags ?? []).join("، "));
  const [bioText, setBioText] = useState(() => (existing?.bio ?? [""]).join("\n\n"));
  const [tab, setTab] = useState<Tab>("basic");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const bulkRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (existing && !dirty) {
      setDraft(existing);
      setTagsText(existing.tags.join("، "));
      setBioText(existing.bio.join("\n\n"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.updatedAt, id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof Person>(k: K, v: Person[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setDirty(true);
  };

  if (!isNew && !existing) {
    return (
      <Card>
        <p className="font-bold">چنین صفحه‌ای یافت نشد.</p>
        <a href="#/admin/persons" className={`${btnGhost} mt-4`}>بازگشت به فهرست اشخاص</a>
      </Card>
    );
  }
  if (!isNew && !canEditPerson(id)) return <p className="text-sm text-red-300">شما اجازه ویرایش این صفحه را ندارید.</p>;
  if (isNew && !can("persons")) return <p className="text-sm text-red-300">شما اجازه ایجاد صفحه ندارید.</p>;

  const save = async () => {
    if (saving) return;
    if (!draft.name.trim()) {
      toast("نام را وارد کنید", true);
      setTab("basic");
      return;
    }
    const tags = tagsText
      .split(/[,،]/)
      .map((x) => x.trim())
      .filter(Boolean);
    const bio = bioText.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    const payload: Person = { ...draft, tags, bio: bio.length ? bio : [""] };

    setSaving(true);
    try {
      const saved = await savePerson(payload);
      setDraft(saved);
      setTagsText(saved.tags.join("، "));
      setBioText(saved.bio.join("\n\n"));
      setDirty(false);
      toast(s.mode === "cloud" ? "ذخیره شد و روی سرور ابری ثبت گردید" : "ذخیره شد");
      if (isNew) location.hash = `#/admin/persons/${saved.id}`;
    } catch (ex) {
      toast((ex as Error).message || "خطا در ذخیره", true);
    } finally {
      setSaving(false);
    }
  };

  const bulkUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const ids: string[] = [];
      for (const f of files) ids.push((await addImage(f)).id);
      const photos = { ...draft.photos };
      const queue = [...ids];
      for (const sl of PHOTO_SLOTS) {
        if (!queue.length) break;
        if (!photos[sl.key]) photos[sl.key] = queue.shift();
      }
      set("photos", photos);
      toast(`${toFa(ids.length - queue.length)} تصویر جای‌گذاری شد — روی «ذخیره» بزنید`);
    } catch (ex) {
      toast((ex as Error).message || "خطا در بارگذاری تصاویر", true);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const imageOptions: SelectOption[] = [{ value: "", label: "— بدون تصویر —" }, ...s.images.map((i) => ({ value: i.id, label: i.name }))];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black">{isNew ? "شخصیت جدید" : `ویرایش: ${existing!.fullName}`}</h2>
          {!isNew && (
            <div className="mt-1 flex gap-4 text-xs">
              <a href={`#/p/${existing!.slug}`} className="text-gold hover:underline">مشاهده صفحه ↗</a>
              <a href={`#/edit/${existing!.id}`} className="text-jade hover:underline">ویرایش روی صفحه ✎</a>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {dirty && <span className="text-xs text-gold">تغییرات ذخیره‌نشده</span>}
          <button type="button" disabled={saving} className={btnGold} onClick={save}>
            {saving ? "در حال ذخیره…" : "ذخیره"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${tab === k ? "bg-gold text-ink" : "text-bone/70 hover:bg-white/5"}`}>
            {l}
          </button>
        ))}
      </div>

      <Card>
        {tab === "basic" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="عنوان / لقب (مثلاً الحاج مولوی)">
              <input className={inp} value={draft.honorific} onChange={(e) => set("honorific", e.target.value)} />
            </Field>
            <Field label="نام *">
              <input className={inp} value={draft.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="نام کامل (برای عنوان صفحه)" hint="اگر خالی بماند از لقب + نام ساخته می‌شود">
              <input className={inp} value={draft.fullName} onChange={(e) => set("fullName", e.target.value)} />
            </Field>
            <Field label="سمت / نقش">
              <input className={inp} value={draft.role} onChange={(e) => set("role", e.target.value)} />
            </Field>
            <Field label="کشور">
              <input className={inp} value={draft.country} onChange={(e) => set("country", e.target.value)} />
            </Field>
            <Field label="نشانی صفحه (slug)" hint="لاتین یا فارسی؛ خالی = خودکار">
              <input className={inp} dir="ltr" value={draft.slug} onChange={(e) => set("slug", e.target.value)} />
            </Field>
            <div className="md:col-span-2">
              <Field label="معرفی کوتاه (زیر عنوان)">
                <textarea className={`${inp} min-h-[90px]`} value={draft.tagline} onChange={(e) => set("tagline", e.target.value)} />
              </Field>
            </div>
            <Field label="رنگ‌مایه صفحه">
              <select className={inp} value={draft.theme} onChange={(e) => set("theme", e.target.value as Theme)}>
                {(Object.keys(THEMES) as Theme[]).map((t) => (
                  <option key={t} value={t}>
                    {THEMES[t].label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="برچسب‌ها (با ویرگول جدا کنید)">
              <input
                className={inp}
                value={tagsText}
                placeholder="افغانستان، آموزش، فرهنگ"
                onChange={(e) => {
                  setTagsText(e.target.value);
                  setDirty(true);
                }}
              />
            </Field>
            <label className="flex items-center gap-3 text-sm md:col-span-2">
              <input type="checkbox" className="h-4 w-4 accent-[#e6b450]" checked={draft.published} disabled={!can("publish")} onChange={(e) => set("published", e.target.checked)} />
              منتشر شود (در غیر این صورت فقط مدیران می‌بینند)
            </label>
          </div>
        )}

        {tab === "bio" && (
          <div className="space-y-5">
            <Field label="متن زندگی‌نامه" hint="هر پاراگراف را با یک خط خالی جدا کنید">
              <textarea
                className={`${inp} min-h-[260px] leading-8`}
                value={bioText}
                onChange={(e) => {
                  setBioText(e.target.value);
                  setDirty(true);
                }}
              />
            </Field>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#e6b450]"
                checked={!!draft.epigraph}
                onChange={(e) => set("epigraph", e.target.checked ? { lines: ["", "", "", ""], note: "" } : null)}
              />
              کارت شعر / سخن برگزیده نمایش داده شود
            </label>
            {draft.epigraph && (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="مصراع‌ها (هر خط یک مصراع)">
                  <textarea className={`${inp} min-h-[140px]`} value={draft.epigraph.lines.join("\n")} onChange={(e) => set("epigraph", { ...draft.epigraph!, lines: e.target.value.split("\n") })} />
                </Field>
                <Field label="توضیح زیر کارت">
                  <textarea className={`${inp} min-h-[140px]`} value={draft.epigraph.note} onChange={(e) => set("epigraph", { ...draft.epigraph!, note: e.target.value })} />
                </Field>
              </div>
            )}
          </div>
        )}

        {tab === "more" && (
          <div className="space-y-4">
            <p className="text-sm text-bone/60">این بخش‌ها زیر زندگی‌نامه با عنوان «اطلاعات بیشتر» نمایش داده می‌شوند؛ برای تحصیلات، خانواده، آثار، جوایز، سفرها و هر موضوع دیگر.</p>
            <ArrayEditor
              items={draft.extraSections as unknown as Record<string, unknown>[]}
              onChange={(n) => set("extraSections", n as unknown as Person["extraSections"])}
              schema={[
                { key: "title", label: "عنوان بخش", full: true },
                { key: "body", label: "متن (پاراگراف‌ها با خط جدید)", type: "textarea" },
                { key: "imageId", label: "تصویر (اختیاری)", type: "select", options: imageOptions, full: true },
              ]}
              blank={() => ({ title: "", body: "", imageId: "" })}
              addLabel="افزودن بخش"
              renderPreview={(it) => {
                const src = imageUrl(String(it.imageId ?? ""), s.urls);
                return src ? <img src={src} alt="" className="mt-3 h-28 rounded-xl object-cover" /> : null;
              }}
            />
          </div>
        )}

        {tab === "photos" && (
          <div className="space-y-5">
            {can("images") && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/30 bg-gold/5 p-4">
                <div>
                  <p className="font-bold">جای‌گذاری خودکار</p>
                  <p className="text-xs text-bone/55">چند عکس را یک‌جا انتخاب کنید؛ به ترتیب در جایگاه‌های خالی قرار می‌گیرند: پرتره اصلی ← آواتار ← گالری ۱ تا ۴.</p>
                </div>
                <button type="button" disabled={uploading} className={btnGold} onClick={() => bulkRef.current?.click()}>
                  {uploading ? "در حال بارگذاری…" : "انتخاب چند عکس"}
                </button>
                <input ref={bulkRef} type="file" accept="image/*" multiple className="hidden" onChange={bulkUpload} />
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {PHOTO_SLOTS.map((sl) => (
                <SlotPicker
                  key={sl.key}
                  slot={sl.key}
                  label={sl.label}
                  hint={sl.hint}
                  value={draft.photos[sl.key]}
                  toast={toast}
                  onChange={(iid) => {
                    const photos = { ...draft.photos };
                    if (iid) photos[sl.key] = iid;
                    else delete photos[sl.key];
                    set("photos", photos);
                  }}
                />
              ))}
            </div>
            <h4 className="pt-2 font-bold">عنوان و زیرنویس کاشی‌های گالری</h4>
            <ArrayEditor
              items={draft.gallery as unknown as Record<string, unknown>[]}
              onChange={(n) => set("gallery", n as unknown as Person["gallery"])}
              schema={[{ key: "title", label: "عنوان" }, { key: "caption", label: "زیرنویس" }]}
              blank={() => ({ title: "", caption: "" })}
              addLabel="افزودن کاشی"
              max={4}
            />
          </div>
        )}

        {tab === "stats" && (
          <div className="space-y-8">
            <div>
              <h4 className="mb-3 font-bold">ارقام بزرگ (با شمارنده)</h4>
              <ArrayEditor
                items={draft.stats as unknown as Record<string, unknown>[]}
                onChange={(n) => set("stats", n as unknown as Person["stats"])}
                schema={[{ key: "value", label: "عدد", type: "number" }, { key: "label", label: "برچسب" }, { key: "note", label: "توضیح", full: true }]}
                blank={() => ({ value: 0, label: "", note: "" })}
              />
            </div>
            <div>
              <h4 className="mb-3 font-bold">سه عدد کوچک زیر عنوان صفحه</h4>
              <ArrayEditor
                items={draft.miniStats as unknown as Record<string, unknown>[]}
                onChange={(n) => set("miniStats", n as unknown as Person["miniStats"])}
                schema={[{ key: "k", label: "عدد (مثلاً ۷۳)" }, { key: "v", label: "برچسب" }]}
                blank={() => ({ k: "", v: "" })}
                max={3}
              />
            </div>
          </div>
        )}

        {tab === "praise" && (
          <ArrayEditor
            items={draft.praise as unknown as Record<string, unknown>[]}
            onChange={(n) => set("praise", n as unknown as Person["praise"])}
            schema={[{ key: "text", label: "متن ستایش", type: "textarea" }, { key: "who", label: "گوینده" }, { key: "title", label: "سمت گوینده" }, { key: "where", label: "مناسبت / تاریخ", full: true }]}
            blank={() => ({ text: "", who: "", title: "", where: "" })}
            addLabel="افزودن ستایش"
          />
        )}

        {tab === "facts" && (
          <ArrayEditor
            items={draft.facts as unknown as Record<string, unknown>[]}
            onChange={(n) => set("facts", n as unknown as Person["facts"])}
            schema={[{ key: "icon", label: "ایموجی / نماد" }, { key: "title", label: "عنوان" }, { key: "text", label: "متن", type: "textarea" }]}
            blank={() => ({ icon: "✦", title: "", text: "" })}
            addLabel="افزودن نکته"
          />
        )}

        {tab === "timeline" && (
          <ArrayEditor
            items={draft.timeline as unknown as Record<string, unknown>[]}
            onChange={(n) => set("timeline", n as unknown as Person["timeline"])}
            schema={[{ key: "date", label: "تاریخ (مثلاً اسد ۱۴۰۱)" }, { key: "title", label: "عنوان" }, { key: "text", label: "شرح", type: "textarea" }]}
            blank={() => ({ date: "", title: "", text: "" })}
            addLabel="افزودن رویداد"
          />
        )}

        {tab === "achievements" && (
          <ArrayEditor
            items={draft.achievements as unknown as Record<string, unknown>[]}
            onChange={(n) => set("achievements", n as unknown as Person["achievements"])}
            schema={[
              { key: "no", label: "شماره (مثلاً ۰۱)" },
              { key: "title", label: "عنوان" },
              { key: "status", label: "وضعیت", type: "select", options: ["انجام شده", "در جریان", "تعهد"] },
              { key: "text", label: "شرح", type: "textarea" },
            ]}
            blank={() => ({ no: toFa(draft.achievements.length + 1).padStart(2, "۰"), title: "", text: "", status: "انجام شده" as Achievement["status"] })}
            addLabel="افزودن دستاورد"
          />
        )}

        {tab === "quotes" && (
          <ArrayEditor
            items={draft.quotes as unknown as Record<string, unknown>[]}
            onChange={(n) => set("quotes", n as unknown as Person["quotes"])}
            schema={[{ key: "text", label: "سخن", type: "textarea" }, { key: "source", label: "منبع / مناسبت", full: true }]}
            blank={() => ({ text: "", source: "" })}
            addLabel="افزودن سخن"
          />
        )}

        {tab === "sources" && (
          <ArrayEditor
            items={draft.sources as unknown as Record<string, unknown>[]}
            onChange={(n) => set("sources", n as unknown as Person["sources"])}
            schema={[{ key: "label", label: "عنوان منبع" }, { key: "url", label: "پیوند (URL)" }]}
            blank={() => ({ label: "", url: "" })}
            addLabel="افزودن منبع"
          />
        )}
      </Card>

      <div className="flex justify-end">
        <button type="button" disabled={saving} className={btnGold} onClick={save}>
          {saving ? "در حال ذخیره…" : "ذخیره تغییرات"}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Images                                                             */
/* ------------------------------------------------------------------ */

function ImagesPanel({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const autoRef = useRef<HTMLInputElement>(null);
  const zipRef = useRef<HTMLInputElement>(null);
  const editablePersons = useMemo(() => s.persons.filter((p) => canEditPerson(p.id)), [s.persons, s.session]);
  const [target, setTarget] = useState(editablePersons[0]?.id ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editablePersons.some((p) => p.id === target)) {
      setTarget(editablePersons[0]?.id ?? "");
    }
  }, [editablePersons, target]);

  const usage = useMemo(() => {
    const m: Record<string, string[]> = {};
    s.persons.forEach((p) => {
      (Object.entries(p.photos) as [PhotoSlot, string][]).forEach(([slot, id]) => {
        if (id) (m[id] ||= []).push(`${p.name} — ${PHOTO_SLOTS.find((x) => x.key === slot)?.label}`);
      });
      p.extraSections.forEach((sec) => {
        if (sec.imageId) (m[sec.imageId] ||= []).push(`${p.name} — بخش «${sec.title || "تکمیلی"}»`);
      });
    });
    return m;
  }, [s.persons]);

  const canUpload = can("images");

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setBusy(true);
    try {
      for (const f of files) await addImage(f);
      toast(`${toFa(files.length)} تصویر بارگذاری شد`);
    } catch (ex) {
      toast((ex as Error).message || "خطا در بارگذاری تصویر", true);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const onAuto = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length || !target) return;
    setBusy(true);
    try {
      const ids: string[] = [];
      for (const f of files) ids.push((await addImage(f)).id);
      const placed = await autoAssign(target, ids);
      toast(`${toFa(placed.length)} تصویر در جایگاه‌های خالی قرار گرفت`);
    } catch (ex) {
      toast((ex as Error).message || "خطا در بارگذاری یا جای‌گذاری", true);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const downloadAll = async () => {
    setBusy(true);
    try {
      const blob = await exportZip();
      downloadBlob(`pictures-${new Date().toISOString().slice(0, 10)}.zip`, blob);
      toast("فایل ZIP تصاویر دانلود شد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در ساخت ZIP", true);
    } finally {
      setBusy(false);
    }
  };

  const onZip = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const r = await importZip(f, target || undefined);
      toast(`${toFa(r.added)} تصویر افزوده و ${toFa(r.placed)} مورد در جای خود قرار گرفت`);
    } catch (ex) {
      toast((ex as Error).message || "فایل ZIP خوانده نشد", true);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const onDelete = async (id: string) => {
    if (!confirm("این تصویر حذف شود؟")) return;
    setBusy(true);
    try {
      await deleteImage(id);
      toast("تصویر حذف شد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در حذف تصویر", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        {canUpload && (
          <Card title="بارگذاری به کتابخانه">
            <p className="mb-4 text-xs text-bone/55">
              {s.mode === "cloud" ? "عکس‌ها روی سرور ابری ذخیره می‌شوند (حداکثر ۵ مگابایت برای هر عکس) و بلافاصله برای همه نمایش داده می‌شوند." : "عکس‌ها در مرورگر ذخیره می‌شوند و سپس می‌توانید هرکدام را به یک جایگاه نسبت دهید."}
            </p>
            <button type="button" className={`${btnGold} w-full`} disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? "لطفاً صبر کنید…" : "انتخاب عکس‌ها"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onUpload} />
          </Card>
        )}
        {canUpload && editablePersons.length > 0 && (
          <Card title="یک‌جا بارگذاری + جای‌گذاری خودکار">
            <p className="mb-3 text-xs text-bone/55">شخص را انتخاب کنید؛ عکس‌ها به ترتیب در جایگاه‌های خالی او می‌نشینند (پرتره، آواتار، گالری ۱–۴).</p>
            <select className={`${inp} mb-3`} value={target} onChange={(e) => setTarget(e.target.value)}>
              {editablePersons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
            <button type="button" className={`${btnGold} w-full`} disabled={busy || !target} onClick={() => autoRef.current?.click()}>
              {busy ? "در حال پردازش…" : "انتخاب چند عکس"}
            </button>
            <input ref={autoRef} type="file" accept="image/*" multiple className="hidden" onChange={onAuto} />
          </Card>
        )}
        <Card title="دانلود همه تصاویر (یک فایل ZIP)">
          <p className="mb-4 text-xs text-bone/55">
            همه عکس‌ها به‌صورت فایل‌های واقعی با نام شخص و جایگاه (<span dir="ltr">persons/slug/hero.jpg</span> …) همراه با <span dir="ltr">README.txt</span> (نقشه «کدام عکس کجا»).
          </p>
          <button type="button" className={`${btnGhost} w-full`} disabled={busy || !s.images.length} onClick={downloadAll}>
            {busy ? "در حال آماده‌سازی…" : "دانلود ZIP"}
          </button>
        </Card>
      </div>

      {canUpload && (
        <Card title="افزودن یک‌جا از فایل ZIP (جای‌گذاری خودکار)">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="text-xs leading-6 text-bone/60 md:col-span-2">
              <p className="font-bold text-bone/80">فقط یک فایل بدهید؛ بقیه خودکار است. سه روش نام‌گذاری پذیرفته می‌شود:</p>
              <ul className="mt-1 list-disc space-y-1 ps-5">
                <li><span dir="ltr">persons/‹نشانی-صفحه›/hero.jpg</span>، <span dir="ltr">avatar.jpg</span>، <span dir="ltr">g1.jpg</span> … ← دقیقاً در جایگاه همان شخص.</li>
                <li><span dir="ltr">hero.jpg</span> یا <span dir="ltr">anything-hero.jpg</span> در ریشه ← در جایگاه شخص انتخاب‌شده در کنار.</li>
                <li>هر عکس دیگر ← به کتابخانه افزوده و به ترتیب در جایگاه‌های خالی شخص انتخاب‌شده می‌نشیند.</li>
              </ul>
            </div>
            <div className="flex flex-col justify-end gap-2">
              {editablePersons.length > 0 && (
                <select className={inp} value={target} onChange={(e) => setTarget(e.target.value)}>
                  {editablePersons.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>
              )}
              <button type="button" className={`${btnGold} w-full`} disabled={busy} onClick={() => zipRef.current?.click()}>
                {busy ? "در حال بارگذاری…" : "انتخاب فایل ZIP"}
              </button>
              <input ref={zipRef} type="file" accept=".zip,application/zip" className="hidden" onChange={onZip} />
            </div>
          </div>
        </Card>
      )}

      <Card title={`کتابخانه (${toFa(s.images.length)})`}>
        {!s.images.length && <p className="text-sm text-bone/50">هنوز تصویری بارگذاری نشده است.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {s.images.map((im) => (
            <div key={im.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
              <img src={imageUrl(im.id, s.urls)} alt={im.name} className="h-40 w-full object-cover" loading="lazy" />
              <div className="space-y-2 p-3">
                <p className="truncate text-xs font-bold" title={im.name}>{im.name}</p>
                <p className="text-[11px] text-bone/40">{(im.size / 1024).toFixed(0)} KB</p>
                <div className="text-[11px] text-bone/55">
                  {usage[im.id]?.length ? usage[im.id].map((u) => <p key={u}>• {u}</p>) : <p>بدون جایگاه</p>}
                </div>
                {canUpload && editablePersons.length > 0 && <AssignRow imageId={im.id} persons={editablePersons} toast={toast} />}
                {canUpload && (
                  <button type="button" disabled={busy} className={`${btnDanger} w-full py-1.5 text-xs`} onClick={() => onDelete(im.id)}>
                    حذف
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function AssignRow({ imageId, persons, toast }: { imageId: string; persons: Person[]; toast: (m: string, err?: boolean) => void }) {
  const [pid, setPid] = useState(persons[0]?.id ?? "");
  const [slot, setSlot] = useState<PhotoSlot>("hero");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!persons.some((p) => p.id === pid)) setPid(persons[0]?.id ?? "");
  }, [persons, pid]);

  const place = async () => {
    if (!pid) return;
    setBusy(true);
    try {
      await assignImage(pid, slot, imageId);
      toast("در جایگاه قرار گرفت");
    } catch (ex) {
      toast((ex as Error).message || "خطا در قرار دادن تصویر", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      <select className={`${inp} min-w-0 flex-1 px-2 py-1.5 text-[11px]`} value={pid} onChange={(e) => setPid(e.target.value)}>
        {persons.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <select className={`${inp} min-w-0 flex-1 px-2 py-1.5 text-[11px]`} value={slot} onChange={(e) => setSlot(e.target.value as PhotoSlot)}>
        {PHOTO_SLOTS.map((sl) => (
          <option key={sl.key} value={sl.key}>
            {sl.label}
          </option>
        ))}
      </select>
      <button type="button" disabled={busy || !pid} className={`${btnGold} w-full py-1.5 text-xs`} onClick={place}>
        {busy ? "…" : "قرار بده"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Admins                                                             */
/* ------------------------------------------------------------------ */

function AdminsPanel({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const [form, setForm] = useState({
    username: "",
    password: "",
    role: "editor" as Role,
    perms: ["persons", "images", "publish"] as Permission[],
    persons: "all" as "all" | string[],
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState<Record<string, string>>({});

  if (!can("admins")) return <p className="text-sm text-red-300">فقط مدیران با دسترسی «مدیریت مدیران» می‌توانند این بخش را ببینند.</p>;

  const ownerCount = s.admins.filter((a) => a.role === "owner").length;
  const isOwnerSession = s.session?.role === "owner";

  const togglePerm = (p: Permission) => setForm((f) => ({ ...f, perms: f.perms.includes(p) ? f.perms.filter((x) => x !== p) : [...f.perms, p] }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await addAdmin(form);
      setForm({ username: "", password: "", role: "editor", perms: ["persons", "images", "publish"], persons: "all" });
      toast("مدیر افزوده شد");
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const patchAdmin = async (id: string, patch: Partial<Pick<Admin, "role" | "perms" | "persons">>, msg: string) => {
    try {
      await updateAdmin(id, patch);
      toast(msg);
    } catch (ex) {
      toast((ex as Error).message || "تغییر انجام نشد", true);
    }
  };

  const doDelete = async (a: Admin) => {
    if (!confirm(`مدیر «${a.username}» حذف شود؟`)) return;
    try {
      await deleteAdmin(a.id);
      toast("مدیر حذف شد");
    } catch (ex) {
      toast((ex as Error).message || "حذف انجام نشد", true);
    }
  };

  const doPassword = async (id: string) => {
    const next = pw[id] ?? "";
    if (next.length < 4) return toast("رمز عبور باید دست‌کم ۴ نویسه باشد", true);
    try {
      await changePassword(id, next);
      setPw({ ...pw, [id]: "" });
      toast("رمز عبور تغییر کرد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در تغییر رمز", true);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card title="افزودن مدیر" className="lg:col-span-2">
        <form onSubmit={submit} className="space-y-4">
          <Field label="نام کاربری">
            <input className={inp} dir="ltr" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          </Field>
          <Field label="رمز عبور" hint="دست‌کم ۴ نویسه">
            <input className={inp} dir="ltr" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </Field>
          <Field label="نقش">
            <select className={inp} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {(Object.keys(ROLE_LABELS) as Role[])
                .filter((r) => r !== "owner" || isOwnerSession)
                .map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
            </select>
          </Field>
          {form.role === "editor" && (
            <div>
              <p className="mb-2 text-xs font-bold text-bone/70">دسترسی‌ها</p>
              <div className="grid gap-2">
                {ALL_PERMS.map((p) => (
                  <label key={p} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-[#e6b450]" checked={form.perms.includes(p)} onChange={() => togglePerm(p)} />
                    {PERM_LABELS[p]}
                  </label>
                ))}
              </div>
            </div>
          )}
          {form.role === "editor" && (
            <div>
              <span className="mb-1.5 block text-xs font-bold text-bone/70">کدام صفحات را می‌تواند ویرایش کند؟</span>
              <select className={inp} value={form.persons === "all" ? "all" : "some"} onChange={(e) => setForm({ ...form, persons: e.target.value === "all" ? "all" : [] })}>
                <option value="all">همه صفحات</option>
                <option value="some">فقط صفحات انتخاب‌شده</option>
              </select>
              {form.persons !== "all" && (
                <div className="mt-2 grid gap-1.5">
                  {s.persons.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#e6b450]"
                        checked={form.persons.includes(p.id)}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            persons: e.target.checked ? [...(form.persons as string[]), p.id] : (form.persons as string[]).filter((x) => x !== p.id),
                          })
                        }
                      />
                      {p.fullName}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          {err && <p className="text-sm text-red-300">{err}</p>}
          <button disabled={busy} className={`${btnGold} w-full`}>
            {busy ? "در حال افزودن…" : "افزودن"}
          </button>
        </form>
      </Card>

      <Card title={`مدیران (${toFa(s.admins.length)})`} className="lg:col-span-3">
        <div className="space-y-3">
          {s.admins.map((a) => {
            const isSelf = s.session?.id === a.id;
            const isLastOwner = a.role === "owner" && ownerCount <= 1;
            const lockedRole = isLastOwner || (a.role === "owner" && !isOwnerSession);
            return (
              <div key={a.id} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-black" dir="ltr">
                      {a.username}
                      {isSelf && <span className="ms-2 text-[11px] text-gold">(شما)</span>}
                    </p>
                    <p className="text-xs text-bone/50">
                      {ROLE_LABELS[a.role]} · {a.persons === "all" ? "همه صفحات" : `${toFa(a.persons.length)} صفحه`}
                      {a.createdBy ? ` · افزوده‌شده توسط ${a.createdBy}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      disabled={lockedRole}
                      className={`${inp} w-auto py-1.5 text-xs disabled:opacity-40`}
                      value={a.role}
                      onChange={(e) => patchAdmin(a.id, { role: e.target.value as Role }, "نقش به‌روز شد")}
                    >
                      {(Object.keys(ROLE_LABELS) as Role[])
                        .filter((r) => r !== "owner" || isOwnerSession || a.role === "owner")
                        .map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                    </select>
                    <button type="button" disabled={isSelf || isLastOwner || (a.role === "owner" && !isOwnerSession)} className={btnDanger} onClick={() => doDelete(a)}>
                      حذف
                    </button>
                  </div>
                </div>

                {a.role === "editor" && (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {ALL_PERMS.map((p) => {
                        const on = a.perms.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => patchAdmin(a.id, { perms: on ? a.perms.filter((x) => x !== p) : [...a.perms, p] }, "دسترسی به‌روز شد")}
                            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${on ? "bg-jade/15 text-jade" : "bg-white/5 text-bone/40"}`}
                          >
                            {PERM_LABELS[p]}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 border-t border-white/5 pt-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-bone/50">صفحات مجاز:</span>
                        <button
                          type="button"
                          onClick={() => patchAdmin(a.id, { persons: a.persons === "all" ? [] : "all" }, "محدوده صفحات به‌روز شد")}
                          className={`rounded-full px-3 py-1 font-bold ${a.persons === "all" ? "bg-gold/15 text-gold" : "bg-white/5 text-bone/60"}`}
                        >
                          {a.persons === "all" ? "همه صفحات (برای محدود کردن بزنید)" : "محدود به صفحات زیر (برای همه بزنید)"}
                        </button>
                      </div>
                      {a.persons !== "all" && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {s.persons.map((p) => {
                            const allowed = a.persons.includes(p.id);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() =>
                                  patchAdmin(
                                    a.id,
                                    { persons: allowed ? (a.persons as string[]).filter((x) => x !== p.id) : [...(a.persons as string[]), p.id] },
                                    "صفحات مجاز به‌روز شد",
                                  )
                                }
                                className={`rounded-full px-3 py-1 text-[11px] font-bold ${allowed ? "bg-gold/20 text-gold" : "bg-white/5 text-bone/40"}`}
                              >
                                {p.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {(isOwnerSession || a.role !== "owner") && (
                  <div className="mt-3 flex gap-2">
                    <input
                      className={`${inp} max-w-xs py-1.5 text-xs`}
                      dir="ltr"
                      type="password"
                      placeholder="رمز جدید (حداقل ۴ نویسه)"
                      value={pw[a.id] ?? ""}
                      onChange={(e) => setPw({ ...pw, [a.id]: e.target.value })}
                    />
                    <button type="button" className={`${btnGhost} py-1.5 text-xs`} disabled={(pw[a.id]?.length ?? 0) < 4} onClick={() => doPassword(a.id)}>
                      تغییر رمز
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Backup / Settings / Guide                                          */
/* ------------------------------------------------------------------ */

function BackupPanel({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  if (!can("backup")) return <p className="text-sm text-red-300">دسترسی ندارید.</p>;

  const exp = async (kind: "site" | "images") => {
    setBusy(true);
    try {
      const b = await exportBundle(kind);
      downloadJSON(kind === "site" ? "site.json" : "images-bundle.json", b);
      toast("دانلود شد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در خروجی", true);
    } finally {
      setBusy(false);
    }
  };

  const expZip = async () => {
    setBusy(true);
    try {
      downloadBlob(`pictures-${new Date().toISOString().slice(0, 10)}.zip`, await exportZip());
      toast("فایل ZIP دانلود شد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در ساخت ZIP", true);
    } finally {
      setBusy(false);
    }
  };

  const imp = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      if (/\.zip$/i.test(f.name)) {
        const r = await importZip(f);
        toast(`بازیابی ZIP: ${toFa(r.added)} تصویر، ${toFa(r.placed)} جای‌گذاری`);
      } else {
        const b = JSON.parse(await f.text()) as Bundle;
        await importBundle(b);
        toast("بازیابی انجام شد");
      }
    } catch (ex) {
      toast((ex as Error).message || "فایل نامعتبر است", true);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const doReset = async () => {
    if (!confirm("همه صفحات و تنظیمات به حالت اولیه بازگردد؟")) return;
    setBusy(true);
    try {
      await resetAll();
      toast("به حالت اولیه بازگشت");
    } catch (ex) {
      toast((ex as Error).message || "خطا در بازنشانی", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="دانلود نسخه پشتیبان">
        <div className="space-y-3">
          <button type="button" disabled={busy} className={`${btnGold} w-full`} onClick={() => exp("site")}>
            دانلود بسته کامل سایت (site.json)
          </button>
          <button type="button" disabled={busy} className={`${btnGhost} w-full`} onClick={expZip}>
            دانلود ZIP تصاویر + پشتیبان
          </button>
          <button type="button" disabled={busy} className={`${btnGhost} w-full`} onClick={() => exp("images")}>
            دانلود فقط تصاویر (json)
          </button>
          <p className="text-xs leading-6 text-bone/55">
            شامل {toFa(s.persons.length)} صفحه، {toFa(s.images.length)} تصویر و تنظیمات است. رمز مدیران هرگز در نسخه پشتیبان قرار نمی‌گیرد.
          </p>
        </div>
      </Card>
      <Card title="بازیابی">
        <button type="button" disabled={busy} className={`${btnGhost} w-full`} onClick={() => fileRef.current?.click()}>
          {busy ? "در حال بازیابی…" : "انتخاب فایل بسته (.json یا .zip)"}
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json,.zip,application/zip" className="hidden" onChange={imp} />
        <p className="mt-3 text-xs leading-6 text-bone/55">
          {s.mode === "cloud"
            ? "فایل انتخاب‌شده مستقیم روی پایگاه‌داده ابری ذخیره می‌شود و بلافاصله برای همه بازدیدکنندگان قابل مشاهده است."
            : "فایل .json یا .zip پذیرفته می‌شود. صفحات هم‌شناسه جایگزین و تصاویر تازه افزوده می‌شوند."}
        </p>
      </Card>
      {s.mode === "cloud" && (
        <Card title="ذخیره‌سازی همگانی فعال است" className="lg:col-span-2">
          <p className="text-sm leading-7 text-bone/70">
            این سایت به پایگاه‌داده ابری Cloudflare (D1 + KV) متصل است. هر تغییری که در پنل یا «ویرایش روی صفحه» ذخیره کنید — از جمله صفحات جدید، تصاویر، تنظیمات و مدیران — بلافاصله برای همه بازدیدکنندگان جهان نمایش داده می‌شود. پشتیبان‌گیری فقط برای نگهداری نسخه امن در رایانه خودتان است.
          </p>
        </Card>
      )}
      {s.session?.role === "owner" && (
        <Card title="بازنشانی صفحات و تنظیمات" className="lg:col-span-2">
          <p className="mb-3 text-xs text-bone/55">صفحات و تنظیمات به حالت اولیه (صفحه نمونه) بازمی‌گردد. حساب‌های مدیران و تصاویر کتابخانه حفظ می‌شوند.</p>
          <button type="button" disabled={busy} className={btnDanger} onClick={doReset}>
            بازنشانی
          </button>
        </Card>
      )}
    </div>
  );
}

function SettingsPanel({ toast }: { toast: (m: string, err?: boolean) => void }) {
  const s = useStore();
  const [f, setF] = useState(s.settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setF(s.settings);
  }, [s.settings]);

  if (!can("settings")) return <p className="text-sm text-red-300">دسترسی ندارید.</p>;

  const save = async () => {
    setSaving(true);
    try {
      await saveSettings(f);
      toast("تنظیمات ذخیره شد");
    } catch (ex) {
      toast((ex as Error).message || "خطا در ذخیره تنظیمات", true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="تنظیمات سایت">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="نام سایت">
          <input className={inp} value={f.siteName} onChange={(e) => setF({ ...f, siteName: e.target.value })} />
        </Field>
        <Field label="صفحه اصلی (نشانی #/)">
          <select className={inp} value={f.featuredId ?? ""} onChange={(e) => setF({ ...f, featuredId: e.target.value || null })}>
            <option value="">فهرست شخصیت‌ها</option>
            {s.persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="متن پانوشت">
          <input className={inp} value={f.footerNote} onChange={(e) => setF({ ...f, footerNote: e.target.value })} />
        </Field>
        <Field label="پیوند دکمه پایانی (CTA)">
          <input className={inp} dir="ltr" value={f.ctaUrl} onChange={(e) => setF({ ...f, ctaUrl: e.target.value })} />
        </Field>
        <Field label="برچسب دکمه پایانی">
          <input className={inp} value={f.ctaLabel} onChange={(e) => setF({ ...f, ctaLabel: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[#e6b450]" checked={f.showAdminLink} onChange={(e) => setF({ ...f, showAdminLink: e.target.checked })} />
          نمایش پیوند «ورود مدیران» در پانوشت
        </label>
      </div>
      <div className="mt-6 flex justify-end">
        <button type="button" disabled={saving} className={btnGold} onClick={save}>
          {saving ? "در حال ذخیره…" : "ذخیره"}
        </button>
      </div>
    </Card>
  );
}

function GuidePanel() {
  return (
    <div className="space-y-6">
      <Card title="کدام عکس کجا می‌رود؟">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 p-4 md:row-span-2">
            <div className="mx-auto flex aspect-[4/5] max-w-[180px] items-center justify-center rounded-2xl border-4 border-gold bg-ink-3 text-gold">پرتره اصلی</div>
            <p className="mt-3 text-sm font-bold">۱. پرتره اصلی</p>
            <p className="text-xs leading-6 text-bone/55">روی هر دو وجه جعبه سه‌بعدی بالای صفحه. عمودی، چهره در مرکز. خودکار به ۴:۵ برش می‌خورد.</p>
          </div>
          <div className="rounded-2xl border border-white/10 p-4">
            <div className="h-16 w-16 rounded-2xl border-4 border-gold bg-ink-3" />
            <p className="mt-3 text-sm font-bold">۲. آواتار</p>
            <p className="text-xs leading-6 text-bone/55">مربع کوچک کنار نام در بخش «مسیر» و کارت شخصیت در صفحات دیگر.</p>
          </div>
          <div className="rounded-2xl border border-white/10 p-4">
            <div className="grid grid-cols-3 gap-1">
              <div className="row-span-2 h-20 rounded-lg border-2 border-gold bg-ink-3 text-center text-[10px] leading-[5rem] text-gold">۱</div>
              <div className="h-9 rounded-lg border-2 border-gold/60 bg-ink-3 text-center text-[10px] leading-9 text-gold">۲</div>
              <div className="h-9 rounded-lg border-2 border-gold/60 bg-ink-3 text-center text-[10px] leading-9 text-gold">۳</div>
              <div className="col-span-2 h-9 rounded-lg border-2 border-gold/60 bg-ink-3 text-center text-[10px] leading-9 text-gold">۴</div>
            </div>
            <p className="mt-3 text-sm font-bold">۳. گالری ۱ تا ۴</p>
            <p className="text-xs leading-6 text-bone/55">کاشی ۱ بزرگ و عمودی است؛ ۲ تا ۴ افقی. عکس رویدادها، نشست‌ها و دیدارها.</p>
          </div>
          <div className="rounded-2xl border border-gold/30 bg-gold/5 p-4 md:col-span-2">
            <p className="text-sm font-bold">سه راه برای افزودن تصاویر</p>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-xs leading-6 text-bone/65">
              <li><b>ویرایش روی صفحه:</b> روی جعبه سه‌بعدی یا هر عکس گالری بزنید و مستقیم بارگذاری کنید.</li>
              <li><b>خودکار:</b> در «تصاویر» چند عکس را یک‌جا انتخاب کنید تا به ترتیب در جایگاه‌های خالی بنشینند (پرتره ← آواتار ← گالری ۱–۴).</li>
              <li><b>فایل ZIP:</b> یک فایل ZIP با ساختار <span dir="ltr">persons/‹slug›/hero.jpg</span> بدهید تا همه عکس‌ها خودکار در جای دقیقشان قرار بگیرند.</li>
            </ul>
          </div>
        </div>
      </Card>
      <Card title="افزودن شخصیت جدید (مثل یک دانشنامه)">
        <ol className="list-decimal space-y-2 ps-5 text-sm leading-7 text-bone/70">
          <li>«اشخاص ← شخصیت جدید»؛ نام، سمت و معرفی کوتاه را بنویسید و رنگ‌مایه را انتخاب کنید.</li>
          <li>در برگه‌های دیگر هر بخشی را که خالی بگذارید، در صفحه نمایش داده نمی‌شود — صفحه خودش را با محتوا تطبیق می‌دهد.</li>
          <li>برگه «اطلاعات بیشتر» برای بخش‌های آزاد است: تحصیلات، خانواده، آثار، جوایز، سفرها و…</li>
          <li>تیک «منتشر شود» را بزنید و ذخیره کنید. نشانی صفحه: <span dir="ltr">#/p/نشانی-صفحه</span>.</li>
          <li>هر صفحه در پایین، بخش «شخصیت‌های دیگر» دارد که به‌طور خودکار صفحات منتشرشده دیگر را نشان می‌دهد.</li>
        </ol>
      </Card>
      <Card title="مدیران و امنیت">
        <ul className="list-disc space-y-2 ps-5 text-sm leading-7 text-bone/70">
          <li><b>کنترل کامل:</b> دسترسی کامل به همه بخش‌ها، مدیران و تنظیمات.</li>
          <li><b>ویرایشگر:</b> فقط دسترسی‌هایی که انتخاب می‌کنید؛ قابل محدودسازی به صفحات مشخص.</li>
          <li><b>بیننده:</b> فقط مشاهده پنل بدون اجازه ویرایش.</li>
          <li>رمزها روی سرور با PBKDF2-SHA256 و نشست‌ها با کوکی امن HttpOnly نگهداری می‌شوند.</li>
        </ul>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shell                                                              */
/* ------------------------------------------------------------------ */

const MENU: { key: string; label: string; icon: string; perm?: Permission }[] = [
  { key: "", label: "داشبورد", icon: "▦" },
  { key: "persons", label: "اشخاص", icon: "👤" },
  { key: "live", label: "ویرایش روی صفحه", icon: "✎", perm: "persons" },
  { key: "images", label: "تصاویر", icon: "🖼" },
  { key: "admins", label: "مدیران", icon: "🛡", perm: "admins" },
  { key: "backup", label: "پشتیبان‌گیری", icon: "⬇", perm: "backup" },
  { key: "settings", label: "تنظیمات", icon: "⚙", perm: "settings" },
  { key: "guide", label: "راهنما", icon: "?" },
];

export default function AdminPage({ segments }: { segments: string[] }) {
  const s = useStore();
  const { toast, show } = useToast();
  const [syncing, setSyncing] = useState(false);
  const section = segments[0] ?? "";
  const sub = segments[1];

  useEffect(() => {
    document.title = "پنل کنترل";
  }, []);

  if (!s.session) return <Login />;
  const admin: Admin = s.session;

  const doRefresh = async () => {
    setSyncing(true);
    try {
      await refresh();
      show("اطلاعات از سرور به‌روز شد");
    } catch (ex) {
      show((ex as Error).message || "خطا در همگام‌سازی", true);
    } finally {
      setSyncing(false);
    }
  };

  let body: ReactNode;
  if (section === "persons" && sub) body = <PersonEditor key={sub} id={sub === "new" ? "new" : sub} toast={show} />;
  else if (section === "persons") body = <PersonsList toast={show} />;
  else if (section === "images") body = <ImagesPanel toast={show} />;
  else if (section === "admins") body = <AdminsPanel toast={show} />;
  else if (section === "backup") body = <BackupPanel toast={show} />;
  else if (section === "settings") body = <SettingsPanel toast={show} />;
  else if (section === "guide") body = <GuidePanel />;
  else body = <Dashboard toast={show} />;

  return (
    <div className="min-h-screen bg-ink text-bone">
      <div className="mx-auto flex max-w-[1500px] flex-col md:flex-row">
        <aside className="glass sticky top-0 z-30 flex shrink-0 items-center gap-2 overflow-x-auto border-b border-white/5 px-3 py-3 md:h-screen md:w-64 md:flex-col md:items-stretch md:border-b-0 md:border-e md:px-4 md:py-6">
          <a href="#/" className="mb-0 flex items-center gap-3 md:mb-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold to-[#8a5d17] text-sm font-black text-ink">✦</span>
            <span className="hidden leading-tight md:block">
              <span className="block text-sm font-black">{s.settings.siteName}</span>
              <span className="block text-[11px] text-bone/50">پنل کنترل</span>
            </span>
          </a>
          <div className={`mb-4 hidden items-center gap-2 rounded-xl border px-3 py-2 text-[11px] md:flex ${s.mode === "cloud" ? "border-jade/25 bg-jade/10 text-jade" : "border-gold/25 bg-gold/10 text-gold"}`}>
            <span className={`h-2 w-2 rounded-full ${s.mode === "cloud" ? "bg-jade" : "bg-gold"}`} />
            {s.mode === "cloud" ? "سرور ابری فعال" : "حالت محلی"}
          </div>
          <nav className="flex gap-1 md:flex-col">
            {MENU.filter((m) => !m.perm || can(m.perm)).map((m) => {
              const active = section === m.key;
              return (
                <a
                  key={m.key}
                  href={m.key === "live" ? "#/edit" : `#/admin${m.key ? "/" + m.key : ""}`}
                  className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-gold font-bold text-ink" : "text-bone/70 hover:bg-white/5"}`}
                >
                  <span className="w-5 text-center">{m.icon}</span>
                  {m.label}
                </a>
              );
            })}
          </nav>
          <div className="ms-auto flex items-center gap-2 md:ms-0 md:mt-auto md:flex-col md:items-stretch">
            <div className="hidden rounded-xl border border-white/10 p-3 text-xs md:block">
              <p className="font-bold" dir="ltr">{admin.username}</p>
              <p className="text-bone/50">{ROLE_LABELS[admin.role]}</p>
            </div>
            <button type="button" className={`${btnGhost} py-2 text-xs`} onClick={() => logout()}>
              خروج
            </button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-black">{MENU.find((m) => m.key === section)?.label ?? "داشبورد"}</h1>
            <div className="flex items-center gap-3">
              {s.mode === "cloud" && (
                <button type="button" disabled={syncing} onClick={doRefresh} className={`${btnGhost} py-1.5 text-xs`}>
                  {syncing ? "…" : "↻ به‌روزرسانی"}
                </button>
              )}
              <a href="#/" className="text-xs text-bone/50 hover:text-gold">مشاهده سایت ↗</a>
            </div>
          </div>
          {body}
        </main>
      </div>
      <Toast toast={toast} />
    </div>
  );
}
