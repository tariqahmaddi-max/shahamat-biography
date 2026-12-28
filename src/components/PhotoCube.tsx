import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  RoundedBox,
  Sparkles,
} from "@react-three/drei";
import * as THREE from "three";

/* ------------------------------------------------------------------ */
/*  Texture: real portrait when available, designed fallback otherwise */
/* ------------------------------------------------------------------ */

const FACE_W = 2.3;
const FACE_H = 2.9;
const FACE_ASPECT = FACE_W / FACE_H;

function makeFallbackTexture(name = "", role = "", accent = "#f3d58a"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 920;
  c.height = 1160;
  const ctx = c.getContext("2d")!;

  const g = ctx.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, "#1c2230");
  g.addColorStop(0.55, "#0d1016");
  g.addColorStop(1, "#07080b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // warm glow
  const r = ctx.createRadialGradient(300, 260, 10, 300, 260, 700);
  r.addColorStop(0, "rgba(230,180,80,0.35)");
  r.addColorStop(1, "rgba(230,180,80,0)");
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, c.width, c.height);

  // geometric lattice
  ctx.strokeStyle = "rgba(246,217,143,0.10)";
  ctx.lineWidth = 1.5;
  for (let i = -c.height; i < c.width + c.height; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + c.height, c.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, c.height);
    ctx.lineTo(i + c.height, 0);
    ctx.stroke();
  }

  // inner frame
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 46, c.width - 92, c.height - 92);
  ctx.globalAlpha = 1;

  ctx.textAlign = "center";
  ctx.direction = "rtl";
  const initials = name.trim().split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join(" ") || "✦";
  ctx.fillStyle = accent;
  ctx.font = "900 190px Vazirmatn, Tahoma, sans-serif";
  ctx.fillText(initials, c.width / 2, 560);
  ctx.fillStyle = "rgba(239,233,220,0.9)";
  ctx.font = "700 62px Vazirmatn, Tahoma, sans-serif";
  ctx.fillText(name, c.width / 2, 700);
  ctx.fillStyle = "rgba(239,233,220,0.55)";
  ctx.font = "400 30px Vazirmatn, Tahoma, sans-serif";
  const words = role.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > c.width - 160 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, c.width / 2, 770 + i * 44));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function fitCover(tex: THREE.Texture, w: number, h: number) {
  const img = w / h;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  if (img > FACE_ASPECT) {
    const rx = FACE_ASPECT / img;
    tex.repeat.set(rx, 1);
    tex.offset.set((1 - rx) / 2, 0);
  } else {
    const ry = img / FACE_ASPECT;
    tex.repeat.set(1, ry);
    tex.offset.set(0, (1 - ry) / 2);
  }
  tex.needsUpdate = true;
}

function usePortraitTexture(src: string, name: string, role: string, accent: string) {
  const fallback = useMemo(() => makeFallbackTexture(name, role, accent), [name, role, accent]);
  const [tex, setTex] = useState<THREE.Texture>(fallback);
  const loaded = useRef(false);

  useEffect(() => {
    loaded.current = false;
    setTex(fallback);
    if (!src) return;
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!alive) return;
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      fitCover(t, img.naturalWidth, img.naturalHeight);
      loaded.current = true;
      setTex(t);
    };
    img.src = src;

    // Redraw the designed fallback once the web font is available.
    document.fonts?.ready.then(() => {
      if (alive && !loaded.current) setTex(makeFallbackTexture(name, role, accent));
    });

    return () => {
      alive = false;
    };
  }, [src, fallback, name, role, accent]);

  return tex;
}

/* Scale the whole scene down on narrow viewports */
function Responsive({ children }: { children: ReactNode }) {
  const { viewport } = useThree();
  const s = Math.min(1, viewport.width / 5.6);
  return <group scale={s}>{children}</group>;
}

/* ------------------------------------------------------------------ */
/*  The box                                                            */
/* ------------------------------------------------------------------ */

const pointer = { x: 0, y: 0 };
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );
}

type BoxProps = { src: string; reduced: boolean; name: string; role: string; accent: string; second: string };

