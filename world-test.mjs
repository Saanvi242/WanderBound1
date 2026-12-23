import { chromium } from "playwright";
import assert from "node:assert/strict";
import { plan } from "./schedule-test.mjs";

const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("pageerror", (e) => {
  console.log("PAGEERROR:", e.message);
  errors.push(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") {
    console.log("CONSOLE ERROR:", m.text().slice(0, 400));
    errors.push(m.text());
  }
});
p.on("response", (r) => {
  if (r.status() >= 400 && !r.url().includes("/api/schedules"))
    errors.push(r.url());
});
p.setDefaultTimeout(15000);
const wait = (ms) => p.waitForTimeout(ms);
const click = (s) => p.locator(s).first().click();
const button = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const shot = async (name, ms = 900) => {
  await wait(ms);
  await p.screenshot({ path: "/tmp/ex-" + name + ".jpg", quality: 90 });
  console.log("shot:", name);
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
  await p.addInitScript(() => {
    let offset = 0;
    const now = performance.now.bind(performance);
    performance.now = () => now() + offset;
    window.step = (n) => (offset += n);
  });
  await p.route("**/api/schedules?*", async (r) => {
    const url = new URL(r.request().url());
    const ok =
      url.searchParams.get("from") === "PEK" &&
      url.searchParams.get("to") === "AUS";
    await r.fulfill({
      json: {
        offers: ok ? [{ ...plan, source: "Test · SerpApi example" }] : [],
      },
    });
  });

  // 1. Explore screen
  await p.goto("http://localhost:5173");
  await p.waitForSelector(".exploreTop");
  await shot("01-explore", 2000);

  // 2. London -> Tokyo editorial Reveal
  await button("Choose a destination");
  await p.locator("dialog input").fill("HND");
  await p.locator("dialog .row").filter({ hasText: "HND" }).first().click();
  await p.waitForSelector(".revealScreen");
  assert.match(await p.locator(".revealScreen").innerText(), /Tokyo, Japan/);
  assert.match(await p.locator(".revealScreen").innerText(), /12h 5m/);
  await shot("02-reveal-tokyo", 1400);
  await p.getByLabel("Back to explore").click();

  // 3. London -> Lima realistic duration check (12h 40m Estimated, NOT 2h)
  await button("Choose a destination");
  await p.locator("dialog input").fill("LIM");
  await p.locator("dialog .row").filter({ hasText: "LIM" }).first().click();
  await p.waitForSelector(".revealScreen");
  const limText = await p.locator(".revealScreen").innerText();
  assert.match(limText, /12h 40m/);
  assert.match(limText, /Estimated/i);
  await shot("03-reveal-lima", 1000);
  await p.getByLabel("Back to explore").click();

  // 4. Verified connecting itinerary (PEK -> ICN -> SFO -> AUS)
  await button("Change departure →");
  await p.getByLabel("Departure city", { exact: true }).fill("PEK");
  await click(".picker .row");
  await button("Done");
  await button("Choose a destination");
  await p.locator("dialog input").fill("AUS");
  await p
    .locator("dialog .row")
    .filter({ hasText: "Austin, United States" })
    .filter({ hasText: "AUS" })
    .first()
    .click();
  await p.waitForSelector(".revealScreen");
  await wait(700);
  assert.match(
    await p.locator(".revealScreen").innerText(),
    /Verified schedule/i,
  );

  // 5. Physical Boarding Pass
  await button("Prepare for departure");
  await p.waitForSelector(".boardingStage");
  await p.getByLabel("Passenger").fill("Test Traveller");
  await p.getByLabel("Subject").fill("Artificial Intelligence");
  await p.getByLabel("Objective").fill("Transformers architecture");
  await shot("04-boarding-pass", 1200);

  // 6. Takeoff cinematic -> Passenger Window mode
  await button("Board your flight");
  await p.waitForSelector(".takeoffOverlay");
  await shot("05-takeoff", 1600);
  await button("Skip");
  await p.waitForSelector(".cabinStage");
  await shot("06-window-default", 1100);

  // View popover -> Golden Hour atmosphere
  await p.getByLabel("Change view").click();
  await p.locator(".atmoTile").filter({ hasText: "Golden Hour" }).click();
  await shot("07-window-sunset", 1200);
  await p.locator(".popover .close").click();

  // Ambient sound popover
  await p.getByLabel("Ambient audio").click();
  await shot("08-sound-popover", 500);
  await p.locator(".popover .close").click();

  // Study pad popover
  await p.getByLabel("Study pad").click();
  await p.getByLabel("Study notes").fill("Scaled dot-product attention notes.");
  await shot("09-study-pad", 500);
  await p.locator(".popover .close").click();

  // Globe View + progress sync + pause + reload
  await p.getByLabel("Change view").click();
  await p.locator(".viewRow").filter({ hasText: "Globe View" }).click();
  await p.locator(".popover .close").click();
  await shot("10-globe-view", 1600);
  const pose = async () =>
    JSON.parse(await p.locator(".planet canvas").getAttribute("data-pose"));
  const step = async (min) => {
    await p.evaluate((n) => window.step(n * 60000), min);
    await wait(850);
  };
  await step(65);
  await p.getByLabel("Pause").click();
  await wait(450);
  assert(Math.abs((await pose())[3] - 0.5) < 0.02);
  await p.reload();
  await p.waitForSelector(".flightUI");
  await wait(1200);
  assert(Math.abs((await pose())[3] - 0.5) < 0.02);
  await p.getByLabel("Resume").click();

  // Exterior 3D Aircraft View
  await p.getByLabel("Change view").click();
  await p.locator(".viewRow").filter({ hasText: "Exterior View" }).click();
  await p.locator(".popover .close").click();
  await shot("11-exterior-view", 1600);

  // Focus Break (pauses progress!)
  await p.getByLabel("Take a break").click();
  await p.waitForSelector(".breakCard");
  await shot("12-break", 600);
  const beforeBreak = await pose();
  await step(2);
  assert(Math.abs(beforeBreak[3] - (await pose())[3]) < 0.001);
  await button("Resume studying");

  // Connection layover & reload
  await step(66);
  await p.waitForSelector(".breakCard");
  await shot("13-connection", 700);
  await p.reload();
  await p.waitForSelector(".breakCard");
  await click(".breakCard .champagneBtn");
  await step(315);
  await p.getByLabel("Change view").click();
  await p.locator(".viewRow").filter({ hasText: "Globe View" }).click();
  await p.locator(".popover .close").click();
  await wait(1000);
  assert(Math.abs((await pose())[3] - 0.5) < 0.02);

  // Complete final leg -> Landing -> Arrival
  await step(321);
  await click(".breakCard .champagneBtn");
  await step(211);
  await p.waitForSelector(".landingOverlay, .arrivalScreen");
  await wait(3400);
  await p.waitForSelector(".arrivalScreen");
  await shot("14-arrival", 1000);

  const data = await state();
  assert.equal(data.ledger.miles, 975);
  assert.equal(data.travel.location, "AUS");

  // Passport hub + Travel Atlas
  await button("Collect your passport stamp");
  await p.waitForSelector(".passportStage");
  await shot("15-passport", 2000);
  await p.getByRole("tab", { name: "Travel Atlas" }).click();
  await shot("16-atlas", 1700);
  assert.equal(
    await p.locator(".planet canvas").getAttribute("data-routes"),
    "3",
  );

  // Editorial Journal memories
  await click(".shelfLinks button:nth-child(4)");
  await p.waitForSelector(".memoryGrid");
  await shot("17-journal", 800);

  // Mobile responsive captures
  await p.setViewportSize({ width: 390, height: 844 });
  await click(".shelfExit");
  await p.waitForSelector(".exploreTop");
  await shot("18-mobile-explore", 1300);

  // Mobile boarding pass check
  await wait(800);
  await button("Choose a destination");
  await p.locator("dialog input").fill("HND");
  await p.locator("dialog .row").filter({ hasText: "HND" }).first().click();
  await p.waitForSelector(".revealScreen", { timeout: 20000 });
  await button("Prepare for departure");
  await p.waitForSelector(".boardingStage");
  await shot("19-mobile-pass", 900);

  assert.deepEqual(errors, []);
  console.log("ALL EXACT VISUAL REDESIGN E2E TESTS PASSED");
} finally {
  await browser.close();
}
