import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on("pageerror", (e) => {
  console.log(e.stack?.slice(0, 600));
  errors.push(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") {
    console.log(m.text().slice(0, 600));
    errors.push(m.text());
  }
});
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
p.setDefaultTimeout(18000);
const wait = (n) => p.waitForTimeout(n);
const button = (name) => p.getByRole("button", { name, exact: true }).click();
const click = (sel) => p.locator(sel).first().click();
const shot = async (name) => {
  await wait(1050);
  await p.screenshot({ path: "/tmp/wb-" + name + ".jpg", quality: 88 });
  console.log(name, await pose());
};
const pose = () => p.locator("canvas").getAttribute("data-pose");
try {
  await p.goto("http://localhost:5173");
  await wait(2600);
  await click(".intro .primary");
  await p.waitForSelector(".result");
  await click(".result .primary");
  await shot("booking");
  await click(".dev input");
  await click(".steps button:nth-child(2)");
  await p.getByLabel("Subject").fill("Physics");
  await p.getByLabel("Objective").fill("Revise notes");
  await p.getByLabel("Checklist").fill("Solve three problems");
  await click(".steps button:nth-child(3)");
  for (const m of ["A320", "B737", "A350", "B787"]) {
    await p.locator(".formBody select").selectOption(m);
    await p.waitForSelector('canvas[data-aircraft="' + m + '"]');
    console.log("loaded", m);
  }
  await button("Seat 14K");
  await shot("fleet");
  await click(".bookFoot .primary");
  await shot("ticket");
  const download = p.waitForEvent("download");
  await button("Save pass as PNG ↓");
  console.log((await download).suggestedFilename());
  await click(".actions .primary");
  await click(".boarding .primary");
  await shot("global");
  await button("Follow");
  await shot("follow");
  await button("Pause");
  await wait(500);
  const frozen = await pose();
  await shot("pause");
  assert.equal(await pose(), frozen);
  await button("Resume");
  await wait(1500);
  assert.notEqual(await pose(), frozen);
  await button("Take a break");
  await wait(500);
  const stopped = await pose();
  await shot("break");
  assert.equal(await pose(), stopped);
  await button("Skip break");
  await button("Orbit");
  await p.mouse.move(650, 390);
  await p.mouse.down();
  await p.mouse.move(820, 410, { steps: 4 });
  await p.mouse.up();
  await shot("orbit");
  await button("Window");
  await shot("window");
  await button("Focus");
  await shot("focus");
  await button("Route");
  await shot("route");
  await p.reload();
  await p.waitForSelector(".transport");
  await shot("restored");
  await button("Resume");
  await p.waitForSelector(".arrival", { timeout: 60000 });
  await shot("arrival");
  await click(".arrival .primary");
  await button("Archive");
  await button("Flight History");
  assert.equal(await p.locator(".record").count(), 0);
  const ledger = await p.evaluate(async () => {
    const { get } = await import("/node_modules/idb-keyval/dist/index.js");
    return get("ledger");
  });
  assert.equal(ledger.miles, 0);
  assert.equal(ledger.order.length, 0);
  assert.equal(Object.keys(ledger.stamps).length, 0);
  assert.deepEqual(errors, []);
} catch (e) {
  await p.screenshot({ path: "/tmp/wb-error.jpg" });
  throw e;
} finally {
  await browser.close();
}
