import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import PersonPage from "./pages/PersonPage";
import PeoplePage from "./pages/PeoplePage";
import { canEditPerson, init, useStore } from "./store/db";

const AdminPage = lazy(() => import("./admin/AdminPage"));
const EditPage = lazy(() => import("./edit/EditPage"));

/* ---------- tiny hash router: #/, #/p/:slug/:section?, #/people, #/admin/... ---------- */
function useHashRoute() {
  const parse = () => {
    let raw = location.hash.replace(/^#/, "");
    try {
      raw = decodeURIComponent(raw);
    } catch {
      /* keep raw */
    }
    const path = raw.startsWith("/") ? raw : "/";
    return path.split("/").filter(Boolean);
  };
  const [segments, setSegments] = useState<string[]>(parse);
  useEffect(() => {
    const onChange = () => setSegments(parse());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return segments;
}

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink text-bone">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 animate-pulse items-center justify-center rounded-full bg-gradient-to-br from-gold to-[#8a5d17] text-xl font-black text-ink">✦</span>
        <p className="mt-4 text-sm text-bone/50">در حال بارگذاری…</p>
      </div>
    </div>
  );
}

function NotFound({ msg }: { msg: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-6 text-bone">
      <div className="glass max-w-md rounded-[2rem] p-10 text-center">
        <p className="text-5xl font-black text-gold">۴۰۴</p>
        <p className="mt-4 text-lg font-bold">{msg}</p>
        <div className="mt-6 flex justify-center gap-3">
          <a href="#/" className="rounded-full bg-gold px-6 py-3 text-sm font-bold text-ink">صفحه اصلی</a>
          <a href="#/people" className="glass rounded-full px-6 py-3 text-sm">همه شخصیت‌ها</a>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const s = useStore();
  const segments = useHashRoute();

  useEffect(() => {
    init();
  }, []);

  const route = segments[0] ?? "";
  const isAdmin = !!s.session;
  const visible = useMemo(() => s.persons.filter((p) => p.published || isAdmin), [s.persons, isAdmin]);

  // Scroll handling: section anchors inside a person page, otherwise top.
  const section = route === "p" ? segments[2] : undefined;
  const slug = route === "p" ? segments[1] : undefined;
  useEffect(() => {
    if (!s.ready) return;
    if (route === "p" && section) {
      const t = window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      return () => window.clearTimeout(t);
    }
    if (route !== "admin") window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [route, slug, section, s.ready]);

  if (!s.ready) return <Splash />;

  if (route === "admin") {
    return (
      <Suspense fallback={<Splash />}>
        <AdminPage segments={segments.slice(1)} />
      </Suspense>
    );
  }

  if (route === "edit") {
    if (!s.session) return <Suspense fallback={<Splash />}><AdminPage segments={[]} /></Suspense>;
    const target = segments[1]
      ? s.persons.find((p) => p.id === segments[1])
      : (s.persons.find((p) => p.id === s.settings.featuredId && canEditPerson(p.id)) ?? s.persons.find((p) => canEditPerson(p.id)));
    if (!target) return <NotFound msg="صفحه قابل ویرایشی یافت نشد." />;
    if (!canEditPerson(target.id)) return <NotFound msg="شما اجازه ویرایش این صفحه را ندارید." />;
    return <Suspense fallback={<Splash />}><EditPage key={target.id} person={target} state={s} /></Suspense>;
  }

  if (route === "people") {
    return <PeoplePage persons={visible} settings={s.settings} urls={s.urls} isAdmin={isAdmin} />;
  }

  let person = route === "p" ? s.persons.find((p) => p.slug === slug) : undefined;
  if (route === "" || route === "home") {
    person = visible.find((p) => p.id === s.settings.featuredId) ?? visible[0];
    if (!person) return <PeoplePage persons={visible} settings={s.settings} urls={s.urls} isAdmin={isAdmin} />;
  }
  if (!person) return <NotFound msg="چنین صفحه‌ای وجود ندارد." />;
  if (!person.published && !isAdmin) return <NotFound msg="این صفحه هنوز منتشر نشده است." />;

  const others = visible.filter((p) => p.id !== person!.id);
  return <PersonPage key={person.id} person={person} others={others} settings={s.settings} urls={s.urls} isAdmin={canEditPerson(person.id)} />;
}
