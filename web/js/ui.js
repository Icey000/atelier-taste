/* 通用 UI 小工具：转义、图片、提示、底部弹层、滑卡手势 */
import { t } from "./i18n.js";
import { lab, money } from "./data.js";

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- 图片：失败时显示品牌名 ---------- */
export function img(it, { i = 0, lazy = true, cls = "", attrs = "" } = {}) {
  const src = it.images[i] || it.images[0];
  const label = esc(it.brand || "");
  const inner = src
    ? `<img src="${esc(src)}" alt="${esc(it.title)}" ${lazy ? 'loading="lazy"' : ""} decoding="async" draggable="false" onerror="this.remove()"><span class="fallback">${label}</span>`
    : `<span class="fallback">${label}</span>`;
  return `<div class="ph ${cls}" ${attrs}>${inner}</div>`;
}

export function priceHtml(it, { prices } = {}) {
  if (it.now == null) return `<span class="muted">${t("price.onsite")}</span>`;
  const w = prices && prices[it.id];
  return `<span class="now">${esc(money(it.now, it.cur))}</span>${it.old ? `<s class="old">${esc(money(it.old, it.cur))}</s>` : ""}${it.off ? `<span class="off">-${it.off}%</span>` : ""}${w && w.available === false ? `<span class="oos">${t("price.oos")}</span>` : ""}`;
}

export const metaLine = (it) => [it.brand, lab("category", it.a.category), lab("color", it.a.color)].filter((x) => x && x !== "unknown").map(esc).join("<i>·</i>");

/* ---------- 提示 ---------- */
let toastTimer = null;
export function toast(msg, action) {
  const el = $("#toast");
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button data-act="${esc(action.act)}">${esc(action.label)}</button>` : ""}`;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), action ? 4500 : 2200);
}

/* ---------- 底部弹层（手机）/ 居中面板（桌面） ---------- */
export function openSheet(html, cls = "") {
  const el = $("#sheet");
  el.innerHTML = `<div class="sheet-backdrop" data-act="closeSheet"></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><button class="sheet-x" data-act="closeSheet" aria-label="${t("common.close")}">×</button>${html}</div>`;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("open"));
}
export function closeSheet() {
  const el = $("#sheet");
  el.classList.remove("open");
  setTimeout(() => { if (!el.classList.contains("open")) { el.hidden = true; el.innerHTML = ""; } }, 220);
}
export const sheetOpen = () => !$("#sheet").hidden;

/* ---------- 文件 ---------- */
export function downloadBlob(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export function pickFile(accept) {
  return new Promise((res) => {
    const i = document.createElement("input");
    i.type = "file";
    i.accept = accept;
    i.onchange = () => res(i.files && i.files[0]);
    i.click();
  });
}

/* ---------- 滑卡：→ 喜欢  ← 不要  ↑ 心动  ↓ 一般 ---------- */
export function attachSwipe(el, onDecide, onTap) {
  if (!el) return;
  let x0 = 0, y0 = 0, dx = 0, dy = 0, active = false, moved = false, pid = null;
  const TH = 90;
  const decide = () => {
    if (Math.abs(dx) > Math.abs(dy)) return dx > TH ? "like" : dx < -TH ? "nope" : null;
    return dy < -TH ? "superlike" : dy > TH ? "meh" : null;
  };
  const paint = () => {
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 22}deg)`;
    const k = decide();
    el.dataset.hint = k || "";
    el.style.setProperty("--p", Math.min(1, Math.max(Math.abs(dx), Math.abs(dy)) / TH).toFixed(2));
  };
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("button, a")) return;
    active = true; moved = false; pid = e.pointerId;
    x0 = e.clientX; y0 = e.clientY; dx = dy = 0;
    el.classList.add("dragging");
  });
  el.addEventListener("pointermove", (e) => {
    if (!active || e.pointerId !== pid) return;
    dx = e.clientX - x0; dy = e.clientY - y0;
    if (!moved && Math.hypot(dx, dy) > 6) { moved = true; try { el.setPointerCapture(pid); } catch (_) {} }
    if (moved) paint();
  });
  const end = (e) => {
    if (!active || (e && e.pointerId !== pid)) return;
    active = false;
    el.classList.remove("dragging");
    const k = moved ? decide() : null;
    if (k) { onDecide(k); return; }
    el.style.transform = ""; el.dataset.hint = "";
    if (!moved && onTap && e && e.type === "pointerup") {
      const r = el.getBoundingClientRect();
      onTap((e.clientX - r.left) / r.width);
    }
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

// 飞出动画后再执行
export function flyOut(el, dir, done) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
  const map = { like: [1, 0], nope: [-1, 0], superlike: [0, -1], meh: [0, 1] };
  const [mx, my] = map[dir] || [0, 0];
  el.dataset.hint = dir;
  el.style.setProperty("--p", "1");
  el.style.transition = "transform .28s cubic-bezier(.4,.2,.2,1), opacity .28s";
  el.style.transform = `translate(${mx * 140}%, ${my * 120}%) rotate(${mx * 14}deg)`;
  el.style.opacity = "0";
  setTimeout(done, 240);
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
