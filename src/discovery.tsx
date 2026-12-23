import { useEffect, useState } from "react";
import {
  catalog,
  nearby,
  airport,
  photo,
  distance,
  apiEnabled,
  type Airport,
  type Place,
} from "./travel";
import { duration, estimate, estimated, type Plan } from "./journey";
import { guides } from "./guides";

export async function api(path: string, signal?: AbortSignal) {
  const response = await fetch("/api/" + path, {
    signal,
    headers: { "X-Wanderbound": "local" },
  });
  const type = response.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    throw Error("Local service unavailable.");
  }
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Search unavailable");
  return result;
}

function matches(q: string) {
  const term = q.trim().toLowerCase();
  if (!term) return [];
  return catalog
    .filter((a) =>
      [a.code, a.city, a.country, a.name].some((s) =>
        s.toLowerCase().includes(term),
      ),
    )
    .sort(
      (a, b) =>
        Number(b.code.toLowerCase() === term) -
          Number(a.code.toLowerCase() === term) ||
        Number(b.city.toLowerCase().startsWith(term)) -
          Number(a.city.toLowerCase().startsWith(term)),
    )
    .slice(0, 9);
}

export function PortPicker({
  label,
  value,
  select,
}: {
  label: string;
  value: string;
  select: (v: string) => void;
}) {
  const [q, set] = useState(""),
    [local, locate] = useState<Airport[]>([]),
    [error, fail] = useState("");
  return (
    <div className="picker">
      <label>
        {label} · {value}
        <input
          aria-label={label}
          placeholder={airport(value).city + " · Search"}
          value={q}
          onChange={(e) => {
            set(e.target.value);
            locate([]);
          }}
        />
      </label>
      {q.trim().length >= 2 &&
        matches(q).map((a) => (
          <button
            key={a.code}
            className="row"
            onClick={() => {
              select(a.code);
              set("");
            }}
          >
            <span>
              {a.city}, {a.country}
            </span>
            <span className="rowCode">{a.code}</span>
          </button>
        ))}
      <button
        className="lineLink"
        onClick={() =>
          navigator.geolocation?.getCurrentPosition(
            ({ coords }) => {
              fail("");
              set("");
              locate(
                nearby({ lat: coords.latitude, lon: coords.longitude })
                  .slice(0, 5)
                  .map((x) => x.a),
              );
            },
            () => fail("Location unavailable. Search by city or code."),
          )
        }
      >
        Find airports near me
      </button>
      {error && <p className="quietNote">{error}</p>}
      {local.map((a) => (
        <button
          className="row"
          key={a.code}
          onClick={() => {
            select(a.code);
            locate([]);
          }}
        >
          <span>{a.name}</span>
          <span className="rowCode">{a.code}</span>
        </button>
      ))}
    </div>
  );
}

export function Search({
  from,
  choose,
  find,
}: {
  from: Airport;
  choose: (a: Airport) => void;
  find: (p: Place) => void;
}) {
  const [q, set] = useState(""),
    [list, show] = useState<Place[]>([]),
    [msg, message] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    show([]);
    message("");
    if (!apiEnabled || q.trim().length < 2) return;
    const id = setTimeout(
      () =>
        api("place?q=" + encodeURIComponent(q), ctrl.signal)
          .then(show)
          .catch(() => {
            if (!ctrl.signal.aborted) show([]);
          }),
      260,
    );
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [q]);
  return (
    <div className="searchList">
      <input
        autoFocus
        placeholder="City, country, island, or airport"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {msg && <p className="quietNote">{msg}</p>}
      {matches(q)
        .filter((a) => a.code !== from.code)
        .slice(0, 5)
        .map((a) => (
          <button className="row" key={a.code} onClick={() => choose(a)}>
            <span>
              {a.city}, {a.country}
            </span>
            <span className="rowCode">{a.code}</span>
          </button>
        ))}
      {list.slice(0, 8).map((p) => (
        <button className="row" key={p.id} onClick={() => find(p)}>
          <span>
            {p.city}, {p.country}
          </span>
          <small>{p.kind}</small>
        </button>
      ))}
    </div>
  );
}

