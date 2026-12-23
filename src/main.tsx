import { Library, type Section } from "./library";
import { eligible, storeFlight, type Profile } from "./ledger";
import { Desk, type Open } from "./desk";
import { draft, pause, pickDestination, type Trip } from "./journey";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
import { earth } from "./earth";
import {
  airports,
  airport,
  nearby,
  apiEnabled,
  type Place,
  type Airport,
} from "./travel";
import { Search, Reveal, PortPicker, api } from "./discovery";
import "@fontsource-variable/manrope";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import "./discovery.css";

const defaults = {
  from: "HYD",
  location: "HYD",
  homeDefault: "HYD",
  to: "",
  place: undefined as Place | undefined,
  accepted: false,
  budget: 0,
  low: false,
  medium: true,
  cloud: true,
  atmosphere: true,
  reduceMotion: false,
};

const navItems = ["Explore", "My Flight", "Passport", "Journal"] as const;

const paths = {
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  close: "M5 5l14 14M19 5 5 19",
  menu: "M3 7h18M3 17h18",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function App({
  initial,
  log,
  identity,
}: {
  initial: typeof defaults;
  log: Trip[];
  identity: Profile;
}) {
  const sampleRef = useRef<(() => Trip) | null>(null);
  const [page, view] = useState<Section>();
  const [profile, setProfile] = useState(identity);
  const [history, records] = useState(log);
  const [desk, open] = useState<Open>();
  const [boot, ready] = useState(false);
  const [p, update] = useState(initial),
    [modal, show] = useState(""),
    [busy, spin] = useState(false),
    [issue, report] = useState(""),
    [now, tick] = useState(new Date()),
    [error, fail] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null),
    world = useRef<ReturnType<typeof earth> | null>(null),
    dialog = useRef<HTMLDialogElement>(null);

  const from = airport(p.from),
    to = airport(p.to);

  function change(patch: Partial<Profile>) {
    const next = { ...profile, ...patch };
    setProfile(next);
    set("profile", next).catch(() => fail(true));
  }

  function browse(name: string, t?: Trip, category?: string) {
    show("");
    if (t && eligible(t) && desk && t.id === desk.t?.id) open(undefined);
    view({ name, t, category });
  }

  function exitLibrary() {
    view(undefined);
    if (!desk) {
      if (to) world.current?.fly(p.place || to);
      else world.current?.reset();
    }
  }

  function startFrom(code: string, destination?: string) {
    show("");
    view(undefined);
    save({ from: code, to: destination || "", place: undefined, accepted: false });
    world.current?.fly(
      airport(destination || code),
      false,
      undefined,
      destination ? 1.85 : 1,
    );
  }

  const demo = () =>
    import.meta.env.DEV && sessionStorage.demo
      ? (JSON.parse(sessionStorage.demo) as Trip)
      : undefined;

  function current(list: Trip[]) {
    return (
      demo() ||
      list.find((x) =>
        ["paused", "reserved", "studying", "break"].includes(x.status),
      )
    );
  }

  function restore(t: Trip) {
    view(undefined);
    open({ page: t.status === "reserved" ? "pass" : "live", t: pause(t) });
  }

  function arrive(t: Trip) {
    update((old) => ({
      ...old,
      from: t.to.code,
      location: t.to.code,
      to: "",
      place: undefined,
      accepted: false,
    }));
    records((list) => [t, ...list.filter((x) => x.id !== t.id)]);
    view(undefined);
  }

  async function leave() {
    open(undefined);
    records((await get<Trip[]>("log")) || []);
    if (to) world.current?.fly(p.place || to);
    else world.current?.reset();
  }

  function save(patch: Partial<typeof p>) {
    const next = { ...p, ...patch };
    update(next);
    set("travel", next).catch(() => fail(true));
  }

  useEffect(() => {
    const w = (world.current = earth(ref.current!, p.low));
    ready(true);
    const trip = current(history);
    if (trip) restore(trip);
    else if (to) w.fly(p.place || to);
    const id = setInterval(() => tick(new Date()), 10000);
    return () => {
      clearInterval(id);
      w.destroy();
    };
  }, []);

  useEffect(
    () =>
      world.current?.setQuality(
        p.low,
        p.medium,
        p.cloud,
        p.atmosphere,
        p.reduceMotion,
      ),
    [p.low, p.medium, p.cloud, p.atmosphere, p.reduceMotion],
  );

  useEffect(() => {
    world.current?.setIdle(!to && !desk && !page && !busy && !p.low && !modal);
  }, [to, desk, page, busy, p.low, modal]);

  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);

  function reveal(a: Airport) {
    show("");
    spin(true);
    report("");
    world.current?.fly(a, false, () => {
      save({ to: a.code, place: undefined, accepted: false });
      spin(false);
    });
  }

  function resolve(place: Place) {
    const a = nearby(place, from.code)[0].a;
    save({ to: a.code, place, accepted: false });
    spin(false);
  }

  async function readPin() {
    const point = world.current?.pick();
    if (!point) {
      spin(false);
      report("Drag the globe to center and try again.");
      return;
    }
    if (apiEnabled) {
      try {
        resolve(await api("place?lat=" + point.lat + "&lon=" + point.lon));
        return;
      } catch {
        // Fall through to nearest airport lookup when local API is unavailable.
      }
    }
    const nearest = nearby(point, from.code)[0]?.a;
    if (nearest) {
      save({ to: nearest.code, place: undefined, accepted: false });
      spin(false);
    } else {
      spin(false);
      report("No nearby destination found. Try spinning again.");
    }
  }

  function discover() {
    spin(true);
    report("");
    const picked = p.budget > 0 ? pickDestination(from, p.budget, p.to) : undefined;
    if (picked) {
      world.current?.fly(picked, true, () => {
        save({ to: picked.code, place: undefined, accepted: false });
        spin(false);
      });
      return;
    }
    world.current?.fly(
      {
        lon: 360 * Math.random() - 180,
        lat: (Math.asin(2 * Math.random() - 1) * 180) / Math.PI,
      },
      true,
      readPin,
    );
  }

  function back() {
    if (!busy) {
      save({ to: "", place: undefined, accepted: false });
      world.current?.reset();
    }
  }

  const activeNav = page
    ? ["Passport", "Travel Atlas", "Membership", "Departures", "Destination"].includes(
        page.name,
      )
      ? "Passport"
      : "Journal"
    : desk
      ? "My Flight"
      : "Explore";

  const nav = navItems.map((n) => (
    <button
      key={n}
      className={activeNav === n ? "active" : ""}
      onClick={() => {
        show("");
        if (n === "Explore") {
          view(undefined);
          back();
        } else if (n === "My Flight") {
          const trip = current(history);
          if (trip) restore(trip);
          else show("My Flight");
        } else if (n === "Passport") {
          browse("Passport");
        } else {
          browse("Travel Journal");
        }
      }}
    >
      {n}
    </button>
  ));

  const prefs = () => show("Settings");

  return (
    <main
      className={
        (p.reduceMotion ? "reduced " : "") +
        (page
          ? "travelling " +
            (page.name === "Travel Atlas"
              ? "mapping"
              : page.name === "Replay"
                ? "replaying"
                : "")
          : desk
            ? "flying " + desk.page
            : busy
              ? "busy"
              : to
                ? "preview"
                : "explore")
      }
    >
      {page && boot && (
        <Library
          key={page.name + (page.category || "") + (page.t?.id || "")}
          section={page}
          profile={profile}
          change={change}
          location={p.location}
          world={world.current!}
          go={browse}
          leave={exitLibrary}
          history={history}
          active={
            sampleRef.current?.() || history.find((x) => x.status === "paused")
          }
          sampleRef={sampleRef}
          busy={!!desk}
          book={startFrom}
          resume={restore}
          now={now}
        />
      )}
      {desk && boot && (
        <div style={{ display: page ? "none" : "contents" }}>
          <Desk
            sampleRef={sampleRef}
            covered={!!page}
            browse={(n, t) => {
              if (!t) get<Trip[]>("log").then((list) => list && records(list));
              browse(n, t);
            }}
            open={desk}
            history={history}
            world={world.current!}
            leave={leave}
            arrive={arrive}
            defaultName={profile.name}
          />
        </div>
      )}

      <div className="space" />
      <div id="credits" />
      <div className="planet" inert={busy}>
        <canvas
          ref={ref}
          aria-label="Interactive Earth. Drag to rotate and scroll to zoom."
        />
        {[
          ...new Set([
            ...airports.map((a) => a.code),
            p.from,
            p.to,
            p.location,
            profile.home,
            ...[...history, desk?.t].flatMap(
              (t) =>
                t?.plan?.legs.flatMap((l) => [l.from.code, l.to.code]) || [],
            ),
          ]),
        ]
          .map(airport)
          .filter(Boolean)
          .map((a) => (
            <button
              hidden
              key={a.code}
              id={a.code}
              aria-label={a.city}
              data-current={a.code === p.location}
              data-home={a.code === profile.home}
              className={
                "marker " +
                (a.code === (desk?.t?.from.code ?? from.code) ? "origin " : "") +
                (a.code === (desk?.t?.to.code ?? to?.code) ? "target" : "")
              }
              onClick={() => {
                if (page) {
                  const visit = history.find(
                    (x) => eligible(x) && x.to.code === a.code,
                  );
                  if (visit) browse("Destination", visit);
                  else world.current?.fly(a);
                } else a === from ? prefs() : reveal(a);
              }}
            >
              {a.city}
            </button>
          ))}
        {!page && !desk && busy && <div className="spinTarget" />}
      </div>

      <header inert={busy}>
        <button className="brand" onClick={back}>
          <svg viewBox="0 0 54 36" width="34" fill="currentColor" aria-hidden>
            <path d="M0 5h8l12 20 5-8 4 7-9 12zm13 0h8l12 20L46 5h8L33 36zm13 0h14l-7 11z" />
          </svg>
          <span>WanderBound</span>
        </button>
        <nav>{nav}</nav>
        <div className="headerEnd">
          <button className="settings" aria-label="Settings" onClick={prefs}>
            <Icon name="settings" />
          </button>
          <button
            className="menu"
            aria-label="Navigation"
            onClick={() => show("Navigation")}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>

      {busy ? (
        <div className="finding">
          <span className="pulseDot" /> Finding your next destination…
        </div>
      ) : !to ? (
        <>
          <div className="exploreTop">
            <div className="wordmarkCaps">W A N D E R B O U N D</div>
            <h1>Where to today?</h1>
            <p>A little focus can take you a long way.</p>
          </div>

          <div className="exploreBottom">
            <button className="champagneBtn spinPill" onClick={discover}>
              <span aria-hidden>◎</span>
              <span>Spin the globe</span>
            </button>
            <button
              className="subtleLink"
              onClick={() => show("Choose a destination")}
            >
              Choose a destination
            </button>
            {issue && <p className="quietIssue">{issue}</p>}
          </div>

          <div className="exploreCorners">
            <span>Departing from {from.city}</span>
            <button onClick={prefs}>Change departure →</button>
          </div>
        </>
      ) : (
        !desk &&
        !page && (
          <Reveal
            from={from}
            to={to}
            place={p.place}
            budget={p.budget}
            back={back}
            again={discover}
            change={(a) => {
              save({ to: a.code });
              world.current?.fly(a);
            }}
            book={(plan) => {
              save({ accepted: true });
              open({
                page: "book",
                t: draft(from, to, plan, p.place, profile.name),
              });
            }}
          />
        )
      )}

      {error && <aside>Local storage unavailable. Changes may be lost.</aside>}

      <dialog ref={dialog} onCancel={() => show("")}>
        <button className="close" aria-label="Close" onClick={() => show("")}>
          <Icon name="close" />
        </button>
        <h3>{modal}</h3>
        {modal === "Navigation" ? (
          <div className="mobileNavList">{nav}</div>
        ) : modal === "Settings" ? (
          <div className="settingsBody">
            <PortPicker
              label="Departure city"
              value={p.from}
              select={(code) =>
                save({ from: code, to: "", place: undefined, accepted: false })
              }
            />
            <div className="quickLinks">
              <button className="row" onClick={() => startFrom(p.location)}>
                Current location · {airport(p.location).city}
              </button>
              <button className="row" onClick={() => startFrom(profile.home)}>
                Home · {profile.homeCity?.trim() || airport(profile.home).city}
              </button>
            </div>
            <label>
              Home city
              <input
                value={profile.homeCity ?? airport(profile.home).city}
                onChange={(e) => change({ homeCity: e.target.value })}
              />
            </label>
            <PortPicker
              label="Home airport"
              value={profile.home}
              select={(home) => change({ home })}
            />
            <div className="divider" />
            <label>
              Spin duration preference
              <select
                value={p.budget}
                onChange={(e) => save({ budget: +e.target.value })}
              >
                <option value={0}>Any destination</option>
                <option value={45}>Around 45 min</option>
                <option value={60}>Around 1 hour</option>
                <option value={90}>Around 1.5 hours</option>
                <option value={120}>Around 2 hours</option>
                <option value={180}>Long-haul (3h+)</option>
              </select>
            </label>
            <label>
              Graphics quality
              <select
                value={p.medium ? 2 : Number(p.low)}
                onChange={(e) =>
                  save({
                    low: e.target.value === "1",
                    medium: e.target.value === "2",
                  })
                }
              >
                <option value={2}>Balanced · adaptive</option>
                <option value={0}>High quality</option>
                <option value={1}>Low · battery saver</option>
              </select>
            </label>
            <label>
              Clouds
              <input
                type="checkbox"
                checked={p.cloud}
                onChange={(e) => save({ cloud: e.target.checked })}
              />
            </label>
            <label>
              Atmosphere glow
              <input
                type="checkbox"
                checked={p.atmosphere}
                onChange={(e) => save({ atmosphere: e.target.checked })}
              />
            </label>
            <label>
              Reduced motion
              <input
                type="checkbox"
                checked={p.reduceMotion}
                onChange={(e) => save({ reduceMotion: e.target.checked })}
              />
            </label>
            <button className="champagneBtn fullBtn" onClick={() => show("")}>
              Done
            </button>
          </div>
        ) : modal === "Choose a destination" ? (
          <Search
            from={from}
            choose={reveal}
            find={(place) => {
              show("");
              spin(true);
              report("");
              world.current?.fly(place, false, () => resolve(place));
            }}
          />
        ) : (
          <p className="quietNote">
            Spin the globe or choose a destination to prepare your next study
            flight.
          </p>
        )}
      </dialog>
      <code id="coords" hidden />
    </main>
  );
}

async function launch() {
  await storeFlight();
  const [data, log, identity] = await Promise.all([
    get<typeof defaults>("travel"),
    get<Trip[]>("log"),
    get<Profile>("profile"),
  ]);
  const trips = log || [];
  let initial = { ...defaults, ...data };
  let profile = identity!;
  if (
    !data?.homeDefault &&
    trips.length === 0 &&
    (!data?.from || data.from === "LHR")
  ) {
    initial = { ...initial, from: "HYD", location: "HYD", homeDefault: "HYD" };
    await set("travel", initial).catch(() => {});
    if (profile && profile.home === "LHR" && !profile.homeCity?.trim()) {
      profile = { ...profile, home: "HYD" };
      await set("profile", profile).catch(() => {});
    }
  }
  createRoot(document.getElementById("root")!).render(
    <App initial={initial} log={trips} identity={profile} />,
  );
}

launch().catch(() => {
  document.getElementById("root")!.textContent =
    "Local storage is unavailable. Allow IndexedDB and reload WanderBound.";
});
