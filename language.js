import dictionary from "./en.json";
const button = document.querySelector("#language");
const originals = new WeakMap();
const words = Object.keys(dictionary).sort((a, b) => b.length - a.length);
const pattern = new RegExp(
  words.map((w) => w.replace(/[.*+?^$()|[\]\\]/g, "\\$&")).join("|"),
  "gu",
);
let english = localStorage.getItem("pf-language") === "en";
export function translate(s) {
  return english ? s.replace(pattern, (m) => dictionary[m]) : s;
}
function localize(node) {
  const parent = node.parentElement;
  if (!parent || parent.closest("script,style,pre,textarea,#language")) return;
  if (parent.tagName === "OPTION" && !parent.hasAttribute("value"))
    parent.value = parent.textContent;
  const attr = node.nodeType === 2;
  const raw = originals.get(node) ?? node.nodeValue;
  if (!raw.trim()) return;
  if (parent.id === "name" && !Object.hasOwn(dictionary, raw)) return;
  originals.set(node, raw);
  const output = raw.startsWith("Abrir · Proyecto · ")
    ? translate("Abrir · Proyecto · ") + raw.slice(19)
    : translate(raw);
  if (output !== node.nodeValue) node.nodeValue = output;
}
function walk(root) {
  if (root.nodeType === 3) return localize(root);
  if (root.nodeType !== 1) return;
  for (const attr of ["title", "aria-label"]) {
    const a = root.getAttributeNode(attr);
    if (a && root !== button) {
      if (!originals.has(a)) originals.set(a, a.value);
      a.value = translate(originals.get(a));
    }
  }
  for (const child of root.childNodes) walk(child);
}
function update() {
  document.documentElement.lang = english ? "en" : "es";
  button.textContent = english ? "🌐 ES" : "🌐 EN";
  button.title = english ? "Cambiar a español" : "Switch to English";
  button.setAttribute("aria-label", button.title);
  walk(document.documentElement);
}
button.onclick = () => {
  english = !english;
  localStorage.setItem("pf-language", english ? "en" : "es");
  update();
};
update();
new MutationObserver((records) => {
  for (const record of records)
    for (const node of record.addedNodes) walk(node);
}).observe(document.documentElement, { childList: true, subtree: true });