export function Schedule({ plan }: { plan: Plan }) {
  const isEst = estimated(plan);
  return (
    <div className="schedule">
      <div className="scheduleHead">
        <strong>
          {duration(plan.total)} {isEst ? "estimated flight" : "total journey"}
        </strong>
        {plan.focus !== plan.total && (
          <small>{duration(plan.focus)} focus session</small>
        )}
      </div>
      {plan.legs.map((l, i) => (
        <div key={i} className="scheduleLeg">
          <div className="legRoute">
            {l.from.code} → {l.to.code} · {duration(l.minutes)}
          </div>
          <p>
            {[l.airline, l.flight, l.aircraft].filter(Boolean).join(" · ")}
            <br />
            {l.depart} → {l.arrive} local
          </p>
          {!!l.layover && (
            <small>
              {duration(l.layover)} connection in {l.to.city} · paused
            </small>
          )}
        </div>
      ))}
      <p className="scheduleSource">
        {plan.cached ? "Cached · " : ""}
        {plan.source}
      </p>
    </div>
  );
}

const iso = (days: number) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const taglines: Record<string, string> = {
  HND: "The land of endless discoveries.",
  CDG: "Quiet boulevards and timeless beauty.",
  LHR: "Historic streets along the tidal Thames.",
  EDI: "Spire-lined ridges and quiet courtyards.",
  FCO: "Sunlight over centuries of stone.",
  IST: "Where two continents meet the water.",
  DXB: "Golden horizons above the desert creek.",
  SIN: "Gardens glowing at the water’s edge.",
  DEL: "Warm sandstone, courtyards, and spice.",
  JFK: "Harbour light above an iconic skyline.",
  LAX: "Pacific breeze across a sunlit basin.",
  GIG: "Granite peaks above Guanabara Bay.",
  CPT: "Where the mountain meets the sea.",
  CAI: "Ancient horizons shaped by the Nile.",
  SYD: "A sunlit harbour in constant motion.",
};

