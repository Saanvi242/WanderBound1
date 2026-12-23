import { photo } from "./travel";
import { useEffect, useRef, useState } from "react";
import { km as tripKm, storeFlight } from "./ledger";
import type { Navigator } from "./atlas";
import { Pass } from "./pass";
import { Reserve } from "./reserve";
import { Stamp } from "./passport";
import { CabinStage } from "./cabin";
import { atmospheres, type AtmosphereId } from "./sky";
import {
  advance,
  segment,
  duration,
  pause,
  ratio,
  total,
  clock,
  fleet,
  running,
  interval,
  viewModes,
  type View,
  type ViewMode,
  type Trip,
} from "./journey";
import type { earth } from "./earth";
import { announce, chime, mix, stopAnnouncements, tracks } from "./sound";
import "./flight.css";

export type Page = "book" | "pass" | "board" | "live" | "arrival";
export type Open = { page: Page; t: Trip };

type TimerPos = "center" | "top" | "bottom" | "hidden";

type Props = {
  covered: boolean;
  browse: Navigator;
  open: Open;
  sampleRef: { current: (() => Trip) | null };
  world: ReturnType<typeof earth>;
  history: Trip[];
  leave: (arrived?: Trip) => void;
  arrive: (t: Trip) => void;
  defaultName?: string;
};

type Prefs = {
  levels: number[];
  sound: boolean;
  announcements: boolean;
  mode: ViewMode;
  atmosphere: AtmosphereId;
  globeFrame: "Global" | "Route";
  exteriorFrame: "Orbit" | "Follow";
  shade: number;
  readingLight: boolean;
  cabinLight: number;
  side: "Left" | "Right";
  tray: boolean;
  timerPos: TimerPos;
  quality: "high" | "balanced" | "low";
  reduced: boolean;
};

const defaultPrefs: Prefs = {
  levels: [24, 18, 0, 14, 0, 16],
  sound: false,
  announcements: false,
  mode: "Window",
  atmosphere: "auto",
  globeFrame: "Global",
  exteriorFrame: "Orbit",
  shade: 0,
  readingLight: false,
  cabinLight: 65,
  side: "Left",
  tray: false,
  timerPos: "center",
  quality: "balanced",
  reduced: false,
};

function readPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem("cabin") || "{}");
    const levels = Array.isArray(raw.levels)
      ? [0, 1, 2, 3, 4, 5].map((i) =>
          typeof raw.levels[i] === "number"
            ? raw.levels[i]
            : defaultPrefs.levels[i],
        )
      : defaultPrefs.levels;
    const mode: ViewMode =
      raw.mode && viewModes.includes(raw.mode) ? raw.mode : "Window";
    return {
      ...defaultPrefs,
      sound: !!raw.sound,
      announcements: !!raw.announcements,
      mode,
      atmosphere:
        atmospheres.some((a) => a.id === raw.atmosphere)
          ? raw.atmosphere
          : "auto",
      globeFrame: raw.globeFrame === "Route" ? "Route" : "Global",
      exteriorFrame: raw.exteriorFrame === "Follow" ? "Follow" : "Orbit",
      shade: typeof raw.shade === "number" ? raw.shade : 0,
      readingLight: !!raw.readingLight,
      cabinLight: typeof raw.cabinLight === "number" ? raw.cabinLight : 65,
      side: raw.side === "Right" ? "Right" : "Left",
      tray: !!raw.tray,
      timerPos: ["center", "top", "bottom", "hidden"].includes(raw.timerPos)
        ? raw.timerPos
        : "center",
      quality:
        raw.quality === "high" || raw.quality === "low"
          ? raw.quality
          : "balanced",
      reduced: !!raw.reduced,
      levels,
    };
  } catch {
    return defaultPrefs;
  }
}

const viewMeta: [ViewMode, string, string][] = [
  ["Window", "Window Seat", "Close-up vertical window & moving wing"],
  ["POV", "Passenger POV", "Seated cabin view with optional tray table"],
  ["Business", "Business Class", "Private suite with dual windows & warm light"],
  ["Globe", "Globe View", "Live 3D Earth route & solar lighting"],
  ["Exterior", "Exterior View", "Third-person licensed 3D airliner"],
  ["Seatback", "Seatback Display", "In-flight route map & flight telemetry"],
  ["Zen", "Zen Mode", "Pure horizon sky & clouds, borderless timer"],
];

