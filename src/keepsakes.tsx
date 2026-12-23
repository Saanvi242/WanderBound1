import {destinationKey} from "./journey";import {photo,airport} from "./travel"
import { useEffect, useRef, useState } from "react";
import type { Trip } from "./journey";
import { dateOf, type Entry, type Profile } from "./ledger";
import { guides } from "./guides";
import { airports } from "./travel";
export type Personal = {
  t: Trip;
  profile: Profile;
  change: (p: Partial<Profile>) => void;
};
export const guide=(t:Trip)=>airport(t.to.code).city===t.to.city?guides[destinationKey(t)]:undefined
export function ObjectPhoto({ t }: { t:Trip }) {
 const code=t.to.code
 if(!guide(t))return <img src={photo(t.to,t.place)} alt="Geographic chart" style={{width:"100%"}}/>
  const index = airports.findIndex((a) => a.code === code);
  return (
    <div
      role="img"
      aria-label={guides[code][6]}
      className="objectPhoto"
      style={{
        backgroundPosition:
          (index % 5) * 25 + "% " + Math.floor(index / 5) * 50 + "%",
      }}
    />
  );
}
export function Souvenir({ t }: { t: Trip }) {
  const [zoom, set] = useState(false);
  return (
    <div className="specimen">
      <button
        className={zoom ? "inspect" : ""}
        onClick={() => set(!zoom)}
        aria-label="Toggle detail"
      >
        <ObjectPhoto t={t}/>
      </button>
      <div>
        <small>
          Object　 /　 {t.to.code}　·　{dateOf(t)}
        </small>
        <h2>{guide(t)?.[6]||"Geographic print · "+t.to.city}</h2>
        <p>
          {t.to.city}, {t.to.country}　 /　 First visit aboard {t.flight}
        </p>
        <p>{guide(t)?"Original digital miniature · Still render":"Regional chart · Natural Earth"}</p>
        <button className="lineLink" onClick={() => set(!zoom)}>
          {zoom ? "View full object" : "Inspect detail"}
        </button>
      </div>
    </div>
  );
}
export function Postcard({ t, profile, change }: Personal) {
  const [back, flip] = useState(false),
    [ready, set] = useState(false);
  const front = useRef<HTMLCanvasElement>(null),
    reverse = useRef<HTMLCanvasElement>(null);
  const note = profile.notes[destinationKey(t)] ?? "";
  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.src = photo(t.to,t.place);
    img.onload = () => {
      if (!alive) return;
      const c = front.current!.getContext("2d")!;
      const scale = Math.max(1440 / img.width, 900 / img.height);
      c.fillStyle = "#f6f0e4";
      c.fillRect(0, 0, 1440, 900);
      c.beginPath();
      c.rect(24, 24, 1392, 852);
      c.clip();
      c.drawImage(
        img,
        (1440 - img.width * scale) / 2,
        (900 - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      const shade = c.createLinearGradient(0, 280, 0, 900);
      shade.addColorStop(0, "transparent");
      shade.addColorStop(1, "#040912d9");
      c.fillStyle = shade;
      c.fillRect(0, 0, 1440, 900);
      c.fillStyle = "#fff8e8";
      c.font = "italic 156px Georgia,serif";
      c.fillText(t.to.city, 78, 720, 1260);
      c.font = "28px monospace";
      c.fillText(
        t.to.country.toUpperCase() + "    /    " + dateOf(t).toUpperCase(),
        87,
        807,
      );
      set(true);
    };
    return () => {
      alive = false;
    };
  }, [t]);
  useEffect(() => {
    const c = reverse.current!.getContext("2d")!;
    c.fillStyle = "#f5eddd";
    c.fillRect(0, 0, 1440, 900);
    c.strokeStyle = "#b19b77";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(818, 85);
    c.lineTo(818, 820);
    c.stroke();
    c.fillStyle = "#132638";
    c.font = "54px Georgia";
    c.fillText("From " + t.to.city, 76, 134, 690);
    c.font = "italic 37px Georgia";
    let row = 0,
      line = "";
    for (const ch of note || "A page from my journey to " + t.to.city + ".") {
      if (c.measureText(line + ch).width > 655 || ch === "\n") {
        c.fillText(line, 80, 230 + row * 53);
        row++;
        line = "";
      }
      if (row >= 9) break;
      if (ch !== "\n") line += ch;
    }
    c.fillText(line, 80, 230 + Math.min(row, 8) * 53);
    c.font = "28px monospace";
    c.fillText(profile.name || t.passenger, 80, 788, 640);
    c.strokeRect(1160, 85, 180, 194);
    c.strokeRect(1170, 95, 160, 174);
    c.fillStyle = guide(t)?.[7]||"#213946";
    c.font = "46px Georgia";
    c.fillText(t.to.code, 1196, 196);
    c.fillStyle = "#142131";
    c.font = "29px monospace";
    [
      t.to.city + ", " + t.to.country,
      dateOf(t),
      t.flight + "   /   " + t.from.code + " → " + t.to.code,
      t.studyMinutes + " min focus",
      t.subject,
    ].forEach((text, i) => {
      c.fillText(text, 885, 385 + i * 82, 465);
      c.fillRect(885, 401 + i * 82, 463, 1);
    });
    c.font = "22px Georgia";
    c.fillText("W A N D E R B O U N D", 885, 800);
  }, [note, t, profile.name]);
  function download() {
    const link = document.createElement("a");
    link.download = t.to.code + "-" + (back ? "message" : "postcard") + ".png";
    link.href = (back ? reverse : front).current!.toDataURL();
    link.click();
  }
  return (
    <div className="mail">
      <button
        className={"flip " + (back ? "flipped" : "")}
        onClick={() => flip(!back)}
        aria-label="Flip postcard"
      >
        <canvas ref={front} width="1440" height="900" />
        <canvas ref={reverse} width="1440" height="900" />
      </button>
      <div className="bookNav">
        <button onClick={() => flip(!back)}>Turn over</button>
        <button disabled={!ready} onClick={download}>
          Save {back ? "back" : "front"} as PNG ↓
        </button>
      </div>
      {back && (
        <textarea
          maxLength={140}
          rows={3}
          aria-label="Personal message"
          placeholder="A message to remember this visit…"
          value={note}
          onChange={(e) =>
            change({
              notes: {
                ...profile.notes,
                [destinationKey(t)]: e.target.value.replace(/\s+/g, " "),
              },
            })
          }
        />
      )}
    </div>
  );
}
export function Diary({ t, profile, change }: Personal) {
  const entry = profile.entries[t.id] ?? {
    studied: t.subject,
    topics: t.topic || "",
    reflections: "",
    concepts: "",
    questions: "",
    notes: t.notes || "",
    productivity: "",
  };
  const fields: Record<keyof Entry, string> = {
    studied: "What I studied",
    topics: "Topics completed",
    reflections: "Reflections",
    concepts: "Important concepts",
    questions: "Questions to revisit",
    notes: "Personal notes",
    productivity: "How productive did it feel?",
  };
  const edit = (key: keyof Entry, v: string) =>
    change({ entries: { ...profile.entries, [t.id]: { ...entry, [key]: v } } });
  return (
    <div className="diary">
      <small>
        {dateOf(t)}　/　{t.flight}　/　{t.studyMinutes} min
      </small>
      <h2>{t.to.city}</h2>
      {(Object.keys(fields) as (keyof Entry)[]).map((key) => (
        <label key={key}>
          {fields[key]}
          {key === "productivity" ? (
            <select
              value={entry[key]}
              onChange={(e) => edit(key, e.target.value)}
            >
              <option value="">Unrated</option>
              {["Distracted", "Mixed", "Steady", "Focused", "Very focused"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          ) : (
            <textarea
              rows={key === "reflections" ? 4 : 2}
              value={entry[key]}
              onChange={(e) => edit(key, e.target.value)}
            />
          )}
        </label>
      ))}
      <p>Entries save automatically on this device.</p>
    </div>
  );
}