export function Reveal({
  from,
  to,
  place,
  budget,
  back,
  again,
  book,
  change,
}: {
  from: Airport;
  to: Airport;
  place?: Place;
  budget: number;
  back: () => void;
  again: () => void;
  book: (p: Plan) => void;
  change: (a: Airport) => void;
}) {
  const target = place || to;
  const pin = place?.pin || target;
  const ports = nearby(target, from.code);
  const [date, setDate] = useState(iso(7)),
    [tries, retry] = useState(0),
    [plans, results] = useState<Plan[]>([]),
    [statusMsg, setStatusMsg] = useState(""),
    [index, select] = useState(0),
    [loaded, setLoaded] = useState("");
  const key = from.code + to.code + date + tries;

  useEffect(() => {
    const ctrl = new AbortController();
    if (!date) return;
    if (!apiEnabled) {
      results([]);
      setStatusMsg(
        "Estimated flight duration shown. Live airline schedules run on the local server.",
      );
      setLoaded(key);
      return;
    }
    const id = setTimeout(async () => {
      try {
        const r = await api(
          "schedules?" +
            new URLSearchParams({ date, from: from.code, to: to.code }),
          ctrl.signal,
        );
        if (ctrl.signal.aborted) return;
        results(r.offers.map((p: Plan) => ({ ...p, cached: !!r.cached })));
        select(0);
        setStatusMsg(
          r.offers.length ? "" : "No published itinerary found for this date.",
        );
      } catch (e) {
        if (!ctrl.signal.aborted) {
          results([]);
          setStatusMsg(
            e instanceof Error ? e.message : "Schedule provider unavailable.",
          );
        }
      } finally {
        if (!ctrl.signal.aborted) setLoaded(key);
      }
    }, 300);
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [key]);

  const verifiedPlan = loaded === key ? plans[index] : undefined;
  const estimatedPlan = estimate(
    from,
    to,
    date,
    budget > 0 ? budget : undefined,
  );
  const activePlan = verifiedPlan || estimatedPlan;
  const isVerified = !!verifiedPlan;
  const image = photo(
    { ...to, city: target.city, country: target.country },
    place,
  );
  const isChart =
    image.startsWith("/api") || image.startsWith("data:image/svg+xml");
  const displayCity = place?.water
    ? target.city !== "Open ocean"
      ? target.city
      : to.city
    : target.city;
  const tagline =
    !place && taglines[to.code]
      ? taglines[to.code]
      : !place && guides[to.code]?.[0]
        ? guides[to.code][0] + "."
        : place?.water
          ? "A coastal harbour across open waters."
          : "A quiet corner of the world waiting to be explored.";

  return (
    <div className="revealScreen" role="region" aria-label="Destination reveal">
      <button
        className="revealClose"
        aria-label="Back to explore"
        onClick={back}
      >
        ×
      </button>

      <div className={"revealHero " + (isChart ? "isChart" : "")}>
        <img
          src={image}
          alt={isChart ? "Regional map near " + displayCity : displayCity}
        />
        <div className="revealGradient" />
        <div className="revealHeroCopy">
          <div className="eyebrow">Your next adventure</div>
          <h2>
            {displayCity}, {target.country}
          </h2>
          <p>{tagline}</p>
        </div>
      </div>

      <div className="revealLower">
        <div className="revealInner">
          <div className="routeBanner">
            <div className="routeEnd">
              <strong>{from.code}</strong>
              <span>{from.city}</span>
            </div>
            <div className="routeTrack" aria-hidden>
              <span />
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
              <span />
            </div>
            <div className="routeEnd right">
              <strong>{to.code}</strong>
              <span>{to.city}</span>
            </div>
          </div>

          <div className="revealDuration">
            <strong>{duration(activePlan.total)}</strong>
            <span>
              Focus journey ·{" "}
              {isVerified ? "Verified schedule" : "Estimated"}
              {activePlan.legs.length > 1
                ? " · " +
                  (activePlan.legs.length - 1 === 1
                    ? "1 stop"
                    : activePlan.legs.length - 1 + " stops")
                : ""}
            </span>
          </div>

          <div className="revealButtons">
            <button
              className="champagneBtn"
              onClick={() => book(activePlan)}
            >
              Prepare for departure
            </button>
            <button className="subtleLink" onClick={again}>
              Spin again
            </button>
          </div>

          <details className="revealDetails">
            <summary>Flight details</summary>
            <div className="revealDetailsBody">
              <label>
                Arrival airport
                <select
                  aria-label="Arrival airport"
                  value={to.code}
                  onChange={(e) => change(airport(e.target.value))}
                >
                  {!ports.some((x) => x.a === to) && (
                    <option value={to.code}>{to.code}</option>
                  )}
                  {ports.map(({ a, d }) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.city} ({d} km)
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Departure date
                <input
                  type="date"
                  min={iso(0)}
                  max={iso(365)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              {loaded !== key ? (
                <p className="quietNote" role="status">
                  Checking schedules…
                </p>
              ) : plans.length > 0 ? (
                <label>
                  Itinerary
                  <select
                    value={index}
                    onChange={(e) => select(+e.target.value)}
                  >
                    {plans.map((p, i) => (
                      <option key={i} value={i}>
                        {p.legs[0].depart.slice(-5)} ·{" "}
                        {p.legs.length === 1
                          ? "Nonstop"
                          : p.legs.length === 2
                            ? "1 stop"
                            : p.legs.length - 1 + " stops"}{" "}
                        · {duration(p.total)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="quietNote" role="status">
                  {statusMsg}{" "}
                  {apiEnabled && (
                    <button
                      className="inlineRetry"
                      onClick={() => retry(tries + 1)}
                    >
                      Retry
                    </button>
                  )}
                </p>
              )}
              <Schedule plan={activePlan} />
              <p className="tinyMeta">
                {pin.lat.toFixed(3)}°, {pin.lon.toFixed(3)}° · {to.name}
                {place ? " · " + distance(to, target) + " km from pin" : ""}
              </p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
