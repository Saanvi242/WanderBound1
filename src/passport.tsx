import {PortPicker} from "./discovery"
import { useState, useEffect, useRef } from "react";
import { airport, airports } from "./travel";
import type { Trip } from "./journey";
import { count, dateOf, type Profile, type Ledger } from "./ledger";
import { guides } from "./guides";

const motifs = [
  "M7 38h42M17 38V14h22v24M14 14L28 1l14 13M22 25a6 6 0 1 0 12 0 6 6 0 1 0-12 0M28 21v4l4 2",
  "M28 38V25Q9 22 17 9l4 5 3-12 4 10 5-10 2 12 5-5q7 13-12 16M28 35Q7 37 6 22Q23 28 28 35Q34 27 50 22Q49 36 28 35",
  "M10 38Q25 22 28 1Q32 23 46 38H36Q28 23 20 38ZM19 26H37M23 17H33",
  "M3 38V14L38 4 52 13V38ZM3 23L38 14 52 22M11 36V29a3 3 0 0 1 6 0v6M25 33V26a3 3 0 0 1 6 0v7M40 34v-8a3 3 0 0 1 6 0v8",
  "M2 38H54M8 38V9l2-7 2 7v28M44 37V9l2-7 2 7v29M15 37V23q13-22 26 0v14M28 13V5M15 26H41",
  "M10 38h36M17 38V27h5V16h4V8h3V1M30 8v11h4v10h5v9M26 18v20",
  "M28 15C10-6 49-6 31 15C55 2 55 32 33 21C51 42 20 46 28 24C20 46 1 29 22 20C-2 22 12 1 28 15Z",
  "M1 35q7-6 14 0t14 0t14 0t12 0M6 29V15h10v15M21 30V12h11v18M37 30V11h11v19M3 9Q30 12 54 3L47 10 5 13Z",
  "M28 38Q10 37 12 9q12 7 16 29Q44 35 45 9Q32 17 28 38ZM17 16Q19 9 28 2Q37 10 39 17M28 38Q5 41 2 20L14 24M28 38Q51 41 54 20L42 24",
  "M3 38H53M8 38V21h7v17M20 38V14h4V8h4V1M30 8v7h4v23M39 38V18l8-6v26",
  "M5 17h31v19H5ZM36 23l15-8v22L36 30ZM8 9a7 7 0 1 0 14 0 7 7 0 1 0-14 0M23 9a7 7 0 1 0 14 0 7 7 0 1 0-14 0",
  "M1 12L55 2M26 8v9M15 18H38L41 34H12ZM14 27H40M25 18v9M2 39L8 30M40 39L50 26 55 30",
  "M1 36L13 22 18 10H38L48 28 55 35M3 39H53M15 33L21 18M39 33L34 19",
  "M1 36L24 3 43 36ZM24 3L29 36M37 23L42 13 55 36H43",
  "M1 37H55M13 33L4 19Q24 15 33 33ZM21 21L15 4Q36 7 41 33H33M34 15L51 9L45 33H41",
];
export function Stamp({ t, fresh = false }: { t: Trip; fresh?: boolean }) {
  const ix=airports.findIndex(a=>a.code===t.to.code&&a.city===t.to.city);const i=ix>=0?ix:[...t.to.city].reduce((n,c)=>n+c.charCodeAt(0),0)%motifs.length;
  const seed = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const shape = [
    <rect x="11" y="14" width="218" height="151" rx="10" />,
    <ellipse cx="120" cy="90" rx="115" ry="82" />,
    <circle cx="120" cy="90" r="86" />,
    <path d="M120 2L237 173H3Z" />,
  ][i % 4];
  const tri = i % 4 === 3;
  return (
    <svg
      className={"ink " + (fresh ? "fresh" : "")}
      style={{
        color: ["#193e65", "#7a333b", "#21605a", "#574068"][i % 4],
        rotate: (seed % 15) - 7 + "deg",
      }}
      viewBox="0 0 240 180"
      role="img"
      aria-label={t.to.city + " arrival " + t.id}
    >
      <g fill="none" stroke="currentColor" strokeWidth="3">
        {shape}
        <g
          transform="translate(7.2 5.4) scale(.94)"
          strokeWidth="1.4"
          strokeDasharray={i % 2 ? "3 2" : "none"}
        >
          {shape}
        </g>
        <path
          transform={"translate(" + (tri ? "101 29) scale(.68)" : "92 22)")}
          d={motifs[i]}
          strokeWidth="2.5"
        />
      </g>
      <g
        textAnchor="middle"
        fill="currentColor"
        fontFamily="monospace"
        fontWeight="bold"
      >
        <text x="120" y="79" fontSize="16" letterSpacing="2">
          {t.to.code}
        </text>
        <text
          x="120"
          y="99"
          fontSize={Math.min(18, (tri ? 150 : 228) / t.to.city.length)}
        >
          {t.to.city.toUpperCase()}
        </text>
        <text
          x="120"
          y="114"
          fontSize={Math.min(12, 178 / t.to.country.length)}
        >
          {t.to.country.toUpperCase()}
        </text>
        <text x="120" y="133" fontSize="13">
          {dateOf(t).toUpperCase()}
        </text>
        <text x="120" y="148" fontSize="10">
          ARRIVAL · {t.id.slice(0, 8)}
        </text>
      </g>
    </svg>
  );
}
function GlobeSeal() {
  return (
    <svg
      viewBox="0 0 180 180"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <circle cx="90" cy="90" r="79" strokeDasharray="1 4" strokeWidth="6" />
      <circle cx="90" cy="90" r="71" />
      <g transform="rotate(-22 90 90)">
        <circle cx="90" cy="90" r="56" />
        <ellipse cx="90" cy="90" rx="30" ry="56" />
        <path d="M34 90h112M90 34v112M44 58Q90 80 136 58M44 122Q90 100 136 122" />
      </g>
      <path d="M17 130L160 48" strokeWidth="3" />
      <circle cx="146" cy="56" r="5" fill="currentColor" />
    </svg>
  );
}
function impact() {
  const ctx = new AudioContext(),
    b = ctx.createBuffer(1, ctx.sampleRate * 0.14, ctx.sampleRate);
  const data = b.getChannelData(0);
  for (let j = 0; j < data.length; j++)
    data[j] = (Math.random() * 2 - 1) * Math.exp((-9 * j) / data.length);
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter();
  src.buffer = b;
  f.frequency.value = 620;
  src.connect(f);
  f.connect(ctx.destination);
  src.onended = () => void ctx.close();
  return () => src.start();
}
export function Passport({
  profile: p,
  change,
  ledger: l,
  trips,
  location,
  stamp,
  visit,
  membership,
}: {
  profile: Profile;
  change: (x: Partial<Profile>) => void;
  ledger: Ledger;
  trips: Trip[];
  location: string;
  stamp?: Trip;
  visit: (t: Trip) => void;
  membership: () => void;
}) {
  const [open, setOpen] = useState(false),
    [edit, setEdit] = useState(false),
    [skip, finish] = useState(false),
    [page, turn] = useState(
      stamp ? Math.max(0, Math.floor(l.order.indexOf(stamp.id) / 4)) : 0,
    );
  const [instant, disable] = useState(false);
  const [issue, setIssue] = useState("");
  const previous = useRef(0);
  const pages = Math.max(1, Math.ceil(trips.length / 4));
  useEffect(() => {
    if (!stamp) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      finish(true);
      setOpen(true);
      return;
    }
    const timer = setTimeout(() => setOpen(true), 370);
    return () => clearTimeout(timer);
  }, [stamp]);
  useEffect(() => {
    if (!stamp || !open || skip) return;
    const end = setTimeout(() => finish(true), 1600);
    if (!p.sound) return () => clearTimeout(end);
    const play = impact();
    const id = setTimeout(play, 1090);
    return () => {
      clearTimeout(id);
      clearTimeout(end);
    };
  }, [open, stamp, skip, p.sound]);
  function go(n: number) {
    disable(false);
    previous.current = page;
    turn(Math.min(pages - 1, Math.max(n, 0)));
    finish(true);
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (edit) return;
      if (e.key === "ArrowRight") open ? go(page + 1) : setOpen(true);
      if (e.key === "ArrowLeft" && open) page ? go(page - 1) : setOpen(false);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const name = p.name || trips[0]?.passenger || "Traveller";
  const visible = trips.slice(page * 4, page * 4 + 4);
  return (
    <div className="passportStage">
      <div
        className={
          "folio " + (open ? "unfold" : "") + (instant ? " instant" : "")
        }
      >
        <div className="spread" inert={!open}>
          <div className="paper identity">
            <div className="pageHead">WanderBound　 /　 Study passport</div>
            <div className="portraitLine">
              {p.photo ? <img alt="Traveller" src={p.photo} /> : <GlobeSeal />}
              <div>
                <small>
                  Traveller　/　{name === "Traveller" ? "Guest" : l.tier}
                </small>
                <h3>{name}</h3>
                <code>{p.number}</code>
              </div>
            </div>
            <dl>
              {[
                ["Home airport", (p.homeCity?.trim() || airport(p.home).city) + " · " + p.home],
                ["Current location", airport(location).city + " · " + location],
                ["First arrival", trips.length ? dateOf(trips[0]) : "—"],
                ["Membership", l.tier],
                ["Countries", l.countries.length],
                ["Study hours", (l.miles / 60).toFixed(2)],
              ].map(([a, b]) => (
                <div key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </div>
              ))}
            </dl>
            <div className="pageHead">
              <button onClick={() => setEdit(true)}>Edit profile</button>
              <button onClick={membership}>
                {count(l.miles, "Focus Mile")} →
              </button>
            </div>
            <small>Virtual travel only · No official validity</small>
          </div>
          <div
            className={
              "paper visas " + (previous.current > page ? "reverse" : "")
            }
            key={page}
          >
            <div className="pageHead">
              Arrivals　 /　 {String(page + 1).padStart(2, "0")}
            </div>
            <div className="impressions">
              {visible.map((x) => (
                <button
                  title={"Explore " + x.to.city}
                  key={x.id}
                  onClick={() => visit(x)}
                >
                  <Stamp t={x} fresh={open && !skip && x.id === stamp?.id} />
                </button>
              ))}
            </div>
            {!visible.length && (
              <p className="blank">
                Your first completed flight will leave its mark here.
              </p>
            )}
            <div className="pageHead">
              Issued by WanderBound　 /　 {p.number}
            </div>
          </div>
        </div>
        <button
          className="leather"
          tabIndex={open ? -1 : 0}
          aria-label="Open passport"
          onClick={() => setOpen(true)}
        >
          <span>WANDERBOUND</span>
          <strong>Passport</strong>
          <GlobeSeal />
          <span>Virtual study passport</span>
          <code>{p.number}</code>
        </button>
      </div>
      {!open ? (
        <button className="folioOpen" onClick={() => setOpen(true)}>
          Open passport　→
        </button>
      ) : (
        <div className="bookNav">
          <button disabled={!page} onClick={() => go(page - 1)}>
            ← Previous
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button disabled={page >= pages - 1} onClick={() => go(page + 1)}>
            Next →
          </button>
          <button
            onClick={() => {
              disable(false);
              setOpen(false);
              finish(true);
            }}
          >
            Close book
          </button>
        </div>
      )}
      {stamp && !skip && (
        <button
          className="skipInk"
          onClick={() => {
            disable(true);
            finish(true);
            setOpen(true);
          }}
        >
          Skip animation
        </button>
      )}
      {edit && (
        <div className="shade">
          <div className="editProfile">
            <h3>Traveller profile</h3>
            <label>
              Display name
              <input
                value={p.name}
                placeholder={name}
                maxLength={32}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              Home city
              <input
                value={p.homeCity ?? airport(p.home).city}
                maxLength={48}
                onChange={(e) => change({ homeCity: e.target.value })}
              />
            </label>
            <PortPicker label="Home airport" value={p.home} select={home=>change({home})}/>
            <label>
              Photo (optional)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (
                    file.size > 2000000 ||
                    !["image/jpeg", "image/png", "image/webp"].includes(
                      file.type,
                    )
                  ) {
                    setIssue("Choose a JPEG, PNG or WebP under 2 MB.");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    change({ photo: String(reader.result) });
                    setIssue("");
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {issue && <p>{issue}</p>}
            {p.photo && (
              <button onClick={() => change({ photo: "" })}>
                Remove photo
              </button>
            )}
            <label>
              Stamp sound
              <input
                type="checkbox"
                checked={p.sound}
                onChange={(e) => change({ sound: e.target.checked })}
              />
            </label>
            <p>
              Saved on this device. Changing home does not move your current
              location.
            </p>
            <button className="primary" onClick={() => setEdit(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
