import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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

  await click(".manual");
  await p.locator("dialog input").fill("Tokyo");
  await click(".row");
  await p.waitForSelector(".result");
  await click(".result .primary");
  await p.locator(".formBody input[type=number]").fill("1");
  await p.getByLabel("Passenger").fill("Saanvi");
  await click(".steps button:nth-child(2)");
  await p.getByLabel("Subject").fill("Physics");
  await p.getByLabel("Objective").fill("Review notes");
  await click(".steps button:nth-child(3)");
  await button("Seat 14K");
  await shot("a350");
  await click(".bookFoot .primary");
  await shot("realpass");
  await p.reload();
  await p.waitForSelector(".ticket");
  await button("Modify");
  await click(".bookFoot .primary");
  await click(".actions .primary");
  await shot("boarding");
  await p.waitForSelector(".transport");
  await button("Follow");
  await shot("realflight");
  await button("Checklist");
  await click(".drawer input[type=checkbox]");
  await click(".drawer .close");
  await button("Audio");
  await click(".drawer input[type=checkbox]");
  await click(".drawer input[type=checkbox]");
  await click(".drawer .close");
  await button("Pause");
  await wait(800);
  const x = JSON.parse(await pose());
  await p.reload();
  await p.waitForSelector(".transport");
  await p.waitForSelector("canvas[data-aircraft]");
  await wait(800);
  const y = JSON.parse(await pose());
  console.log("paused reloaded", x, y);
  assert(Math.abs(x[3] - y[3]) < 0.001);
  await button("Resume");
  await wait(7500);
  await shot("airborne");
  await button("Global");
  await shot("realtime");
  await button("Route");
  await shot("realtimeRoute");
  await p.waitForSelector(".arrival", { timeout: 70000 });
  await shot("realarrival");
  await click(".arrival .primary");
  await p.reload();
  await p.waitForSelector(".intro");
  assert.match(await p.locator(".departure").innerText(), /Tokyo/);
  await button("Archive");
  await button("Flight History");
  assert.equal(await p.locator(".record").count(), 1);
  await click(".record");
  assert.match(
    (await p
      .locator(".ticket")
      .innerText()
      .catch(() => "")) + (await p.locator(".ticket").textContent()),
    /ARRIVED/,
  );
  await shot("archive");
  assert.deepEqual(errors, []);
} catch (e) {
  await p.screenshot({ path: "/tmp/wb-error.jpg" });
  throw e;
} finally {
  await browser.close();
}
