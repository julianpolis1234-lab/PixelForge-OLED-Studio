import { translate } from "./language";
const prompt = (text, value) => window.prompt(translate(text), value);
const alert = (text) => window.alert(translate(text));
const confirm = (text) => window.confirm(translate(text));
import "./style.css";
import { example } from "./sample";
import {
  get as read,
  set as write,
  keys as listKeys,
  del as removeKey,
  createStore,
} from "idb-keyval";
import { zipSync, strToU8, zlibSync, unzlibSync } from "fflate";
import { parseGIF, decompressFrames } from "gifuct-js";
import { profiles, boards, firmware, header } from "./hardware";
import { bytes, convert, unpack, rgb565 } from "./engine";
const db = createStore("pixelforge-v2", "projects");
const get = (key, store = db) => read(key, store),
  set = (key, value) => write(key, value, db),
  keys = () => listKeys(db),
  del = (key) => removeKey(key, db);
function encodeArray(k, v) {
  if (!ArrayBuffer.isView(v)) return v;
  const compressed = zlibSync(
    new Uint8Array(v.buffer, v.byteOffset, v.byteLength),
    { level: 3 },
  );
  let raw = "";
  for (let i = 0; i < compressed.length; i += 16384)
    raw += String.fromCharCode(...compressed.subarray(i, i + 16384));
  return { length: v.byteLength, compressed: btoa(raw) };
}
function decodeProject(raw) {
  let remaining = 160000000;
  return validate(
    JSON.parse(raw, (k, v) => {
      if (!["pixels", "data"].includes(k)) return v;
      if (
        !Number.isSafeInteger(v.length) ||
        v.length < 1 ||
        v.length > 64000000 ||
        (remaining -= v.length) < 0
      )
        invalid();
      const bytes = unzlibSync(
        Uint8Array.from(atob(v.compressed), (c) => c.charCodeAt(0)),
        { out: new Uint8Array(v.length) },
      );
      if (bytes.length !== v.length) invalid();
      return k === "pixels"
        ? new Int32Array(bytes.buffer)
        : new Uint8ClampedArray(bytes.buffer);
    }),
  );
}
const $ = (id) => document.getElementById(id),
  val = (id) => $(id).value,
  bind = (id, fn) => ($(id).onclick = fn),
  msg = (t) => ($("message").textContent = t);
const dialog = document.querySelector("dialog");
function modal(title, html) {
  stop();
  dialog.querySelector("h2").textContent = title;
  $("body").innerHTML = html;
  dialog.showModal();
}
bind("close", () => dialog.close());
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
function source(c) {
  const { width: w, height: h } = c;
  return { w, h, data: ctx(c).getImageData(0, 0, w, h).data };
}
function image(w, h, pix) {
  const c = canvas(w, h),
    g = ctx(c),
    im = g.createImageData(w, h);
  pix.forEach((v, i) => {
    im.data.set(
      [(v >> 16) & 255, (v >> 8) & 255, v & 255, v < 0 ? 0 : 255],
      4 * i,
    );
  });
  g.putImageData(im, 0, 0);
  return c;
}
const layer = (p) => ({
  pixels: new Int32Array(p.w * p.h).fill(-1),
  visible: true,
});
const frame = (p, src = null) => ({ src, layers: [layer(p)] });
let p = profiles[0],
  s = {
    v: 2,
    p,
    name: "Sierra lunar",
    fps: 8,
    fit: "Encajar",
    threshold: 128,
    bg: "black",
    mode: "Umbral",
    angle: 0,
    invert: false,
    frames: [frame(p, source(example))],
    i: 0,
    l: 0,
  };
let zoom = 0,
  tool = "Lápiz",
  history = [],
  future = [],
  timer,
  auto,
  selection,
  drag,
  playing = false;
const f = () => s.frames[s.i],
  current = () => f().layers[s.l];
const label = (q) => q.chip + " · " + q.w + " × " + q.h;
$("profile").innerHTML = profiles
  .map(
    (q) =>
      `<option value="${q.id}">${q.id === "custom" ? "Personalizado…" : label(q)}</option>`,
  )
  .join("");
const cache = new WeakMap();
function compose(fr, q = p, mode = s.mode) {
  const { w, h, d } = q,
    c = canvas(w, h),
    g = ctx(c);
  g.fillStyle = s.bg;
  g.fillRect(0, 0, w, h);
  if (fr.src) {
    const a = fr.src;
    if (!cache.has(a)) {
      const m = canvas(a.w, a.h);
      ctx(m).putImageData(new ImageData(a.data, a.w, a.h), 0, 0);
      cache.set(a, m);
    }
    const [x, y] = s.angle % 180 ? [a.h, a.w] : [a.w, a.h],
      k =
        s.fit === "Recortar"
          ? 1
          : (s.fit === "Encajar" ? Math.min : Math.max)(w / x, h / y);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate((s.angle * Math.PI) / 180);
    g.imageSmoothingEnabled = k < 1;
    g.drawImage(cache.get(a), (-a.w * k) / 2, (-a.h * k) / 2, a.w * k, a.h * k);
    g.restore();
  }
  const pix = convert(
    g.getImageData(0, 0, w, h).data,
    w,
    d,
    s.threshold,
    s.invert,
    mode,
  );
  for (const a of fr.layers)
    if (a.visible)
      for (let i = 0; i < pix.length; i++) {
        const v =
          a.pixels[
            Math.floor(((i % w) * p.w) / w) +
              Math.floor((Math.floor(i / w) * p.h) / h) * p.w
          ];
        if (v >= 0)
          pix[i] =
            d === 1
              ? v
                ? 0xffffff
                : 0
              : d === 4
                ? Math.round(
                    ((v >> 16) * 0.299 +
                      ((v >> 8) & 255) * 0.587 +
                      (v & 255) * 0.114) /
                      17,
                  ) * 0x111111
                : v;
      }
  return pix;
}
function stop() {
  playing = false;
  clearInterval(timer);
  $("play").textContent = "▶ Reproducir";
}
function change() {
  stop();
  selection = null;
  history.push(s);
  if (history.length > 30) history.shift();
  future = [];
  s = { ...s, frames: [...s.frames] };
}
function edit() {
  change();
  s.frames[s.i] = { ...f(), layers: [...f().layers] };
  f().layers[s.l] = { ...current(), pixels: current().pixels.slice() };
}
function loadState(state) {
  stop();
  s = state;
  p = s.p;
  selection = null;
  zoom = 0;
  render();
}
bind("undo", () => {
  if (history.length) {
    future.push(s);
    loadState(history.pop());
  }
});
bind("redo", () => {
  if (future.length) {
    history.push(s);
    loadState(future.pop());
  }
});
let pix;
const art = $("art"),
  stage = $("stage");