function PhotoBox({ src, reduced, name, role, accent, second }: BoxProps) {
  const group = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const tex = usePortraitTexture(src, name, role, accent);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;

    // Showcase motion: a slow sway, plus a smooth half-turn every 9 seconds
    // (both faces carry the portrait, so it always reads as a photo).
    let base = 0;
    let sway = 0;
    if (!reduced) {
      const CYCLE = 9;
      const FLIP = 1.8;
      const t = state.clock.elapsedTime + (CYCLE - 4); // first flip ~4s after load
      const k = Math.floor(t / CYCLE);
      const u = t - k * CYCLE;
      const p = Math.min(u / FLIP, 1);
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      base = (k + eased) * Math.PI;
      sway = Math.sin(state.clock.elapsedTime * 0.6) * 0.22;
    }

    const scroll = Math.min(window.scrollY / 900, 1);
    const targetY = base + sway + pointer.x * 0.55;
    const targetX = -pointer.y * 0.28 + scroll * 0.7;

    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, 4, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 4, delta);

    if (rings.current) {
      rings.current.rotation.z -= delta * 0.12;
      rings.current.rotation.x = THREE.MathUtils.damp(rings.current.rotation.x, 1.2 + pointer.y * 0.2, 3, delta);
    }
  });

  return (
    <Responsive>
      <Float speed={reduced ? 0 : 1.4} rotationIntensity={reduced ? 0 : 0.15} floatIntensity={reduced ? 0 : 0.7}>
        <group ref={group}>
          {/* Gold frame body */}
          <RoundedBox args={[FACE_W + 0.26, FACE_H + 0.26, 0.42]} radius={0.07} smoothness={6}>
            <meshPhysicalMaterial
              color={accent}
              metalness={1}
              roughness={0.24}
              clearcoat={1}
              clearcoatRoughness={0.2}
              envMapIntensity={1.5}
            />
          </RoundedBox>

          {/* Dark inset mat around the photo */}
          <mesh position={[0, 0, 0.212]}>
            <planeGeometry args={[FACE_W + 0.1, FACE_H + 0.1]} />
            <meshStandardMaterial color="#0b0d12" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0, -0.212]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[FACE_W + 0.1, FACE_H + 0.1]} />
            <meshStandardMaterial color="#0b0d12" roughness={0.9} />
          </mesh>

          {/* Portrait — front and back */}
          <mesh position={[0, 0, 0.216]}>
            <planeGeometry args={[FACE_W, FACE_H]} />
            <meshStandardMaterial map={tex} roughness={0.5} metalness={0} />
          </mesh>
          <mesh position={[0, 0, -0.216]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[FACE_W, FACE_H]} />
            <meshStandardMaterial map={tex} roughness={0.5} metalness={0} />
          </mesh>

          {/* Glass sheen over both portraits */}
          <mesh position={[0, 0, 0.222]}>
            <planeGeometry args={[FACE_W, FACE_H]} />
            <meshPhysicalMaterial
              transparent
              opacity={0.16}
              roughness={0.04}
              metalness={0}
              color="#ffffff"
              envMapIntensity={2.2}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0, -0.222]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[FACE_W, FACE_H]} />
            <meshPhysicalMaterial
              transparent
              opacity={0.16}
              roughness={0.04}
              metalness={0}
              color="#ffffff"
              envMapIntensity={2.2}
              depthWrite={false}
            />
          </mesh>
        </group>
      </Float>

      {/* Orbit rings */}
      <group ref={rings} rotation={[1.2, 0, 0]}>
        <mesh>
          <torusGeometry args={[2.15, 0.018, 16, 160]} />
          <meshStandardMaterial color={accent} metalness={1} roughness={0.3} emissive={accent} emissiveIntensity={0.25} />
        </mesh>
        <mesh rotation={[0.5, 0.3, 0]}>
          <torusGeometry args={[2.5, 0.01, 12, 160]} />
          <meshStandardMaterial color={second} metalness={0.8} roughness={0.4} emissive={second} emissiveIntensity={0.35} transparent opacity={0.7} />
        </mesh>
      </group>

      <Sparkles count={90} scale={[6.5, 6.5, 3]} size={2.6} speed={reduced ? 0 : 0.35} color={accent} opacity={0.7} />
      <ContactShadows position={[0, -2.35, 0]} opacity={0.55} scale={9} blur={2.8} far={3.2} color="#000000" />
    </Responsive>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.4} />
      <spotLight position={[4, 6, 6]} angle={0.5} penumbra={1} intensity={90} color="#ffe2a8" />
      <pointLight position={[-5, -2, 4]} intensity={28} color="#2bc4a0" />
      <pointLight position={[0, 3, -4]} intensity={18} color="#f6d98f" />
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={3} rotation={[Math.PI / 2, 0, 0]} position={[0, 5, -9]} scale={[10, 10, 1]} />
        <Lightformer intensity={2.5} rotation={[0, Math.PI / 2, 0]} position={[-5, 1, -1]} scale={[20, 0.6, 1]} color="#f6d98f" />
        <Lightformer intensity={2} rotation={[0, -Math.PI / 2, 0]} position={[10, 1, 0]} scale={[20, 1, 1]} color="#2bc4a0" />
        <Lightformer form="ring" intensity={5} color="#fff3c4" rotation={[0, Math.PI / 2, 0]} position={[-0.1, -1, -5]} scale={6} />
      </Environment>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  CSS fallback (no WebGL)                                            */
/* ------------------------------------------------------------------ */

function CssPhotoBox({ src, name }: { src: string; name: string }) {
  const [ok, setOk] = useState(!!src);
  return (
    <div className="css-cube-stage">
      <div className="css-cube">
        {["front", "back"].map((f) => (
          <div key={f} className={`css-face css-face-${f}`}>
            {ok ? (
              <img src={src} alt="" onError={() => setOk(false)} />
            ) : (
              <div className="css-face-fallback">
                <span>{name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join(" ") || "✦"}</span>
                <small>{name}</small>
              </div>
            )}
          </div>
        ))}
        <div className="css-face css-face-left" />
        <div className="css-face css-face-right" />
        <div className="css-face css-face-top" />
        <div className="css-face css-face-bottom" />
      </div>
    </div>
  );
}

class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/* ------------------------------------------------------------------ */
/*  Public component                                                   */
/* ------------------------------------------------------------------ */

export default function PhotoCube({
  src,
  className = "",
  name = "",
  role = "",
  accent = "#e6b450",
  second = "#2bc4a0",
}: {
  src: string;
  className?: string;
  name?: string;
  role?: string;
  accent?: string;
  second?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className={className}>
      <GLBoundary fallback={<CssPhotoBox src={src} name={name} />}>
        <Canvas
          dpr={[1, 1.75]}
          frameloop={active ? "always" : "never"}
          camera={{ position: [0, 0, 8.2], fov: 34 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          style={{ touchAction: "pan-y", background: "transparent" }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
          }}
        >
          <Lights />
          <PhotoBox src={src} reduced={reduced} name={name} role={role} accent={accent} second={second} />
        </Canvas>
      </GLBoundary>
    </div>
  );
}
