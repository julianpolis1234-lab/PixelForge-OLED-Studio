import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      hasTouch: true,
    });
    p.setDefaultTimeout(3000);
    p.on("pageerror", console.error);
    await p.goto("http://localhost:5179");
    const click = (id) => p.locator("#" + id).click();
    await p.waitForSelector("#art");
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("blank");
    await p.locator("#art").tap();
    assert.match(await p.innerText("#info"), /^1 px/);
    await click("undo");
    assert.match(await p.innerText("#info"), /^0 px/);
    await click("redo");
    await click("example");
    await p.selectOption("#profile", "32");
    for (const id of ["png", "code"]) {
      const [dl] = await Promise.all([p.waitForEvent("download"), click(id)]);
      const data = await readFile(await dl.path());
      if (id === "png") {
        assert.equal(data.readUInt32BE(16), 128);
        assert.equal(data.readUInt32BE(20), 32);
        await p.setInputFiles("#file", {
          name: "test.png",
          mimeType: "image/png",
          buffer: data,
        });
        await p.waitForFunction(
          () => document.querySelector("#name").textContent === "test.png",
        );
      } else assert.equal(data.toString().match(/0x../g).length, 512);
    }
    await p.setInputFiles("#file", {
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.from("bad"),
    });
    await p.waitForFunction(() =>
      document.querySelector("#message").textContent.includes("no válida"),
    );
    await click("store");
    await p.waitForSelector("text=Guardado en este navegador");
    await p.reload();
    await click("restore");
    await p.waitForSelector("text=Copia local recuperada");
    assert.equal(await p.innerText("#name"), "test.png");
    console.log(width, "OK");
  }
} finally {
  await browser.close();
}
