/* 跨页面复用的组件：滑卡、风格卡、单品详情 */
import { t, getLang } from "./i18n.js";
import { lab, hex, isLight } from "./data.js";
import { esc, img, priceHtml, metaLine, openSheet } from "./ui.js";
import { LIKED } from "./config.js";

export function swipeCard(app, it, { big = true } = {}) {
  const n = it.images.length;
  const i = Math.min(app.ui.imgIdx || 0, n - 1);
  const src = it.images[i] || it.images[0] || "";
  return `<div class="swipe ${big ? "big" : ""}" id="swipe" data-id="${esc(it.id)}">
    <div class="swipe-bg" style="--bg:url(&quot;${esc(src)}&quot;)"></div>
    ${img(it, { i, lazy: false, cls: "swipe-img" })}
    ${it.off ? `<span class="badge">-${it.off}%</span>` : ""}
    <span class="stamp s-like">${t("vote.like")}</span><span class="stamp s-nope">${t("vote.nope")}</span>
    <span class="stamp s-superlike">${t("vote.superlike")}</span><span class="stamp s-meh">${t("vote.meh")}</span>
    ${n > 1 ? `<div class="dots">${it.images.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>` : ""}
  </div>`;
}

export function voteBar(id, current) {
  const order = ["nope", "meh", "like", "superlike"];
  const keys = { nope: "←", meh: "↓", like: "→", superlike: "↑" };
  return `<div class="votes">${order.map((k) => `<button class="vote v-${k} ${current === k ? "sel" : ""}" data-act="vote" data-id="${esc(id)}" data-v="${k}" aria-label="${t("vote." + k)}">
    <span class="ic" aria-hidden="true">${ICON[k]}</span><span class="lbl">${t("vote." + k)}</span><kbd>${keys[k]}</kbd></button>`).join("")}</div>`;
}

const ICON = {
  nope: `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  meh: `<svg viewBox="0 0 24 24"><path d="M6 12h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  like: `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  superlike: `<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/></svg>`,
};

/* ---------- 风格公式与风格卡 ---------- */
export function formulaParts(d) {
  const zh = getLang() === "zh";
  const cats = d.cats.map((x) => x.name);
  const colors = d.palette.slice(0, 2).map((p) => lab("color", p.c));
  const details = d.details.map((x) => x.name);
  return { zh, cats, colors, details, brand: d.brand && d.brand.val };
}

export function formulaHtml(d) {
  if (d.likes < 1) return esc(t("style.formulaEmpty"));
  const { zh, cats, colors, details, brand } = formulaParts(d);
  const em = (arr, sep) => arr.map((x) => `<em>${esc(x)}</em>`).join(sep);
  if (zh) {
    return `${details.length ? em(details, " · ") + " 的" : ""}${cats.length ? em(cats, "与") : "单品"}${colors.length ? `，${em(colors, "与")}为主色` : ""}${brand ? `，以 <em>${esc(brand)}</em> 为锚` : ""}。`;
  }
  return `${cats.length ? em(cats, " &amp; ") : "Pieces"}${colors.length ? ` in ${em(colors, " &amp; ")}` : ""}${details.length ? `, with ${em(details, ", ")}` : ""}${brand ? ` — anchored by <em>${esc(brand)}</em>` : ""}.`;
}

export function archeName(d) {
  return d.arche ? t(`arche.${d.arche}.name`) : t("arche.learning.name");
}
export function archeBlurb(d) {
  return d.arche ? t(`arche.${d.arche}.blurb`) : t("arche.learning.blurb");
}

export function paletteBar(d, { labels = true } = {}) {
  if (!d.totalW) return "";
  const pal = d.palette.slice(0, 6);
  const sum = pal.reduce((a, b) => a + b.w, 0) || 1;
  return `<div class="palette">${pal.map((p) => {
    const h = hex(p.c);
    return `<div class="${p.w / sum < 0.12 ? "narrow" : ""}" style="flex:${(p.w / sum).toFixed(3)};background:${h};color:${isLight(h) ? "#1b1916" : "#f3efe8"}">${labels ? `<span>${esc(lab("color", p.c))}</span><small>${Math.round((p.w / sum) * 100)}%</small>` : ""}</div>`;
  }).join("")}</div>`;
}

export function styleCard(app, d, { compact = false } = {}) {
  const imgs = d.mood.slice(0, 3);
  const date = new Date().toLocaleDateString(getLang() === "zh" ? "zh-CN" : "en-GB", { year: "numeric", month: "short", day: "numeric" });
  return `<article class="stylecard ${compact ? "compact" : ""}">
    <div class="sc-top"><span class="eyebrow">${t("card.eyebrow")}</span><span class="eyebrow">${esc(date)}</span></div>
    <h2 class="sc-name">${esc(archeName(d))}</h2>
    <p class="sc-blurb">${esc(archeBlurb(d))}</p>
    ${imgs.length ? `<div class="sc-imgs n${imgs.length}">${imgs.map((it) => img(it, { attrs: `data-act="item" data-id="${esc(it.id)}"` })).join("")}</div>` : ""}
    <p class="sc-formula">${formulaHtml(d)}</p>
    ${paletteBar(d)}
    <div class="sc-foot"><span>${t("card.stats", { n: d.judged, l: d.likes })}</span><span class="wordmark-sm">Atelier</span></div>
  </article>`;
}

/* ---------- 单品详情（档案页、清单页点开） ---------- */
export function openItem(app, id) {
  const it = app.data.byId.get(id);
  if (!it) return;
  const v = app.ls().votes[id];
  openSheet(`<div class="item-sheet">
    <div class="item-imgs">${it.images.map((_, i) => img(it, { i })).join("")}</div>
    <div class="item-info">
      <div class="eyebrow meta">${metaLine(it)}</div>
      <h3>${esc(it.title)}</h3>
      <div class="price">${priceHtml(it, { prices: app.data.prices })}</div>
      ${voteBar(id, v === "dislike" ? "nope" : v)}
      <div class="row-actions">
        ${it.url ? `<a class="btn" href="${esc(it.url)}" target="_blank" rel="noopener">${t("item.open")} ↗</a>` : ""}
        ${LIKED.has(v) ? `<span class="muted small">${t("item.inList")}</span>` : ""}
      </div>
    </div>
  </div>`, "wide");
}
