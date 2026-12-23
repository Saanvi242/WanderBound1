import { useEffect, useRef, useState } from "react";
import { airport, airports } from "./travel";
import { ratio, clock, fleet, type Trip, type View } from "./journey";
import { count, ledger, dateOf } from "./ledger";
import { Pass } from "./pass";
import type { earth } from "./earth";
export type World = ReturnType<typeof earth>;
export type Navigator = (name: string, t?: Trip, category?: string) => void;
export function Atlas({
  trips,
  world,
  home,
  location,
  go,
  active,
  sampleRef,
}: {
  sampleRef: { current: (() => Trip) | null };
  trips: Trip[];
  world: World;
  home: string;
  location: string;
  go: Navigator;
  active?: Trip;
}) {
  const [time, setTime] = useState("All journeys"),
    [subject, setSubject] = useState("All subjects"),
    [continent, setContinent] = useState("All continents"),
    [zone, setZone] = useState("Any route"),
    [live, mode] = useState(false);
  const [percent, display] = useState(0);
  const currentRatio = () =>
    active ? ratio(sampleRef.current?.() || active) : 0;
  useEffect(() => {
    if (!live) return;
    display(currentRatio());
    const timer = setInterval(() => display(currentRatio()), 500);
    return () => clearInterval(timer);
  }, [live, active?.id]);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (time === "This week")
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  if (time === "This month") start.setDate(1);
  if (time === "This year") start.setMonth(0, 1);
  const filtered = trips.filter(
    (t) =>
      (time === "All journeys" || t.finished! >= start.getTime()) &&
      (subject === "All subjects" || subject === t.subject) &&
      (continent === "All continents" || continent === t.to.continent) &&
      (zone === "Any route" ||
        (zone === "Domestic") === (t.to.country === t.from.country)),
  );
  const stats = ledger(filtered);
  const routes = live && active ? [active] : filtered;
  const codes = new Set([
    home,
    location,
    ...routes.flatMap(t=>t.plan?.legs.flatMap(l=>[l.from.code,l.to.code])||[t.from.code,t.to.code]),
  ]);
  const key = [...codes].join(",") + routes.map((t) => t.id).join(",");
  useEffect(() => {
    if (live && active) world.flight(active, "Global", currentRatio);
    else
      world.atlas(
        filtered,
        codes,
        airport(filtered.at(-1)?.to.code || location),
      );
    return () => world.atlas([], new Set());
  }, [key, live]);
  function select(
    label: string,
    list: string[],
    value: string,
    set: (v: string) => void,
  ) {
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    );
  }
  return (
    <div className="atlasPanel">
      <small>Personal cartography</small>
      <h2>Travel Atlas</h2>
      <div className="locators">
        <button
          onClick={() => world.fly(airport(home), false, undefined, 1.2)}
          disabled={live}
        >
          Home · {home}
        </button>
        <button
          onClick={() => world.fly(airport(location), false, undefined, 1.2)}
          disabled={live}
        >
          Current · {location}
        </button>
      </div>
      {active && (
        <button className="lineLink" onClick={() => mode(!live)}>
          {live ? "Show completed journeys" : "Show current journey"}
        </button>
      )}
      {live && active ? (
        <>
          <h3>
            {active.from.code} → {active.to.code}
          </h3>
          <p>
            {active.subject} · {(percent * 100).toFixed(1)}%{" "}
            {sampleRef.current ? "" : " · suspended"}
          </p>
        </>
      ) : (
        <>
          <div className="atlasFilters">
            {select(
              "Period",
              ["All journeys", "This week", "This month", "This year"],
              time,
              setTime,
            )}
            {select(
              "Route type",
              ["Any route", "Domestic", "International"],
              zone,
              setZone,
            )}
            {select(
              "Subject",
              ["All subjects", ...new Set(trips.map((t) => t.subject))],
              subject,
              setSubject,
            )}
            {select(
              "Continent",
              ["All continents", ...new Set(airports.map((t) => t.continent))],
              continent,
              setContinent,
            )}
          </div>
          <p>
            {count(stats.countries.length, "country", "countries")} ·{" "}
            {count(Object.keys(stats.cities).length, "city", "cities")} ·{" "}
            {count(stats.continents.length, "continent")}
          </p>
          <code>
            {stats.distance.toLocaleString()} km　 /　
            {count(filtered.length, "flight")}
          </code>
          {!filtered.length && <p>No completed routes in this selection.</p>}
          <div className="cityIndex">
            {Object.keys(stats.cities).map((code) => (
              <button
                className="lineLink"
                key={code}
                onClick={() =>
                  go(
                    "Destination",
                    trips.find(t=>t.id===stats.cities[code].first),
                  )
                }
              >
                {trips.find(t=>t.id===stats.cities[code].first)?.to.city}　↗
              </button>
            ))}
          </div>
        </>
      )}
      <div className="bookNav">
        <button aria-label="Zoom out atlas" onClick={() => world.zoom(0.8)}>
          −
        </button>
        <button aria-label="Zoom in atlas" onClick={() => world.zoom(1.25)}>
          ＋
        </button>
        <button
          onClick={() =>
            live && active
              ? world.flight(active, "Global", currentRatio)
              : world.fly(airport(location), false, undefined, 1)
          }
        >
          Recenter
        </button>
      </div>
    </div>
  );
}
export function Replay({ world, t }: { world: World; t: Trip }) {
  const [speed, rate] = useState(1),
    [playing, play] = useState(true),
    [view, look] = useState<View>("Global"),
    [pass, show] = useState(false),
    [fraction, seek] = useState(0);
  const pos = useRef(0);
  useEffect(() => {
    world.flight(t, view, () => pos.current);
    return () => world.flight(undefined, "Global", () => 0);
  }, [t, view]);
  useEffect(() => {
    if (!playing) return;
    const begin = performance.now(),
      at = pos.current;
    let frame = 0;
    function draw(now: number) {
      pos.current = Math.min(
        1,
        at + (Math.max(0, now - begin) * speed) / 60000,
      );
      seek(pos.current);
      if (pos.current < 1) frame = requestAnimationFrame(draw);
      else play(false);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [speed, playing]);
  return (
    <>
      <div className="replayTitle">
        <small>Replay　 /　{dateOf(t)}</small>
        <h3>
          {t.from.code} → {t.to.code}
        </h3>
        <code>
          {fleet[t.model][0]} · {t.flight}
        </code>
        <p>
          {t.subject}　/　{clock(t.focus)} focus
        </p>
        <button className="lineLink" onClick={() => show(true)}>
          Original boarding pass
        </button>
      </div>
      <div className="playback">
        <input
          aria-label="Replay position"
          type="range"
          min="0"
          max="1"
          step=".001"
          value={fraction}
          onChange={(e) => {
            play(false);
            seek((pos.current = +e.target.value));
          }}
        />
        <div className="bookNav">
          <button
            onClick={() => {
              if (pos.current === 1) pos.current = 0;
              play(!playing);
            }}
          >
            {playing ? "Pause replay" : "Play replay"}
          </button>
          <select
            aria-label="Replay speed"
            value={speed}
            onChange={(e) => rate(+e.target.value)}
          >
            {[1, 2, 4, 8].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          {(["Global", "Route", "Follow"] as View[]).map((v) => (
            <button
              className={view === v ? "active" : ""}
              key={v}
              onClick={() => look(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {pass && (
        <div className="shade">
          <div>
            <button onClick={() => show(false)}>Close pass　×</button>
            <Pass t={t} />
          </div>
        </div>
      )}
    </>
  );
}
