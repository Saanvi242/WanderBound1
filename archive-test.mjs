import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") {
    console.log(m.text().slice(0, 400));
    errors.push(m.text());
  }
});
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
p.setDefaultTimeout(12000);
const wait = (ms) => p.waitForTimeout(ms);
const click = (s) => p.locator(s).first().click();
const button = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const shot = async (name, ms = 1000) => {
  await wait(ms);
  await p.screenshot({ path: "/tmp/p3-" + name + ".jpg", quality: 91 });
  console.log(name);
};
const state = () =>
  p.evaluate(async () => {
    const { get } = await import("/node_modules/idb-keyval/dist/index.js");
    return {
      log: await get("log"),
      ledger: await get("ledger"),
      travel: await get("travel"),
      profile: await get("profile"),
    };
  });
try {
  await p.goto("http://localhost:5173");
  await p.waitForSelector(".intro");

  await p.evaluate(async () => {
    const { set } = await import("/node_modules/idb-keyval/dist/index.js");
    const { airports: a } = await import("/src/travel.ts");
    const { draft } = await import("/src/journey.ts");
    const samples = [...a, a[0], a[1]].map((to, i) => ({
      ...draft(a[(i + 14) % 15], to, 25),
      passenger: "Saanvi",
      subject: i % 2 ? "Physics" : "History",
      status: "arrived",
      focus: 1500000,
      finished: Date.now() - 86400000 * (16 - i),
    }));
    const cancelled = {
      ...draft(a[0], a[1], 60),
      status: "cancelled",
      focus: 3600000,
    };
    const preview = {
      ...draft(a[0], a[1], 15),
      status: "arrived",
      focus: 45000,
      finished: Date.now(),
      preview: true,
    };
    await set("log", [preview, cancelled, ...samples.reverse()]);
    await set("travel", { from: "EDI" });
  });
  await p.reload();
  await p.waitForSelector(".intro");
  const d = await state();
  assert.equal(d.ledger.miles, 425);
  assert.equal(d.ledger.countries.length, 13);
  assert.equal(d.ledger.continents.length, 6);
  assert.equal(Object.keys(d.ledger.cities).length, 15);
  assert.equal(d.ledger.cities.LHR.visits.length, 2);
  assert.equal(d.ledger.transactions.length, 17);
  await p.evaluate(async (t) => {
    const { storeFlight } = await import("/src/ledger.ts");
    await Promise.all([
      storeFlight(t),
      storeFlight(t),
      storeFlight({ ...t, status: "paused" }),
    ]);
  }, d.log[2]);
  assert.deepEqual((await state()).ledger, d.ledger);
  await button("Passport");
  await shot("profileCover");
  await button("Open passport");
  await shot("four", 1500);
  await p.keyboard.press("ArrowRight");
  await shot("next");
  await button("Edit profile");
  await p.getByLabel("Display name").fill("Traveller One");
  await p.getByLabel("Home airport").selectOption("CDG");
  await button("Done");
  await button("Travel Atlas");
  await shot("fullatlas", 2200);
  await p.getByLabel("Route type").selectOption("Domestic");
  await shot("domestic", 1800);
  console.log("domestic", await p.locator(".atlasPanel").innerText());
  await p.getByLabel("Period").selectOption("This week");
  await p.getByLabel("Subject", { exact: true }).selectOption("History");
  await p.getByLabel("Continent").selectOption("Asia");
  await wait(300);
  assert.equal(
    await p.locator(".planet canvas").getAttribute("data-routes"),
    "0",
  );
  await button("My Collection");
  await button("Souvenirs");
  assert.equal(await p.locator(".displayCase button").count(), 15);
  await shot("objects");
  await button("Postcards");
  await shot("postcards");
  await button("Stamps");
  await shot("stamps");
  await button("Flight History");
  await button("Compact");
  await p.locator(".find input").fill("physics");
  await shot("history");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByLabel("Travel sections").selectOption("Passport");
  await button("Open passport");
  await shot("mobile");
  await p.getByLabel("Travel sections").selectOption("Travel Atlas");
  await shot("mobileatlas");
  await p.getByLabel("Travel sections").selectOption("My Collection");
  await button("Souvenirs");
  await shot("mobileobjects");
  await p.reload();
  await p.waitForSelector(".intro");
  assert.equal((await state()).profile.home, "CDG");
  assert.equal((await state()).ledger.miles, 425);
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("fixtureerror", 100);
  console.log((await p.locator("body").innerText()).slice(0, 650));
  throw e;
} finally {
  await browser.close();
}
