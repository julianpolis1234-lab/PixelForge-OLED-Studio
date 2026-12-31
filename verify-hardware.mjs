import { profiles, firmware } from "./hardware.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
const cli = process.env.ARDUINO_CLI || "arduino-cli";
for (const p of profiles.slice(0, -1)) {
  const target =
    p.d > 1 || p.u || p.w * p.h > 8192
      ? "esp32:esp32:esp32"
      : "arduino:avr:uno";
  const dir = join(process.argv[2], "Test" + p.id);
  mkdirSync(dir, { recursive: true });
  const img = new Int32Array(p.w * p.h);
  img[0] = 0xffffff;
  img[1] = 0x00ff00;
  const { ino, hdr } = firmware(
    p,
    [img, img],
    8,
    p.spi ? [5, 16, 23, 18, 17] : [21, 22],
    "0x3C",
  );
  writeFileSync(join(dir, "Test" + p.id + ".ino"), ino);
  writeFileSync(join(dir, "pixelforge.h"), hdr);
  const r = spawnSync(cli, ["compile", "--jobs", "3", "-b", target, dir], {
    encoding: "utf8",
  });
  console.log(p.id, target, r.status, r.stderr?.slice(0, 450));
  if (r.status !== 0) process.exitCode = 1;
}
