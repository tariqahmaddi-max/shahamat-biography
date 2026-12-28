import { useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import PersonPage from "../pages/PersonPage";
import { PHOTO_SLOTS, addImage, can, imageUrl, savePerson, type Person, type State } from "../store/db";
import { toFa } from "../data";

/* ---------- what can be edited ---------- */

type FieldType = "text" | "area" | "number" | "status" | "image";
type FieldDef = { path: string; label: string; type: FieldType; def?: string };
type ListDef = { name: string; fields: [key: string, label: string, type: FieldType][]; blank: () => unknown; max?: number };

const LISTS: Record<string, ListDef> = {
  bio: { name: "پاراگراف", fields: [["", "متن", "area"]], blank: () => "پاراگراف تازه" },
  stats: { name: "آمار", fields: [["value", "عدد", "number"], ["label", "برچسب", "text"], ["note", "توضیح", "area"]], blank: () => ({ value: 100, label: "برچسب", note: "" }) },
  miniStats: { name: "عدد کوچک", fields: [["k", "عدد", "text"], ["v", "برچسب", "text"]], blank: () => ({ k: "۰", v: "برچسب" }), max: 3 },
  extraSections: { name: "بخش تکمیلی", fields: [["title", "عنوان", "text"], ["body", "متن", "area"], ["imageId", "تصویر", "image"]], blank: () => ({ title: "عنوان بخش", body: "متن بخش" }) },
  praise: { name: "ستایش", fields: [["text", "متن", "area"], ["who", "گوینده", "text"], ["title", "سمت", "text"], ["where", "مناسبت / تاریخ", "text"]], blank: () => ({ text: "متن", who: "نام گوینده", title: "", where: "" }) },
  facts: { name: "نکته", fields: [["icon", "نماد", "text"], ["title", "عنوان", "text"], ["text", "متن", "area"]], blank: () => ({ icon: "✦", title: "عنوان", text: "متن" }) },
  timeline: { name: "رویداد", fields: [["date", "تاریخ", "text"], ["title", "عنوان", "text"], ["text", "شرح", "area"]], blank: () => ({ date: "تاریخ", title: "عنوان رویداد", text: "" }) },
  achievements: { name: "دستاورد", fields: [["no", "شماره", "text"], ["title", "عنوان", "text"], ["text", "شرح", "area"], ["status", "وضعیت", "status"]], blank: () => ({ no: "", title: "عنوان", text: "", status: "در جریان" }) },
  quotes: { name: "سخن", fields: [["text", "متن", "area"], ["source", "منبع", "text"]], blank: () => ({ text: "متن سخن", source: "" }) },
  sources: { name: "منبع", fields: [["label", "عنوان", "text"], ["url", "پیوند", "text"]], blank: () => ({ label: "عنوان منبع", url: "https://" }) },
};

const SECTIONS: { id: string; label: string; list?: string }[] = [
  { id: "stats", label: "آمار", list: "stats" },
  { id: "bio", label: "زندگی‌نامه", list: "bio" },
  { id: "more", label: "اطلاعات بیشتر", list: "extraSections" },
  { id: "praise", label: "ستایش‌ها", list: "praise" },
  { id: "facts", label: "نکته‌ها", list: "facts" },
  { id: "journey", label: "مسیر", list: "timeline" },
  { id: "achievements", label: "دستاوردها", list: "achievements" },
  { id: "quotes", label: "سخنان", list: "quotes" },
  { id: "gallery", label: "گالری" },
  { id: "others", label: "شخصیت‌های دیگر" },
  { id: "cta", label: "دعوت پایانی" },
];

const SINGLE: Record<string, [string, FieldType]> = {
  honorific: ["لقب", "text"],
  name: ["نام", "text"],
  fullName: ["نام کامل", "text"],
  role: ["سمت", "area"],
  tagline: ["معرفی کوتاه", "area"],
  "epigraph.note": ["توضیح زیر شعر", "area"],
};

/* ---------- immutable get / set by path ---------- */

function getAt(o: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((v, k) => (v == null ? undefined : (v as Record<string, unknown>)[k]), o);
}

function setAt<V>(o: V, path: string, value: unknown): V {
  const [k, ...rest] = path.split(".");
  if (Array.isArray(o)) {
    const idx = Number(k);
    const copy = [...o];
    while (copy.length <= idx) copy.push({ title: "", caption: "" });
    copy[idx] = rest.length ? setAt(copy[idx] ?? {}, rest.join("."), value) : value;
    return copy as unknown as V;
  }
  const copy = { ...(o as Record<string, unknown>) };
  copy[k] = rest.length ? setAt(copy[k] ?? {}, rest.join("."), value) : value;
  return copy as V;
}

const listOf = (p: Person, key: string) => (getAt(p, key) as unknown[] | undefined) ?? [];

function describe(path: string, def?: string): { title: string; fields: FieldDef[]; list?: string; index?: number } {
  const [head, second] = path.split(".");
  if (LISTS[head]) {
    const base = `${head}.${second}`;
    return {
      title: `${LISTS[head].name} ${toFa(Number(second) + 1)}`,
      list: head,
      index: Number(second),
      fields: LISTS[head].fields.map(([k, label, type]) => ({ path: k ? `${base}.${k}` : base, label, type })),
    };
  }
  if (head === "photos") {
    const slot = PHOTO_SLOTS.find((s) => s.key === second);
    const fields: FieldDef[] = [{ path, label: slot?.label ?? "تصویر", type: "image" }];
    if (/^g\d$/.test(second)) {
      const i = Number(second[1]) - 1;
      fields.push({ path: `gallery.${i}.title`, label: "عنوان عکس", type: "text" }, { path: `gallery.${i}.caption`, label: "زیرنویس", type: "text" });
    }
    return { title: "تصویر", fields };
  }
  if (head === "texts") {
    const fields: FieldDef[] = [{ path, label: "متن", type: (def?.length ?? 0) > 45 ? "area" : "text", def }];
    if (second === "cta_label") fields.push({ path: "texts.cta_url", label: "پیوند دکمه", type: "text" });
    return { title: "متن صفحه", fields };
  }
  if (path.startsWith("epigraph.lines")) return { title: "مصراع", fields: [{ path, label: "متن", type: "text" }] };
  const [label, type] = SINGLE[path] ?? ["متن", "text" as FieldType];
  return { title: label, fields: [{ path, label, type }] };
}

/* ---------- styles ---------- */

const inp = "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-base text-bone outline-none focus:border-gold md:text-sm";
const small = "rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-bone transition hover:bg-white/10 disabled:opacity-35";

/* ---------- editor ---------- */

export default function EditPage({ person, state }: { person: Person; state: State }) {
  const [draft, setDraft] = useState(person);
  const [past, setPast] = useState<Person[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sel, setSel] = useState<{ path: string; def?: string } | null>(null);
  const [side, setSide] = useState<"left" | "right">("left");
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState("");
  const last = useRef({ key: "", t: 0 });
  const noteTimer = useRef<number | null>(null);
  const others = useMemo(() => state.persons.filter((p) => p.id !== person.id && p.published), [state.persons, person.id]);

  // One undo step per burst of typing in the same field.
  const commit = (next: Person, key: string) => {
    const now = Date.now();
    if (key !== last.current.key || now - last.current.t > 900) setPast((h) => [...h.slice(-49), draft]);
    last.current = { key, t: now };
    setDraft(next);
    setDirty(true);
  };
  const undo = () => {
    if (!past.length) return;
    setDraft(past[past.length - 1]);
    setPast(past.slice(0, -1));
    last.current.key = "";
    setSel(null);
    setDirty(true);
  };
  const flash = (m: string) => {
    setNote(m);
    if (noteTimer.current) window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(""), 2800);
  };
  const save = async () => {
    if (saving) return;
    if (!draft.name.trim()) return flash("نام نمی‌تواند خالی باشد");
    setSaving(true);
    try {
      const saved = await savePerson(draft);
      setDraft(saved);
      setDirty(false);
      flash(state.mode === "cloud" ? "ذخیره شد و برای همه منتشر گردید" : "ذخیره شد");
    } catch (ex) {
      flash((ex as Error).message || "خطا در ذخیره‌سازی");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSel(null);
        setMenu(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const goTo = (id: string) => window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);

  const onTap = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const el = target.closest<HTMLElement>("[data-e]");
    const link = target.closest("a");
    const button = target.closest("button");
    if (!el && button) return;
    e.preventDefault();
    e.stopPropagation();
    if (el) {
      setMenu(false);
      setSide(e.clientX > window.innerWidth / 2 ? "left" : "right");
      setSel({ path: el.dataset.e!, def: el.dataset.d });
      return;
    }
    const section = link?.getAttribute("href")?.match(/^#\/p\/[^/]+\/(\w+)$/)?.[1];
    if (section) goTo(section);
  };

  /* list operations */
  const addItem = (list: string, at: number) => {
    const next = [...listOf(draft, list)];
    next.splice(at, 0, LISTS[list].blank());
    commit(setAt(draft, list, next), "add" + Date.now());
    setSel({ path: `${list}.${at}` });
  };
  const moveItem = (list: string, i: number, d: number) => {
    const next = [...listOf(draft, list)];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    commit(setAt(draft, list, next), "move" + Date.now());
    setSel({ path: `${list}.${i + d}` });
  };
  const removeItem = (list: string, i: number) => {
    commit(setAt(draft, list, listOf(draft, list).filter((_, k) => k !== i)), "del" + Date.now());
    setSel(null);
  };
  const toggle = (id: string) => {
    const hidden = draft.hidden ?? [];
    commit({ ...draft, hidden: hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id] }, "hide" + Date.now());
  };

  const info = sel ? describe(sel.path, sel.def) : null;
  const count = info?.list ? listOf(draft, info.list).length : 0;
  const full = !!info?.list && count >= (LISTS[info.list].max ?? Infinity);

  return (
    <div className="editing">
      {sel && <style>{`.editing [data-e="${sel.path}"]{outline:2px solid #fff!important;outline-offset:4px}`}</style>}
      <div onClickCapture={onTap}>
        <PersonPage person={draft} others={others} settings={state.settings} urls={state.urls} isAdmin={false} editing />
      </div>

      {/* field panel: side panel on desktop, bottom sheet on phones */}
      {sel && info && (
        <aside
          aria-label="ویرایش عنصر"
          className={`fixed inset-x-0 bottom-0 z-[90] max-h-[58vh] overflow-y-auto rounded-t-2xl border border-white/15 bg-ink-3 p-5 text-bone shadow-2xl md:bottom-24 md:max-h-[72vh] md:w-96 md:rounded-2xl ${
            side === "left" ? "md:left-5 md:right-auto" : "md:left-auto md:right-5"
          }`}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-black">{info.title}</h2>
            <div className="flex items-center gap-2">
              {dirty && (
                <button type="button" disabled={saving} onClick={save} className="rounded-lg bg-gold px-3 py-1.5 text-xs font-black text-ink md:hidden">
                  {saving ? "…" : "ذخیره"}
                </button>
              )}
              <button type="button" className={small} onClick={() => setSel(null)}>بستن</button>
            </div>
          </div>
          <div className="space-y-4">
            {info.fields.map((f) => (
              <Field
                key={f.path}
                f={f}
                focus={f.path === sel.path && f.type !== "image"}
                value={getAt(draft, f.path)}
                state={state}
                onChange={(v) => commit(setAt(draft, f.path, v), f.path)}
                onError={flash}
              />
            ))}
          </div>
          {info.list && info.index !== undefined && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              <button type="button" className={small} disabled={info.index === 0} onClick={() => moveItem(info.list!, info.index!, -1)}>انتقال به قبل</button>
              <button type="button" className={small} disabled={info.index >= count - 1} onClick={() => moveItem(info.list!, info.index!, 1)}>انتقال به بعد</button>
              <button type="button" className={small} disabled={full} onClick={() => addItem(info.list!, info.index! + 1)}>افزودن بعد از این</button>
              <button type="button" className={`${small} text-red-300`} onClick={() => removeItem(info.list!, info.index!)}>حذف</button>
            </div>
          )}
        </aside>
      )}

      {/* section list */}
      {menu && (
        <aside aria-label="بخش‌ها" className="fixed inset-x-3 bottom-24 z-[90] max-h-[65vh] overflow-y-auto rounded-2xl border border-white/15 bg-ink-3 p-4 text-bone shadow-2xl md:inset-x-auto md:end-5 md:w-96">
          <h2 className="mb-3 font-black">بخش‌های صفحه</h2>
          <ul className="divide-y divide-white/10">
            {SECTIONS.map((s) => {
              const off = draft.hidden?.includes(s.id);
              return (
                <li key={s.id} className="flex items-center gap-2 py-2">
                  <button type="button" disabled={off} className={`flex-1 text-start text-sm font-bold ${off ? "text-bone/35 line-through" : "hover:text-gold"}`} onClick={() => { goTo(s.id); setMenu(false); }}>
                    {s.label}
                  </button>
                  {s.list && !off && (
                    <button type="button" className={small} onClick={() => { addItem(s.list!, listOf(draft, s.list!).length); setMenu(false); goTo(s.id); }}>افزودن</button>
                  )}
                  <button type="button" className={small} onClick={() => toggle(s.id)}>{off ? "نمایش" : "پنهان"}</button>
                </li>
              );
            })}
          </ul>
          <button type="button" className={`${small} mt-3 w-full`} onClick={() => { addItem("sources", draft.sources.length); setMenu(false); }}>افزودن منبع</button>
        </aside>
      )}

      {/* toolbar */}
      <div className={`pointer-events-none fixed inset-x-0 bottom-4 z-[85] justify-center px-3 ${sel ? "hidden md:flex" : "flex"}`}>
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-white/15 bg-ink-3 p-2 text-bone shadow-2xl">
          <button type="button" className={small} onClick={() => { setSel(null); setMenu((v) => !v); }}>بخش‌ها</button>
          <button type="button" className={small} disabled={!past.length} onClick={undo}>واگرد</button>
          <button type="button" className="rounded-lg bg-gold px-5 py-2 text-xs font-black text-ink disabled:opacity-40" disabled={!dirty || saving} onClick={save}>
            {saving ? "در حال ذخیره…" : dirty ? "ذخیره" : "ذخیره شده"}
          </button>
          <a href={`#/p/${draft.slug || person.slug}`} className={small} onClick={(e) => { if (dirty && !confirm("تغییرات ذخیره‌نشده از بین برود؟")) e.preventDefault(); }}>خروج</a>
        </div>
      </div>
      {(note || (!sel && !menu && !past.length && !dirty)) && (
        <p role="status" className="pointer-events-none fixed inset-x-0 bottom-[5.5rem] z-[84] text-center text-xs text-bone">
          <span className="inline-block rounded-lg bg-ink-3 px-3 py-2 shadow-xl">{note || "روی هر متن یا تصویر بزنید تا ویرایش شود"}</span>
        </p>
      )}
    </div>
  );
}