function paint() {
  const { w, h, d } = p;
  pix = compose(f());
  const m = image(w, h, pix);
  const fitZoom = Math.min(
    (stage.clientWidth - 12) / w,
    (stage.clientHeight - 12) / h,
  );
  const z =
    zoom || (fitZoom >= 1 ? Math.floor(fitZoom) : Math.max(0.2, fitZoom));
  const scale = $("grid").checked && z >= 4 ? Math.floor(z) : 1;
  art.width = w * scale;
  art.height = h * scale;
  art.style.width = w * z + "px";
  art.style.height = h * z + "px";
  const g = ctx(art);
  g.imageSmoothingEnabled = false;
  g.scale(scale, scale);
  g.drawImage(m, 0, 0);
  if ($("onion").checked && s.i && !playing) {
    g.globalAlpha = 0.28;
    g.drawImage(image(w, h, compose(s.frames[s.i - 1])), 0, 0);
    g.globalAlpha = 1;
  }
  if (scale > 1) {
    g.fillStyle = "#7994bf55";
    for (let i = 0; i < w; i++) g.fillRect(i, 0, 1 / scale, h);
    for (let i = 0; i < h; i++) g.fillRect(0, i, w, 1 / scale);
  }
  if (selection) {
    g.strokeStyle = "#69ffd2";
    g.lineWidth = 1 / scale;
    g.strokeRect(...selection);
  }
  const tint = val("tint");
  $("tint").disabled = d !== 1;
  $("band").hidden = d !== 1 || tint !== "Bicolor";
  if (d === 1 && tint !== "Blanco") {
    const gs = ctx(m);
    gs.globalCompositeOperation = "multiply";
    gs.fillStyle = tint === "Ámbar" ? "#ffbf48" : "#57caff";
    gs.fillRect(0, 0, w, h);
    if (tint === "Bicolor") gs.globalCompositeOperation = "source-over";
    if (tint === "Bicolor")
      gs.drawImage(
        image(
          w,
          h,
          pix.map((v) => (v ? 0xffce48 : 0)),
        ),
        0,
        0,
        w,
        Math.ceil((h * val("band")) / 100),
        0,
        0,
        w,
        Math.ceil((h * val("band")) / 100),
      );
  }
  const n = $("native");
  n.width = w;
  n.height = h;
  ctx(n).drawImage(m, 0, 0);
  n.style.width = Math.min(260, w * 2) + "px";
  $("info").textContent = pix.reduce((n, v) => n + !!v, 0) + " px activos";
  $("zoom").textContent = Number(z.toFixed(1)) + "×";
  const size = bytes(pix, w, d).byteLength;
  $("bytes").textContent =
    `${d} bit${d === 1 ? "" : "s"} · ${size} B/cuadro · ${size * s.frames.length} B en total`;
}
function render(save = true) {
  $("name").textContent = s.name;
  $("profile").value = p.id;
  $("invert").checked = s.invert;
  for (const k of ["threshold", "mode", "fit", "bg", "fps"]) $(k).value = s[k];
  $("value").textContent = s.threshold;
  for (const k of ["threshold", "mode", "compare"]) $(k).disabled = p.d !== 1;
  $("visible").checked = current().visible;
  $("layer").innerHTML = f()
    .layers.map(
      (a, i) =>
        `<option value="${i}">Capa ${i + 1}${a.visible ? "" : " · oculta"}</option>`,
    )
    .join("");
  $("layer").value = s.l;
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
  paint();
  $("timeline").replaceChildren(
    ...s.frames.map((a, i) => {
      const b = document.createElement("button");
      b.className = i === s.i ? "active" : "";
      b.append(image(p.w, p.h, compose(a)), String(i + 1));
      b.onclick = () => {
        stop();
        s = { ...s, i, l: 0 };
        selection = null;
        render(false);
      };
      return b;
    }),
  );
  if (save) {
    clearTimeout(auto);
    auto = setTimeout(
      () => set("auto", s).catch(() => msg("Sin espacio para autoguardado")),
      450,
    );
  }
}
new ResizeObserver(paint).observe(stage);
bind("plus", () => {
  zoom = Math.min(24, Math.floor(parseFloat($("zoom").textContent)) + 1);
  paint();
});
bind("minus", () => {
  zoom = Math.max(0.5, parseFloat($("zoom").textContent) - 1);
  paint();
});
bind("zoom", () => {
  zoom = 0;
  paint();
});
for (const id of ["onion", "grid", "tint", "band"]) $(id).onchange = paint;
for (const id of ["mode", "threshold", "bg", "fit", "invert", "fps"])
  $(id).onchange = () => {
    change();
    s[id] =
      id === "invert"
        ? $(id).checked
        : id === "fps"
          ? Math.max(1, Math.min(30, Math.round(+val(id) || 1)))
          : id === "threshold"
            ? +val(id)
            : val(id);
    render();
  };
