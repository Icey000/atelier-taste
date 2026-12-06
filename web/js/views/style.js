/* 我的风格：风格卡 + 偏爱/避开 + 色盘与另一半 + 分维度 + 心动墙 */
import { t } from "../i18n.js";
import { relation } from "../config.js";
import { lab, hex, isLight } from "../data.js";
import { esc, img } from "../ui.js";
import { styleCard, openItem } from "../components.js";
import { taste } from "../model.js";
import { shareCard } from "../share.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function sigList(list, kind) {
  if (!list.length) return `<p class="muted small">${t("style.none")}</p>`;
  return `<ul class="sig">${list.slice(0, 6).map((x) => `<li><span class="nm">${esc(x.name)}<small>${t("dim." + x.dim)}</small></span><span class="ct">${kind === "fav" ? t("style.likedOf", { l: x.l, n: x.n }) : t("style.passedOf", { d: x.d, n: x.n })}</span></li>`).join("")}</ul>`;
}

function dimBars(arr, limit = 8) {
  const rows = arr.filter((x) => x.n >= 2).map((x) => ({ ...x, v: clamp(Math.log2(x.lift), -2, 2) })).sort((a, b) => b.v - a.v);
  if (!rows.length) return `<p class="muted small">${t("style.notEnough")}</p>`;
  const show = rows.length > limit ? [...rows.slice(0, Math.ceil(limit / 2)), ...rows.slice(-Math.floor(limit / 2))] : rows;
  return show.map((x) => `<div class="dbar"><span class="name">${esc(x.name)}</span><span class="track"><i class="fill ${x.v >= 0 ? "p" : "n"}" style="width:${(Math.abs(x.v) / 2) * 50}%"></i></span><span class="num">${x.l}/${x.n}</span></div>`).join("");
}

function partnerSection(app, d) {
  const partner = app.state.profile.partner || [];
  if (!partner.length) {
    return `<section class="section"><div class="section-h"><div><div class="eyebrow">${t("style.duoEyebrow")}</div><h2>${t("style.duoTitle")}</h2></div></div>
      <div class="cta-card"><p>${t("style.duoEmpty")}</p><button class="btn" data-act="settings" data-v="partner">${t("style.duoAdd")}</button></div></section>`;
  }
  const mine = d.palette.slice(0, 3);
  const top = mine[0] && relation(mine[0].c, partner);
  const chip = (c, note) => { const h = hex(c); return `<div style="background:${h};color:${isLight(h) ? "#1b1916" : "#f3efe8"}"><span>${esc(lab("color", c))}</span><span>${note || ""}</span></div>`; };
  return `<section class="section"><div class="section-h"><div><div class="eyebrow">${t("style.duoEyebrow")}</div><h2>${t("style.duoTitle")}</h2></div><p>${t("style.duoText")}</p></div>
    <div class="couple">
      <div class="col"><h4>${t("style.you")}</h4><div class="stack">${mine.length ? mine.map((p) => chip(p.c, t("rel." + (relation(p.c, partner) || "neutral")))).join("") : `<p class="muted small">${t("style.notEnough")}</p>`}</div></div>
      <div class="col"><h4>${t("style.partner")} <button class="link small" data-act="settings" data-v="partner">${t("common.edit")}</button></h4><div class="stack">${partner.map((c) => chip(c, "")).join("")}</div></div>
      ${top ? `<div class="couple-tip"><b>${t("style.duoTip")}</b>${t("rel." + top + ".txt")} ${t("style.duoRule")}</div>` : ""}
    </div></section>`;
}

export function render(app) {
  const d = taste(app);
  if (d.judged === 0) {
    return `<div class="empty card-enter"><div class="mark">Hello.</div><h2>${t("style.emptyTitle")}</h2><p>${t("style.emptyText")}</p><div class="actions"><button class="btn solid" data-act="go" data-v="discover">${t("nav.discover")}</button></div></div>`;
  }
  const confLabel = d.conf < 0.35 ? t("style.confLow") : d.conf < 0.7 ? t("style.confMid") : t("style.confHigh");
  return `<div class="card-enter style-page">
    <section class="style-hero">
      <div class="style-hero-card">${styleCard(app, d)}</div>
      <div class="style-hero-side">
        <div class="stats">
          <div class="stat"><div class="v">${d.judged}</div><div class="l">${t("style.judged")}</div></div>
          <div class="stat"><div class="v">${d.likes}</div><div class="l">${t("style.liked", { n: d.loves })}</div></div>
        </div>
        <div class="conf">${t("style.conf")}: ${confLabel}<div class="bar"><i style="width:${Math.round(d.conf * 100)}%"></i></div></div>
        <p class="muted small">${t("style.confHint")}</p>
        <div class="side-actions">
          <button class="btn solid" data-act="share-card">${t("card.save")}</button>
          <button class="btn ghost" data-act="go" data-v="discover">${t("style.keepGoing")}</button>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-h"><div><div class="eyebrow">${t("style.sigEyebrow")}</div><h2>${t("style.sigTitle")}</h2></div><p>${t("style.sigText")}</p></div>
      <div class="sig2">
        <div><h3>${t("style.favored")}</h3><p>${t("style.favoredText")}</p>${sigList(d.favored, "fav")}</div>
        <div><h3>${t("style.avoided")}</h3><p>${t("style.avoidedText")}</p>${sigList(d.avoided, "avoid")}</div>
      </div>
    </section>

    ${partnerSection(app, d)}

    <section class="section">
      <div class="section-h"><div><div class="eyebrow">${t("style.dimEyebrow")}</div><h2>${t("style.dimTitle")}</h2></div><p>${t("style.dimText")}</p></div>
      <div class="dims">
        <div class="dim"><h3>${t("dim.category")}</h3>${dimBars(d.byDim("category"))}</div>
        <div class="dim"><h3>${t("dim.color")}</h3>${dimBars(d.byDim("color"))}</div>
        <div class="dim"><h3>${t("dim.collar")}</h3>${dimBars(d.byDim("collar"))}</div>
        <div class="dim"><h3>${t("dim.brand")}</h3>${dimBars(d.byDim("brand"))}</div>
      </div>
    </section>

    <section class="section">
      <div class="section-h"><div><div class="eyebrow">Moodboard</div><h2>${t("style.moodTitle")}</h2></div><p>${t("style.moodText")}</p></div>
      ${d.mood.length ? `<div class="moodboard">${d.mood.map((it) => img(it, { cls: app.ls().votes[it.id] === "superlike" ? "love" : "", attrs: `data-act="item" data-id="${esc(it.id)}" title="${esc(it.title)}" role="button" tabindex="0"` })).join("")}</div>` : `<p class="muted">${t("style.moodEmpty")}</p>`}
    </section>
  </div>`;
}

export const actions = {
  "share-card": (app) => shareCard(app, taste(app)),
  item: (app, el) => openItem(app, el.dataset.id),
};
