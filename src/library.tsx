import {destinationKey} from "./journey";import {guide} from "./keepsakes";import {PortPicker} from "./discovery";import {photo} from "./travel"
import { useState, useMemo, useEffect } from "react";
import { Passport, Stamp } from "./passport";
import { Postcard, Souvenir, ObjectPhoto, Diary } from "./keepsakes";
import { Atlas, Replay, type Navigator, type World } from "./atlas";
import {
  count,
  dateOf,
  km,
  ledger,
  tiers,
  eligible,
  type Profile,
} from "./ledger";
import { airports, airport } from "./travel";
import { guides, source } from "./guides";
import { clock, fleet, local, type Trip } from "./journey";
import { Pass } from "./pass";
import "./library.css";
export const sections = [
  "Passport",
  "Travel Atlas",
  "Flight History",
  "My Collection",
  "Travel Journal",
  "Membership",
  "Departures",
];
export type Section = { name: string; t?: Trip; category?: string };
type Props = {
  sampleRef: { current: (() => Trip) | null };
  section: Section;
  go: Navigator;
  leave: () => void;
  history: Trip[];
  world: World;
  profile: Profile;
  change: (x: Partial<Profile>) => void;
  location: string;
  active?: Trip;
  busy: boolean;
  book: (from: string, to?: string) => void;
  resume: (x: Trip) => void;
  now: Date;
};
export function Library({
  sampleRef,
  section,
  go,
  leave,
  history,
  world,
  profile: p,
  change,
  location,
  active,
  busy,
  book,
  resume,
  now,
}: Props) {
  const { name, t, category } = section;
  const [q, search] = useState(""),
    [filter, choose] = useState("All flights"),
    [compact, toggle] = useState(false),
    [origin, from] = useState(location);
  const data = useMemo(() => ledger(history), [history]);
  const byId = useMemo(() => new Map(history.map((x) => [x.id, x])), [history]);
  const trips = data.order.map((id) => byId.get(id)!);
  const first = Object.values(data.cities).map((x) => byId.get(x.first)!);
  const home = p.home,
    nameOnCard = p.name || trips[0]?.passenger || "Traveller";
  const current = airport(location);
  const isAtlas = name === "Travel Atlas",
    isReplay = name === "Replay";
  const tab = category || "Boarding passes";
  const journal = name === "Travel Journal" || tab === "Journal entries";
  const log = name === "Flight History";
  const list = journal
    ? trips
        .filter((x) => name === "Travel Journal" || p.entries[x.id])
        .reverse()
    : tab === "Boarding passes"
      ? history.filter((x) => !x.preview)
      : tab === "Stamps"
        ? trips.slice().reverse()
        : first;
  const visible = list.filter(
    (x) =>
      (filter === "All flights" || x.status === filter) &&
      [
        x.to.city,
        x.to.code,
        x.to.country,
        x.from.city,
        x.from.code,
        x.flight,
        x.id,
        x.subject,
        x.topic,
        x.goal,
        x.model,
        x.seat,
        dateOfSafe(x),
        guides[x.to.code]?.[6],
        p.notes[destinationKey(x)],
        ...Object.values(p.entries[x.id] || {}),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  function dateOfSafe(x: Trip) {
    return x.finished ? dateOf(x) : new Date(x.date).toLocaleDateString();
  }
  const visited = (x: Trip) => go("Destination", x);
  const link = (label: string, cb: () => void) => (
    <button className="lineLink" onClick={cb}>
      {label}　↗
    </button>
  );
  const ticket = (x: Trip) => go("Ticket", x);
  const journalLink = (x: Trip) =>
    link(p.entries[x.id] ? "Read journal" : "Write journal", () =>
      go("Journal entry", x),
    );
  const intro = (a: string, b: string) => (
    <>
      <small>{a}</small>
      <h2>{b}</h2>
    </>
  );
  const card = t ? first.find((x) => destinationKey(x)===destinationKey(t)) : undefined;
  const info=t?guide(t)||["Field atlas · "+t.to.city,"",t.to.country,"", "", "", "Geographic print","#213946"]:undefined;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [leave]);
  const isPassportHub = [
    "Passport",
    "Travel Atlas",
    "Membership",
    "Departures",
    "Destination",
  ].includes(name);
  const subTabs = isPassportHub
    ? [
        ["Passport", "Stamp Book"],
        ["Travel Atlas", "Travel Atlas"],
        ["Membership", "Membership"],
        ["Departures", "Departures"],
      ]
    : [
        ["Travel Journal", "Entries"],
        ["Flight History", "History"],
        ["My Collection", "Collection"],
      ];
  return (
    <div className={"library " + (isAtlas || isReplay ? "mapMode" : "")}>
      <div className="shelf">
        <button className="brand" onClick={leave}>
          WanderBound
        </button>
        <div className="shelfLinks">
          <button onClick={leave}>Explore</button>
          <button
            onClick={() => {
              if (busy) leave();
              else if (active) resume(active);
              else leave();
            }}
          >
            My Flight
          </button>
          <button
            className={isPassportHub ? "active" : ""}
            onClick={() => go("Passport")}
          >
            Passport
          </button>
          <button
            className={!isPassportHub ? "active" : ""}
            onClick={() => go("Travel Journal")}
          >
            Journal
          </button>
        </div>
        <select
          aria-label="Travel sections"
          value={sections.includes(name) ? name : ""}
          onChange={(e) => go(e.target.value)}
        >
          <option value="" disabled>
            Navigate
          </option>
          {sections.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button className="shelfExit" onClick={leave}>
          {busy ? "Back to flight" : "Explore"} ×
        </button>
      </div>
      {!isReplay && (
        <div className="subShelf" role="tablist" aria-label={isPassportHub ? "Passport sections" : "Journal sections"}>
          {subTabs.map(([target, label]) => (
            <button
              key={target}
              role="tab"
              aria-selected={name === target}
              className={name === target ? "active" : ""}
              onClick={() => go(target)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {isAtlas ? (
        <Atlas
          world={world}
          go={go}
          home={home}
          location={location}
          trips={trips}
          active={active}
          sampleRef={sampleRef}
        />
      ) : isReplay && t ? (
        <Replay world={world} t={t} />
      ) : name === "Passport" ? (
        <Passport
          profile={p}
          ledger={data}
          trips={trips}
          location={location}
          stamp={t}
          change={change}
          visit={visited}
          membership={() => go("Membership")}
        />
      ) : name === "Destination" && t && info && card ? (
        <div
          className="cityGuide"
          style={{ "--inkCity": info[7] } as React.CSSProperties}
        >
          <div className="cityCover">
            <img src={photo(t.to,t.place)} alt={t.to.city} />
            <div>
              <small>
                {t.to.country}　 /　 {t.to.continent}
              </small>
              <h2>{t.to.city}</h2>
              <code>
                {local(now.getTime(), t.to.zone)} local　 /　 {t.to.code}
              </code>
            </div>
          </div>
          <div className="cityStory">
            <small>{guide(t)?"Field notes / Curated guide":"Field notes / Geographic record"}</small>
            <h3>{info[0]}</h3>
            <p>{info[2]}</p>
            {[
              "Landmarks",
              "At the table",
              "Geography & history",
              "Local phrases",
              "Arrival airport",
            ].map((l, i) => (
              !guide(t)&&i<4?null:<div key={l}>
                <small>{l}</small>
                <p>
                  {
                    [
                      info[1],
                      info[3],
                      info[4],
                      info[5],
                      t.to.name + " · " + t.to.code,
                    ][i]
                  }
                </p>
              </div>
            ))}
            <a href={source(t.to.city)} target="_blank" rel="noreferrer">
              Travel guide · Wikivoyage ↗
            </a>
            <h3>My visits</h3>
            {trips
              .filter((x) => destinationKey(x)===destinationKey(t))
              .map((x) => (
                <div className="rowLinks" key={x.id}>
                  {link(dateOf(x) + " · " + x.flight, () => ticket(x))}
                  {journalLink(x)}
                </div>
              ))}
            <div className="rowLinks">
              {link("Postcard", () => go("Postcard", card))}
              {link("Souvenir", () => go("Souvenir", card))}
              {link("View stamp", () => go("Passport", t))}
            </div>
          </div>
        </div>
      ) : (
        <div className="reading">
          {name === "Membership" ? (
            <>
              <div className="memberIntro">
                <div className="memberCard">
                  <small>WANDERBOUND　 /　{p.number}</small>
                  <h2>{data.tier}</h2>
                  <strong>{count(data.miles, "Focus Mile")}</strong>
                  <code>{nameOnCard}</code>
                </div>
                <div>
                  <small>Travel record</small>
                  <h3>
                    {count(data.countries.length, "country", "countries")} ·{" "}
                    {count(Object.keys(data.cities).length, "city", "cities")}
                  </h3>
                  <p>
                    {count(data.continents.length, "continent")}　 /　{" "}
                    {count(trips.length, "flight")}　 /　{" "}
                    {data.distance.toLocaleString()} km
                  </p>
                  <p>
                    {(data.miles / 60).toFixed(2)} focus hours across{" "}
                    {count(data.days, "study day")}
                  </p>
                  {data.international &&
                    link(
                      "First international · " +
                        byId.get(data.international)!.to.city,
                      () => ticket(byId.get(data.international!)!),
                    )}
                  {data.longest &&
                    link(
                      "Longest · " +
                        km(byId.get(data.longest)!).toLocaleString() +
                        " km",
                      () => ticket(byId.get(data.longest!)!),
                    )}
                </div>
              </div>
              <details>
                <summary>Membership criteria</summary>
                <p>
                  Progress uses completed minutes and distinct arrival dates in
                  UTC. Take breaks and continue another day.
                </p>
                {tiers.map(([n, m, d]) => (
                  <p key={n}>
                    {n}　/　{m} minutes · {d} days
                  </p>
                ))}
              </details>
              <h3>Focus Miles activity</h3>
              <p>
                One mile per completed focus minute on an eligible arrival.
                Breaks, cancelled flights, previews and replays earn nothing.
                Virtual miles have no cash value.
              </p>
              {data.transactions
                .slice()
                .reverse()
                .map((r) => (
                  <button
                    className="record"
                    key={r.id}
                    onClick={() => ticket(byId.get(r.flightId)!)}
                  >
                    <code>{r.flightId}</code>
                    <span>
                      {dateOf(byId.get(r.flightId)!)} ·{" "}
                      {byId.get(r.flightId)!.to.city}
                    </span>
                    <small>+{count(r.miles, "mile")}</small>
                  </button>
                ))}
            </>
          ) : name === "Departures" ? (
            <>
              {intro("Next journey　 /　 " + current.code, "Departures")}
              <p>
                Current virtual location · {current.city}　　 Home ·{" "}
                {p.homeCity?.trim() || airport(home).city}
              </p>
              {busy ? (
                <p>
                  Return to your flight to finish or suspend it before starting
                  another.
                </p>
              ) : (
                <>
                  <button className="record" onClick={() => book(location)}>
                    Continue from {current.city}
                    <code>{location}　→</code>
                  </button>
                  {home !== location && (
                    <button
                      className="record"
                      onClick={() => book(location, home)}
                    >
                      Return home by study flight
                      <code>
                        {location} → {home}
                      </code>
                    </button>
                  )}
                  <h3>Independent expedition</h3>
                  <p>
                    Choose a starting airport. Only a completed study flight
                    changes your travel record and earned location.
                  </p>
                  <PortPicker label="Independent origin" value={origin} select={from}/>
                  <button className="primary" onClick={() => book(origin)}>
                    Explore from {origin} →
                  </button>
                </>
              )}
            </>
          ) : name === "Ticket" && t ? (
            <>
              <Pass t={t} />
              <h3>
                {t.from.city} to {t.to.city}
              </h3>
              <p>
                {fleet[t.model][0]}　/　 Seat {t.seat}　/　{" "}
                {km(t).toLocaleString()} km　/　{t.status}
              </p>
              <p>
                {t.departed ? "Departed" : "Boarding"}{" "}
                {local(t.departed || t.date, t.from.zone)} ·{" "}
                {new Date(t.departed || t.date).toLocaleDateString("en-GB", {
                  year: "numeric",
                  timeZone: t.from.zone,
                })}
                {t.finished
                  ? "　/　 Arrived " +
                    dateOf(t) +
                    " · " +
                    local(t.finished, t.to.zone).slice(-5)
                  : ""}
              </p>
              <p>
                {clock(t.focus)} focus　 /　 {clock(t.breakTime)} breaks　 /　{" "}
                {t.subject}
              </p>
              {t.topic && <p>{t.topic}</p>}
              {t.goal && <p>Objective · {t.goal}</p>}
              <div className="rowLinks">
                {eligible(t) ? (
                  <>
                    {link("Replay journey", () => go("Replay", t))}
                    {link("Explore " + t.to.city, () => visited(t))}
                    {journalLink(t)}
                    {link("Passport", () => go("Passport", t))}
                  </>
                ) : (
                  !busy &&
                  t.status !== "cancelled" &&
                  link(
                    t.status === "reserved"
                      ? "Manage booking"
                      : "Resume journey",
                    () => resume(t),
                  )
                )}
              </div>
            </>
          ) : name === "Postcard" && t ? (
            <>
              <Postcard profile={p} change={change} t={t} />
              {link("Explore " + t.to.city, () => visited(t))}
            </>
          ) : name === "Souvenir" && t ? (
            <>
              <Souvenir t={t} />
              {link("Explore " + t.to.city, () => visited(t))}
            </>
          ) : name === "Journal entry" && t ? (
            <>
              <Diary t={t} profile={p} change={change} />
              <div className="rowLinks">
                {link("Boarding pass", () => ticket(t))}
                {link("Destination", () => visited(t))}
              </div>
            </>
          ) : (
            <>
              {intro(
                journal
                  ? "Field notes　 /　 Private on this device"
                  : log
                    ? "Tickets and reservations"
                    : "Personal archive",
                name,
              )}
              {name === "My Collection" && (
                <div className="categories">
                  {[
                    "Boarding passes",
                    "Stamps",
                    "Postcards",
                    "Souvenirs",
                    "Journal entries",
                  ].map((s) => (
                    <button
                      className={tab === s ? "active" : ""}
                      key={s}
                      onClick={() => go(name, undefined, s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <div className="find">
                <input
                  type="search"
                  placeholder="Search your archive"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                {log && (
                  <>
                    <select
                      aria-label="Status"
                      value={filter}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {[
                        "All flights",
                        "arrived",
                        "reserved",
                        "paused",
                        "cancelled",
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <button onClick={() => toggle(!compact)}>
                      {compact ? "Expanded" : "Compact"}
                    </button>
                  </>
                )}
              </div>
              {name === "Travel Journal" && trips.length > 0 && (
                <details className="journalStats">
                  <summary>Study statistics</summary>
                  <div className="statsStrip">
                    <div>
                      <span>Journeys</span>
                      <strong>{trips.length}</strong>
                    </div>
                    <div>
                      <span>Focus hours</span>
                      <strong>{(data.miles / 60).toFixed(1)}</strong>
                    </div>
                    <div>
                      <span>Countries</span>
                      <strong>{data.countries.length}</strong>
                    </div>
                    <div>
                      <span>Distance</span>
                      <strong>{data.distance.toLocaleString()} km</strong>
                    </div>
                  </div>
                </details>
              )}
              {!visible.length && (
                <p>
                  {list.length
                    ? "No matching records."
                    : tab === "Boarding passes" && !journal
                      ? "Your confirmed tickets will appear here."
                      : tab === "Journal entries"
                        ? "Complete a journey to write your first travel memory."
                        : "Complete a study flight to start this collection."}
                </p>
              )}
              {journal ? (
                <div className="memoryGrid">
                  {visible.map((x) => {
                    const noteText =
                      p.entries[x.id]?.notes ||
                      p.entries[x.id]?.reflections ||
                      x.notes ||
                      x.goal;
                    return (
                      <article className="memoryCard" key={x.id}>
                        <button
                          className="memoryPhoto"
                          onClick={() => go("Journal entry", x)}
                        >
                          <img
                            loading="lazy"
                            src={photo(x.to, x.place)}
                            alt={x.to.city}
                          />
                        </button>
                        <div className="memoryBody">
                          <div className="memoryMeta">
                            <span>{dateOfSafe(x)}</span>
                            <span>·</span>
                            <span>{x.subject}</span>
                          </div>
                          <h3>{x.to.city}</h3>
                          <div className="memoryFocus">
                            {clock(x.focus)} focused · {x.from.code} →{" "}
                            {x.to.code}
                          </div>
                          {noteText && (
                            <p className="memoryExcerpt">{noteText}</p>
                          )}
                          <div className="memoryLinks">
                            <button
                              className="lineLink"
                              onClick={() => go("Journal entry", x)}
                            >
                              {p.entries[x.id] ? "Read memory" : "Add note"}
                            </button>
                            <button
                              className="subtleLink"
                              onClick={() => ticket(x)}
                            >
                              Boarding pass
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : tab === "Boarding passes" ? (
                <div className={compact ? "compact" : ""}>
                  {visible.map((x) => (
                    <button
                      className="record"
                      key={x.id}
                      onClick={() =>
                        journal ? go("Journal entry", x) : ticket(x)
                      }
                    >
                      {!compact && (
                        <img
                          loading="lazy"
                          src={photo(x.to,x.place)}
                          alt=""
                        />
                      )}
                      <code>
                        {x.from.code} → {x.to.code}
                      </code>
                      <span>
                        {x.to.city} · {x.subject}
                        {!compact && (
                          <p>
                            {x.flight}　/　{dateOfSafe(x)}　/　{clock(x.focus)}{" "}
                            focused
                          </p>
                        )}
                      </span>
                      <small>
                        {journal
                          ? p.entries[x.id]
                            ? "Read entry"
                            : "Write entry"
                          : x.status}
                      </small>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="displayCase">
                  {visible.map((x) => (
                    <button
                      key={x.id}
                      onClick={() =>
                        go(
                          tab === "Stamps"
                            ? "Passport"
                            : tab === "Postcards"
                              ? "Postcard"
                              : "Souvenir",
                          x,
                        )
                      }
                    >
                      {tab === "Stamps" ? (
                        <div className="stampMount">
                          <Stamp t={x} />
                        </div>
                      ) : tab === "Postcards" ? (
                        <img
                          loading="lazy"
                          alt={x.to.city}
                          src={photo(x.to,x.place)}
                        />
                      ) : (
                        <ObjectPhoto t={x}/>
                      )}
                      <span>
                        {tab === "Souvenirs" ? guide(x)?.[6]||"Geographic print · "+x.to.city : x.to.city}
                      </span>
                      <small>
                        {x.to.code} · {dateOf(x)}
                      </small>
                    </button>
                  ))}
                </div>
              )}
              {name === "My Collection" && (
                <details>
                  <summary>
                    Destinations still to visit　 /　
                    {airports.filter(a=>!data.cities[a.code]).length}
                  </summary>
                  <p>
                    {airports
                      .filter((a) => !data.cities[a.code])
                      .map((a) => a.city)
                      .join("　·　")}
                  </p>
                </details>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
