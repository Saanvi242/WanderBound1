import { useEffect, useRef } from "react";
import { createSky, resolvePalette, type AtmosphereId } from "./sky";
import { clock, duration, local, type Trip } from "./journey";
import { photo } from "./travel";
import { km as tripKm } from "./ledger";

export type CabinOpts = {
  mode: "Window" | "POV" | "Business" | "Seatback" | "Zen";
  atmosphere: AtmosphereId;
  progress: number;
  shade: number;
  readingLight: boolean;
  cabinLight: number;
  side: "Left" | "Right";
  tray: boolean;
  reduced: boolean;
  quality: "high" | "balanced" | "low";
  paused: boolean;
  phase: string;
  trip: Trip;
};

export function CabinStage(props: CabinOpts) {
  const {
    mode,
    atmosphere,
    progress,
    shade,
    readingLight,
    cabinLight,
    side,
    tray,
    reduced,
    quality,
    paused,
    phase,
    trip,
  } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<ReturnType<typeof createSky>>(null);
  const highLat =
    Math.abs(trip.from.lat) >= 52 || Math.abs(trip.to.lat) >= 52;

  useEffect(() => {
    if (mode === "Seatback") return;
    if (!canvasRef.current) return;
    const engine = createSky(canvasRef.current);
    skyRef.current = engine;
    return () => {
      engine?.destroy();
      skyRef.current = null;
    };
  }, [mode === "Seatback"]);

  useEffect(() => {
    skyRef.current?.update({
      atmosphere,
      progress,
      highLat,
      mirror: side === "Right",
      reduced,
      quality,
    });
  }, [atmosphere, progress, highLat, side, reduced, quality]);

  if (mode === "Seatback") {
    const totalDist = tripKm(trip);
    const doneDist = Math.round(totalDist * progress);
    const leftDist = Math.max(0, totalDist - doneDist);
    const altM =
      progress < 0.04
        ? Math.round((progress / 0.04) * 10800)
        : progress > 0.9
          ? Math.round(((1 - progress) / 0.1) * 10800)
          : 11200;
    const speedKmh = progress < 0.04 ? 540 : progress > 0.9 ? 460 : 865;
    const leftMs = Math.max(0, trip.studyMinutes * 60000 - trip.focus);
    return (
      <div className="ifeScene">
        <div className="ifeBezel">
          <div className="ifeScreen">
            <div className="ifeTop">
              <span>WANDERBOUND IN-FLIGHT</span>
              <span>
                {trip.from.code} → {trip.to.code} · {phase}
              </span>
              <span>{local(Date.now(), trip.to.zone).slice(-5)} DEST</span>
            </div>
            <div className="ifeBody">
              <div className="ifeMap">
                <img src={photo(trip.to, trip.place)} alt="" />
                <svg viewBox="0 0 640 260" className="ifeArc" aria-hidden>
                  <path
                    d="M78 196 Q 320 42 562 178"
                    fill="none"
                    stroke="rgba(245,245,242,0.3)"
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                  />
                  <path
                    d="M78 196 Q 320 42 562 178"
                    fill="none"
                    stroke="#E9D5AF"
                    strokeWidth="3"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={100 - progress * 100}
                  />
                  <circle cx="78" cy="196" r="6" fill="#F5F5F2" />
                  <circle cx="562" cy="178" r="6" fill="#E9D5AF" />
                  {(() => {
                    const t = progress;
                    const x = (1 - t) * (1 - t) * 78 + 2 * (1 - t) * t * 320 + t * t * 562;
                    const y = (1 - t) * (1 - t) * 196 + 2 * (1 - t) * t * 42 + t * t * 178;
                    return (
                      <circle
                        cx={x}
                        cy={y}
                        r="8"
                        fill="#E9D5AF"
                        stroke="#080E19"
                        strokeWidth="2.5"
                      />
                    );
                  })()}
                </svg>
                <div className="ifePorts">
                  <span>
                    <strong>{trip.from.code}</strong> {trip.from.city}
                  </span>
                  <span>
                    <strong>{trip.to.code}</strong> {trip.to.city}
                  </span>
                </div>
              </div>
              <div className="ifeReadouts">
                <div>
                  <small>Remaining focus</small>
                  <strong>{clock(leftMs)}</strong>
                </div>
                <div>
                  <small>Distance flown</small>
                  <strong>{doneDist.toLocaleString()} km</strong>
                </div>
                <div>
                  <small>Distance remaining</small>
                  <strong>{leftDist.toLocaleString()} km</strong>
                </div>
                <div>
                  <small>Cruising altitude</small>
                  <strong>{altM.toLocaleString()} m</strong>
                </div>
                <div>
                  <small>Ground speed</small>
                  <strong>{speedKmh} km/h</strong>
                </div>
                <div>
                  <small>Total journey</small>
                  <strong>{duration(trip.plan?.total ?? trip.estimatedMinutes)}</strong>
                </div>
              </div>
            </div>
          </div>
          <div className="ifeCam" aria-hidden />
        </div>
      </div>
    );
  }

  const pal = resolvePalette(atmosphere, progress, highLat);
  const ambientRgb = `${Math.round(pal.ambientCabin[0] * 255)}, ${Math.round(pal.ambientCabin[1] * 255)}, ${Math.round(pal.ambientCabin[2] * 255)}`;
  const brightness = (0.34 + (cabinLight / 100) * 0.72).toFixed(2);
  const nightGlow = pal.stars > 0.45 || pal.aurora > 0.35;
  const mirrored = side === "Right";
  const motionClass =
    reduced || paused
      ? "stillMotion"
      : progress < 0.04
        ? "takeoffMotion"
        : progress > 0.9
          ? "descentMotion"
          : "cruiseMotion";

  const cabinPlate =
    mode === "Business"
      ? "/cabin/business-class.webp"
      : "/cabin/window-seat.webp";

  const shades =
    mode === "Business"
      ? [
          { left: "10.8%", top: "32%", width: "15.2%", height: "30%" },
          { left: "35.8%", top: "33.5%", width: "9.4%", height: "24%" },
        ]
      : mode === "Zen"
        ? []
        : [{ left: "49.4%", top: "19.2%", width: "23.2%", height: "53%" }];

  return (
    <div
      className={`cabinStage mode-${mode} ${motionClass} ${mirrored ? "mirrored" : ""}`}
      style={
        {
          "--cabinBright": brightness,
          "--ambientRgb": ambientRgb,
          "--shadePct": `${shade}%`,
        } as React.CSSProperties
      }
    >
      {/* Layer 1: Live WebGL 2 volumetric sky, clouds, sun/moon, stars, aurora & rain */}
      <canvas ref={canvasRef} className="skyCanvas" aria-hidden />

      {/* Layer 2: Photorealistic isolated commercial airliner wing flexing outside */}
      <div className={`wingLayer wing-${mode}`}>
        <img
          src="/cabin/wing.webp"
          alt=""
          draggable={false}
          style={{
            filter: `brightness(${pal.stars > 0.5 ? 0.44 : pal.aurora > 0.35 ? 0.54 : pal.rain > 0.5 ? 0.78 : 0.96}) saturate(${pal.aurora > 0.3 ? 1.1 : 1})`,
          }}
        />
        {nightGlow && <span className="wingTipStrobe" />}
        {pal.sunAz > 0 && pal.stars < 0.3 && (
          <span
            className="wingTint"
            style={{
              background: `linear-gradient(195deg, rgba(${Math.round(pal.sunCol[0] * 255)}, ${Math.round(pal.sunCol[1] * 255)}, ${Math.round(pal.sunCol[2] * 255)}, 0.16), transparent 55%)`,
            }}
          />
        )}
      </div>

      {/* Layer 3: Subtle moving atmospheric glass reflection & sunlight sweep */}
      <div className="glassSheen" aria-hidden />

      {/* Layer 4: Pleated adjustable window shades positioned inside real window cutouts */}
      {shades.map((s, i) => (
        <div
          key={i}
          className="windowShadeSlot"
          style={s}
          aria-hidden
        >
          <div
            className="windowShadeBlind"
            style={{ height: `${shade}%` }}
          />
        </div>
      ))}

      {/* Layer 5: Photorealistic keyed cabin interior plate filling the entire viewport */}
      {mode !== "Zen" && (
        <div className="cabinPlateWrap">
          <img
            src={cabinPlate}
            alt=""
            className="cabinPlate"
            draggable={false}
          />
          <div className="cabinBounce" aria-hidden />
        </div>
      )}

      {/* Layer 6: Optional warm overhead reading light cone */}
      {readingLight && mode !== "Zen" && <div className="readingCone" aria-hidden />}

      {/* Layer 7: Optional realistic folding tray table in Passenger POV */}
      {tray && mode === "POV" && (
        <div className="trayTable" aria-hidden>
          <div className="traySurface">
            <div className="trayRim" />
            <div className="trayCupRing" />
            <div className="trayNotebook">
              <span>{trip.subject}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
