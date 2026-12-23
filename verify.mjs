import assert from "node:assert/strict";
import { airports, distance } from "./src/travel.ts";
import { route } from "./src/path.ts";
import { draft, estimate, advance, ratio, pause } from "./src/journey.ts";
import { readFileSync } from "node:fs";
for (const m of ["A320", "A350", "B737", "B787"]) {
  const data = readFileSync("public/fleet/" + m + "_nologo.glb");
  assert.equal(data.readUInt32LE(8), data.length);
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
  assert.ok(json.meshes.length);
}
for (const a of airports)
  for (const b of airports)
    if (a !== b) {
      const r = route(a, b);
      for (let i = 0; i <= 100; i++) {
        const s = r.sample(i / 100);
        assert(Math.abs(distance(a, s) - (r.km * i) / 100) <= 1);
        assert(s.alt >= 0 && Number.isFinite(s.heading));
      }
      assert(distance(b, r.sample(1)) === 0);
    }
assert.equal(
  Math.abs(route({ lat: 0, lon: 170 }, { lat: 0, lon: -170 }).sample(0.5).lon),
  180,
);
assert(
  route({ lat: 80, lon: 0 }, { lat: 80, lon: 180 }).sample(0.5).lat > 89.99,
);
const plan = (from, to, minutes) => ({
  legs: [
    {
      from,
      to,
      depart: "2026-01-01 09:00",
      arrive: "2026-01-01 11:00",
      minutes,
      layover: 0,
    },
  ],
  focus: minutes,
  total: minutes,
  date: "2026-01-01",
  source: "Verify",
  retrieved: new Date().toISOString(),
});
let t = {
  ...draft(airports[0], airports[1], plan(airports[0], airports[1], 120)),
  status: "studying",
  nextStop: 1800000,
  block: 30,
};
t = advance(t, 1803000);
assert.equal(ratio(t), 0.25);
assert.equal(t.breakTime, 3000);
assert.equal(advance(pause(t), 5000).focus, t.focus);
assert.equal(advance(t, 500000).status, "paused");
console.log(
  "Four GLBs, 210 routes, date line, pole and focus/break accounting passed",
);
const x = {
  ...draft(airports[0], airports[1], plan(airports[0], airports[1], 60)),
  plan: undefined,
  nextStop: 1500000,
  block: 25,
  status: "studying",
  mode: "Multi-session Expedition",
};
assert.equal(advance(x, 9000000).status, "paused");
assert.equal(advance(x, 9000000).focus, 1500000);
const y = { ...x, status: "studying", nextStop: 3600000, block: 0 };
const arrived = advance(y, 7200000);
assert.equal(arrived.status, "arrived");
assert.equal(advance(arrived, 7000), arrived);
const preview = { ...y, preview: true, nextStop: 45000 };
assert.equal(advance(preview, 45000).status, "arrived");
const est = estimate(airports[0], airports[1], "2026-12-30");
assert(est.focus >= 5 && est.legs.length === 1 && est.source.startsWith("Estimated"));
console.log("Expedition, completion cap, repeat tick and preview passed");
