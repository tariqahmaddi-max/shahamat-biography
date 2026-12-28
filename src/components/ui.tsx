import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import type { RefObject } from "react";
import { toFa } from "../data";
import { T, useEdit } from "../edit/editable";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ---------- Fire once when an element enters the viewport ---------- */
export function useInViewOnce<T extends Element>(ref: RefObject<T | null>, amount = 0.3) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    // Tall elements can never reach a high ratio; cap the threshold accordingly.
    const h = el.getBoundingClientRect().height || 1;
    const threshold = Math.max(0, Math.min(amount, (window.innerHeight * 0.4) / h));
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, amount, inView]);
  return inView;
}

/* ---------- Scroll reveal (blur + rise) ---------- */
export function Reveal({
  children,
  delay = 0,
  className = "",
  y = 36,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
  as?: "div" | "section" | "li" | "article" | "figure";
}) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y, filter: "blur(10px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.2, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

/* ---------- Word-by-word text reveal ---------- */
export function TextReveal({
  text,
  className = "",
  wordClassName = "",
  delay = 0,
  stagger = 0.045,
  as: Tag = "span",
}: {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  stagger?: number;
  as?: "span" | "h1" | "h2" | "p";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const inView = useInViewOnce(ref, 0.35);
  const words = text.split(" ");
  return (
    <Tag ref={ref as never} className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="-mb-[0.22em] inline-block overflow-hidden pb-[0.22em] align-bottom">
          <motion.span
            aria-hidden
            className={`inline-block will-change-transform ${wordClassName}`}
            initial={{ y: "110%", opacity: 0, filter: "blur(8px)" }}
            animate={inView ? { y: 0, opacity: 1, filter: "blur(0px)" } : undefined}
            transition={{ duration: 0.8, ease: EASE, delay: delay + i * stagger }}
          >
            {w}
          </motion.span>
          {i < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}

/* ---------- Odometer-style number ticker ---------- */
export function NumberTicker({
  value,
  className = "",
  suffix = "",
}: {
  value: number;
  className?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInViewOnce(ref, 0.5);
  const chars = toFa(value).split("");
  const digits = "۰۱۲۳۴۵۶۷۸۹";

  return (
    <span ref={ref} className={`ticker ${className}`} dir="ltr" aria-label={toFa(value) + suffix}>
      {chars.map((ch, i) => {
        const d = digits.indexOf(ch);
        if (d < 0) {
          return (
            <span key={i} className="ticker-sep text-gold-static">
              {ch}
            </span>
          );
        }
        return (
          <span key={i} className="ticker-digit">
            <span
              className="ticker-track"
              style={{
                transform: inView ? `translateY(-${d * 10}%)` : "translateY(0)",
                transitionDelay: `${i * 90}ms`,
              }}
            >
              {digits.split("").map((n) => (
                <span key={n} className="text-gold-static">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
      {suffix && <span className="ticker-sep text-gold-static">{suffix}</span>}
    </span>
  );
}

/* ---------- Pointer-tracked tilt card with glare ---------- */
export function TiltCard({
  children,
  className = "",
  innerClassName = "",
  max = 12,
  style,
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  max?: number;
  style?: CSSProperties;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = outer.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty("--rx", `${(0.5 - py) * max * 2}deg`);
      el.style.setProperty("--ry", `${(px - 0.5) * max * 2}deg`);
      el.style.setProperty("--gx", `${px * 100}%`);
      el.style.setProperty("--gy", `${py * 100}%`);
      el.classList.add("is-tilting", "is-hover");
    });
  };
  const onLeave = () => {
    const el = outer.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.classList.remove("is-tilting", "is-hover");
  };

  return (
    <div
      ref={outer}
      className={`tilt ${className}`}
      style={style}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
    >
      <div className={`tilt-card ${innerClassName}`}>
        {children}
        <div className="tilt-glare" aria-hidden />
      </div>
    </div>
  );
}

/* ---------- Magnetic button ---------- */
export function Magnetic({
  children,
  className = "",
  strength = 0.35,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 18, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 18, mass: 0.6 });

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = ref.current!.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={className || "inline-block"}
      style={{ x: sx, y: sy }}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Grainy animated gradient backdrop ---------- */
export function Grainient({ className = "" }: { className?: string }) {
  return (
    <div className={`grainient pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <div className="grainient-blob grainient-a" />
      <div className="grainient-blob grainient-b" />
      <div className="grainient-blob grainient-c" />
      <div className="grainient-conic" />
      <div className="grainient-noise" />
    </div>
  );
}

/* ---------- Section heading ---------- */
export function SectionHead({
  k,
  kicker,
  title,
  center = false,
  className = "",
}: {
  k: string;
  kicker: string;
  title: string;
  center?: boolean;
  className?: string;
}) {
  const { texts } = useEdit();
  return (
    <Reveal className={`mb-14 max-w-2xl ${center ? "mx-auto text-center" : ""} ${className}`}>
      <p className={`mb-3 inline-flex items-center gap-3 text-sm font-medium tracking-wide text-gold ${center ? "justify-center" : ""}`}>
        <span className="h-px w-10 bg-gold" />
        <T k={`${k}_kicker`} d={kicker} />
        {center && <span className="h-px w-10 bg-gold" />}
      </p>
      <h2 className="text-3xl font-black leading-tight md:text-5xl">
        <span data-e={`texts.${k}_title`} data-d={title}>
          <TextReveal text={texts[`${k}_title`] ?? title} stagger={0.06} />
        </span>
      </h2>
    </Reveal>
  );
}

/* ---------- Image with designed fallback ---------- */
export function Portrait({
  src,
  alt,
  className = "",
  initials = "غ ح",
}: {
  src: string;
  alt: string;
  className?: string;
  initials?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div role="img" aria-label={alt} className={`portrait-fallback ${className}`}>
        <span className="text-gold-gradient relative text-5xl font-black tracking-widest md:text-6xl">{initials}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={className} />;
}

/* ---------- Active-section tracking for the nav ---------- */
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.2, 0.5, 1] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}
