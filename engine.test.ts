import { test, expect } from "vitest";
import { mono, pack } from "./engine";
test("9x2 MSB y relleno independiente", () =>
  expect([
    ...pack(
      Uint8Array.of(1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0),
      9,
    ),
  ]).toEqual([128, 128, 65, 0]));
test("umbral inclusivo e inversión", () => {
  const a = Uint8ClampedArray.of(128, 128, 128, 255, 0, 0, 0, 255);
  expect([...mono(a, 128, false)]).toEqual([1, 0]);
  expect([...mono(a, 128, true)]).toEqual([0, 1]);
});
import { bytes, unpack, convert, rgb565 } from "./engine";
for (const fmt of ["MSB", "XBM", "Páginas"])
  test("Ida y vuelta " + fmt, () => {
    for (const [w, h] of [
      [9, 2],
      [19, 17],
      [128, 64],
    ]) {
      const a = Int32Array.from({ length: w * h }, (_, i) =>
        i % 7 === 0 || i === w * h - 1 ? 0xffffff : 0,
      );
      const data = bytes(a, w, 1, fmt);
      expect(unpack([...data], w, h, fmt)).toEqual(a);
    }
  });
test("Orientación y grises", () => {
  const a = Int32Array.of(0xffffff, 0, 0, 0, 0, 0, 0, 0);
  expect(bytes(a, 8, 1)[0]).toBe(128);
  expect(bytes(a, 8, 1, "XBM")[0]).toBe(1);
  expect([...bytes(Int32Array.of(0xffffff, 0x555555, 0x222222), 3, 4)]).toEqual(
    [245, 32],
  );
  expect(() => unpack([256], 8, 1, "MSB")).toThrow();
});
test("RGB565 y tramado", () => {
  expect([0xff0000, 0x00ff00, 255].map(rgb565)).toEqual([0xf800, 0x07e0, 31]);
  const a = new Uint8ClampedArray(64).fill(100);
  for (const mode of ["Bayer", "Floyd"])
    expect(new Set(convert(a, 4, 1, 128, false, mode)).size).toBe(2);
});
