"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AssembleHeadline } from "./assemble-headline";
import { BookFaces, Glyph, bookVars } from "./book-faces";
import {
  FOCUS_OPEN,
  bookSize,
  buildRing,
  introPose,
  isSettled,
  layoutBooks,
  makePose,
  ringRadii,
  stepPose,
  type Mode,
  type Pose,
  type Ring,
} from "./engine";
import { BASE_TILTS, ITEMS, SEEDS, matches } from "./items";
import "./orbit.css";
import { styles } from "./styles";

/** Radians per second the ring turns by itself: a full turn in about a minute and a half. */
const DRIFT = 0.07;
const THROWS = ["Nice throw.", "It always comes back.", "Gravity: optional."];
const MOBILE_QUERY = "(max-width: 759px)";

interface Props {
  productName: string;
}

/** What the animation loop reads. Kept in a ref so React state changes never restart it. */
interface Live {
  mode: Mode;
  focus: number | null;
  focusOpen: number;
  active: boolean[];
  reduced: boolean;
}

interface Drag {
  index: number;
  pointerId: number;
  startX: number;
  startY: number;
  offX: number;
  offY: number;
  x: number;
  y: number;
  moved: boolean;
  lastX: number;
  lastY: number;
  lastT: number;
  vx: number;
  vy: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function OrbitHero({ productName }: Props) {
  const uid = useId();
  const heroRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bookEls = useRef<(HTMLButtonElement | null)[]>([]);
  const shadowEls = useRef<(HTMLDivElement | null)[]>([]);
  const tipRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const live = useRef<Live>({
    mode: "orbit",
    focus: null,
    focusOpen: 0,
    active: ITEMS.map(() => true),
    reduced: false,
  });
  /** Imperative handles the loop exposes to event handlers. */
  const api = useRef<{ kick: () => void; shuffle: () => void; burst: () => void }>({
    kick: () => {},
    shuffle: () => {},
    burst: () => {},
  });
  const lastFocused = useRef<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mode, setMode] = useState<Mode>("orbit");
  const [focus, setFocus] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);
  const [reading, setReading] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const active = useMemo(() => ITEMS.map((it) => matches(it, query)), [query]);
  const results = useMemo(
    () =>
      query.trim() ? ITEMS.map((_, i) => i).filter((i) => matches(ITEMS[i]!, query)) : [],
    [query],
  );
  const activeList = useMemo(
    () => active.map((a, i) => (a ? i : -1)).filter((i) => i >= 0),
    [active],
  );

  const say = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const openBook = useCallback((i: number) => {
    lastFocused.current = i;
    setReading(false);
    setOpened(false);
    setFocus(i);
    setSearchOpen(false);
  }, []);

  const closeBook = useCallback(() => {
    setFocus(null);
    setOpened(false);
    setReading(false);
    const i = lastFocused.current;
    if (i !== null)
      requestAnimationFrame(() => bookEls.current[i]?.focus({ preventScroll: true }));
  }, []);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (focus === null || activeList.length === 0) return;
      const at = activeList.indexOf(focus);
      const next = activeList[(at + dir + activeList.length) % activeList.length]!;
      openBook(next);
    },
    [focus, activeList, openBook],
  );

  // keep the loop's view of the state current
  useEffect(() => {
    live.current.mode = mode;
    live.current.focus = focus;
    live.current.active = active;
    live.current.focusOpen = focus === null || !opened ? 0 : reading ? 0.1 : FOCUS_OPEN;
    api.current.kick();
  }, [mode, focus, active, opened, reading]);

  // the cover swings open a moment after the book has moved into place
  useEffect(() => {
    if (focus === null) return;
    const t = setTimeout(() => setOpened(true), 650);
    return () => clearTimeout(t);
  }, [focus]);

  useEffect(() => {
    if (focus !== null) closeRef.current?.focus({ preventScroll: true });
  }, [focus]);

  // the loop was created once; it reaches the latest callbacks through these refs
  const openBookRef = useRef(openBook);
  const closeBookRef = useRef(closeBook);
  const sayRef = useRef(say);
  useEffect(() => {
    openBookRef.current = openBook;
    closeBookRef.current = closeBook;
    sayRef.current = say;
  }, [openBook, closeBook, say]);

  // ---------------------------------------------------------------- the animation loop
  useEffect(() => {
    const hero = heroRef.current;
    const stage = stageRef.current;
    if (!hero || !stage) return;

    const n = ITEMS.length;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    live.current.reduced = motionQuery.matches;

    let W = 0;
    let H = 0;
    let BW = 130;
    let BH = 172;
    let isMobile = false;
    let avoidBox: { hw: number; hh: number } | null = null;
    let ring: Ring = buildRing(0, 0, 1, 1, 8);
    const tilts = [...BASE_TILTS];
    const pose: Pose[] = ITEMS.map(() => makePose());
    const vel: Pose[] = ITEMS.map(() => makePose({ s: 0, o: 0 }));
    const releaseAt: number[] = [];
    let phase = 0;
    let phaseV = 0;
    let spinPending = 0;
    let mouse: { x: number; y: number } | null = null;
    let hover: number | null = null;
    let drag: Drag | null = null;
    let spin: { id: number; x: number; y: number } | null = null;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const t0 = last;
    let readyMarked = false;

    const measure = () => {
      W = hero.clientWidth;
      H = hero.clientHeight;
      isMobile = window.matchMedia(MOBILE_QUERY).matches;
      const size = bookSize(W, isMobile, H);
      BW = size.BW;
      BH = size.BH;
      const r = ringRadii(W, H, isMobile);
      ring = buildRing(r.cx, r.cy, r.rx, r.ry);
      const copy = copyRef.current;
      avoidBox =
        !isMobile && copy
          ? { hw: copy.offsetWidth / 2, hh: copy.offsetHeight / 2 }
          : null;
      stage.style.setProperty("--bw", `${BW}px`);
      hero.style.setProperty("--hh", `${H}px`);
    };
    measure();

    const resetIntro = () => {
      for (let i = 0; i < n; i++) {
        releaseAt[i] = t0 + 250 + i * 70;
        Object.assign(pose[i]!, introPose(W, H, tilts[i]!));
        Object.assign(vel[i]!, makePose({ s: 0, o: 0 }));
      }
    };
    resetIntro();
    if (live.current.reduced) {
      for (let i = 0; i < n; i++) releaseAt[i] = 0;
    }

    const write = () => {
      for (let i = 0; i < n; i++) {
        const el = bookEls.current[i];
        const sh = shadowEls.current[i];
        if (!el) continue;
        const p = pose[i]!;
        el.style.transform = `translate3d(${(p.x - BW / 2).toFixed(2)}px, ${(p.y - BH / 2).toFixed(2)}px, ${p.z.toFixed(2)}px) rotateZ(${p.rz.toFixed(2)}deg) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) scale(${Math.max(0, p.s).toFixed(4)})`;
        // never exactly 0: the browser skips drawing a fully transparent element, so a book that
        // is about to appear would be drawn for the first time in the middle of the animation
        el.style.opacity = clamp(p.o, 0.003, 1).toFixed(3);
        el.style.zIndex = String(Math.round(1000 + p.z * 2 + p.s * 10));
        el.style.pointerEvents = p.o > 0.4 ? "auto" : "none";
        el.style.setProperty("--open", p.open.toFixed(3));
        el.style.setProperty("--gx", `${(-p.ry * 2.2).toFixed(1)}%`);
        if (sh) {
          sh.style.transform = `translate3d(${(p.x - BW / 2 + p.z * 0.18).toFixed(1)}px, ${(p.y - BH / 2 + BH * 0.05 + p.z * 0.3).toFixed(1)}px, 0) scale(${Math.max(0, p.s).toFixed(4)})`;
          sh.style.opacity = clamp(p.o * (0.8 - p.z / 400), 0, 1).toFixed(3);
        }
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      const L = live.current;
      const reduced = L.reduced;
      const time = (now - t0) / 1000;

      // ring rotation: slow drift, plus whatever a drag of empty space left behind
      if (reduced) {
        phaseV = 0;
        spinPending = 0;
      } else if (spinPending !== 0) {
        phase += spinPending;
        phaseV = clamp(spinPending / Math.max(dt, 0.008), -6, 6);
        spinPending = 0;
        phase += DRIFT * dt;
      } else {
        phaseV *= Math.pow(0.93, dt * 60);
        phase += (DRIFT + phaseV) * dt;
      }

      const targets = layoutBooks({
        W,
        H,
        BW,
        BH,
        mobile: isMobile,
        mode: L.mode,
        ring,
        phase,
        time,
        active: L.active,
        tilts,
        seeds: SEEDS,
        mouse,
        hover: drag ? null : hover,
        focus: L.focus,
        focusOpen: L.focusOpen,
        motion: !reduced,
        avoid: L.mode === "orbit" ? avoidBox : null,
      });

      let busy = false;
      for (let i = 0; i < n; i++) {
        const p = pose[i]!;
        const v = vel[i]!;
        let target = targets[i]!;
        if (!reduced && now < releaseAt[i]!) target = introPose(W, H, tilts[i]!);

        if (drag && drag.index === i) {
          const fx = drag.vx / 60;
          const fy = drag.vy / 60;
          target = makePose({
            ...target,
            x: drag.x,
            y: drag.y,
            z: 110,
            s: 1.1,
            rz: tilts[i]! + clamp(fx, -30, 30) * 2.2,
            ry: clamp(fx, -30, 30) * 3,
            rx: -clamp(fy, -30, 30) * 3,
            o: 1,
          });
        }

        if (reduced) {
          Object.assign(p, target);
          Object.assign(v, makePose({ s: 0, o: 0 }));
        } else {
          stepPose(p, v, target, dt);
          if (!isSettled(p, v, target)) busy = true;
        }
        if (drag && drag.index === i) {
          p.x = drag.x;
          p.y = drag.y;
          v.x = 0;
          v.y = 0;
        }
      }

      write();

      if (!readyMarked) {
        readyMarked = true;
        hero.dataset.ready = "true";
      }

      // tooltip follows the cursor
      const tip = tipRef.current;
      if (tip) {
        const show = hover !== null && !drag && L.focus === null && mouse !== null;
        tip.style.opacity = show ? "1" : "0";
        if (show && mouse) {
          tip.style.transform = `translate3d(${mouse.x + 14}px, ${mouse.y + 16}px, 0)`;
        }
      }

      const moving =
        busy ||
        drag !== null ||
        spin !== null ||
        Math.abs(phaseV) > 0.001 ||
        now < Math.max(...releaseAt) + 900;
      if (!reduced) {
        if (visible && !document.hidden) raf = requestAnimationFrame(frame);
      } else if (moving) {
        raf = requestAnimationFrame(frame);
      }
    };

    const kick = () => {
      last = performance.now();
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };

    api.current.kick = kick;
    api.current.shuffle = () => {
      for (let i = 0; i < n; i++) {
        tilts[i] = Math.round((Math.random() * 36 - 18) * 10) / 10;
        vel[i]!.rz += (Math.random() - 0.5) * 360;
        vel[i]!.z += 120 + Math.random() * 120;
        vel[i]!.y += (Math.random() - 0.5) * 300;
      }
      kick();
    };
    api.current.burst = () => {
      for (let i = 0; i < n; i++) {
        vel[i]!.rz += (i % 2 ? 1 : -1) * (80 + Math.random() * 80);
        vel[i]!.z += 90;
      }
      kick();
    };

    // ---- pointer input
    const local = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const bookIndex = (target: EventTarget | null): number | null => {
      const el = (target as Element | null)?.closest?.("[data-book]");
      if (!el) return null;
      const i = Number((el as HTMLElement).dataset.book);
      return Number.isInteger(i) ? i : null;
    };

    const onMove = (e: PointerEvent) => {
      const pt = local(e);
      if (e.pointerType !== "touch") mouse = pt;
      if (e.pointerType === "mouse" || e.pointerType === "pen") {
        hover = live.current.focus === null ? bookIndex(e.target) : null;
        if (hover !== null && tipRef.current) {
          const it = ITEMS[hover]!;
          tipRef.current.textContent = `${it.title} · ${it.kind}`;
        }
      }
      if (drag && e.pointerId === drag.pointerId) {
        const now = performance.now();
        const dtp = (now - drag.lastT) / 1000;
        if (dtp > 0) {
          drag.vx = drag.vx * 0.6 + ((pt.x - drag.lastX) / dtp) * 0.4;
          drag.vy = drag.vy * 0.6 + ((pt.y - drag.lastY) / dtp) * 0.4;
        }
        drag.lastX = pt.x;
        drag.lastY = pt.y;
        drag.lastT = now;
        drag.x = pt.x - drag.offX;
        drag.y = pt.y - drag.offY;
        if (Math.hypot(pt.x - drag.startX, pt.y - drag.startY) > 6) drag.moved = true;
      } else if (spin && e.pointerId === spin.id) {
        // turn the ring by the angle the pointer swept around the centre
        const cx = W / 2;
        const cy = H * 0.53;
        const rx = pt.x - cx;
        const ry = pt.y - cy;
        const r2 = Math.max(rx * rx + ry * ry, 60 * 60);
        const dx = pt.x - spin.x;
        const dy = pt.y - spin.y;
        spinPending += clamp((rx * dy - ry * dx) / r2, -0.4, 0.4) * 0.6;
        spin.x = pt.x;
        spin.y = pt.y;
      }
      kick();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const target = e.target as Element;
      const i = bookIndex(target);
      if (i !== null && live.current.focus === null) {
        const pt = local(e);
        const p = pose[i]!;
        drag = {
          index: i,
          pointerId: e.pointerId,
          startX: pt.x,
          startY: pt.y,
          offX: pt.x - p.x,
          offY: pt.y - p.y,
          x: p.x,
          y: p.y,
          moved: false,
          lastX: pt.x,
          lastY: pt.y,
          lastT: performance.now(),
          vx: 0,
          vy: 0,
        };
        hero.setPointerCapture(e.pointerId);
        kick();
        return;
      }
      if (target.closest("a, button, input, select, [data-ui]")) return;
      if (live.current.focus !== null) {
        // a click on the background closes the detail view
        closeBookRef.current();
        return;
      }
      const pt = local(e);
      spin = { id: e.pointerId, x: pt.x, y: pt.y };
      hero.setPointerCapture(e.pointerId);
      kick();
    };

    const onUp = (e: PointerEvent) => {
      if (drag && e.pointerId === drag.pointerId) {
        const d = drag;
        drag = null;
        if (hero.hasPointerCapture(e.pointerId)) hero.releasePointerCapture(e.pointerId);
        if (e.type === "pointerup" && !d.moved) {
          openBookRef.current(d.index);
        } else if (e.type === "pointerup") {
          const v = vel[d.index]!;
          v.x = clamp(d.vx, -2600, 2600);
          v.y = clamp(d.vy, -2600, 2600);
          sayRef.current(THROWS[Math.floor(Math.random() * THROWS.length)]!);
        }
        if (e.pointerType === "touch") mouse = null;
      } else if (spin && e.pointerId === spin.id) {
        spin = null;
        if (hero.hasPointerCapture(e.pointerId)) hero.releasePointerCapture(e.pointerId);
      }
      kick();
    };

    const onLeave = () => {
      mouse = null;
      hover = null;
      kick();
    };

    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerdown", onDown);
    hero.addEventListener("pointerup", onUp);
    hero.addEventListener("pointercancel", onUp);
    hero.addEventListener("pointerleave", onLeave);

    // ---- housekeeping
    const ro = new ResizeObserver(() => {
      measure();
      kick();
    });
    ro.observe(hero);
    if (copyRef.current) ro.observe(copyRef.current);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
        if (visible) kick();
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0 },
    );
    io.observe(hero);

    const onVisibility = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const onMotion = () => {
      live.current.reduced = motionQuery.matches;
      if (motionQuery.matches) for (let i = 0; i < n; i++) releaseAt[i] = 0;
      kick();
    };
    motionQuery.addEventListener("change", onMotion);

    kick();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotion);
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerdown", onDown);
      hero.removeEventListener("pointerup", onUp);
      hero.removeEventListener("pointercancel", onUp);
      hero.removeEventListener("pointerleave", onLeave);
      api.current = { kick: () => {}, shuffle: () => {}, burst: () => {} };
    };
  }, []);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (e.key === "/" && !typing && focus === null) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (focus === null) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeBook();
      } else if (!typing && e.key === "ArrowRight") {
        e.preventDefault();
        step(1);
      } else if (!typing && e.key === "ArrowLeft") {
        e.preventDefault();
        step(-1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [focus, closeBook, step]);

  // close the search results when clicking elsewhere
  useEffect(() => {
    if (!searchOpen) return;
    const onDoc = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-menu]")) setSearchOpen(false);
    };
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, [searchOpen]);

  // ---------------------------------------------------------------- actions
  const toggleMode = useCallback(
    (next: Mode) => {
      if (next === mode) return;
      setMode(next);
      api.current.burst();
    },
    [mode],
  );

  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setSel((s) => (s + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setSel((s) => (s - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && results.length) {
      e.preventDefault();
      openBook(results[Math.min(sel, results.length - 1)]!);
    } else if (e.key === "Escape") {
      if (query) setQuery("");
      else e.currentTarget.blur();
      setSearchOpen(false);
    }
  };

  const item = focus !== null ? ITEMS[focus]! : null;
  const listId = `${uid}-results`;

  return (
    <section
      ref={heroRef}
      aria-label={`${productName}: add an AI assistant to your website`}
      data-mode={mode}
      data-focus={focus !== null ? "true" : "false"}
      className="relative isolate overflow-hidden select-none"
      style={{ height: "clamp(640px, calc(100svh - 68px), 940px)" }}
    >
      {/* ---------- the books ---------- */}
      <div
        ref={stageRef}
        className={cn(
          styles.stage,
          "pointer-events-none absolute inset-0 z-[5] [mask-image:linear-gradient(to_bottom,black_84%,transparent)]",
        )}
        style={{ "--bw": "150px" } as CSSProperties}
      >
        {ITEMS.map((it, i) => (
          <div
            key={`s-${it.id}`}
            ref={(el) => {
              shadowEls.current[i] = el;
            }}
            className={styles.shadow}
            aria-hidden="true"
          />
        ))}
        {ITEMS.map((it, i) => {
          const selectable = active[i] && focus === null;
          return (
            <button
              key={it.id}
              ref={(el) => {
                bookEls.current[i] = el;
              }}
              type="button"
              data-book={i}
              className={cn(styles.book, "pointer-events-auto")}
              style={bookVars(it)}
              tabIndex={selectable ? 0 : -1}
              aria-hidden={!active[i] || undefined}
              aria-label={`${it.kind}: ${it.title}. Open details`}
              onClick={(e) => {
                // mouse and touch clicks are handled on pointer up; this is the keyboard path
                if (e.detail === 0) openBook(i);
              }}
            >
              <BookFaces item={it} />
            </button>
          );
        })}
      </div>

      {/* ---------- the copy: above the books, so it is never covered ---------- */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-[6] flex items-center justify-center px-4 transition-opacity duration-500",
          focus !== null && "opacity-0",
        )}
        aria-hidden={focus !== null || undefined}
      >
        <div
          ref={copyRef}
          className="flex w-full max-w-[min(92vw,640px)] flex-col items-center text-center transition-transform duration-700 [transition-timing-function:var(--ease)]"
          style={
            mode === "grid"
              ? { transform: "translateY(calc(var(--hh) * -0.23)) scale(0.8)" }
              : undefined
          }
        >
          <Badge className="bg-surface pointer-events-auto">Early access</Badge>
          <AssembleHeadline
            onProgress={() => heroRef.current?.setAttribute("data-copy", "in")}
            mini={
              <MiniBook
                onShuffle={() => {
                  api.current.shuffle();
                  say("Sources shuffled");
                }}
              />
            }
          />

          <Collapse hidden={mode === "grid"}>
            <p className="text-muted-foreground mt-5 max-w-md text-sm text-pretty sm:text-base">
              <RevealWords
                text={`${productName} reads your pages, PDFs and FAQs, then answers your customers on your site and shows where each answer came from.`}
              />
            </p>

            {/* try it: search the sample sources */}
            <div
              className={cn(
                styles.rise,
                "pointer-events-auto relative mt-5 w-full max-w-[360px]",
              )}
              style={{ "--d": "250ms" } as CSSProperties}
              data-menu
              data-ui
            >
              <div className="border-border bg-surface focus-within:ring-ring flex h-11 items-center gap-2 rounded-full border px-4 focus-within:ring-2">
                <Search className="text-muted-foreground size-4 shrink-0" aria-hidden />
                <input
                  ref={searchRef}
                  role="combobox"
                  aria-expanded={searchOpen && query.trim().length > 0}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    searchOpen && results.length ? `${uid}-opt-${sel}` : undefined
                  }
                  aria-label="Search the sample sources"
                  value={query}
                  placeholder="Try: Do you deliver on Sundays?"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSel(0);
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={onSearchKey}
                  className={cn(
                    styles.searchInput,
                    "placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm",
                  )}
                />
                <kbd className="border-border text-muted-foreground hidden rounded border px-1.5 text-[11px] sm:block">
                  /
                </kbd>
              </div>
              {searchOpen && query.trim() && (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label="Matching sources"
                  className="border-border bg-surface absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border p-1.5 text-left shadow-lg"
                >
                  {results.length === 0 ? (
                    <li className="text-muted-foreground px-3 py-3 text-sm">
                      No sources match &ldquo;{query.trim()}&rdquo;. The assistant would
                      show your fallback message.
                    </li>
                  ) : (
                    results.slice(0, 5).map((idx, r) => (
                      <li
                        key={ITEMS[idx]!.id}
                        id={`${uid}-opt-${r}`}
                        role="option"
                        aria-selected={r === sel}
                        onMouseEnter={() => setSel(r)}
                        onClick={() => openBook(idx)}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2",
                          r === sel && "bg-surface-muted",
                        )}
                      >
                        <span
                          className="flex h-9 w-7 shrink-0 items-center justify-center rounded-[3px]"
                          style={{
                            background: ITEMS[idx]!.cover,
                            color: ITEMS[idx]!.ink === "light" ? "#fff" : "#171717",
                          }}
                          aria-hidden
                        >
                          <Glyph kind={ITEMS[idx]!.kind} className="size-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            <Highlight text={ITEMS[idx]!.title} query={query} />
                          </span>
                          <span className="text-muted-foreground block truncate text-xs">
                            {ITEMS[idx]!.kind} · {ITEMS[idx]!.origin}
                          </span>
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          </Collapse>

          <div
            className={cn(
              styles.rise,
              "pointer-events-auto mt-6 flex flex-wrap justify-center gap-3",
            )}
            style={{ "--d": "420ms" } as CSSProperties}
          >
            <Link href="/login" className={buttonVariants()}>
              Get started with Google
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a href="#preview" className={buttonVariants({ variant: "outline" })}>
              See how it looks
            </a>
          </div>
        </div>
      </div>

      {/* ---------- bottom bar: layout switch ---------- */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[8] flex justify-center md:inset-x-6 md:justify-end">
        <div
          data-ui
          role="group"
          aria-label="Layout"
          className={cn(
            "border-border bg-surface pointer-events-auto flex rounded-full border p-1 transition-opacity",
            focus !== null && "pointer-events-none opacity-0",
          )}
        >
          {(["orbit", "grid"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => toggleMode(m)}
              className={cn(
                "h-8 rounded-full px-4 text-[13px] font-medium capitalize transition-colors",
                mode === m ? "bg-foreground text-background" : "text-muted-foreground",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* ---------- detail view ---------- */}
      {item && focus !== null && (
        <>
          <button
            ref={closeRef}
            type="button"
            data-ui
            onClick={closeBook}
            aria-label="Close details"
            className="bg-foreground text-background absolute top-4 left-4 z-[8] flex size-11 items-center justify-center rounded-full sm:left-6"
          >
            <X className="size-5" aria-hidden />
          </button>

          <aside
            data-ui
            aria-label={`${item.title}, details`}
            className="absolute inset-x-0 bottom-0 z-[7] px-5 pb-20 md:inset-x-auto md:top-1/2 md:bottom-auto md:left-[57%] md:w-[min(460px,38%)] md:-translate-y-1/2 md:px-0 md:pb-0"
          >
            <p
              className={cn(
                styles.panelItem,
                "text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase",
              )}
              style={{ "--i": 0 } as CSSProperties}
            >
              {item.kind}
            </p>
            <h2
              key={item.id}
              className={cn(
                styles.panelItem,
                "mt-3 text-[clamp(30px,3.6vw,56px)] leading-[1.02] font-semibold tracking-[-0.04em]",
              )}
              style={{ "--i": 1 } as CSSProperties}
            >
              {item.title}
            </h2>
            <p
              className={cn(
                styles.panelItem,
                "text-muted-foreground mt-2 text-sm break-all",
              )}
              style={{ "--i": 2 } as CSSProperties}
            >
              {item.kind === "Page" || item.kind === "PDF"
                ? `From ${item.origin}`
                : item.origin}
            </p>
            <dl
              className={cn(
                styles.panelItem,
                "border-border mt-5 grid grid-cols-3 gap-4 border-y py-3 text-sm",
              )}
              style={{ "--i": 3 } as CSSProperties}
            >
              <div>
                <dt className="text-muted-foreground text-xs">Type</dt>
                <dd className="font-medium">{item.kind}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Size</dt>
                <dd className="font-medium">{item.size}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Added</dt>
                <dd className="font-medium">{item.added}</dd>
              </div>
            </dl>
            <p
              className={cn(
                styles.panelItem,
                "mt-4 hidden text-[15px] leading-relaxed text-pretty md:block",
              )}
              style={{ "--i": 4 } as CSSProperties}
            >
              <span className="text-muted-foreground">What the assistant learned: </span>
              {item.note}
            </p>
            <div
              className={cn(styles.panelItem, "mt-6 flex flex-wrap gap-3")}
              style={{ "--i": 5 } as CSSProperties}
            >
              <button
                type="button"
                onClick={() => setReading((r) => !r)}
                aria-pressed={reading}
                className={buttonVariants()}
              >
                {reading ? "Open the cover" : "Read sample"}
              </button>
              <Link href="/login" className={buttonVariants({ variant: "outline" })}>
                Create your assistant
              </Link>
            </div>
          </aside>

          <div
            data-ui
            className="absolute bottom-4 left-1/2 z-[8] flex -translate-x-1/2 gap-2"
          >
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous source"
              className="border-border bg-surface hover:bg-surface flex size-11 items-center justify-center rounded-full border"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next source"
              className="border-border bg-surface hover:bg-surface flex size-11 items-center justify-center rounded-full border"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </>
      )}

      {/* ---------- tooltip and toast ---------- */}
      <div
        ref={tipRef}
        aria-hidden="true"
        className="bg-foreground text-background pointer-events-none absolute top-0 left-0 z-[9] rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap opacity-0 transition-opacity duration-150"
      />
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute bottom-16 left-1/2 z-[9] -translate-x-1/2 md:bottom-6"
      >
        {toast && (
          <p className="bg-foreground text-background rounded-full px-4 py-2 text-sm shadow-lg">
            {toast}
          </p>
        )}
      </div>
    </section>
  );
}

/** Bolds the part of a title that matches what was typed, ignoring case and accents. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return <>{text}</>;
  const lower = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const spans: [number, number][] = [];
  for (const w of words) {
    const needle = w.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const at = lower.indexOf(needle);
    if (at >= 0 && needle) spans.push([at, at + needle.length]);
  }
  if (spans.length === 0) return <>{text}</>;
  spans.sort((a, b) => a[0] - b[0]);
  const out: React.ReactNode[] = [];
  let cursor = 0;
  for (const [s, e] of spans) {
    if (s < cursor) continue;
    if (s > cursor) out.push(text.slice(cursor, s));
    out.push(
      <mark key={s} className="rounded-[3px] bg-[#ffe066] text-[#171717]">
        {text.slice(s, e)}
      </mark>,
    );
    cursor = e;
  }
  if (cursor < text.length) out.push(text.slice(cursor));
  return <>{out}</>;
}

/** The little book inside the headline. It flips to the next cover; clicking it shuffles the ring. */
function MiniBook({ onShuffle }: { onShuffle: () => void }) {
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      setFlip(true);
      t1 = setTimeout(() => setIdx((i) => (i + 1) % ITEMS.length), 420);
      t2 = setTimeout(() => setFlip(false), 900);
    }, 2600);
    return () => {
      clearInterval(id);
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onShuffle}
      aria-label="Shuffle the sources"
      tabIndex={-1}
      className={cn(styles.mini, "pointer-events-auto align-baseline")}
      style={bookVars(ITEMS[idx]!)}
    >
      <span className={styles.miniSpin} data-flip={flip}>
        <BookFaces item={ITEMS[idx]!} mini />
      </span>
    </button>
  );
}

/**
 * Secondary copy (paragraph, search, filters) folds away in the grid layout so the headline and
 * the call to action stay clear of the books. Hidden content is inert: not focusable, not read.
 */
function Collapse({ hidden, children }: { hidden: boolean; children: React.ReactNode }) {
  return (
    <div
      inert={hidden}
      className={cn(
        "grid w-full transition-[grid-template-rows,opacity] duration-500 [transition-timing-function:var(--ease)]",
        hidden ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
      )}
    >
      <div
        className={cn("flex min-h-0 flex-col items-center", hidden && "overflow-hidden")}
      >
        {children}
      </div>
    </div>
  );
}

/** The subline fades in word by word: each rises a little and un-blurs. */
function RevealWords({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className={styles.word} style={{ "--i": i } as CSSProperties}>
            {w}
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}