bind("rotate", () => {
  change();
  s.angle = (s.angle + 90) % 360;
  render();
});
bind(
  "theme",
  () => (localStorage.light = document.body.classList.toggle("light")),
);
document.body.classList.toggle("light", localStorage.light === "true");
function fresh(name, frames) {
  change();
  Object.assign(s, {
    name,
    frames,
    i: 0,
    l: 0,
    angle: 0,
    threshold: 128,
    invert: false,
    bg: "black",
    fit: "Encajar",
  });
  render();
}
bind("blank", () => fresh("Sin título", [frame(p)]));
bind("example", () => fresh("Sierra lunar", [frame(p, source(example))]));
bind("play", () => {
  if (playing) {
    stop();
    render(false);
    return;
  }
  if (s.frames.length < 2)
    return msg("Añade otro cuadro o elige una plantilla animada.");
  playing = true;
  $("play").textContent = "Ⅱ Pausar";
  timer = setInterval(() => {
    const prev = s.i;
    s = { ...s, i: (s.i + 1) % s.frames.length, l: 0 };
    paint();
    $("layer").innerHTML = f()
      .layers.map(
        (_, i) => "<option value=" + i + ">Capa " + (i + 1) + "</option>",
      )
      .join("");
    $("visible").checked = current().visible;
    $("timeline").children[prev].className = "";
    $("timeline").children[s.i].className = "active";
    $("layer").value = 0;
  }, 1000 / s.fps);
});
for (const id of ["add", "copy", "del"])
  bind(id, () => {
    if (id === "del" && s.frames.length === 1)
      return msg("Conserva un cuadro.");
    if (id !== "del" && s.frames.length >= 60) return msg("Máximo 60 cuadros.");
    change();
    if (id === "del") {
      s.frames.splice(s.i, 1);
      s.i = Math.max(0, s.i - 1);
    } else {
      const a = id === "copy" ? f() : frame(p);
      s.frames.splice(++s.i, 0, a);
    }
    s.l = 0;
    render();
  });
