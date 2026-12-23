import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const click = (sel) => p.locator(sel).first().click();
const shot = async (label) => {
  await p.waitForTimeout(800);
  await p.screenshot({ path: "/tmp/wb-" + label + ".jpg", quality: 93 });
};
try {
  await p.goto("http://localhost:5173");
  await click(".manual");
  await p.locator("dialog input").fill("Sydney");
  await click(".row");
  await click(".result .primary");
  await p.getByLabel("Journey type").selectOption("Realistic Flight");
  assert(await p.getByLabel("Required focus").isDisabled());
  await p.getByLabel("Journey type").selectOption("Multi-session Expedition");
  await shot("expedition");
  await click(".steps button:nth-child(3)");
  for (const id of ["A320", "B737", "A350", "B787"]) {
    await p.locator(".formBody select").selectOption(id);
    await p.waitForSelector('canvas[data-aircraft="' + id + '"]');
    await shot(id);
  }
  await click(".bookFoot .primary");
  await click(".actions .primary");
  await click(".boarding .primary");
  await p.getByText("Pause", { exact: true }).click();
  await shot("longhaul");
  const pose = await p.locator("canvas").getAttribute("data-pose");
  await p.mouse.move(740, 420);
  await p.mouse.down();
  await p.mouse.move(900, 500, { steps: 4 });
  await p.mouse.up();
  await p.mouse.wheel(0, -180);
  await shot("rotate");
  assert.equal(await p.locator("canvas").getAttribute("data-pose"), pose);
  await p.getByText("Follow", { exact: true }).click();
  await shot("return");
  await p.getByText("Journey", { exact: true }).click();
  await p.getByText("Suspend and exit").click();
  await p.waitForSelector(".result");
  await p.getByRole("button", { name: "My Flight", exact: true }).click();
  await p.waitForSelector(".transport");
  await p.getByText("Resume", { exact: true }).click();
  await p.waitForTimeout(1400);
  assert.notEqual(await p.locator("canvas").getAttribute("data-pose"), pose);
  assert.deepEqual(errors, []);
  console.log("Fleet, interactivity, suspension and resume passed");
} finally {
  await browser.close();
}
