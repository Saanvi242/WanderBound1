import { Schedule } from "./discovery";
import { useState, useRef } from "react";
import { duration, type Trip } from "./journey";

export function Pass({ t: journey }: { t: Trip }) {
  const [index, select] = useState(journey.legIndex || 0);
  const plan = journey.plan,
    l = plan?.legs[index];
  const t = l
    ? {
        ...journey,
        from: l.from,
        to: l.to,
        flight: l.flight || "WB",
        estimatedMinutes: l.minutes,
      }
    : journey;
  const ref = useRef<SVGSVGElement>(null);

  const seatKind = ["A", "F", "K"].includes(t.seat.slice(-1))
    ? "Window"
    : ["B", "E", "J"].includes(t.seat.slice(-1))
      ? "Middle"
      : "Aisle";

  const durationLabel = t.preview
    ? "45 sec preview"
    : journey.studyMinutes !== (plan?.total ?? t.estimatedMinutes)
      ? duration(journey.studyMinutes) + " focus"
      : duration(plan?.total ?? t.estimatedMinutes);

  async function download() {
    const img = new Image();
    img.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(ref.current!));
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 2100;
    canvas.height = 1040;
    canvas.getContext("2d")!.drawImage(img, 0, 0, 2100, 1040);
    const a = document.createElement("a");
    a.download = "WanderBound-" + t.id.slice(0, 8) + "-" + (index + 1) + ".png";
    a.href = canvas.toDataURL();
    a.click();
  }

  function item(x: number, y: number, label: string, value: string, max = 270) {
    return (
      <g transform={`translate(${x} ${y})`}>
        <text
          fontFamily="Arial, sans-serif"
          fontSize="10"
          letterSpacing="2"
          fill="#637873"
        >
          {label.toUpperCase()}
        </text>
        <text
          y="25"
          fontFamily="Georgia, serif"
          fontSize={Math.min(20, max / Math.max(1, value.length * 0.56))}
          fill="#263E3E"
        >
          {value}
        </text>
      </g>
    );
  }

  return (
    <div className="ticket">
      {plan && plan.legs.length > 1 && (
        <>
          <div className="stub">
            {plan.legs.map((a, i) => (
              <button
                key={i}
                aria-pressed={index === i}
                onClick={() => select(i)}
              >
                Leg {i + 1} · {a.from.code} → {a.to.code}
              </button>
            ))}
          </div>
          <details>
            <summary>
              Full itinerary · {journey.to.city} · {duration(plan.total)}
            </summary>
            <Schedule plan={plan} />
          </details>
        </>
      )}

      <svg
        xmlns="http://www.w3.org/2000/svg"
        ref={ref}
        viewBox="0 0 840 416"
        width="840"
        height="416"
        fill="#263E3E"
      >
        <defs>
          <pattern
            id="linen"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <rect width="8" height="8" fill="#F4EFE4" />
            <path
              d="M0 4H8M4 0V8"
              stroke="#C9BFA9"
              strokeOpacity=".16"
              strokeWidth=".6"
            />
          </pattern>
          <clipPath id="ticketCut">
            <path d="M22 0H818Q840 0 840 22V284a16 16 0 0 0 0 32V394Q840 416 818 416H22Q0 416 0 394V316a16 16 0 0 0 0-32V22Q0 0 22 0Z" />
          </clipPath>
        </defs>

        <g clipPath="url(#ticketCut)">
          <rect width="840" height="416" fill="url(#linen)" />
          <rect width="840" height="5" fill="#D6BC8C" />

          {/* Header */}
          <text
            x="48"
            y="46"
            fontFamily="Georgia, serif"
            fontSize="20"
            letterSpacing="4"
            fill="#263E3E"
          >
            WANDERBOUND
          </text>
          <text
            x="48"
            y="64"
            fontFamily="Arial, sans-serif"
            fontSize="9.5"
            letterSpacing="2.2"
            fill="#637873"
          >
            BOARDING PASS · FOCUS CLASS
          </text>
          <path
            transform="translate(768 28) scale(1.1)"
            fill="#637873"
            d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
          />

          {/* Large Airport Codes + Curved Dashed Route */}
          <text
            x="48"
            y="142"
            fontFamily="Georgia, serif"
            fontSize="66"
            letterSpacing="2"
            fill="#263E3E"
          >
            {t.from.code}
          </text>
          <text
            x="48"
            y="164"
            fontFamily="Arial, sans-serif"
            fontSize="13.5"
            fill="#556B67"
          >
            {t.from.city}
          </text>

          <path
            d="M236 122Q420 68 604 122"
            fill="none"
            stroke="#8CA099"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <g transform="translate(409 83) rotate(90) scale(0.95)">
            <path
              fill="#263E3E"
              d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
            />
          </g>

          <text
            x="792"
            y="142"
            textAnchor="end"
            fontFamily="Georgia, serif"
            fontSize="66"
            letterSpacing="2"
            fill="#263E3E"
          >
            {t.to.code}
          </text>
          <text
            x="792"
            y="164"
            textAnchor="end"
            fontFamily="Arial, sans-serif"
            fontSize="13.5"
            fill="#556B67"
          >
            {t.to.city}
          </text>

          <line
            x1="48"
            y1="186"
            x2="792"
            y2="186"
            stroke="#D6CBB7"
            strokeWidth="1"
          />

          {/* Two-column details */}
          {item(48, 212, "Passenger", t.passenger, 330)}
          {item(452, 212, "Focus subject", t.subject, 330)}

          {item(48, 260, "Seat", `${t.seat} · ${seatKind}`, 180)}
          {item(246, 260, "Class", "Focus Class", 160)}
          {item(452, 260, "Flight duration", durationLabel, 175)}
          {item(654, 260, "Journey", t.id.slice(0, 8), 140)}

          {/* Perforated divider */}
          <line
            x1="28"
            y1="300"
            x2="812"
            y2="300"
            stroke="#BFB39B"
            strokeWidth="1.2"
            strokeDasharray="6 6"
          />

          {/* Decorative barcode */}
          <g transform="translate(260 322)">
            {Array.from({ length: 82 }, (_, i) => (
              <rect
                key={i}
                x={i * 3.9}
                y="0"
                height="40"
                fill="#263E3E"
                opacity="0.88"
                width={
                  0.9 + ((t.id.charCodeAt(i % 8) * 19 + i * 11) % 7) * 0.24
                }
              />
            ))}
          </g>

          <text
            x="420"
            y="385"
            textAnchor="middle"
            fontFamily="Arial, sans-serif"
            fontSize="10"
            letterSpacing="3"
            fill="#637873"
          >
            YOUR JOURNEY BEGINS WITH FOCUS
          </text>
          <text
            x="420"
            y="402"
            textAnchor="middle"
            fontFamily="Arial, sans-serif"
            fontSize="8.5"
            letterSpacing="1.4"
            fill="#8D9C97"
          >
            {t.preview
              ? "DEVELOPER PREVIEW · VIRTUAL STUDY TICKET"
              : "VIRTUAL STUDY BOARDING PASS · NOT VALID FOR TRAVEL"}
          </text>
        </g>
      </svg>

      <div className="portrait">
        <div className="pHead">
          <span>WANDERBOUND</span>
          <span>FOCUS CLASS</span>
        </div>
        <div className="pRoute">
          <div>
            <strong>{t.from.code}</strong>
            <span>{t.from.city}</span>
          </div>
          <span className="pPlane">✈</span>
          <div>
            <strong>{t.to.code}</strong>
            <span>{t.to.city}</span>
          </div>
        </div>
        <div className="pGrid">
          <div>
            <small>Passenger</small>
            <span>{t.passenger}</span>
          </div>
          <div>
            <small>Focus subject</small>
            <span>{t.subject}</span>
          </div>
          <div>
            <small>Seat</small>
            <span>
              {t.seat} · {seatKind}
            </span>
          </div>
          <div>
            <small>Duration</small>
            <span>{durationLabel}</span>
          </div>
        </div>
        <div className="pFoot">
          <div className="barcode" />
          <small>YOUR JOURNEY BEGINS WITH FOCUS</small>
        </div>
      </div>

      <button className="subtleLink passSave" onClick={download}>
        Save pass as image
      </button>
    </div>
  );
}