$("layer").onchange = () => {
  stop();
  s = { ...s, l: +val("layer") };
  render(false);
};
bind("newLayer", () => {
  if (f().layers.length >= 8) return msg("Máximo 8 capas.");
  edit();
  s.l = f().layers.push(layer(p)) - 1;
  render();
});
bind("dropLayer", () => {
  if (f().layers.length === 1) return msg("Conserva una capa.");
  edit();
  f().layers.splice(s.l, 1);
  s.l = 0;
  render();
});
$("visible").onchange = () => {
  edit();
  current().visible = $("visible").checked;
  render();
};
bind("mirror", () => {
  edit();
  for (let i = 0; i < p.h; i++)
    current()
      .pixels.subarray(i * p.w, (i + 1) * p.w)
      .reverse();
  render();
});
function choose(t) {
  tool = t;
  for (const b of $("tools").children)
    b.className = b.dataset.tool === t ? "active" : "";
  msg(
    t === "Mover"
      ? "Arrastra la selección o toda la capa activa"
      : t + " · Capa " + (s.l + 1),
  );
}
for (const t of [
  "Lápiz",
  "Borrar",
  "Línea",
  "Rectángulo",
  "Elipse",
  "Rellenar",
  "Texto",
  "Selección",
  "Mover",
  "Gotero",
  "Limpiar",
]) {
  const b = document.createElement("button");
  b.dataset.tool = t;
  b.textContent = t;
  b.onclick = () => {
    if (t === "Limpiar") {
      edit();
      current().pixels.fill(-1);
      render();
    } else choose(t);
  };
  $("tools").append(b);
}
choose(tool);
function pos(e) {
  const r = art.getBoundingClientRect();
  return [
    Math.floor(((e.clientX - r.left) * p.w) / r.width),
    Math.floor(((e.clientY - r.top) * p.h) / r.height),
  ];
}
function stroke(e) {
  const [x, y] = pos(e),
    { x: a, y: b, color, orig, rect } = drag,
    { w, h } = p,
    arr = current().pixels;
  const put = (u, v, c = color) => {
    if (u >= 0 && u < w && v >= 0 && v < h) arr[v * w + u] = c;
  };
  const dot = (u, v) => {
    const size = +val("size");
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++)
        put(u + i - (size >> 1), v + j - (size >> 1));
  };
  const line = (x0, y0, x1, y1) => {
    const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++)
      dot(
        Math.round(x0 + ((x1 - x0) * i) / n),
        Math.round(y0 + ((y1 - y0) * i) / n),
      );
  };
  if (tool === "Lápiz" || tool === "Borrar") {
    line(a, b, x, y);
    drag.x = x;
    drag.y = y;
  } else if (tool === "Selección")
    selection = [
      Math.max(0, Math.min(x, a)),
      Math.max(0, Math.min(y, b)),
      Math.min(w - 1, Math.max(x, a)) - Math.max(0, Math.min(x, a)) + 1,
      Math.min(h - 1, Math.max(y, b)) - Math.max(0, Math.min(y, b)) + 1,
    ];
  else {
    arr.set(orig);
    if (tool === "Línea") line(a, b, x, y);
    if (tool === "Rectángulo") {
      line(a, b, x, b);
      line(a, y, x, y);
      line(a, b, a, y);
      line(x, b, x, y);
    }
    if (tool === "Elipse") {
      const r = (x - a) / 2,
        q = (y - b) / 2;
      for (
        let i = 0;
        i < 6.29;
        i += 0.5 / Math.max(1, Math.abs(r), Math.abs(q))
      )
        dot(
          Math.round(a + r + r * Math.cos(i)),
          Math.round(b + q + q * Math.sin(i)),
        );
    }
    if (tool === "Mover") {
      const [u, v, r, q] = rect || [0, 0, w, h];
      for (let j = v; j < v + q; j++) arr.fill(-1, j * w + u, j * w + u + r);
      for (let j = v; j < v + q; j++)
        for (let i = u; i < u + r; i++)
          if (orig[j * w + i] >= 0) put(i + x - a, j + y - b, orig[j * w + i]);
    }
  }
  paint();
}
art.onpointerdown = (e) => {
  if (drag || !e.isPrimary) return;
  stop();
  const [x, y] = pos(e),
    { w, h } = p,
    idx = y * w + x;
  if (tool === "Gotero") {
    $("ink").value = "#" + pix[idx].toString(16).padStart(6, "0");
    choose("Lápiz");
    return;
  }
  const rect = selection,
    orig = current().pixels;
  if (tool !== "Selección") edit();
  if (tool !== "Selección") current().visible = true;
  let color = tool === "Borrar" ? 0 : parseInt(val("ink").slice(1), 16);
  if (tool === "Rellenar") {
    const todo = [idx],
      base = pix[idx],
      seen = new Set();
    while (todo.length) {
      const i = todo.pop();
      if (seen.has(i) || pix[i] !== base) continue;
      seen.add(i);
      current().pixels[i] = color;
      if (i % w) todo.push(i - 1);
      if (i % w < w - 1) todo.push(i + 1);
      todo.push(i + w, i - w);
    }
    render();
    return;
  }
  if (tool === "Texto") {
    const text = prompt("Texto para la pantalla");
    if (text) {
      const g = ctx(canvas(w, h));
      g.font = "bold " + (8 + 2 * +val("size")) + "px monospace";
      g.textBaseline = "top";
      g.fillText(text, x, y);
      const a = g.getImageData(0, 0, w, h).data;
      current().pixels.forEach((_, i) => {
        if (a[4 * i + 3] > 90) current().pixels[i] = color;
      });
    }
    render();
    return;
  }
  drag = { x, y, color, orig, rect };
  art.setPointerCapture(e.pointerId);
  stroke(e);
};
art.onpointermove = (e) => {
  if (drag && e.isPrimary) stroke(e);
};
art.onlostpointercapture = () => {
  if (drag) {
    drag = null;
    render();
  }
};
document.onkeydown = (e) => {
  if (dialog.open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.ctrlKey || e.metaKey) {
    if (["s", "z", "y"].includes(e.key)) {
      e.preventDefault();
      $(
        e.key === "s" ? "store" : e.key === "y" || e.shiftKey ? "redo" : "undo",
      ).click();
    }
  } else if (e.key === "p" || e.key === "e")
    choose(e.key === "p" ? "Lápiz" : "Borrar");
};
function adapt(q) {
  const old = p;
  change();
  s.frames = s.frames.map((fr) => ({
    ...fr,
    layers: fr.layers.map((a) => ({
      ...a,
      pixels: Int32Array.from(
        { length: q.w * q.h },
        (_, i) =>
          a.pixels[
            Math.floor(((i % q.w) * old.w) / q.w) +
              Math.floor((Math.floor(i / q.w) * old.h) / q.h) * old.w
          ],
      ),
    })),
  }));
  s.p = p = q;
  zoom = 0;
  render();
  dialog.close();
}
async function resize(q) {
  if (
    q.w * q.h * s.frames.reduce((n, fr) => n + fr.layers.length, 0) >
    12000000
  ) {
    msg("Reduce cuadros o capas antes de aumentar la resolución.");
    return;
  }
  if (q.w !== p.w || q.h !== p.h) {
    try {
      await set("antes de redimensionar", s);
    } catch {
      return msg("No se pudo guardar la copia previa. Libera espacio.");
    }
  }
  adapt(q);
  msg("Perfil actualizado · Ctrl+Z para recuperar el anterior.");
}
$("profile").onchange = () => {
  const q = profiles.find((a) => a.id === val("profile"));
  $("profile").value = p.id;
  if (q.id !== "custom") return resize(q);
  modal(
    "Lienzo personalizado",
    '<p>Solo datos genéricos. Elige de 8 a 320 píxeles por lado.</p><div class="row">Ancho<input id="cw" type="number" value="128"> Alto<input id="ch" type="number" value="64"><select id="cd"><option value="1">Mono</option><option value="4">Grises</option><option value="16">RGB565</option></select><button id="go">Adaptar</button></div>',
  );
  bind("go", () => {
    const w = +val("cw"),
      h = +val("ch");
    if ([w, h].every((n) => Number.isInteger(n) && n >= 8 && n <= 320))
      resize({ ...q, w, h, d: +val("cd") });
    else alert("Dimensiones no válidas");
  });
};
function tile(title, c, fn) {
  const b = document.createElement("button");
  b.className = "tile";
  b.append(c, title);
  b.onclick = fn;
  $("tiles").append(b);
}
for (const id of ["bench", "compare"])
  bind(id, () => {
    modal(
      id === "bench" ? "Banco de pantallas" : "Tramado",
      '<p>Selecciona un resultado. Los bytes indican los datos de un cuadro, sin código ni memoria de ejecución.</p><div class="tiles" id="tiles"></div>',
    );
    if (id === "bench")
      for (const q of profiles.slice(0, -1)) {
        const a = compose(f(), q);
        tile(
          label(q) + " · " + bytes(a, q.w, q.d).byteLength + " B",
          image(q.w, q.h, a),
          () => resize(q),
        );
      }
    else
      for (const m of ["Umbral", "Bayer", "Floyd"])
        tile(m, image(p.w, p.h, compose(f(), p, m)), () => {
          change();
          s.mode = m;
          render();
          dialog.close();
        });
  });