/* ---------- one input ---------- */

function Field({
  f,
  value,
  focus,
  state,
  onChange,
  onError,
}: {
  f: FieldDef;
  value: unknown;
  focus: boolean;
  state: State;
  onChange: (v: unknown) => void;
  onError: (m: string) => void;
}) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  const text = String(value ?? f.def ?? "");
  const ltr = /url$/.test(f.path) ? "ltr" : undefined;

  if (f.type === "image") {
    const id = typeof value === "string" && value ? value : undefined;
    const preview = imageUrl(id, state.urls);
    const upload = async (e: ChangeEvent<HTMLInputElement>) => {
      const picked = e.target.files?.[0];
      if (!picked) return;
      setUploading(true);
      try {
        onChange((await addImage(picked)).id);
      } catch (ex) {
        onError((ex as Error).message || "تصویر ذخیره نشد");
      } finally {
        setUploading(false);
        e.target.value = "";
      }
    };
    return (
      <div>
        <p className="mb-1.5 text-xs font-bold text-bone/70">{f.label}</p>
        {preview && <img src={preview} alt="" className="mb-3 h-32 w-full rounded-xl object-cover" />}
        <div className="flex flex-wrap gap-2">
          {can("images") && (
            <button type="button" disabled={uploading} className="rounded-lg bg-gold px-4 py-2 text-xs font-black text-ink disabled:opacity-40" onClick={() => file.current?.click()}>
              {uploading ? "در حال بارگذاری…" : "بارگذاری عکس"}
            </button>
          )}
          {id && <button type="button" className={small} onClick={() => onChange(undefined)}>برداشتن</button>}
        </div>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={upload} />
        {state.images.length > 0 && (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {state.images.map((im) => (
              <button key={im.id} type="button" title={im.name} onClick={() => onChange(im.id)} className={`aspect-square overflow-hidden rounded-lg border-2 ${im.id === id ? "border-gold" : "border-transparent"}`}>
                <img src={imageUrl(im.id, state.urls)} alt={im.name} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-bone/70">{f.label}</span>
      {f.type === "area" ? (
        <textarea ref={ref} rows={4} className={`${inp} leading-7`} value={text} onChange={(e) => onChange(e.target.value)} />
      ) : f.type === "status" ? (
        <select className={inp} value={text} onChange={(e) => onChange(e.target.value)}>
          {["انجام شده", "در جریان", "تعهد"].map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input
          ref={ref}
          dir={ltr}
          type={f.type === "number" ? "number" : "text"}
          min={0}
          className={inp}
          value={text}
          onChange={(e) => onChange(f.type === "number" ? Math.max(0, Math.round(Number(e.target.value) || 0)) : e.target.value)}
        />
      )}
    </label>
  );
}