function DockIcon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    sound: "M11 5L6 9H2v6h4l5 4V5zm4.5 3.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
    break: "M4 8h13v5a6 6 0 0 1-12 0zm13 1h2a2 2 0 0 1 0 4h-2M6 21h9",
    pause: "M8 5v14M16 5v14",
    play: "M7 4l13 8-13 8z",
    view: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18",
    full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    notes: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h4",
    sliders: "M4 7h4m4 0h8M4 17h8m4 0h4M8 5v4M16 15v4",
    menu: "M4 8h16M4 16h16",
  };
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "pause" ? "2" : "1.45"}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Desk({
  sampleRef,
  covered: obscured,
  browse,
  open,
  world,
  history,
  leave,
  arrive,
  defaultName = "",
}: Props) {
  const [page, setPage] = useState<Page>(open.page);
  const [t, setT] = useState<Trip>(() =>
    open.t.passenger === "Guest" && defaultName
      ? { ...open.t, passenger: defaultName }
      : open.t,
  );
  const [prefs, setPrefs] = useState<Prefs>(readPrefs);
  const [drawer, panel] = useState("");
  const [controlsIdle, setControlsIdle] = useState(false);
  const [hideAll, setHideAll] = useState(false);
  const [landingPhase, setLandingPhase] = useState(false);
  const [boardStage, setBoardStage] = useState(0);
  const [error, fail] = useState("");
  const active = useRef(t),
    stamp = useRef(performance.now()),
    saved = useRef(0),
    idleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    cruiseAnnounced = useRef(false);
  const [locked, lock] = useState(open.page !== "book");
  const [showcase, inspect] = useState(false);

  const live = page === "live";
  const usesCesium =
    !live || prefs.mode === "Globe" || prefs.mode === "Exterior";
  const cesiumView: View = live
    ? prefs.mode === "Globe"
      ? prefs.globeFrame
      : prefs.mode === "Exterior"
        ? prefs.exteriorFrame
        : "Window"
    : page === "book"
      ? showcase
        ? "Orbit"
        : "Route"
      : page === "board"
        ? boardStage === 0
          ? "Orbit"
          : "Follow"
        : "Global";

  const leg = segment(t),
    activeLeg = leg.trip;

  function persist(x: Trip) {
    saved.current = performance.now();
    if (x.preview) {
      if (running(x) || x.status === "paused" || x.status === "reserved")
        sessionStorage.setItem("demo", JSON.stringify(pause(x)));
      else sessionStorage.removeItem("demo");
      return;
    }
    storeFlight(x).catch(() =>
      fail("Could not save flight. Check available browser storage."),
    );
  }

  function sample(now = performance.now()) {
    return advance(active.current, Math.max(0, now - stamp.current));
  }

  function commit(x: Trip, save = true) {
    const prev = active.current;
    stamp.current = performance.now();
    active.current = x;
    setT(x);
    if (save) persist(x);
    if (prev?.status === "studying" && x.status === "break")
      chime(prefs.sound);
    if (x.status === "arrived" && prev?.status !== "arrived") {
      if (!x.preview) arrive(x);
      panel("");
      setControlsIdle(false);
      setHideAll(false);
      setLandingPhase(true);
      announce(
        "arrival",
        { from: x.from.city, to: x.to.city },
        prefs.sound && prefs.announcements,
      );
      if (!prefs.announcements && prefs.sound) chime(true);
      setPage("arrival");
      setTimeout(() => setLandingPhase(false), 3200);
    }
  }

  function edit(patch: Partial<Trip>) {
    const x = sample();
    commit(x.status === "arrived" ? x : { ...x, ...patch });
  }

  function preferences(patch: Partial<Prefs>) {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem("cabin", JSON.stringify(next));
      return next;
    });
  }

  useEffect(() => {
    const canvas = document.querySelector(".planet canvas")!;
    const err = () =>
      fail("Aircraft model failed to load. Reload to restore this flight.");
    const lost = () => {
      if (active.current && running(active.current)) commit(pause(sample()));
      fail("3D graphics interrupted. Reload to restore your paused flight.");
    };
    canvas.addEventListener("aircraft-error", err);
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      canvas.removeEventListener("aircraft-error", err);
      canvas.removeEventListener("webglcontextlost", lost);
      world.flight(undefined, "Global", () => 0);
      mix([], false);
      stopAnnouncements();
    };
  }, []);

  useEffect(() => {
    if (obscured) return;
    const prog =
      page === "board"
        ? () => (boardStage === 0 ? 0 : boardStage === 1 ? 0.008 : 0.03)
        : () => ratio(sample());
    world.flight(usesCesium ? t : undefined, cesiumView, prog);
  }, [
    page,
    boardStage,
    t?.id,
    t?.model,
    t.legIndex,
    t.visualOverride,
    usesCesium,
    cesiumView,
    obscured,
  ]);

  useEffect(() => {
    if (!live) return;
    sampleRef.current = sample;
    const tick = () => {
      const old = active.current;
      if (!running(old)) return;
      const x = sample();
      if (
        !cruiseAnnounced.current &&
        prefs.sound &&
        prefs.announcements &&
        ratio(x) >= 0.25 &&
        ratio(x) < 0.9
      ) {
        cruiseAnnounced.current = true;
        announce("cruise", { from: x.from.city, to: x.to.city }, true);
      }
      if (x.status !== old.status) commit(x);
      else {
        setT(x);
        if (performance.now() - saved.current >= 750) persist(x);
      }
    };
    const saveNow = () => {
      if (running(active.current)) commit(pause(sample()));
    };
    const wake = () => {
      setControlsIdle(false);
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => {
        if (!drawer) setControlsIdle(true);
      }, 4200);
    };
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      wake();
      if (e.code === "Space") {
        e.preventDefault();
        const cur = sample();
        if (cur.status === "break") edit({ restLeft: 0, status: "studying" });
        else if (!cur.connection)
          edit({
            status:
              cur.status === "paused"
                ? cur.restLeft
                  ? "break"
                  : "studying"
                : "paused",
          });
      } else if (e.key.toLowerCase() === "b") {
        const cur = sample();
        if (cur.status === "break") edit({ restLeft: 0, status: "studying" });
        else if (cur.status === "studying")
          edit({ status: "break", restLeft: cur.preview ? 5000 : 5 * 60000 });
      } else if (e.key.toLowerCase() === "v") {
        setPrefs((prev) => {
          const idx = (viewModes.indexOf(prev.mode) + 1) % viewModes.length;
          const next = { ...prev, mode: viewModes[idx] };
          localStorage.setItem("cabin", JSON.stringify(next));
          return next;
        });
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "m") {
        preferences({ sound: !prefs.sound });
      } else if (e.key.toLowerCase() === "h") {
        setHideAll((v) => !v);
      } else if (e.key.toLowerCase() === "t") {
        const order: TimerPos[] = ["center", "top", "bottom", "hidden"];
        setPrefs((prev) => {
          const next = {
            ...prev,
            timerPos: order[(order.indexOf(prev.timerPos) + 1) % order.length],
          };
          localStorage.setItem("cabin", JSON.stringify(next));
          return next;
        });
      }
    };
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", saveNow);
    const id = setInterval(tick, 150);
    return () => {
      sampleRef.current = null;
      clearInterval(id);
      if (idleTimer.current) clearTimeout(idleTimer.current);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", saveNow);
    };
  }, [live, drawer, prefs.sound, prefs.announcements]);

  useEffect(() => {
    mix(prefs.levels, prefs.sound && (live || page === "board"));
  }, [prefs.levels, prefs.sound, live, page]);

  useEffect(() => {
    if (page !== "board") return;
    setBoardStage(0);
    if (prefs.sound && prefs.announcements) {
      announce("takeoff", { from: t.from.city, to: t.to.city }, true);
    } else if (prefs.sound) {
      chime(true);
    }
    const startAt = performance.now();
    const id = setInterval(() => {
      const elapsed = performance.now() - startAt;
      if (elapsed >= 9200) {
        clearInterval(id);
        start();
      } else if (elapsed >= 6000) setBoardStage(2);
      else if (elapsed >= 2800) setBoardStage(1);
    }, 150);
    return () => clearInterval(id);
  }, [page]);

  function start() {
    cruiseAnnounced.current = ratio(t) >= 0.25;
    commit({
      ...t,
      departed: t.departed || Date.now(),
      nextStop: t.nextStop || interval(t),
      status: "studying",
    });
    setPage("live");
  }

  function cancel() {
    if (
      window.confirm(
        "Cancel this virtual flight? Its pass will remain in your journal.",
      )
    ) {
      stopAnnouncements();
      commit({ ...pause(sample()), status: "cancelled" });
      leave();
    }
  }

  function close() {
    stopAnnouncements();
    if (live) commit(pause(sample()));
    leave(t?.status === "arrived" && !t.preview ? t : undefined);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  const progress = ratio(t),
    rest = t.status === "break",
    paused = t.status === "paused",
    left = clock(total(t) - t.focus),
    pct = Math.round(progress * 100),
    phaseLabel =
      progress < 0.04
        ? "Taking off"
        : progress > 0.9
          ? "Approaching"
          : paused
            ? "Paused"
            : rest
              ? "Cabin break"
              : "Cruising";

  const stageClass =
    "stage screen-" +
    page +
    " " +
    (live ? "mode-" + prefs.mode + " " + cesiumView : cesiumView);

  const boardCopy = [
    ["Boarding at " + t.from.city, "Welcome aboard · Seat " + t.seat],
    ["Ready for takeoff", t.from.code + " → " + t.to.code],
    ["Climbing above the clouds", "Settle in for a focused journey"],
  ];

  const items = [t.goal, ...t.tasks]
    .map((task, i) => ({ task, i }))
    .filter((x) => x.task);

  const isIdle =
    controlsIdle && !drawer && !rest && !t.connection && !paused;

  const isCabinMode =
    prefs.mode === "Window" ||
    prefs.mode === "POV" ||
    prefs.mode === "Business" ||
    prefs.mode === "Seatback" ||
    prefs.mode === "Zen";

  return (
    <>
      <div className={stageClass} hidden />
      {error && <div role="alert">{error}</div>}

      {page === "book" && (
        <div className="bookOverlay">
          <button className="exit" onClick={() => leave()}>
            Back ×
          </button>
          <Reserve
            locked={locked}
            inspect={inspect}
            t={t}
            subjects={[
              ...new Set([
                "Independent study",
                "Artificial Intelligence",
                "Mathematics",
                "Physics",
                "Computer Science",
                "Literature",
                "History",
                ...history.map((a) => a.subject),
              ]),
            ]}
            sound={prefs.sound}
            toggleSound={() => preferences({ sound: !prefs.sound })}
            announcements={prefs.announcements}
            toggleAnnouncements={() =>
              preferences({ announcements: !prefs.announcements })
            }
            change={(x) => commit(x, false)}
            confirm={(x) => {
              lock(true);
              inspect(false);
              commit(x);
              setPage("board");
            }}
          />
        </div>
      )}

      {page === "pass" && (
        <div className="bookOverlay passView">
          <button className="exit" onClick={close}>
            Close ×
          </button>
          <Pass t={t} />
          {t.status === "reserved" && (
            <div className="actions">
              <button className="ghost" onClick={cancel}>
                Cancel flight
              </button>
              {t.plan && (
                <>
                  <button className="ghost" onClick={() => setPage("book")}>
                    Edit pass
                  </button>
                  <button
                    className="champagneBtn"
                    onClick={() => setPage("board")}
                  >
                    Board your flight
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {page === "board" && (
        <div className={"takeoffOverlay stage-" + boardStage}>
          <div className="takeoffShade" />
          <div className="takeoffCaption">
            <div className="eyebrow">
              {t.from.code} → {t.to.code}
            </div>
            <h2>{boardCopy[boardStage][0]}</h2>
            <p>{boardCopy[boardStage][1]}</p>
            <div className="takeoffLine">
              <div style={{ width: ((boardStage + 1) / 3) * 100 + "%" }} />
            </div>
          </div>
          <button className="ghost skipTakeoff" onClick={start}>
            Skip
          </button>
        </div>
      )}

      {live && (
        <>
          {isCabinMode && (
            <CabinStage
              mode={
                prefs.mode as
                  | "Window"
                  | "POV"
                  | "Business"
                  | "Seatback"
                  | "Zen"
              }
              atmosphere={prefs.atmosphere}
              progress={progress}
              shade={prefs.shade}
              readingLight={prefs.readingLight}
              cabinLight={prefs.cabinLight}
              side={prefs.side}
              tray={prefs.tray}
              reduced={
                prefs.reduced ||
                matchMedia("(prefers-reduced-motion: reduce)").matches
              }
              quality={prefs.quality}
              paused={paused}
              phase={phaseLabel}
              trip={t}
            />
          )}

          {/* Borderless Atmospheric Study UI */}
          <div
            className={
              "flightUI " +
              (hideAll ? "allHidden " : isIdle ? "idleFade " : "") +
              (prefs.mode === "Exterior" ? "exteriorUI" : "")
            }
          >
            {/* Top-left subtle WanderBound branding */}
            <div className="topBrand">WanderBound</div>

            {/* Top-right minimal status + subtle cabin/notes icons */}
            <div className="topStatusWrap">
              <div className="topStatus">
                <span className="statusDest">En route to {t.to.city}</span>
                <span className="statusPhase">{phaseLabel}</span>
              </div>
              <div className="topIcons">
                <button
                  aria-label="Study pad"
                  title="Study pad & checklist"
                  className={drawer === "Study" ? "active" : ""}
                  onClick={() => panel(drawer === "Study" ? "" : "Study")}
                >
                  <DockIcon name="notes" />
                </button>
                <button
                  aria-label="Cabin settings"
                  title="Cabin controls & lighting"
                  className={drawer === "Cabin" ? "active" : ""}
                  onClick={() => panel(drawer === "Cabin" ? "" : "Cabin")}
                >
                  <DockIcon name="sliders" />
                </button>
                <button
                  aria-label="Flight options"
                  title="Flight options"
                  className={drawer === "Flight" ? "active" : ""}
                  onClick={() => panel(drawer === "Flight" ? "" : "Flight")}
                >
                  <DockIcon name="menu" />
                </button>
              </div>
            </div>

            {/* Borderless floating white timer (repositionable / hideable) */}
            {prefs.timerPos !== "hidden" && prefs.mode !== "Seatback" && (
              <div className={`floatingTimer pos-${prefs.timerPos}`}>
                <span className="ftSubject">
                  {t.subject.toUpperCase()}
                </span>
                <strong className="ftDigits">{left}</strong>
                <span className="ftSub">
                  {paused
                    ? "Paused — resume whenever you are ready."
                    : t.goal || "Every minute takes you closer."}
                </span>
              </div>
            )}

            {/* Bottom compact route progress + floating 5-icon control dock */}
            <div className="flightBottom">
              <div className="compactProgress">
                <div className="cpLabels">
                  <span>
                    <strong>{activeLeg.from.code}</strong> {activeLeg.from.city}
                  </span>
                  <span className="cpPct">{pct}%</span>
                  <span>
                    {activeLeg.to.city} <strong>{activeLeg.to.code}</strong>
                  </span>
                </div>
                <div className="cpTrack">
                  <div style={{ width: progress * 100 + "%" }} />
                </div>
              </div>

              <div
                className="floatingDock"
                role="toolbar"
                aria-label="Flight controls"
              >
                <button
                  aria-label="Ambient audio"
                  title="Ambient audio (M)"
                  className={
                    drawer === "Sound" || prefs.sound ? "dockActive" : ""
                  }
                  onClick={() => panel(drawer === "Sound" ? "" : "Sound")}
                >
                  <DockIcon name="sound" />
                </button>
                <button
                  aria-label="Take a break"
                  title="Take a break (B)"
                  onClick={() => {
                    panel("");
                    edit({
                      status: "break",
                      restLeft: t.preview ? 5000 : 5 * 60000,
                    });
                  }}
                >
                  <DockIcon name="break" />
                </button>
                <button
                  className="dockPause"
                  aria-label={paused ? "Resume" : "Pause"}
                  title={paused ? "Resume (Space)" : "Pause (Space)"}
                  onClick={() =>
                    edit({
                      status: paused
                        ? t.restLeft
                          ? "break"
                          : "studying"
                        : "paused",
                    })
                  }
                >
                  <DockIcon name={paused ? "play" : "pause"} />
                </button>
                <button
                  aria-label="Change view"
                  title="Change view (V)"
                  className={drawer === "View" ? "dockActive" : ""}
                  onClick={() => panel(drawer === "View" ? "" : "View")}
                >
                  <DockIcon name="view" />
                </button>
                <button
                  aria-label="Fullscreen"
                  title="Fullscreen (F)"
                  onClick={toggleFullscreen}
                >
                  <DockIcon name="full" />
                </button>
              </div>
            </div>
          </div>

          {hideAll && (
            <button
              className="revealHudBtn"
              aria-label="Show interface"
              onClick={() => setHideAll(false)}
            >
              Show UI (H)
            </button>
          )}

          {/* Focus Break Overlay */}
          {rest && (
            <div className="breakOverlay">
              <div className="breakCard">
                <h3>Time for a little break.</h3>
                <strong className="breakTimer">{clock(t.restLeft)}</strong>
                <div className="breakPicks">
                  {[5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      className="ghost"
                      onClick={() => edit({ restLeft: mins * 60000 })}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
                <button
                  className="champagneBtn"
                  onClick={() => edit({ restLeft: 0, status: "studying" })}
                >
                  Resume studying
                </button>
              </div>
            </div>
          )}

          {/* Connecting Layover Overlay */}
          {t.connection && (
            <div className="breakOverlay">
              <div className="breakCard">
                <div className="eyebrow">Connection · {activeLeg.to.code}</div>
                <h3>{activeLeg.to.city}</h3>
                <p>
                  Layover ({duration(t.plan!.legs[leg.index].layover)}) — study
                  timer paused. Continue whenever you are ready.
                </p>
                <div className="actions">
                  <button className="ghost" onClick={close}>
                    Pause &amp; exit
                  </button>
                  <button
                    className="champagneBtn"
                    onClick={() =>
                      edit({
                        connection: false,
                        legIndex: leg.index + 1,
                        status: "studying",
                      })
                    }
                  >
                    Board {t.plan!.legs[leg.index + 1].to.code} →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Popovers */}
          {drawer && !hideAll && (
            <div
              className={
                "popover " +
                (drawer === "Study" || drawer === "View" ? "widePop" : "")
              }
            >
              <button
                className="close"
                aria-label="Close"
                onClick={() => panel("")}
              >
                ×
              </button>

              {drawer === "View" && (
                <>
                  <h4>Perspectives</h4>
                  <div className="viewGrid">
                    {viewMeta.map(([id, title, desc]) => (
                      <button
                        key={id}
                        className={
                          "viewRow " + (prefs.mode === id ? "chosen" : "")
                        }
                        onClick={() => preferences({ mode: id })}
                      >
                        <strong>{title}</strong>
                        <span>{desc}</span>
                      </button>
                    ))}
                  </div>
                  {prefs.mode === "Globe" && (
                    <button
                      className="row"
                      onClick={() =>
                        preferences({
                          globeFrame:
                            prefs.globeFrame === "Global" ? "Route" : "Global",
                        })
                      }
                    >
                      <span>Globe framing</span>
                      <span className="rowCode">
                        {prefs.globeFrame === "Global"
                          ? "Full Earth"
                          : "Zoom route"}
                      </span>
                    </button>
                  )}
                  {prefs.mode === "Exterior" && (
                    <button
                      className="row"
                      onClick={() =>
                        preferences({
                          exteriorFrame:
                            prefs.exteriorFrame === "Orbit"
                              ? "Follow"
                              : "Orbit",
                        })
                      }
                    >
                      <span>Camera angle</span>
                      <span className="rowCode">
                        {prefs.exteriorFrame === "Orbit" ? "Orbit" : "Chase"}
                      </span>
                    </button>
                  )}

                  {isCabinMode && prefs.mode !== "Seatback" && (
                    <>
                      <div className="divider" />
                      <h4>Atmosphere</h4>
                      <div className="atmoGrid">
                        {atmospheres.map((a) => (
                          <button
                            key={a.id}
                            className={
                              "atmoTile " +
                              (prefs.atmosphere === a.id ? "chosen" : "")
                            }
                            onClick={() => preferences({ atmosphere: a.id })}
                          >
                            <span
                              className="atmoSwatch"
                              style={{ background: a.swatch }}
                            />
                            <strong>{a.name}</strong>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {drawer === "Cabin" && (
                <>
                  <h4>Cabin controls</h4>
                  <label className="sliderLine">
                    <span>Window shade ({prefs.shade}%)</span>
                    <input
                      aria-label="Window shade"
                      type="range"
                      min="0"
                      max="100"
                      value={prefs.shade}
                      onChange={(e) => preferences({ shade: +e.target.value })}
                    />
                  </label>
                  <label className="sliderLine">
                    <span>Cabin lighting ({prefs.cabinLight}%)</span>
                    <input
                      aria-label="Cabin lighting"
                      type="range"
                      min="0"
                      max="100"
                      value={prefs.cabinLight}
                      onChange={(e) =>
                        preferences({ cabinLight: +e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Reading light
                    <input
                      type="checkbox"
                      checked={prefs.readingLight}
                      onChange={() =>
                        preferences({ readingLight: !prefs.readingLight })
                      }
                    />
                  </label>
                  <label>
                    Tray table (POV / Business)
                    <input
                      type="checkbox"
                      checked={prefs.tray}
                      onChange={() => preferences({ tray: !prefs.tray })}
                    />
                  </label>
                  <div className="optRow">
                    <span className="optLabel">Window side</span>
                    <div className="pillGroup">
                      {(["Left", "Right"] as const).map((s) => (
                        <button
                          key={s}
                          className={prefs.side === s ? "chosen" : ""}
                          onClick={() => preferences({ side: s })}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="optRow">
                    <span className="optLabel">Timer position</span>
                    <div className="pillGroup">
                      {(
                        [
                          ["center", "Centre"],
                          ["top", "Top"],
                          ["bottom", "Bottom"],
                          ["hidden", "Hidden"],
                        ] as [TimerPos, string][]
                      ).map(([pos, label]) => (
                        <button
                          key={pos}
                          className={prefs.timerPos === pos ? "chosen" : ""}
                          onClick={() => preferences({ timerPos: pos })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="divider" />
                  <label>
                    Sky quality
                    <select
                      value={prefs.quality}
                      onChange={(e) =>
                        preferences({
                          quality: e.target.value as Prefs["quality"],
                        })
                      }
                    >
                      <option value="high">High</option>
                      <option value="balanced">Balanced</option>
                      <option value="low">Battery saver</option>
                    </select>
                  </label>
                  <label>
                    Reduced motion
                    <input
                      type="checkbox"
                      checked={prefs.reduced}
                      onChange={() =>
                        preferences({ reduced: !prefs.reduced })
                      }
                    />
                  </label>
                  <button
                    className="ghost fullGhost"
                    onClick={() => {
                      panel("");
                      setHideAll(true);
                    }}
                  >
                    Hide all UI (H)
                  </button>
                </>
              )}

              {drawer === "Sound" && (
                <>
                  <h4>Ambient audio</h4>
                  <label>
                    Enable audio
                    <input
                      type="checkbox"
                      checked={prefs.sound}
                      onChange={() => preferences({ sound: !prefs.sound })}
                    />
                  </label>
                  <label>
                    Cabin announcements
                    <input
                      type="checkbox"
                      checked={prefs.announcements}
                      onChange={() =>
                        preferences({ announcements: !prefs.announcements })
                      }
                    />
                  </label>
                  <div className="divider" />
                  {tracks.map((name, i) => (
                    <label key={name} className="trackRow">
                      <span>{name}</span>
                      <input
                        aria-label={name}
                        type="range"
                        min="0"
                        max="100"
                        value={prefs.levels[i]}
                        onChange={(e) =>
                          preferences({
                            levels: prefs.levels.map((a, j) =>
                              i === j ? +e.target.value : a,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                </>
              )}

              {drawer === "Study" && (
                <>
                  <h4>Study pad</h4>
                  <div className="notesPad">
                    <textarea
                      aria-label="Study notes"
                      placeholder="Write notes, key formulas, or reflections while you fly…"
                      value={t.notes || ""}
                      onChange={(e) => edit({ notes: e.target.value })}
                    />
                    <small>Saved automatically to your journal.</small>
                  </div>
                  <div className="divider" />
                  <div className="deskTasks">
                    {items.map(({ task, i }) => (
                      <label key={i}>
                        <input
                          type="checkbox"
                          checked={t.checked.includes(i)}
                          onChange={(e) =>
                            edit({
                              checked: e.target.checked
                                ? [...t.checked, i]
                                : t.checked.filter((n) => n !== i),
                            })
                          }
                        />
                        <span
                          className={t.checked.includes(i) ? "doneTask" : ""}
                        >
                          {task}
                        </span>
                      </label>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const input = e.currentTarget.querySelector("input")!;
                        if (input.value.trim())
                          edit({ tasks: [...t.tasks, input.value.trim()] });
                        input.value = "";
                      }}
                    >
                      <input placeholder="Add task…" />
                      <button>Add</button>
                    </form>
                  </div>
                </>
              )}

              {drawer === "Flight" && (
                <>
                  <h4>{fleet[activeLeg.model][0]}</h4>
                  <p className="quietNote">
                    Seat {t.seat} · {t.from.code} → {t.to.code}
                  </p>
                  <button
                    className="row"
                    onClick={() => {
                      panel("");
                      browse("Passport");
                    }}
                  >
                    Passport
                  </button>
                  <button
                    className="row"
                    onClick={() => {
                      panel("");
                      browse("Travel Journal");
                    }}
                  >
                    Journal
                  </button>
                  <button className="row" onClick={() => setPage("pass")}>
                    Boarding pass
                  </button>
                  <button className="row" onClick={close}>
                    Pause &amp; return to Explore
                  </button>
                  <button
                    className="row"
                    onClick={() => {
                      if (confirm("Restart this journey from departure?")) {
                        cruiseAnnounced.current = false;
                        commit({
                          ...t,
                          status: "paused",
                          focus: 0,
                          legIndex: 0,
                          connection: false,
                          breakTime: 0,
                          checked: [],
                          restLeft: 0,
                          nextStop: interval(t),
                        });
                        panel("");
                      }
                    }}
                  >
                    Restart flight
                  </button>
                  <button className="row dangerRow" onClick={cancel}>
                    Cancel flight
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Arrival Descent Transition */}
      {page === "arrival" && landingPhase && (
        <div className="landingOverlay" onClick={() => setLandingPhase(false)}>
          <div className="eyebrow">Descending through the clouds</div>
          <h2>Approaching {t.to.city}</h2>
          <p>{t.to.name}</p>
          <button className="ghost" onClick={() => setLandingPhase(false)}>
            Skip
          </button>
        </div>
      )}

      {/* Arrival Editorial Screen */}
      {page === "arrival" && !landingPhase && (
        <div className="arrivalScreen">
          <div className="arrivalHero">
            <img src={photo(t.to, t.place)} alt={t.to.city} />
            <div className="revealGradient" />
            <div className="arrivalHeroCopy">
              <div className="eyebrow">You have arrived</div>
              <h2>Welcome to {t.to.city}.</h2>
              <p>You made it, one focused minute at a time.</p>
            </div>
          </div>

          <div className="arrivalLower">
            <div className="arrivalInner">
              <div className="arrivalStats">
                <div>
                  <span>Focus completed</span>
                  <strong>{clock(t.focus)}</strong>
                </div>
                <div>
                  <span>Study subject</span>
                  <strong>{t.subject}</strong>
                </div>
                <div>
                  <span>Distance travelled</span>
                  <strong>{tripKm(t).toLocaleString()} km</strong>
                </div>
                <div>
                  <span>Journey completed</span>
                  <strong>
                    {t.from.code} → {t.to.code}
                  </strong>
                </div>
              </div>

              {!t.preview && (
                <div className="keepsakeRow">
                  <div className="stampSquare">
                    <Stamp t={t} fresh />
                  </div>
                  <div className="postcardMini">
                    <img src={photo(t.to, t.place)} alt="" />
                    <div>
                      <small>Postcard unlocked</small>
                      <strong>{t.to.city}</strong>
                    </div>
                  </div>
                </div>
              )}

              <div className="arrivalBtns">
                {!t.preview && (
                  <button
                    className="champagneBtn"
                    onClick={() => browse("Passport", t)}
                  >
                    Collect your passport stamp
                  </button>
                )}
                <button className="subtleLink" onClick={close}>
                  Plan your next journey
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
