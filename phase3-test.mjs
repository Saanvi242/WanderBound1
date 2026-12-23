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
  await click(".intro .primary");
  await p.waitForSelector(".result");
  const city = await p.locator(".details h2").textContent();
  await click(".result .primary");
  await p.locator(".formBody input[type=number]").fill("1");
  await p.getByLabel("Passenger").fill("Saanvi");
  await click(".steps button:nth-child(2)");
  await p.getByLabel("Subject").fill("Astrophysics");
  await click(".bookFoot .primary");
  await p.waitForSelector(".ticket");
  await click(".actions .primary");
  await click(".boarding .primary");
  await button("Follow");
  await shot("flight");
  await button("Journey");
  await button("Passport & travel archive");
  await shot("cover");
  await button("Open passport");
  await shot("empty", 1500);
  await button("Travel Atlas");
  await button("Show current journey");
  await shot("liveatlas", 1250);
  const current = JSON.parse(
    await p.locator(".planet canvas").getAttribute("data-pose"),
  )[3];
  await wait(1100);
  assert(
    JSON.parse(await p.locator(".planet canvas").getAttribute("data-pose"))[3] >
      current,
  );
  await button("Back to flight ×");
  await p.waitForSelector(".transport");
  assert((await p.locator(".readings strong").textContent()) < "00:58");
  await button("Global");
  await p.waitForSelector(".arrival", { timeout: 75000 });
  await shot("arrival", 1650);
  await click(".stampCTA");
  await shot("passport", 2480);
  let data = await state();
  const t = data.log[0];
  assert.equal(data.ledger.miles, 1);
  assert.equal(data.ledger.order.length, 1);
  assert.equal(data.travel.from, t.to.code);
  assert.equal(data.travel.location, t.to.code);
  assert.equal(await p.locator(".ink").count(), 1);
  await click(".impressions button");
  await shot("city", 1750);
  assert.equal(await p.locator(".cityCover h2").textContent(), city);
  await p.getByText("Postcard", { exact: false }).first().click();
  await shot("card");
  await button("Turn over");
  await p.getByLabel("Personal message").fill("A first flight to " + city);
  await shot("message");
  const dl = p.waitForEvent("download");
  await p.locator(".mail .bookNav button").last().click();
  console.log("postcard", (await dl).suggestedFilename());
  await button("My Collection");
  await button("Souvenirs");
  await click(".displayCase button");
  await shot("souvenir");
  await button("Travel Journal");
  await click(".record");
  await p.getByLabel("Reflections").fill("Explore spectroscopy next.");
  await shot("journal");
  await button("Membership");
  await shot("member");
  await button("Travel Atlas");
  await shot("atlas", 2200);
  assert.equal(
    await p.locator(".planet canvas").getAttribute("data-routes"),
    "1",
  );
  await button("Flight History");
  await click(".record");
  await p.locator(".rowLinks button").first().click();
  await p.getByLabel("Replay speed").selectOption("8");
  await shot("replay", 2100);
  await button("Original boarding pass");
  await p.waitForSelector(".ticket");
  await button("Close pass ×");
  await wait(6500);
  await p.reload();
  await p.waitForSelector(".intro");
  data = await state();
  assert.equal(data.ledger.miles, 1);
  assert.equal(data.ledger.order.length, 1);
  assert.equal(data.log.length, 1);
  assert.equal(
    data.profile.entries[t.id].reflections,
    "Explore spectroscopy next.",
  );
  assert.equal(data.profile.notes[t.to.code], "A first flight to " + city);
  assert.equal(await p.locator(".departure code").textContent(), t.to.code);
  await button("Departures");
  await click(".reading .record:nth-of-type(2)");
  await p.waitForSelector(".reservation");
  assert.match(
    await p.locator(".itinerary").innerText(),
    new RegExp(t.to.code + ".*", "s"),
  );
  console.log("return trip", await p.locator(".itinerary").innerText());
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("error", 100);
  console.log((await p.locator("body").innerText()).slice(0, 650));
  throw e;
} finally {
  await browser.close();
}
