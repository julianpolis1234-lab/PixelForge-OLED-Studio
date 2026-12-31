export function pack(bits: Uint8Array, w: number) {
  const stride = Math.ceil(w / 8),
    bytes = new Uint8Array((stride * bits.length) / w);
  bits.forEach((bit, i) => {
    const x = i % w;
    bytes[Math.floor(i / w) * stride + (x >> 3)] |= bit << (7 - (x % 8));
  });
  return bytes;
}
export function mono(rgba: Uint8ClampedArray, t: number, invert: boolean) {
  return Uint8Array.from({ length: rgba.length / 4 }, (_, i) => {
    const j = i * 4;
    return Number(
      rgba[j] * 299 + rgba[j + 1] * 587 + rgba[j + 2] * 114 >= t * 1000 !==
        invert,
    );
  });
}
export function convert(
  raw: Uint8ClampedArray,
  w: number,
  depth: number,
  t = 128,
  inv = false,
  mode = "Umbral",
) {
  const y = Float32Array.from(
    { length: raw.length / 4 },
    (_, i) =>
      0.299 * raw[i * 4] + 0.587 * raw[i * 4 + 1] + 0.114 * raw[i * 4 + 2],
  );
  const b = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  return Int32Array.from({ length: y.length }, (_, i) => {
    const v = y[i];
    let c = 0;
    if (depth === 16)
      c = (raw[4 * i] << 16) | (raw[4 * i + 1] << 8) | raw[4 * i + 2];
    else if (depth === 4) c = Math.round(v / 17) * 0x111111;
    else {
      const x = i % w;
      c =
        v >=
        t +
          (mode === "Bayer"
            ? (b[(Math.floor(i / w) % 4) * 4 + (x % 4)] - 7.5) * 15
            : 0)
          ? 0xffffff
          : 0;
      if (mode === "Floyd") {
        const e = (v - (c ? 255 : 0)) / 16;
        if (x < w - 1) {
          y[i + 1] += 7 * e;
          y[i + w + 1] += e;
        }
        if (x) y[i + w - 1] += 3 * e;
        y[i + w] += 5 * e;
      }
    }
    return inv ? c ^ 0xffffff : c;
  });
}
export const rgb565 = (c: number) =>
  ((c >> 8) & 0xf800) | ((c >> 5) & 0x7e0) | ((c >> 3) & 31);
export function bytes(a: Int32Array, w: number, d: number, fmt = "MSB") {
  if (d === 16) return Uint16Array.from(a, rgb565);
  const h = a.length / w,
    stride = Math.ceil((w * d) / 8),
    page = fmt === "Páginas";
  const out = new Uint8Array(page ? Math.ceil(h / 8) * w : stride * h);
  a.forEach((v, i) => {
    const x = i % w,
      y = Math.floor(i / w);
    if (page) out[(y >> 3) * w + x] |= +!!v << (y % 8);
    else if (d === 4)
      out[y * stride + (x >> 1)] |=
        Math.round((v & 255) / 17) << (x % 2 ? 0 : 4);
    else
      out[y * stride + (x >> 3)] |=
        +!!v << (fmt === "XBM" ? x % 8 : 7 - (x % 8));
  });
  return out;
}
export function unpack(a: number[], w: number, h: number, fmt: string) {
  const page = fmt === "Páginas",
    stride = Math.ceil(w / 8);
  if (
    a.length !== (page ? w * Math.ceil(h / 8) : stride * h) ||
    a.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  )
    throw Error("Cantidad de bytes incorrecta");
  return Int32Array.from({ length: w * h }, (_, i) => {
    const x = i % w,
      y = Math.floor(i / w);
    return (page
      ? a[(y >> 3) * w + x] >> (y % 8)
      : a[y * stride + (x >> 3)] >> (fmt === "XBM" ? x % 8 : 7 - (x % 8))) & 1
      ? 0xffffff
      : 0;
  });
}
