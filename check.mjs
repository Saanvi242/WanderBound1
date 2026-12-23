import assert from "node:assert/strict";
const errors = [];
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
p.on("pageerror", (e) => errors.push(e.stack));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await p.goto("http://localhost:5173");
await p.waitForTimeout(3500);
await p.screenshot({ path: "/tmp/home.jpg" });
console.log(await p.locator("#coords").textContent());
p.setDefaultTimeout(15000);
await p.mouse.move(870, 370);
await p.mouse.down();
await p.mouse.move(1030, 390, { steps: 5 });
await p.mouse.up();
await p.waitForTimeout(500);
console.log("drag", await p.locator("#coords").textContent());
await p.getByLabel("Zoom in", { exact: true }).click();
await p.waitForTimeout(800);
await p.screenshot({ path: "/tmp/zoom.jpg" });
await p.locator(".settings").click();
await p.locator("dialog select").nth(1).selectOption("Domestic");
await p.getByText("Done", { exact: true }).click();
await p.locator(".primary").click();
await p.waitForSelector(".result");
await p.waitForTimeout(1200);
assert.equal(await p.locator("h2").textContent(), "Edinburgh");
console.log(
  "arrival",
  await p.locator("#coords").textContent(),
  await p.locator("h2").textContent(),
);
await p.screenshot({ path: "/tmp/result.jpg" });
await p.locator(".primary").click();
await p.waitForTimeout(400);
await p.reload();
await p.waitForSelector(".result");
assert.match(await p.locator(".details").innerText(), /Edinburgh/);
console.log("restored", await p.locator(".details").innerText());
await p.getByLabel("Back to explore").click();
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(2200);
await p.screenshot({ path: "/tmp/mobile.jpg" });
await p.locator(".manual").click();
await p.locator("input").fill("tokyo");
await p.locator(".row").click();
await p.waitForSelector(".result");
assert.equal(await p.locator("h2").textContent(), "Tokyo");
console.log("manual", await p.locator("h2").textContent());
await p.emulateMedia({ reducedMotion: "reduce" });
await p.setViewportSize({ width: 1280, height: 800 });
await p.locator(".settings").click();
assert.equal(await p.locator("dialog select").nth(1).inputValue(), "Domestic");
console.log("region", await p.locator("dialog select").nth(1).inputValue());
await p.locator("dialog select").last().selectOption("1");
await p.getByText("Done", { exact: true }).click();
await p.waitForTimeout(2500);
await p.screenshot({ path: "/tmp/low.jpg" });
await p.getByLabel("Back to explore").click();
await p.locator(".primary").click();
await p.waitForSelector(".result");
console.log("reduced", await p.locator("h2").textContent());
await browser.close();
assert.deepEqual(errors, []);
