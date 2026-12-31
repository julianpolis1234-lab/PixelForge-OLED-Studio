import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  const click = (id) => p.click("#" + id),
    close = () => click("close");
  const dl = async (id) => {
    const [f] = await Promise.all([p.waitForEvent("download"), click(id)]);
    return readFile(await f.path());
  };
  await p.goto(process.env.URL_PF || "http://localhost:5179");
  await p.waitForSelector("#timeline button");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await click("library");
  await p.click("#tiles button:first-child");
  assert.equal(await p.locator("#timeline button").count(), 8);
  await click("play");
  await p.waitForFunction(
    () => document.querySelector("#timeline .active").textContent !== "1",
  );
  await click("play");
  await click("example");
  if (!process.env.URL_PF)
    await p.screenshot({ path: "screenshot.png", fullPage: true });
  await click("newLayer");
  await p.click("#art");
  await click("copy");
  await click("mirror");
  await click("projects");
  const data = await dl("json");
  await close();
  await click("blank");
  await p.setInputFiles("#file", {
    name: "a.json",
    mimeType: "application/json",
    buffer: data,
  });
  await p.waitForSelector("#timeline button:nth-child(2)");
  assert.equal(await p.locator("#layer option").count(), 2);
  await click("bench");
  assert.equal(await p.locator("#tiles button").count(), 12);
  await close();
  await click("compare");
  await p.click("#tiles button:nth-child(3)");
  await click("export");
  await click("savezip");
  await click("sketch");
  assert.match(await p.innerText("#preview"), /millis/);
  const zip = unzipSync(await dl("zip"));
  assert.match(
    Buffer.from(zip["Pixelforge/pixelforge.h"]).toString(),
    /imagen\[\]\[1024\]/,
  );
  for (let i = 0; i < 10; i++) {
    await p.selectOption("#board", String(i));
    await p.waitForSelector(".wire");
  }
  await close();
  await p.setInputFiles("#file", {
    name: "a.gif",
    mimeType: "image/gif",
    buffer: Buffer.from(
      "R0lGODlhBAAEAIEAAP///wAAAAAAAAAAACH5BAAMAAAALAAAAAAEAAQAAAgJAAEIHEiwIICAACH5BAEMAAEALAAAAAAEAAQAgQAAAAAAAAAAAAAAAAgJAAEIHEiwIICAADs=",
      "base64",
    ),
  });
  await p.waitForFunction(
    () => document.querySelector("#name").textContent === "a.gif",
  );
  assert.equal(await p.locator("#timeline button").count(), 2);
  for (const id of [
    "32",
    "sh6",
    "sh7",
    "sh128",
    "1327",
    "1305",
    "1309",
    "1331",
    "1351",
    "7735",
    "7789",
    "64",
  ]) {
    await p.selectOption("#profile", id);
    await p.waitForFunction(
      (id) => document.querySelector("#profile").value === id,
      id,
    );
    await click("guide");
    await click("connect");
    await p.selectOption("#board", "0");
    await click("sketch");
    assert.match(await p.innerText("#preview"), /void setup/);
    await close();
  }
  console.log(
    await p.evaluate(async () => [
      navigator.serviceWorker.controller?.scriptURL,
      await caches.keys(),
    ]),
  );
  p.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  await p.context().setOffline(true);
  await p.reload();
  console.log(p.url(), await p.title());
  await p.waitForSelector("#timeline button");
  assert.deepEqual(errors, []);
  console.log("ZIP, GIF, projects, profiles, animation, wiring and offline OK");
} finally {
  await browser.close();
}
