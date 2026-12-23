import { estimate, estimated, duration, fleet, type Trip } from "./journey";
import { Pass } from "./pass";

const presets = [
  [25, "25m"],
  [45, "45m"],
  [60, "1h"],
  [90, "1.5h"],
  [120, "2h"],
] as const;

export function Reserve({
  locked,
  inspect,
  t,
  change,
  confirm,
  subjects,
  sound,
  toggleSound,
  announcements,
  toggleAnnouncements,
}: {
  locked: boolean;
  inspect: (value: boolean) => void;
  t: Trip;
  change: (t: Trip) => void;
  confirm: (t: Trip) => void;
  subjects: string[];
  sound: boolean;
  toggleSound: () => void;
  announcements: boolean;
  toggleAnnouncements: () => void;
}) {
  const edit = (patch: Partial<Trip>) => change({ ...t, ...patch });
  const isEst = estimated(t.plan);
  const fullFlight = t.plan?.total || t.estimatedMinutes;

  function setFocusMinutes(mins: number) {
    if (!t.plan || !isEst) return;
    const clamped = Math.min(1440, Math.max(1, Math.round(mins)));
    edit({
      studyMinutes: clamped,
      plan: estimate(t.from, t.plan.legs[0].to, t.plan.date, clamped),
    });
  }

  return (
    <div className="boardingStage">
      <div className="ticketWrap">
        <Pass t={t} />
      </div>

      <div className="quickTicketBar">
        <label>
          <span>Passenger</span>
          <input
            aria-label="Passenger"
            placeholder="Your name"
            value={t.passenger}
            maxLength={32}
            onChange={(e) => edit({ passenger: e.target.value })}
          />
        </label>
        <label>
          <span>Study subject</span>
          <input
            aria-label="Subject"
            list="subjects"
            value={t.subject}
            maxLength={36}
            onChange={(e) => edit({ subject: e.target.value })}
          />
        </label>
        <datalist id="subjects">
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </datalist>
        <label>
          <span>Study goal (optional)</span>
          <input
            aria-label="Objective"
            placeholder="What will you focus on?"
            value={t.goal}
            maxLength={120}
            onChange={(e) => edit({ goal: e.target.value })}
          />
        </label>
      </div>

      <div className="boardingActionRow">
        <button
          className="champagneBtn boardMainBtn"
          disabled={
            !Number.isInteger(t.studyMinutes) ||
            t.studyMinutes < 1 ||
            t.studyMinutes > 1440 ||
            !t.plan ||
            t.studyMinutes !== t.plan.focus
          }
          onClick={() =>
            confirm({
              ...t,
              date: new Date().toISOString(),
              passenger: t.passenger.trim() || "Guest",
              subject: t.subject.trim() || "Independent study",
              tasks: t.tasks.filter((x) => x.trim()),
            })
          }
        >
          Board your flight
        </button>

        <details
          className="ticketOptions"
          onToggle={(e) => inspect(e.currentTarget.open)}
        >
          <summary>Seat, duration &amp; flight options</summary>
          <div className="ticketOptionsGrid">
            {isEst && t.plan && (
              <div className="optBlock">
                <span className="optLabel">
                  Focus duration · {duration(fullFlight)} est. flight
                </span>
                <div className="pillGroup">
                  <button
                    className={t.studyMinutes === fullFlight ? "chosen" : ""}
                    onClick={() => setFocusMinutes(fullFlight)}
                  >
                    Full flight
                  </button>
                  {presets.map(([m, label]) => (
                    <button
                      key={m}
                      className={t.studyMinutes === m ? "chosen" : ""}
                      onClick={() => setFocusMinutes(m)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="inlineNum">
                  Custom minutes
                  <input
                    aria-label="Study duration (min)"
                    type="number"
                    min={1}
                    max={1440}
                    value={t.studyMinutes || ""}
                    onChange={(e) => {
                      if (e.target.value === "") {
                        edit({ studyMinutes: 0 });
                        return;
                      }
                      const val = Math.round(+e.target.value);
                      if (!Number.isFinite(val)) return;
                      setFocusMinutes(val);
                    }}
                  />
                </label>
              </div>
            )}

            <div className="optBlock">
              <span className="optLabel">Seat &amp; aircraft</span>
              <div className="pillGroup">
                {(
                  [
                    ["12A", "12A · Window"],
                    ["14K", "14K · Window"],
                    ["12C", "12C · Aisle"],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    className={t.seat === code ? "chosen" : ""}
                    onClick={() => edit({ seat: code })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <select
                aria-label="Aircraft"
                value={t.model}
                onChange={(e) =>
                  edit({
                    visualOverride: true,
                    model: e.target.value as Trip["model"],
                  })
                }
              >
                {Object.entries(fleet).map(([id, [name]]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="optBlock">
              <span className="optLabel">Ambience</span>
              <label>
                Cabin sound
                <input
                  type="checkbox"
                  checked={sound}
                  onChange={toggleSound}
                />
              </label>
              <label>
                Cabin announcements
                <input
                  type="checkbox"
                  checked={announcements}
                  onChange={toggleAnnouncements}
                />
              </label>
              {import.meta.env.DEV && !locked && (
                <label className="dev">
                  Preview flight (45s)
                  <input
                    type="checkbox"
                    checked={t.preview}
                    onChange={(e) => edit({ preview: e.target.checked })}
                  />
                </label>
              )}
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
