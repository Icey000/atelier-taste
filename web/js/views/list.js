/* 清单：心动的单品 → 想买 / 已买（我的衣橱）/ 放弃；盯价 */
import { t } from "../i18n.js";
import { LIKED, SLOTS, toEur } from "../config.js";
import { money } from "../data.js";
import { esc, img, metaLine } from "../ui.js";
import { openItem } from "../components.js";

const TABS = ["want", "bought", "skip"];

function entries(app) {
  const S = app.ls();
  const out = [];
  for (const [id, v] of Object.entries(S.votes)) {
    if (!LIKED.has(v)) continue;
    const it = app.data.byId.get(id);
    if (!it) continue;
    const p = S.plan[id] || {};
    out.push({ it, love: v === "superlike", s: p.s || "want", snap: p.price != null ? p.price : it.now, at: p.at || "" });
  }
  // 已买 / 放弃 但后来取消了喜欢的，也保留在对应分组里
  for (const [id, p] of Object.entries(S.plan)) {
    if (LIKED.has(S.votes[id]) || p.s === "want") continue;
    const it = app.data.byId.get(id);
    if (it) out.push({ it, love: false, s: p.s, snap: p.price, at: p.at || "" });
  }
  return out;
}

function priceInfo(app, e) {
  const it = e.it;
  const w = app.data.prices[it.id];
  const now = w && w.amount != null ? w.amount : it.now;
  if (w && w.available === false) return `<span class="oos">${t("price.oos")}</span>`;
  if (now == null) return `<span class="muted small">${t("price.onsite")}</span>`;
  const drop = e.snap && now < e.snap - 0.5 ? Math.round((1 - now / e.snap) * 100) : 0;
  return `<span class="now">${esc(money(now, it.cur))}</span>${drop ? `<span class="drop">${t("list.dropped", { pct: drop, was: money(e.snap, it.cur) })}</span>` : it.off ? `<span class="off">-${it.off}%</span>` : ""}`;
}

function row(app, e) {
  const it = e.it;
  return `<div class="plan-row ${e.love ? "love" : ""}">
    ${img(it, { cls: "thumb", attrs: `data-act="item" data-id="${esc(it.id)}" role="button" tabindex="0"` })}
    <div class="pr-main">
      <div class="eyebrow meta">${metaLine(it)}</div>
      <div class="pr-title">${esc(it.title)}</div>
      <div class="price">${priceInfo(app, e)}</div>
    </div>
    <div class="pr-actions">
      <div class="seg sm">${TABS.map((s) => `<button class="${e.s === s ? "on" : ""}" data-act="plan" data-id="${esc(it.id)}" data-v="${s}">${t("list." + s)}</button>`).join("")}</div>
      ${it.url ? `<a class="link small" href="${esc(it.url)}" target="_blank" rel="noopener">${t("item.open")} ↗</a>` : ""}
    </div>
  </div>`;
}

export function render(app) {
  const all = entries(app);
  const tab = app.ui.listTab || "want";
  const counts = Object.fromEntries(TABS.map((s) => [s, all.filter((e) => e.s === s).length]));
  const head = `<div class="list-head">
    <div><div class="eyebrow">${t("list.eyebrow")}</div><h1 class="page-title">${t("list.title")}</h1></div>
    <div class="seg">${TABS.map((s) => `<button class="${tab === s ? "on" : ""}" data-act="listTab" data-v="${s}">${t("list.tab." + s)} <span class="n">${counts[s]}</span></button>`).join("")}</div>
  </div>`;
  const rows = all.filter((e) => e.s === tab).sort((a, b) => b.love - a.love || String(b.at).localeCompare(String(a.at)));
  if (!rows.length) {
    return `<div class="card-enter">${head}<div class="empty small"><h2>${t("list.empty." + tab)}</h2>${tab === "want" ? `<div class="actions"><button class="btn solid" data-act="go" data-v="discover">${t("nav.discover")}</button></div>` : ""}</div></div>`;
  }
  let body = "";
  if (tab === "want") {
    const groups = [...SLOTS.map((s) => s.k), "other"];
    for (const g of groups) {
      const rs = rows.filter((e) => e.it.slot === g);
      if (!rs.length) continue;
      const sum = rs.reduce((a, e) => a + (toEur(e.it.now, e.it.cur) || 0), 0);
      body += `<section class="plan-group"><div class="pg-h"><h3>${t("slot." + g)}</h3><span class="muted small">${rs.length} · ≈ ${esc(money(Math.round(sum), "EUR"))}</span></div>${rs.map((e) => row(app, e)).join("")}</section>`;
    }
    const total = rows.reduce((a, e) => a + (toEur(e.it.now, e.it.cur) || 0), 0);
    body += `<div class="plan-total"><span>${t("list.total", { n: rows.length })}</span><b>≈ ${esc(money(Math.round(total), "EUR"))}</b></div>`;
    if (app.data.pricesAt) body += `<p class="muted small center">${t("list.checkedAt", { at: new Date(app.data.pricesAt).toLocaleString() })}</p>`;
  } else {
    body = `<section class="plan-group">${rows.map((e) => row(app, e)).join("")}</section>`;
    if (tab === "bought") body = `<p class="muted small">${t("list.boughtHint")}</p>` + body;
  }
  return `<div class="card-enter">${head}${body}</div>`;
}

export const actions = {
  listTab: (app, el) => { app.ui.listTab = el.dataset.v; app.render(); },
  plan: (app, el) => {
    const S = app.ls();
    const id = el.dataset.id;
    const it = app.data.byId.get(id);
    const p = S.plan[id] || { at: new Date().toISOString(), price: it ? it.now : null };
    p.s = el.dataset.v;
    S.plan[id] = p;
    app.commit();
    app.render();
    if (p.s === "bought") app.toast(t("list.boughtToast"));
  },
  item: (app, el) => openItem(app, el.dataset.id),
};
