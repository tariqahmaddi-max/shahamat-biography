import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "motion/react";
import PhotoCube from "../components/PhotoCube";
import { Grainient, Magnetic, NumberTicker, Portrait, Reveal, SectionHead, TextReveal, TiltCard, useActiveSection } from "../components/ui";
import { THEMES, imageUrl, photoUrl, type Person, type Settings } from "../store/db";
import { toFa } from "../data";
import { EditCtx, T, useEdit } from "../edit/editable";

const EASE = [0.22, 1, 0.36, 1] as const;

type Props = {
  person: Person;
  others: Person[];
  settings: Settings;
  urls: Record<string, string>;
  isAdmin: boolean;
  editing?: boolean;
};

const href = (slug: string, section?: string) => `#/p/${slug}${section ? `/${section}` : ""}`;

/* ============================== NAV ============================== */

function Nav({ p, ids, labels }: { p: Person; ids: string[]; labels: Record<string, string> }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const active = useActiveSection(ids);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled || open ? "glass border-b border-white/5 bg-ink/70 py-3" : "py-6"}`}>
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 md:px-10">
        <a href={href(p.slug)} onClick={() => setOpen(false)} className="group flex items-center gap-3">
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-gold to-[#8a5d17] text-sm font-black text-ink shadow-[0_0_30px_rgba(230,180,80,0.35)] transition-transform duration-500 group-hover:rotate-12">
            {p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </span>
          <span className="leading-tight">
            <span className="block text-base font-black">{p.name}</span>
            <span className="block text-[11px] tracking-wide text-bone/50">{p.country}</span>
          </span>
        </a>

        <ul className="relative hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1 md:flex">
          {ids.map((id) => {
            const isActive = active === id;
            return (
              <li key={id} className="relative">
                {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/10" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                <a href={href(p.slug, id)} className={`relative block rounded-full px-4 py-2 text-sm transition-colors ${isActive ? "text-white" : "text-bone/65 hover:text-white"}`}>
                  {labels[id]}
                </a>
              </li>
            );
          })}
          <li>
            <a href="#/people" className="block rounded-full px-4 py-2 text-sm text-gold/90 transition-colors hover:text-gold-soft">
              همه شخصیت‌ها
            </a>
          </li>
        </ul>

        <Magnetic className="hidden md:inline-block">
          <a href={href(p.slug, "bio")} className="inline-block rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-ink shadow-[0_8px_30px_rgba(230,180,80,0.25)] transition-colors hover:bg-gold-soft">
            مطالعه زندگی‌نامه
          </a>
        </Magnetic>

        <button type="button" aria-label="منو" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 md:hidden">
          <span className="relative block h-3.5 w-5">
            <span className={`absolute inset-x-0 top-0 h-0.5 bg-bone transition-all ${open ? "translate-y-[6px] rotate-45" : ""}`} />
            <span className={`absolute inset-x-0 bottom-0 h-0.5 bg-bone transition-all ${open ? "-translate-y-[6px] -rotate-45" : ""}`} />
          </span>
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.25, ease: EASE }} className="glass mx-4 mt-3 rounded-2xl p-3 md:hidden">
            {ids.map((id) => (
              <a key={id} href={href(p.slug, id)} onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-bone/80 hover:bg-white/5">
                {labels[id]}
              </a>
            ))}
            <a href="#/people" onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-gold hover:bg-white/5">
              همه شخصیت‌ها
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

/* ============================== HERO ============================== */

function Hero({ p, heroSrc }: { p: Person; heroSrc: string }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const textY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const theme = THEMES[p.theme] ?? THEMES.gold;

  return (
    <section id="home" ref={ref} className="relative flex min-h-screen items-center overflow-hidden pt-28 pb-16">
      <Grainient />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-ink to-transparent" />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-5 md:grid-cols-12 md:px-10">
        <motion.div style={{ y: textY, opacity: textOpacity }} className="md:col-span-6">
          <motion.span initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="glass mb-7 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-bone/80">
            <span className="relative flex h-2 w-2">
              <span className="pulse-ring absolute inset-0 rounded-full bg-jade" />
              <span className="relative h-2 w-2 rounded-full bg-jade" />
            </span>
            <T k="hero_badge" d={`زندگی‌نامه${p.tags[0] ? ` · ${p.tags[0]}` : ""}`} />
          </motion.span>

          <h1 className="text-5xl font-black leading-[1.15] md:text-7xl">
            {p.honorific && <span data-e="honorific" className="block"><TextReveal text={p.honorific} className="block text-2xl font-medium text-bone/70 md:text-3xl" delay={0.1} /></span>}
            <span data-e="name" className="block"><TextReveal text={p.name} className="block" wordClassName="text-gold-gradient" delay={0.3} stagger={0.1} /></span>
          </h1>

          {p.role && <div data-e="role" className="mt-6"><TextReveal as="p" text={p.role} className="block text-lg font-medium text-bone/90 md:text-xl" delay={0.6} stagger={0.03} /></div>}
          {p.tagline && (
            <motion.p data-e="tagline" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.9 }} className="mt-4 max-w-xl text-base leading-8 text-bone/60 md:text-lg">
              {p.tagline}
            </motion.p>
          )}

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.05 }} className="mt-10 flex flex-wrap items-center gap-4">
            <Magnetic>
              <a href={href(p.slug, "bio")} className="group inline-flex items-center gap-3 rounded-full bg-gold px-7 py-3.5 font-bold text-ink shadow-[0_12px_40px_rgba(230,180,80,0.3)] transition-colors hover:bg-gold-soft">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink/10 transition group-hover:scale-110">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current"><path d="M8 5v14l11-7z" /></svg>
                </span>
                <T k="hero_btn1" d="مطالعه زندگی‌نامه" />
              </a>
            </Magnetic>
            {p.praise.length > 0 && (
              <Magnetic>
                <a href={href(p.slug, "praise")} className="glass inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-medium text-bone transition hover:bg-white/10">
                  <T k="hero_btn2" d="آنچه درباره او گفته‌اند" />
                </a>
              </Magnetic>
            )}
          </motion.div>

          {p.miniStats.length > 0 && (
            <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1.3 }} className="mt-14 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {p.miniStats.slice(0, 3).map((s, i) => (
                <div key={i} data-e={`miniStats.${i}`}>
                  <dt data-e={`miniStats.${i}.k`} className="text-3xl font-black text-gold md:text-4xl">{s.k}</dt>
                  <dd data-e={`miniStats.${i}.v`} className="mt-1 text-xs text-bone/50 md:text-sm">{s.v}</dd>
                </div>
              ))}
            </motion.dl>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.92, filter: "blur(12px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ duration: 1.4, ease: EASE, delay: 0.4 }} data-e="photos.hero" className="relative md:col-span-6">
          <div className="absolute inset-[12%] rounded-full bg-gold/15 blur-[110px]" />
          <PhotoCube src={heroSrc} name={p.name} role={p.role} accent={theme.accent} second={theme.second} className="relative h-[460px] w-full sm:h-[540px] md:h-[640px]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <span className="glass rounded-full px-4 py-1.5 text-[11px] text-bone/60">برای چرخاندن، نشانگر را حرکت دهید</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ============================== SMALL SECTIONS ============================== */

function PraiseTicker({ items }: { items: Person["praise"] }) {
  if (!items.length) return null;
  return (
    <div className="marquee-pause relative overflow-hidden border-y border-white/5 bg-ink-2 py-4">
      <div className="pointer-events-none absolute inset-y-0 start-0 z-10 w-24 bg-gradient-to-l from-transparent to-ink-2" />
      <div className="pointer-events-none absolute inset-y-0 end-0 z-10 w-24 bg-gradient-to-r from-transparent to-ink-2" />
      <div className="marquee-x flex w-max gap-10 whitespace-nowrap" dir="ltr">
        {[0, 1].map((k) => (
          <div key={k} className="flex gap-10" dir="rtl">
            {items.slice(0, 6).map((q, i) => (
              <span key={i} data-e={`praise.${i}`} className="flex items-center gap-4 text-sm text-bone/55">
                <span className="text-gold">✦</span>
                <span className="font-bold text-bone/80">{q.who}:</span>
                <span>{q.text.length > 70 ? q.text.slice(0, 70) + "…" : q.text}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Stats({ items }: { items: Person["stats"] }) {
  if (!items.length) return null;
  return (
    <section id="stats" className="relative mx-auto max-w-7xl px-5 py-28 md:px-10">
      <SectionHead k="stats" kicker="به زبان ارقام" title="کارنامه‌ای که با عدد سخن می‌گوید" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
        {items.map((s, i) => (
          <Reveal key={i} delay={i * 0.1}>
            <div data-e={`stats.${i}`} className="h-full">
            <TiltCard className="h-full" innerClassName="glass edge-light h-full rounded-3xl p-7">
              <div data-e={`stats.${i}.value`} className="text-3xl font-black md:text-5xl">
                <NumberTicker value={s.value} suffix="+" />
              </div>
              <p data-e={`stats.${i}.label`} className="mt-4 font-bold">{s.label}</p>
              <p data-e={`stats.${i}.note`} className="mt-2 text-sm leading-7 text-bone/50">{s.note}</p>
            </TiltCard>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Bio({ p }: { p: Person }) {
  const paragraphs = p.bio.filter((x) => x.trim());
  if (!paragraphs.length && !p.epigraph) return null;
  return (
    <section id="bio" className="relative scroll-mt-24 overflow-hidden bg-ink-2 py-28">
      <div className="absolute start-0 top-1/4 h-96 w-96 rounded-full bg-gold/10 blur-[140px]" />
      <div className="relative mx-auto grid max-w-7xl gap-14 px-5 md:grid-cols-12 md:px-10">
        <div className={p.epigraph ? "md:col-span-5" : "md:col-span-8"}>
          <SectionHead k="bio" kicker="درباره او" title="زندگی‌نامه" className="mb-8" />
          <Reveal delay={0.1}>
            <div className="space-y-5 leading-8 text-bone/70">
              {p.bio.map((t, i) => (t.trim() ? <p key={i} data-e={`bio.${i}`}>{t}</p> : null))}
            </div>
          </Reveal>
        </div>
        {p.epigraph && (
          <div className="md:col-span-7">
            <Reveal delay={0.15} className="h-full">
              <TiltCard max={6} className="h-full" innerClassName="glass edge-light relative h-full overflow-hidden rounded-[2rem] p-8 md:p-12">
                <div className="absolute -end-10 -top-10 h-48 w-48 rounded-full bg-gold/20 blur-3xl" />
                <span className="quote-mark pointer-events-none absolute -top-6 end-8 select-none text-[8rem] leading-none text-gold/10">“</span>
                <p className="mb-6 text-sm font-medium text-gold"><T k="epigraph_title" d="رباعی برگزیده او" /></p>
                <div className="space-y-3 text-xl font-bold leading-[2] md:text-2xl">
                  {p.epigraph.lines.map((l, i) => (
                    <motion.p key={i} data-e={`epigraph.lines.${i}`} initial={{ opacity: 0, x: 24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.8, ease: EASE, delay: 0.2 + i * 0.18 }}>
                      {l}
                    </motion.p>
                  ))}
                </div>
                {p.epigraph.note && <p data-e="epigraph.note" className="mt-8 text-sm text-bone/45">{p.epigraph.note}</p>}
              </TiltCard>
            </Reveal>
          </div>
        )}
      </div>
    </section>
  );
}

function ExtraSections({ p, urls }: { p: Person; urls: Record<string, string> }) {
  const items = p.extraSections.map((s, idx) => ({ ...s, idx })).filter((s) => s.title.trim() || s.body.trim());
  if (!items.length) return null;
  return (
    <section id="more" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-28 md:px-10">
      <SectionHead k="more" kicker="اطلاعات بیشتر" title="بخش‌های تکمیلی زندگی‌نامه" />
      <div className="grid gap-6 md:grid-cols-2">
        {items.map((s, i) => {
          const img = imageUrl(s.imageId, urls);
          return (
            <Reveal key={s.idx} delay={(i % 2) * 0.1}>
              <div data-e={`extraSections.${s.idx}`} className="h-full">
              <TiltCard max={5} className="h-full" innerClassName="glass edge-light h-full overflow-hidden rounded-3xl">
                {img && <img data-e={`extraSections.${s.idx}.imageId`} src={img} alt={s.title} className="h-56 w-full object-cover" loading="lazy" />}
                <div className="p-7">
                  <h3 data-e={`extraSections.${s.idx}.title`} className="text-xl font-black">{s.title}</h3>
                  <div data-e={`extraSections.${s.idx}.body`} className="mt-4 space-y-3 text-sm leading-8 text-bone/65">
                    {s.body.split(/\n{2,}|\n/).filter(Boolean).map((para, k) => (
                      <p key={k}>{para}</p>
                    ))}
                  </div>
                </div>
              </TiltCard>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function PraiseCard({ q, i }: { q: Person["praise"][number]; i: number }) {
  return (
    <figure data-e={`praise.${i}`} className="glass edge-light rounded-3xl p-6">
      <blockquote data-e={`praise.${i}.text`} className="text-[15px] leading-8 text-bone/85">{q.text}</blockquote>
      <figcaption className="mt-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold/30 to-jade/20 text-sm font-black text-gold">{q.who.slice(0, 1)}</span>
        <span>
          <span data-e={`praise.${i}.who`} className="block text-sm font-bold">{q.who}</span>
          <span data-e={`praise.${i}.title`} className="block text-xs text-bone/50">{[q.title, q.where].filter(Boolean).join(" · ")}</span>
        </span>
      </figcaption>
    </figure>
  );
}

function PraiseWall({ items }: { items: Person["praise"] }) {
  const { editing } = useEdit();
  if (!items.length) return null;
  const colA = items.filter((_, i) => i % 2 === 0);
  const colB = items.filter((_, i) => i % 2 === 1);
  const loop = (arr: Person["praise"]) => (arr.length ? [...arr, ...arr, ...arr, ...arr].slice(0, Math.max(8, arr.length * 2)) : []);
  return (
    <section id="praise" className="relative scroll-mt-24 overflow-hidden py-28">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,180,80,0.07),transparent_60%)]" />
      <div className="relative mx-auto max-w-7xl px-5 md:px-10">
        <SectionHead k="praise" kicker="ستایش‌ها" title="آنچه دیگران درباره او و کارش گفته‌اند" center className="mb-6" />
        <p className="mx-auto mb-12 max-w-xl text-center text-xs text-bone/45"><T k="praise_note" d="نقل به مضمون از گزارش‌های منتشرشده؛ پیوند منابع در پایان صفحه است." /></p>
        {items.length >= 4 && !editing ? (
          <div className="marquee-pause relative hidden h-[640px] gap-6 overflow-hidden md:grid md:grid-cols-2 lg:grid-cols-3">
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-ink to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-ink to-transparent" />
            <div className="marquee-y flex flex-col gap-6">{loop(colA).map((q, i) => <PraiseCard key={i} q={q} i={items.indexOf(q)} />)}</div>
            <div className="marquee-y-rev flex flex-col gap-6">{loop(colB.length ? colB : colA).map((q, i) => <PraiseCard key={i} q={q} i={items.indexOf(q)} />)}</div>
            <div className="marquee-y hidden flex-col gap-6 lg:flex [animation-duration:58s]">{loop([...items.slice(2), ...items.slice(0, 2)]).map((q, i) => <PraiseCard key={i} q={q} i={items.indexOf(q)} />)}</div>
          </div>
        ) : (
          <div className="hidden gap-6 md:grid md:grid-cols-3">
            {items.map((q, i) => (
              <Reveal key={i} delay={i * 0.1}><PraiseCard q={q} i={i} /></Reveal>
            ))}
          </div>
        )}
        <div className="grid gap-4 md:hidden">
          {items.map((q, i) => (
            <Reveal key={i} delay={Math.min(i, 4) * 0.08}><PraiseCard q={q} i={i} /></Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Facts({ items }: { items: Person["facts"] }) {
  if (!items.length) return null;
  return (
    <section id="facts" className="relative mx-auto max-w-7xl px-5 py-28 md:px-10">
      <SectionHead k="facts" kicker="نکته‌های خواندنی" title="چند چیز که شاید درباره او ندانید" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((f, i) => (
          <Reveal key={i} delay={(i % 3) * 0.1}>
            <div data-e={`facts.${i}`} className="h-full">
            <TiltCard max={8} className="h-full" innerClassName="glass edge-light group h-full rounded-3xl p-7">
              <span data-e={`facts.${i}.icon`} className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-2xl transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6">{f.icon || "✦"}</span>
              <h3 data-e={`facts.${i}.title`} className="mt-6 text-xl font-black">{f.title}</h3>
              <p data-e={`facts.${i}.text`} className="mt-3 text-sm leading-8 text-bone/60">{f.text}</p>
            </TiltCard>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Journey({ p, avatar }: { p: Person; avatar: string }) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 80, damping: 24 });
  if (!p.timeline.length) return null;
  return (
    <section id="journey" className="relative scroll-mt-24 overflow-hidden bg-ink-2 py-28">
      <div className="absolute end-0 top-1/3 h-96 w-96 rounded-full bg-jade/10 blur-[140px]" />
      <div className="relative mx-auto grid max-w-7xl gap-16 px-5 md:grid-cols-12 md:px-10">
        <div className="md:col-span-4">
          <div className="md:sticky md:top-32">
            <SectionHead k="journey" kicker="مسیر" title="نقاط عطف" className="mb-6" />
            <Reveal delay={0.2} className="mt-8 flex items-center gap-4">
              <div data-e="photos.avatar"><Portrait key={avatar} src={avatar} alt={p.fullName} className="h-20 w-20 rounded-2xl object-cover ring-1 ring-white/10" initials={p.name.slice(0, 1)} /></div>
              <div>
                <p data-e="fullName" className="font-bold">{p.fullName}</p>
                <p className="text-sm text-bone/50">{p.role}</p>
              </div>
            </Reveal>
          </div>
        </div>
        <ol ref={ref} className="relative md:col-span-8">
          <div className="absolute inset-y-0 start-[11px] w-px bg-white/10 md:start-[15px]" />
          <motion.div style={{ scaleY }} className="absolute inset-y-0 start-[11px] w-px origin-top bg-gradient-to-b from-gold via-gold-soft to-jade md:start-[15px]" />
          {p.timeline.map((item, i) => (
            <Reveal as="li" key={i} delay={0.05 * (i % 3)} className="relative ps-12 pb-14 last:pb-0 md:ps-16">
              <span className="absolute start-0 top-1.5 flex h-6 w-6 items-center justify-center md:h-8 md:w-8">
                <span className="absolute inset-0 rounded-full bg-gold/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-gold shadow-[0_0_16px_rgba(230,180,80,0.9)] md:h-3 md:w-3" />
              </span>
              <p data-e={`timeline.${i}.date`} className="text-sm font-bold text-gold">{item.date}</p>
              <h3 data-e={`timeline.${i}.title`} className="mt-2 text-xl font-black md:text-2xl">{item.title}</h3>
              <p data-e={`timeline.${i}.text`} className="mt-3 max-w-2xl leading-8 text-bone/60">{item.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Achievements({ items }: { items: Person["achievements"] }) {
  if (!items.length) return null;
  return (
    <section id="achievements" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-28 md:px-10">
      <SectionHead k="achievements" kicker="دستاوردها و تعهدات" title="آنچه انجام شده و آنچه در راه است" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((a, i) => {
          const done = a.status === "انجام شده";
          const pledge = a.status === "تعهد";
          return (
            <Reveal key={i} delay={(i % 4) * 0.1} className="h-full">
              <div data-e={`achievements.${i}`} className="h-full">
              <TiltCard className="h-full" innerClassName="glass edge-light group flex h-full flex-col rounded-3xl p-6">
                <div className="flex items-start justify-between">
                  <span className="text-4xl font-black text-white/10 transition group-hover:text-gold/40">{a.no || toFa(i + 1)}</span>
                  <span data-e={`achievements.${i}.status`} className={`rounded-full px-3 py-1 text-[11px] font-bold ${done ? "bg-jade/15 text-jade" : pledge ? "bg-gold/15 text-gold" : "bg-white/10 text-bone/70"}`}>{a.status}</span>
                </div>
                <h3 data-e={`achievements.${i}.title`} className="mt-8 text-lg font-black">{a.title}</h3>
                <p data-e={`achievements.${i}.text`} className="mt-3 text-sm leading-7 text-bone/55">{a.text}</p>
                <div className="mt-auto pt-6">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/5">
                    <motion.div initial={{ width: 0 }} whileInView={{ width: done ? "100%" : pledge ? "30%" : "65%" }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE, delay: 0.3 }} className={`h-full rounded-full ${done ? "bg-gradient-to-l from-jade to-gold" : pledge ? "bg-gold" : "bg-bone/50"}`} />
                  </div>
                </div>
              </TiltCard>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function Quotes({ items }: { items: Person["quotes"] }) {
  const [i, setI] = useState(0);
  const { editing } = useEdit();
  useEffect(() => {
    if (items.length < 2 || editing) return;
    const t = setInterval(() => setI((v) => (v + 1) % items.length), 6500);
    return () => clearInterval(t);
  }, [items.length, editing]);
  if (!items.length) return null;
  const q = items[i % items.length];
  return (
    <section id="quotes" className="relative overflow-hidden py-28">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,180,80,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-4xl px-5 text-center md:px-10">
        <SectionHead k="quotes" kicker="به زبان خودش" title="از سخنرانی‌ها و دیدارها" center />
        {editing ? (
          <div className="space-y-4">
            {items.map((x, k) => (
              <figure key={k} data-e={`quotes.${k}`} className="glass rounded-3xl p-6">
                <blockquote data-e={`quotes.${k}.text`} className="text-xl font-bold leading-[2]">{x.text}</blockquote>
                <figcaption data-e={`quotes.${k}.source`} className="mt-3 text-sm text-gold">— {x.source}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
        <>
        <div className="relative min-h-[240px] md:min-h-[200px]">
          <span className="quote-mark pointer-events-none absolute -top-10 start-1/2 -translate-x-1/2 select-none text-[9rem] leading-none text-gold/10">“</span>
          <AnimatePresence mode="wait">
            <motion.figure key={i} initial={{ opacity: 0, y: 14, filter: "blur(10px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -14, filter: "blur(10px)" }} transition={{ duration: 0.6, ease: EASE }}>
              <blockquote className="text-2xl font-bold leading-[2.1] md:text-3xl">{q.text}</blockquote>
              {q.source && <figcaption className="mt-6 text-sm text-gold">— {q.source}</figcaption>}
            </motion.figure>
          </AnimatePresence>
        </div>
        {items.length > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            {items.map((_, k) => (
              <button key={k} type="button" aria-label={`سخن ${toFa(k + 1)}`} onClick={() => setI(k)} className={`h-2.5 rounded-full transition-all duration-500 ${k === i ? "w-10 bg-gold" : "w-2.5 bg-white/20 hover:bg-white/40"}`} />
            ))}
          </div>
        )}
        </>
        )}
      </div>
    </section>
  );
}

function Gallery({ p, srcs }: { p: Person; srcs: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const { editing } = useEdit();
  const tiles = editing ? [0, 1, 2, 3].map((i) => p.gallery[i] ?? { title: "", caption: "" }) : p.gallery.slice(0, 4);
  const items = tiles.map((g, i) => ({ ...g, src: srcs[i] ?? "" }));
  const n = items.length;

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") setOpen((v) => (v === null ? null : (v + 1) % n));
      if (e.key === "ArrowRight") setOpen((v) => (v === null ? null : (v - 1 + n) % n));
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, n]);

  if (!editing && !items.some((g) => g.src || g.title)) return null;

  return (
    <section id="gallery" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-28 md:px-10">
      <SectionHead k="gallery" kicker="گالری" title="لحظه‌هایی از کار و دیدارها" />
      <div className="grid auto-rows-[220px] grid-cols-2 gap-4 md:auto-rows-[260px] md:grid-cols-3">
        {items.map((g, i) => (
          <Reveal key={i} delay={i * 0.1} className={i === 0 ? "md:row-span-2" : ""}>
            <motion.button type="button" data-e={`photos.g${i + 1}`} onClick={() => setOpen(i)} whileHover={{ y: -4 }} className="group relative h-full w-full overflow-hidden rounded-3xl border border-white/10 text-start">
              <Portrait key={g.src} src={g.src} alt={g.title} initials={toFa(i + 1)} className="h-full w-full object-cover transition duration-1000 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent opacity-80 transition group-hover:opacity-100" />
              <div className="absolute inset-x-0 bottom-0 translate-y-2 p-6 transition duration-500 group-hover:translate-y-0">
                <p className="font-black">{g.title}</p>
                <p className="mt-1 text-sm text-bone/60 opacity-0 transition duration-500 group-hover:opacity-100">{g.caption}</p>
              </div>
            </motion.button>
          </Reveal>
        ))}
      </div>

      <AnimatePresence>
        {open !== null && (
          <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/90 p-4 backdrop-blur-xl" onClick={() => setOpen(null)}>
            <motion.div initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 10 }} transition={{ duration: 0.35, ease: EASE }} className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 bg-ink-3 shadow-2xl">
                <AnimatePresence mode="wait">
                  <motion.div key={open} initial={{ opacity: 0, filter: "blur(10px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.35 }} className="h-full w-full">
                    <Portrait src={items[open].src} alt={items[open].title} initials={toFa(open + 1)} className="h-full w-full object-contain" />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-black">{items[open].title}</p>
                  <p className="text-sm text-bone/50">{items[open].caption}</p>
                </div>
                <div className="flex gap-3">
                  <button type="button" aria-label="قبلی" onClick={() => setOpen((open - 1 + n) % n)} className="glass flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"><svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2"><path d="M9 6l6 6-6 6" /></svg></button>
                  <button type="button" aria-label="بعدی" onClick={() => setOpen((open + 1) % n)} className="glass flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"><svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2"><path d="M15 6l-6 6 6 6" /></svg></button>
                  <button type="button" onClick={() => setOpen(null)} className="flex h-11 items-center justify-center rounded-full bg-gold px-5 font-bold text-ink hover:bg-gold-soft">بستن</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* ============================== OTHERS ============================== */

export function PersonCard({ p, urls }: { p: Person; urls: Record<string, string> }) {
  const src = photoUrl(p, "avatar", urls) || photoUrl(p, "hero", urls);
  return (
    <motion.a href={href(p.slug)} whileHover={{ y: -6 }} className="glass edge-light group block overflow-hidden rounded-3xl">
      <div className="relative h-56 overflow-hidden">
        <Portrait key={src} src={src} alt={p.fullName} initials={p.name.slice(0, 1)} className="h-full w-full object-cover transition duration-1000 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />
        {!p.published && <span className="absolute end-4 top-4 rounded-full bg-gold px-3 py-1 text-[11px] font-bold text-ink">پیش‌نویس</span>}
      </div>
      <div className="p-6">
        <p className="text-xs text-bone/50">{p.honorific}</p>
        <h3 className="mt-1 text-xl font-black">{p.name}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-7 text-bone/60">{p.role}</p>
        <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-gold">
          مشاهده صفحه
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2 transition group-hover:-translate-x-1"><path d="M15 6l-6 6 6 6" /></svg>
        </span>
      </div>
    </motion.a>
  );
}

function Others({ others, urls, isAdmin }: { others: Person[]; urls: Record<string, string>; isAdmin: boolean }) {
  return (
    <section id="others" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-28 md:px-10">
      <SectionHead k="others" kicker="دانشنامه" title="شخصیت‌های دیگر" />
      {others.length ? (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.slice(0, 6).map((o, i) => (
              <Reveal key={o.id} delay={(i % 3) * 0.1}><PersonCard p={o} urls={urls} /></Reveal>
            ))}
          </div>
          {others.length > 6 && (
            <div className="mt-10 text-center">
              <a href="#/people" className="glass inline-block rounded-full px-7 py-3.5 font-medium transition hover:bg-white/10">مشاهده همه ({toFa(others.length)})</a>
            </div>
          )}
        </>
      ) : (
        <Reveal>
          <div className="glass rounded-[2rem] p-12 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-3xl">👤</span>
            <p className="mt-6 text-xl font-black">هنوز شخصیت دیگری افزوده نشده است</p>
            <p className="mt-2 text-sm text-bone/50">شخصیت‌های تازه از پنل کنترل افزوده می‌شوند و این‌جا به‌صورت خودکار نمایش می‌یابند.</p>
            {isAdmin && (
              <a href="#/admin/persons/new" className="mt-6 inline-block rounded-full bg-gold px-6 py-3 text-sm font-bold text-ink hover:bg-gold-soft">افزودن شخصیت جدید</a>
            )}
          </div>
        </Reveal>
      )}
    </section>
  );
}

/* ============================== CTA + FOOTER ============================== */

function CTA({ p, settings }: { p: Person; settings: Settings }) {
  const url = p.texts?.cta_url ?? settings.ctaUrl;
  return (
    <section className="mx-auto max-w-7xl px-5 pb-28 md:px-10">
      <Reveal>
        <TiltCard max={4} innerClassName="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-gradient-to-br from-[#1b1f2a] via-[#0d1016] to-[#0a1a18] p-10 md:p-16">
          <div className="absolute -top-24 end-0 h-80 w-80 rounded-full bg-gold/20 blur-[100px]" />
          <div className="relative grid items-center gap-8 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-black leading-tight md:text-4xl"><T k="cta_title" d="مهارت، کوتاه‌ترین راه از فقر تا خودکفایی" /></h2>
              <p className="mt-4 leading-8 text-bone/60"><T k="cta_text" d={`برای آشنایی بیشتر با فعالیت‌های ${p.name} و نهاد او، به وب‌سایت رسمی مراجعه کنید.`} /></p>
            </div>
            <div className="flex flex-wrap gap-4 md:justify-end">
              {url && (
                <Magnetic><a href={url} data-e="texts.cta_label" data-d={settings.ctaLabel} target="_blank" rel="noreferrer" className="inline-block rounded-full bg-gold px-7 py-3.5 font-bold text-ink transition-colors hover:bg-gold-soft">{p.texts?.cta_label ?? (settings.ctaLabel || "وب‌سایت رسمی")}</a></Magnetic>
              )}
              <Magnetic><a href={href(p.slug)} className="glass inline-block rounded-full px-7 py-3.5 font-medium transition hover:bg-white/10">بازگشت به بالا</a></Magnetic>
            </div>
          </div>
        </TiltCard>
      </Reveal>
    </section>
  );
}

export function Footer({ p, settings, ids, labels }: { p?: Person; settings: Settings; ids?: string[]; labels?: Record<string, string> }) {
  return (
    <footer className="border-t border-white/5 bg-ink-2">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-3 md:px-10">
        <div>
          <a href="#/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-gold to-[#8a5d17] text-sm font-black text-ink">✦</span>
            <span className="font-black"><T k="site_name" d={settings.siteName} /></span>
          </a>
          {p && <p className="mt-5 max-w-sm text-sm leading-7 text-bone/50">{p.fullName} — {p.role}</p>}
        </div>
        <div>
          <h4 className="mb-5 font-bold">بخش‌ها</h4>
          <ul className="space-y-3 text-sm text-bone/60">
            {p && ids?.map((id) => (
              <li key={id}><a href={href(p.slug, id)} className="transition hover:text-gold">{labels?.[id]}</a></li>
            ))}
            <li><a href="#/people" className="transition hover:text-gold">همه شخصیت‌ها</a></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-5 font-bold">منابع</h4>
          <ul className="space-y-3 text-sm text-bone/60">
            {p?.sources.map((s, i) => (
              <li key={i} data-e={`sources.${i}`}><a href={s.url} target="_blank" rel="noreferrer" className="transition hover:text-gold">{s.label}</a></li>
            ))}
            {!p?.sources.length && <li className="text-bone/40">—</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-bone/40 md:flex-row md:px-10">
          <p>© {toFa(new Date().getFullYear())} · {settings.siteName}</p>
          <p className="flex items-center gap-4">
            <T k="footer_note" d={settings.footerNote} />
            {settings.showAdminLink && <a href="#/admin" className="rounded-full border border-white/10 px-3 py-1 transition hover:border-gold hover:text-gold">ورود مدیران</a>}
          </p>
        </div>
      </div>
    </footer>
  );
}

/* ============================== PAGE ============================== */

export default function PersonPage({ person: p, others, settings, urls, isAdmin, editing = false }: Props) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 });
  const [showTop, setShowTop] = useState(false);
  const theme = THEMES[p.theme] ?? THEMES.gold;

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 700);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.title = `${p.fullName} | ${settings.siteName}`;
  }, [p.fullName, settings.siteName]);

  const show = (id: string) => !p.hidden?.includes(id);
  const labels: Record<string, string> = { home: "خانه", bio: "درباره", more: "اطلاعات بیشتر", praise: "ستایش‌ها", journey: "مسیر", achievements: "دستاوردها", gallery: "گالری", others: "شخصیت‌ها" };
  const all = ["home", "bio"];
  if (p.extraSections.some((s) => s.title || s.body)) all.push("more");
  if (p.praise.length) all.push("praise");
  if (p.timeline.length) all.push("journey");
  if (p.achievements.length) all.push("achievements");
  if (p.gallery.some((g, i) => g.title || photoUrl(p, `g${i + 1}` as never, urls))) all.push("gallery");
  all.push("others");
  const ids = all.filter(show);

  const themeStyle = { "--color-gold": theme.accent, "--color-gold-soft": theme.soft, "--color-jade": theme.second } as CSSProperties;

  return (
    <EditCtx.Provider value={{ editing, texts: p.texts ?? {} }}>
    <div className="min-h-screen bg-ink text-bone" style={themeStyle}>
      <motion.div style={{ scaleX }} className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-right bg-gradient-to-l from-gold via-gold-soft to-jade" />
      <Nav p={p} ids={ids} labels={labels} />
      <main>
        <Hero p={p} heroSrc={photoUrl(p, "hero", urls)} />
        {show("praise") && <PraiseTicker items={p.praise} />}
        {show("stats") && <Stats items={p.stats} />}
        {show("bio") && <Bio p={p} />}
        {show("more") && <ExtraSections p={p} urls={urls} />}
        {show("praise") && <PraiseWall items={p.praise} />}
        {show("facts") && <Facts items={p.facts} />}
        {show("journey") && <Journey p={p} avatar={photoUrl(p, "avatar", urls)} />}
        {show("achievements") && <Achievements items={p.achievements} />}
        {show("quotes") && <Quotes items={p.quotes} />}
        {show("gallery") && <Gallery p={p} srcs={[photoUrl(p, "g1", urls), photoUrl(p, "g2", urls), photoUrl(p, "g3", urls), photoUrl(p, "g4", urls)]} />}
        {show("others") && <Others others={others} urls={urls} isAdmin={isAdmin} />}
        {show("cta") && <CTA p={p} settings={settings} />}
      </main>
      <Footer p={p} settings={settings} ids={ids} labels={labels} />

      <a href={href(p.slug)} aria-label="بازگشت به بالا" className={`glass fixed bottom-6 start-6 z-40 flex h-12 w-12 items-center justify-center rounded-full transition-all duration-500 hover:bg-gold hover:text-ink ${showTop ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
      </a>
      {isAdmin && (
        <a href={`#/edit/${p.id}`} className="fixed bottom-6 end-6 z-40 rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink shadow-[0_12px_40px_rgba(230,180,80,0.35)] hover:bg-gold-soft">✎ ویرایش این صفحه</a>
      )}
    </div>
    </EditCtx.Provider>
  );
}