function template(k, i) {
  const c = canvas(128, 64),
    g = ctx(c);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = p.d === 16 ? "#60edc0" : "white";
  g.strokeStyle = g.fillStyle;
  g.font = "bold 12px monospace";
  if (k === 0) {
    for (const x of [26, 77]) {
      const h = [28, 28, 22, 4, 22, 28, 28, 28][i];
      g.beginPath();
      g.roundRect(x, 31 - h / 2, 26, h, Math.min(8, h / 2));
      g.fill();
      g.clearRect(x + 9, 27, 5, 6);
    }
    g.fillRect(58, 51, 12, 2);
  }
  if (k === 1) {
    g.strokeRect(20.5, 19.5, 82, 26);
    g.fillRect(103, 26, 4, 12);
    for (let j = 0; j <= i; j++) g.fillRect(24 + 10 * j, 23, 7, 19);
  }
  if (k === 2)
    for (let j = 0; j < 5; j++)
      g.fillRect(31 + j * 14, 52 - (j + 1) * 8, 9, j <= i ? (j + 1) * 8 : 1);
  if (k === 3) {
    g.strokeRect(0.5, 0.5, 127, 63);
    g.fillText("1              2", 7, 13);
    g.fillText("4              3", 7, 59);
    g.fillRect(34, 31, 59, 2);
    for (let j = 0; j < 10; j++) g.fillRect(82 + j, 22 + j, 2, 20 - 2 * j);
  }
  if (k === 4) {
    g.fillText("PIXELFORGE", 28, 28);
    g.fillRect(20, 40, 11 * (i + 1), 3);
  }
  if (k === 5) {
    for (let j = 0; j < 8; j++) {
      const t = ((i + j) * Math.PI) / 4;
      g.globalAlpha = (j + 1) / 8;
      g.fillRect(
        Math.round(61 + 20 * Math.cos(t)),
        Math.round(29 + 20 * Math.sin(t)),
        6,
        6,
      );
    }
  }
  return c;
}
bind("library", () => {
  modal(
    "Biblioteca",
    '<p>Abre un ejemplo editable. Pulsa reproducir para ver la animación.</p><div class="tiles" id="tiles"></div>',
  );
  [
    "Ojos robóticos",
    "Batería",
    "Señal",
    "Calibración",
    "Inicio",
    "Cargando",
  ].forEach((name, k) =>
    tile(name, template(k, 0), () => {
      fresh(
        name,
        Array.from({ length: [8, 8, 5, 1, 8, 8][k] }, (_, i) =>
          frame(p, source(template(k, i))),
        ),
      );
      dialog.close();
    }),
  );
});
function download(data, ext) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  a.download = "Pixelforge." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
bind("png", () => image(p.w, p.h, pix).toBlob((b) => download(b, "png")));
bind("code", () => download(header([bytes(pix, p.w, p.d)], p.d), "h"));
const invalid = () => {
  throw Error("Archivo no válido");
};
function validate(a) {
  const q = profiles.find((q) => q.id === a.p.id);
  if (
    !q ||
    a.v !== 2 ||
    !Array.isArray(a.frames) ||
    !a.frames.length ||
    a.frames.length > 60 ||
    typeof a.name !== "string" ||
    a.name.length > 512 ||
    !Number.isInteger(a.fps) ||
    a.fps < 1 ||
    a.fps > 30 ||
    !["Encajar", "Rellenar", "Recortar"].includes(a.fit) ||
    !["black", "white"].includes(a.bg) ||
    !["Umbral", "Floyd", "Bayer"].includes(a.mode) ||
    ![0, 90, 180, 270].includes(a.angle) ||
    !Number.isInteger(a.threshold) ||
    a.threshold < 0 ||
    a.threshold > 255 ||
    typeof a.invert !== "boolean"
  )
    invalid();
  const { w, h, d } = a.p;
  if (
    ![w, h].every((n) => Number.isInteger(n) && n >= 8 && n <= 320) ||
    ![1, 4, 16].includes(d)
  )
    invalid();
  a.p = q.id === "custom" ? { ...q, w, h, d } : q;
  for (const fr of a.frames) {
    if (fr.src) {
      const { w, h, data } = fr.src;
      if (
        ![w, h].every((n) => Number.isInteger(n) && n > 0 && n <= 8192) ||
        w * h > 16000000 ||
        !(data instanceof Uint8ClampedArray) ||
        data.length !== w * h * 4
      )
        invalid();
    }
    if (!Array.isArray(fr.layers) || !fr.layers.length || fr.layers.length > 8)
      invalid();
    for (const l of fr.layers)
      if (
        !(l.pixels instanceof Int32Array) ||
        l.pixels.length !== a.p.w * a.p.h ||
        typeof l.visible !== "boolean" ||
        l.pixels.some((v) => v < -1 || v > 0xffffff)
      )
        invalid();
  }
  if (
    !Number.isInteger(a.i) ||
    !Number.isInteger(a.l) ||
    !a.frames[a.i]?.layers[a.l]
  )
    invalid();
  return a;
}
async function importFile(file) {
  if (!file) return;
  try {
    if (file.name.endsWith(".json")) {
      if (file.size > 80000000) invalid();
      const next = decodeProject(await file.text());
      change();
      loadState(next);
      return;
    }
    if (file.size > 12000000) invalid();
    if (file.type === "image/gif") {
      const gif = parseGIF(await file.arrayBuffer()),
        { width: w, height: h } = gif.lsd;
      if (
        !w ||
        !h ||
        w * h * gif.frames.length > 5000000 ||
        gif.frames.length > 62 ||
        gif.frames.some(
          (a) =>
            a.image &&
            a.image.descriptor.width * a.image.descriptor.height > w * h,
        )
      )
        invalid();
      const c = canvas(w, h),
        g = ctx(c),
        items = decompressFrames(gif, true);
      if (!items.length || items.length > 60) invalid();
      const frames = items.map((a) => {
        const { width: x, height: y, left, top } = a.dims,
          m = canvas(x, y),
          prev = a.disposalType === 3 ? g.getImageData(0, 0, w, h) : null;
        ctx(m).putImageData(new ImageData(a.patch, x, y), 0, 0);
        g.drawImage(m, left, top);
        const res = frame(p, source(c));
        if (prev) g.putImageData(prev, 0, 0);
        else if (a.disposalType === 2) g.clearRect(left, top, x, y);
        return res;
      });
      fresh(file.name, frames);
      s.fps = Math.max(
        1,
        Math.min(30, Math.round(1000 / (items[0].delay || 100))),
      );
      render();
      msg("GIF importado con velocidad uniforme del primer cuadro.");
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      invalid();
    const m = await createImageBitmap(file);
    if (m.width * m.height > 16000000 || Math.max(m.width, m.height) > 8192) {
      m.close();
      invalid();
    }
    const c = canvas(m.width, m.height);
    ctx(c).drawImage(m, 0, 0);
    m.close();
    fresh(file.name, [frame(p, source(c))]);
    msg("Imagen local · " + c.width + " × " + c.height);
  } catch {
    msg(
      "Imagen no válida o proyecto dañado. Usa PNG, JPEG, WebP, GIF de hasta 60 cuadros o JSON de Pixelforge.",
    );
  }
}
bind("open", () => $("file").click());
$("file").onchange = () => {
  importFile($("file").files[0]);
  $("file").value = "";
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!dialog.open) importFile(e.dataTransfer.files[0]);
};
document.onpaste = (e) => {
  if (!dialog.open) importFile(e.clipboardData.files[0]);
};
bind("store", () =>
  set("manual", s)
    .then(() => msg("Guardado en este navegador"))
    .catch(() => msg("Sin espacio disponible")),
);
async function recover(k) {
  try {
    const a = await get(k);
    if (a) {
      validate(a);
      change();
      loadState(a);
      dialog.close();
      msg("Copia local recuperada");
      return;
    }
    if (k === "manual") {
      const old = await get("slot1", createStore("pixelforge", "projects"));
      if (old) {
        const q = profiles.find((a) => a.id === String(old.h)),
          m = old.src === "example" ? example : old.src;
        let src = null;
        if (m) {
          const c = canvas(m.width, m.height);
          ctx(c).drawImage(m, 0, 0);
          src = source(c);
        }
        const fr = frame(q, src);
        fr.layers[0].pixels = Int32Array.from(old.marks, (v) =>
          v < 0 ? -1 : v * 0xffffff,
        );
        const next = {
          ...s,
          p: q,
          frames: [fr],
          i: 0,
          l: 0,
          name: old.name,
          threshold: old.threshold,
          angle: old.angle * 90,
          fit: old.fit,
          invert: old.invert,
          bg: old.bg,
          mode: "Umbral",
        };
        change();
        loadState(next);
        msg("Proyecto anterior recuperado");
        return;
      }
    }
    msg("Aún no hay una copia guardada.");
  } catch {
    msg("No se pudo abrir la copia.");
  }
}
bind("restore", () => recover("manual"));
bind("projects", async () => {
  modal(
    "Mis proyectos",
    '<p>Guardado local en este navegador. Exporta JSON para llevar tus capas a otro dispositivo.</p><button id="named">Guardar como…</button><button id="json">Descargar JSON</button><button id="install">Instalar aplicación</button><div id="list"></div>',
  );
  bind("json", () => {
    const total = s.frames.reduce(
      (n, fr) =>
        n + (fr.src?.data.byteLength || 0) + fr.layers.length * p.w * p.h * 4,
      0,
    );
    if (total > 160000000)
      return alert(
        "Reduce el tamaño de las imágenes o los cuadros para exportar JSON.",
      );
    const data = JSON.stringify(s, encodeArray);
    if (data.length > 79000000)
      return alert(
        "El archivo supera el límite de importación. Reduce los cuadros.",
      );
    download(data, "json");
  });
  bind("install", install);
  bind("named", async () => {
    const name = prompt("Nombre de copia", s.name);
    if (name) {
      await set("Proyecto · " + name, { ...s, name });
      $("projects").click();
    }
  });
  for (const key of await keys()) {
    const row = document.createElement("div"),
      b = document.createElement("button"),
      remove = document.createElement("button");
    b.textContent = "Abrir · " + key;
    b.onclick = () => recover(key);
    remove.textContent = "Eliminar";
    remove.onclick = async () => {
      if (confirm("¿Eliminar esta copia?")) {
        await del(key);
        row.remove();
      }
    };
    row.append(b, remove);
    $("list").append(row);
  }
});
let promptInstall;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstall = e;
});
function install() {
  if (promptInstall) {
    promptInstall.prompt();
    promptInstall = null;
  } else
    modal(
      "Instalar Pixelforge",
      "<ol><li>Abre la página en Chrome o Edge. Busca Instalar en la barra de direcciones o en el menú de aplicaciones.</li><li>En Safari de iPhone usa Compartir → Añadir a pantalla de inicio.</li><li>Espera a que termine la primera carga con conexión y vuelve a abrir la app sin red. La opción depende del navegador.</li></ol>",
    );
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => msg("Modo sin conexión no disponible."));
function wiring() {
  const spi = p.spi;
  modal(
    "Conectar y programar",
    `<div class="row"><select id="board">${boards.map((b, i) => '<option value="' + i + '">' + b + "</option>").join("")}</select><b id="device"></b></div><div id="steps"></div><button class="prime" id="zip">Proyecto Arduino ZIP ↓</button><button id="sketch">Ver código</button><p id="warn"></p><pre id="preview"></pre>`,
  );
  $("device").textContent = label(p);
  $("board").value = localStorage.board || "0";
  function show() {
    const index = +val("board"),
      esp = index < 4,
      manual = esp || spi;
    localStorage.board = index;
    const names = spi ? ["CS", "DC", "MOSI", "SCK", "RST"] : ["SDA", "SCL"];
    const defaults = spi
      ? index === 0
        ? [5, 16, 23, 18, 17]
        : index >= 4 && index <= 5
          ? [10, 9, 11, 13, 8]
          : []
      : index === 0
        ? [21, 22]
        : [];
    const pins =
      JSON.parse(localStorage.getItem("pins" + index + spi) || "null") ||
      defaults;
    const dep = firmware(
      p,
      [new Int32Array(1)],
      1,
      [0, 1, 2, 3, 4],
      "0x3C",
    ).dep;
    const addr = p.id === "1327" ? "0x3D" : "0x3C";
    $("preview").textContent = "";
    $("warn").textContent = "";
    $("steps").innerHTML =
      `<h3>1 · Identifica tu módulo</h3><p>${spi ? "SPI de cuatro hilos · Datos MOSI y reloj SCK con líneas de control." : "I²C · Datos SDA y reloj SCL. Usa Wire."} Verifica el controlador, la resolución y el bus en la ficha del módulo. El tamaño en pulgadas no basta. ${p.u ? "Variante " + p.u + " de U8g2." : ""} ${p.id === "7735" ? "Ejemplo Black Tab." : ""}</p>
 <h3>2 · Cablea sin alimentación</h3><p>Comprueba la tensión de alimentación, los niveles lógicos y las resistencias de la placa. Usa adaptación de nivel cuando corresponda. Nunca apliques 5 V a una entrada de 3,3 V. Los números editables son ejemplos, confirma el pinout de tu variante.</p>
 <div class="wire">GND<i></i>GND común</div><div class="wire">VCC / VIN<i></i>Tensión según ficha</div>
 ${names.map((n, i) => `<label class="wire"><span>${n}</span><i></i>${manual ? 'Pin <input class="pin" type="number" min="0" max="99" required>' : "Wire · " + n + " " + ([4, 5].includes(index) ? ["A4", "A5"][i] : index === 6 ? [20, 21][i] : "según placa")}</label>`).join("")}
 ${spi ? "<p>Usamos SPI por software. Si tu TFT tiene BL, sigue las instrucciones de retroiluminación del módulo.</p>" : '<label>Dirección de 7 bits <select id="addr"><option>0x3C</option><option>0x3D</option></select></label><p>Confirma la dirección en la ficha o con un escáner I²C. El ejemplo presupone reset automático.</p>'}
 ${index === 1 ? "<p>ESP32-CAM · Consulta el esquema exacto. Descarta los GPIO de la cámara, flash, PSRAM, microSD y arranque. Si faltan pines, usa otra placa. No compartas el bus sin verificar conflictos.</p>" : ""}
 <h3>3 · Instala las herramientas</h3><ol><li>Instala <a href="https://www.arduino.cc/en/software/" target="_blank" rel="noopener">Arduino IDE</a>. En el Gestor de placas instala ${esp ? '<a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html" target="_blank" rel="noopener">esp32 de Espressif</a>' : index < 7 ? "Arduino AVR Boards" : index === 7 ? "el núcleo de ESP8266" : index === 8 ? "el núcleo para Raspberry Pi Pico" : "el núcleo del fabricante"}. Elige placa y puerto en Herramientas.</li><li>En Bibliotecas busca <b>${dep}</b> e instala todas sus dependencias.</li><li>Descomprime el ZIP. Abre Pixelforge.ino junto a pixelforge.h. Pulsa Verificar. Revisa el uso de memoria antes de conectar por USB y subirlo.</li></ol>
 <h3>4 · Comprueba la imagen</h3><p>Usa Plantillas → Calibración. Debes ver los cuatro números y una flecha hacia la derecha. Si faltan bordes comprueba desplazamiento, variante y resolución. Si está en negativo cambia Invertir. Si queda negra revisa conexión, bus y dirección con la alimentación desconectada.</p>
 <p>${bytes(pix, p.w, p.d).byteLength * s.frames.length} B de imágenes en flash. Búfer de pantalla estimado ${p.d === 16 ? "sin búfer completo" : bytes(pix, p.w, p.d).byteLength + " B"}. El programa y las bibliotecas usan memoria adicional. Elige ESP32 para imágenes grandes. Sin prueba física.</p>`;
    if (!spi) $("addr").value = addr;
    const inputs = [...document.querySelectorAll(".pin")];
    inputs.forEach((el, i) => (el.value = pins[i] ?? ""));
    function make() {
      const args = inputs.map((el) => +el.value);
      if (
        inputs.some((el) => !el.checkValidity()) ||
        new Set(args).size !== args.length
      ) {
        $("warn").textContent =
          "Completa todos los pines con números diferentes.";
        return;
      }
      localStorage.setItem("pins" + index + spi, JSON.stringify(args));
      if (bytes(pix, p.w, p.d).byteLength * s.frames.length > 1500000) {
        $("warn").textContent =
          "Reduce los cuadros para generar el ZIP (máximo 1,5 MB de píxeles).";
        return;
      }
      $("warn").textContent = "";
      return firmware(
        p,
        s.frames.map((a) => compose(a)),
        s.fps,
        args,
        spi ? "" : val("addr"),
      );
    }
    bind("sketch", () => {
      $("preview").textContent = make()?.ino || "";
    });
    bind("zip", () => {
      const res = make();
      if (res)
        download(
          zipSync({
            "Pixelforge/Pixelforge.ino": strToU8(res.ino),
            "Pixelforge/pixelforge.h": strToU8(res.hdr),
            "Pixelforge/LEEME.txt": strToU8(
              boards[index] +
                " · " +
                label(p) +
                "\n" +
                $("steps").innerText +
                "\n" +
                names
                  .map((n, i) => n + " " + (inputs[i]?.value || "Wire"))
                  .join("\n") +
                (spi ? "" : "\n" + val("addr")),
            ),
          }),
          "zip",
        );
    });
  }
  $("board").onchange = show;
  show();
}
bind("guide", () => {
  modal(
    "Aprende con Pixelforge",
    `<p>${p.id === "custom" ? "Elige un controlador conocido para generar código." : label(p)}</p><button id="connect">Cableado y Arduino →</button><button id="app">Instalar la app</button>
<h3>¿Qué pantalla tengo?</h3><p>Busca el código del controlador en la factura o ficha del fabricante, resolución y bus. SDA/SCL suelen indicar I²C. CS, DC y reloj suelen indicar SPI. Confirma los puentes de configuración. Si tienes dudas usa Personalizado y exporta PNG.</p>
<h3>Ejercicios en el editor</h3><button id="lesson1">Dibujar un icono 16 × 16</button><button id="lesson2">Animar los ojos</button><button id="lesson3">Mejorar una foto</button><p>Recupera tu trabajo anterior con Deshacer. Guarda una copia antes de practicar.</p>
<p><a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/api/i2c.html" target="_blank" rel="noopener">Bus I²C en ESP32</a> · <a href="https://learn.adafruit.com/monochrome-oled-breakouts/wiring-128x64-oleds" target="_blank" rel="noopener">Ejemplos de módulos Adafruit</a></p>`,
  );
  $("connect").disabled = p.id === "custom";
  bind("connect", wiring);
  bind("app", install);
  bind("lesson1", () => {
    adapt({ ...profiles.at(-1), w: 16, h: 16 });
    $("blank").click();
    $("grid").checked = true;
    choose("Lápiz");
    paint();
    msg(
      "Dibuja una cara con el lápiz. Comprueba el contador de píxeles y la vista de pantalla.",
    );
  });
  bind("lesson2", () => {
    $("library").click();
    $("tiles").firstChild.click();
    msg(
      "Pulsa Reproducir, cambia los FPS y observa el parpadeo. Duplica un cuadro para prolongarlo.",
    );
  });
  bind("lesson3", () => {
    dialog.close();
    $("example").click();
    msg(
      "Importa una foto en modo mono. Compara Umbral, Bayer y Floyd. Ajusta el umbral hasta recuperar los detalles.",
    );
  });
});
bind("export", () => {
  modal(
    "Exportar diseño",
    `<p>PNG y cabecera guardan el cuadro actual. El ZIP incluye todos los cuadros.</p><button id="savepng">PNG</button><button id="saveh">Cabecera .h</button><button id="savezip" class="prime">Arduino ZIP →</button><button id="sheet">Tira PNG</button><p>${p.d === 16 ? "RGB565 en palabras de 16 bits" : p.d === 4 ? "Dos grises por byte, nibble alto primero" : "Adafruit GFX · MSB primero"}</p>
 ${p.d === 1 ? '<h3>Intercambio de bytes</h3><select id="fmt"><option>MSB</option><option>XBM</option><option>Páginas</option></select><button id="raw">Descargar .h</button><textarea rows="5" id="paste" placeholder="0x80, 0x00, …"></textarea><button id="decode">Importar bytes</button><p id="invalid"></p>' : ""}`,
  );
  bind("savepng", () => $("png").click());
  bind("saveh", () => $("code").click());
  $("savezip").disabled = p.id === "custom";
  bind("savezip", wiring);
  bind("sheet", () => {
    const cols = Math.min(s.frames.length, Math.floor(8192 / p.w)),
      c = canvas(cols * p.w, Math.ceil(s.frames.length / cols) * p.h);
    s.frames.forEach((a, i) =>
      ctx(c).drawImage(
        image(p.w, p.h, compose(a)),
        (i % cols) * p.w,
        Math.floor(i / cols) * p.h,
      ),
    );
    c.toBlob((b) => download(b, "png"));
  });
  if (p.d === 1) {
    bind("raw", () =>
      download(header([bytes(pix, p.w, 1, val("fmt"))], 1), "h"),
    );
    bind("decode", () => {
      try {
        const a = val("paste")
            .split("{")
            .at(-1)
            .split("}")[0]
            .trim()
            .split(/[\s,]+/)
            .filter(Boolean)
            .map(Number),
          m = unpack(a, p.w, p.h, val("fmt"));
        fresh("Mapa de bits", [frame(p, source(image(p.w, p.h, m)))]);
        dialog.close();
      } catch {
        $("invalid").textContent =
          "Comprueba la resolución, el formato y el número de bytes.";
      }
    });
  }
});
render(false);
get("auto")
  .then((a) => {
    if (a && !history.length)
      msg("Hay una copia automática en Proyectos → Abrir · auto.");
  })
  .catch(() => msg("Guardado local no disponible."));
for (const [id, offset] of [
  ["left", -1],
  ["right", 1],
])
  bind(id, () => {
    const to = s.i + offset;
    if (!s.frames[to]) return;
    change();
    const moved = s.frames.splice(s.i, 1)[0];
    s.frames.splice(to, 0, moved);
    s.i = to;
    render();
  });
for (const hex of [
  "ffffff",
  "000000",
  "ff7065",
  "ffc954",
  "69f3bd",
  "56b8ff",
  "bb97ff",
]) {
  const b = document.createElement("button");
  b.style.cssText =
    "padding:0;width:18px;height:18px;border-radius:50%;background:#" + hex;
  b.title = "#" + hex;
  b.setAttribute("aria-label", "Color " + hex);
  b.onclick = () => {
    $("ink").value = "#" + hex;
    choose("Lápiz");
    if (p.d === 1)
      msg(
        "Panel monocromo · todos los colores salvo el negro encienden el píxel.",
      );
  };
  $("palette").append(b);
}
