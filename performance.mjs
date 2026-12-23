import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto("http://localhost:5173");
  await p.waitForSelector(".intro");
  console.log(
    await p.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      return gl?.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    }),
  );
  await p.locator(".settings").click();
  await p.locator("dialog select").last().selectOption("2");
  await p.getByText("Done", { exact: true }).click();
  await p.locator(".manual").click();
  await p.locator("dialog input").fill("Tokyo");
  await p.locator(".row").click();
  await p.locator(".result .primary").click();
  await p.locator(".dev input").click();
  await p.locator(".bookFoot .primary").click();
  await p.locator(".actions .primary").click();
  await p.locator(".boarding .primary").click();
  for (const v of ["Global", "Follow", "Route"]) {
    await p.getByRole("button", { name: v, exact: true }).click();
    await p.waitForTimeout(2000);
    const data = await p.evaluate(
      () =>
        new Promise((resolve) => {
          const c = document.querySelector("canvas"),
            start = performance.now();
          let last = start,
            pose = "",
            deltas = [];
          function tick() {
            const t = performance.now();
            if (c.dataset.pose !== pose) {
              deltas.push(t - last);
              pose = c.dataset.pose;
              last = t;
            }
            if (t - start < 4000) requestAnimationFrame(tick);
            else
              resolve({
                frames: deltas.length,
                fps: (1000 * deltas.length) / (t - start),
                p95ms: deltas.sort((a, b) => a - b)[
                  Math.floor(deltas.length * 0.95)
                ],
                width: c.width,
                height: c.height,
              });
          }
          requestAnimationFrame(tick);
        }),
    );
    console.log(v, data);
  }
} finally {
  await browser.close();
}
