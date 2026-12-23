import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.setDefaultTimeout(15000);
const click = (s) => p.locator(s).first().click();
const shot = async (n) => {
  await p.waitForTimeout(800);
  await p.screenshot({ path: "/tmp/wb-mobile" + n + ".jpg" });
};
try {
  await p.goto("http://localhost:5173");
  await click(".manual");
  await p.locator("dialog input").fill("Paris");
  await click(".row");
  await click(".result .primary");
  await shot("book");
  await click(".dev input");
  await click(".steps button:nth-child(2)");
  await p.getByLabel("Break every").selectOption("1");
  await click(".steps button:nth-child(3)");
  await shot("seat");
  await click(".bookFoot .primary");
  await shot("pass");
  await click(".actions .primary");
  await click(".boarding .primary");
  await shot("global");
  await click(".views button:nth-child(3)");
  await shot("aircraft");
  await p.waitForSelector(".rest", { timeout: 23000 });
  await shot("rest");
  await p.getByText("Extend 1 min").click();
  await p.getByText("Skip break").click();
  await p.getByText("Journey", { exact: true }).click();
  p.on("dialog", (d) => d.accept());
  await p.getByText("Restart journey").click();
  await p.waitForTimeout(600);
  assert.equal(
    JSON.parse(await p.locator("canvas").getAttribute("data-pose"))[3],
    0,
  );
  await p.getByText("Journey", { exact: true }).click();
  await p.getByText("Cancel flight").click();
  await p.waitForSelector(".intro,.result");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
