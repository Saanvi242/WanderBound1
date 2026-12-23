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

  await button("Departures");
  await p.getByLabel("Independent origin").selectOption("CDG");
  await click(".reading .primary");
  await p.waitForSelector(".intro");
  const a = await state();
  assert.equal(a.travel.location, "LHR");
  assert.equal(a.travel.from, "CDG");
  assert.equal(a.ledger.miles, 0);
  await click(".manual");
  await p.locator("dialog input").fill("London");
  await click(".row");
  await click(".result .primary");
  await click(".bookFoot .primary");
  p.on("dialog", (d) => d.accept());
  await button("Cancel flight");
  await p.waitForSelector(".result");
  await wait(350);
  const c = await state();
  assert.equal(c.log[0].status, "cancelled");
  assert.equal(c.ledger.order.length, 0);
  await p.evaluate(async () => {
    const { storeFlight } = await import("/src/ledger.ts");
    const { airports: a } = await import("/src/travel.ts");
    const { draft } = await import("/src/journey.ts");
    const t = {
      ...draft(a[0], a.at(-1), 5),
      focus: 300000,
      breakTime: 120000,
      status: "arrived",
      finished: Date.now(),
    };
    await storeFlight(t);
    await storeFlight(t);
  });
  await p.reload();
  await p.waitForSelector(".intro");
  await button("Travel Atlas");
  await shot("single", 2300);
  assert.equal(await p.locator(".marker[data-atlas=true]:visible").count(), 2);
  await p.locator("#SYD").click();
  await p.waitForSelector(".cityGuide");
  const result = await state();
  assert.equal(result.ledger.miles, 5);
  assert.equal(result.ledger.transactions.length, 1);
  assert.equal(result.travel.location, "SYD");
  assert.deepEqual(errors, []);
  console.log(
    "Independent origin, cancellation, break exclusion, duplicate completion and London–Sydney framing passed",
  );
} finally {
  await browser.close();
}
