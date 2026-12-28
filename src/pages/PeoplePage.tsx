import { useEffect, useState } from "react";
import { Grainient, Reveal, TextReveal } from "../components/ui";
import { Footer, PersonCard } from "./PersonPage";
import { normFa, type Person, type Settings } from "../store/db";
import { toFa } from "../data";

export default function PeoplePage({ persons, settings, urls, isAdmin }: { persons: Person[]; settings: Settings; urls: Record<string, string>; isAdmin: boolean }) {
  const [q, setQ] = useState("");
  useEffect(() => {
    document.title = `همه شخصیت‌ها | ${settings.siteName}`;
  }, [settings.siteName]);

  const tags = Array.from(new Set(persons.flatMap((p) => p.tags)));
  const nq = normFa(q);
  const list = persons.filter((p) => !nq || normFa(p.fullName + " " + p.role + " " + p.tags.join(" ")).includes(nq));

  return (
    <div className="min-h-screen bg-ink text-bone">
      <section className="relative overflow-hidden pt-32 pb-16">
        <Grainient />
        <div className="relative mx-auto max-w-7xl px-5 md:px-10">
          <a href="#/" className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs text-bone/70 hover:text-white">← صفحه اصلی</a>
          <h1 className="mt-8 text-4xl font-black md:text-6xl">
            <TextReveal text="شخصیت‌ها" wordClassName="text-gold-gradient" />
          </h1>
          <p className="mt-4 max-w-xl leading-8 text-bone/60">دانشنامه‌ای از زندگی‌نامه‌ها؛ هر صفحه با همان طراحی، جعبه سه‌بعدی و بخش‌های پویا.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی نام، سمت یا برچسب…" className="glass w-full max-w-md rounded-full px-5 py-3 text-sm outline-none placeholder:text-bone/30 focus:border-gold/50" />
            {tags.slice(0, 8).map((t) => (
              <button key={t} type="button" onClick={() => setQ(q === t ? "" : t)} className={`rounded-full px-4 py-2 text-xs transition ${q === t ? "bg-gold text-ink" : "glass text-bone/70 hover:text-white"}`}>#{t}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-28 md:px-10">
        {list.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 0.08}><PersonCard p={p} urls={urls} /></Reveal>
            ))}
          </div>
        ) : (
          <div className="glass rounded-[2rem] p-12 text-center">
            <p className="text-xl font-black">{persons.length ? "موردی با این جست‌وجو یافت نشد" : "هنوز شخصیتی افزوده نشده است"}</p>
            {isAdmin && !persons.length && <a href="#/admin/persons/new" className="mt-6 inline-block rounded-full bg-gold px-6 py-3 text-sm font-bold text-ink">افزودن شخصیت</a>}
          </div>
        )}
        <p className="mt-10 text-center text-xs text-bone/40">{toFa(list.length)} شخصیت</p>
      </section>
      <Footer settings={settings} />
    </div>
  );
}
