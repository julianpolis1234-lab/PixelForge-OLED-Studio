import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.setDefaultTimeout(4000);
  await p.goto("http://localhost:5179");
  const click = (id) => p.click("#" + id),
    tool = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("blank");
  await p.evaluate(async () => {
    const db = indexedDB.open("pixelforge", 1);
    db.onupgradeneeded = () => db.result.createObjectStore("projects");
    await new Promise((ok) => {
      db.onsuccess = () => {
        const tx = db.result.transaction("projects", "readwrite");
        tx.objectStore("projects").put(
          {
            name: "antiguo",
            src: "example",
            marks: new Int8Array(8192).fill(-1),
            angle: 1,
            threshold: 128,
            invert: false,
            bg: "black",
            fit: "Encajar",
            h: 64,
          },
          "slot1",
        );
        tx.oncomplete = ok;
      };
    });
  });
  await click("restore");
  await p.waitForFunction(
    () => document.querySelector("#name").textContent === "antiguo",
  );
  const count = async () => parseInt(await p.innerText("#info"));
  for (const name of ["Línea", "Rectángulo", "Elipse", "Rellenar", "Texto"]) {
    await click("blank");
    await tool(name);
    if (name === "Texto") p.once("dialog", (d) => d.accept("PF"));
    await p.locator("#art").scrollIntoViewIfNeeded();
    const { x, y } = await p.locator("#art").boundingBox();
    await p.mouse.move(x + 15, y + 20);
    await p.mouse.down();
    await p.mouse.move(x + 70, y + 60);
    await p.mouse.up();
    assert((await count()) > 1, name);
    await click("undo");
    assert.equal(await count(), 0);
  }
  await click("guide");
  await click("lesson1");
  assert.equal(await p.locator("#native").evaluate((c) => c.width), 16);
  await p.locator("#art").tap();
  assert.equal(await count(), 1);
  await click("export");
  await p.selectOption("#fmt", "XBM");
  await p.fill("#paste", "0x01," + "0,".repeat(31));
  await click("decode");
  assert.equal(await count(), 1);
  await click("guide");
  await click("lesson2");
  await click("right");
  await click("left");
  await click("projects");
  await click("install");
  await click("close");
  await p.waitForTimeout(900);
  await click("projects");
  await p.waitForSelector("#list button");
  await click("close");
  await p.reload();
  await p.waitForSelector("#timeline button");
  await click("projects");
  await tool("Abrir · auto");
  await p.waitForSelector("#timeline button:nth-child(8)");
  assert.equal(await p.locator("#timeline button").count(), 8);
  for (const type of ["image/jpeg", "image/webp"]) {
    const buffer = Buffer.from(
      await p.evaluate(
        (t) => document.querySelector("#native").toDataURL(t).split(",")[1],
        type,
      ),
      "base64",
    );
    await p.setInputFiles("#file", { name: type, mimeType: type, buffer });
    await p.waitForFunction(
      (t) => document.querySelector("#name").textContent === t,
      type,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Drawing, legacy storage, XBM, guides, JPEG, WebP and autosave OK",
  );
} finally {
  await b.close();
}
