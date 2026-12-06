/* 发现：每日 10 件，滑卡判断，每件都告诉你「为什么推给你」 */
import { t } from "../i18n.js";
import { DAILY, REASONS, SLOTS, relation } from "../config.js";
import { lab, hex } from "../data.js";
import { esc, img, priceHtml, metaLine, attachSwipe, flyOut, today, $ } from "../ui.js";
import { swipeCard, voteBar } from "../components.js";
import { mmr, nearestLiked, whyTags } from "../model.js";

function daily(app) {
  const S = app.ls();
  const M = app.model.get();
  if (!S.daily || S.daily.date !== today() || !S.daily.ids.length) {
    S.daily = { date: today(), ids: mmr(app, M.order.slice(0, 40), DAILY), round: 1 };
    app.save();
  }
  return S.daily;
}

function skipped(app) { return app.ui.skipped || (app.ui.skipped = new Set()); }

export function currentId(app) {
  const S = app.ls();
  const sk = skipped(app);
  const f = app.ui.filter || "all";
  if (f !== "all") {
    const M = app.model.get();
    return M.order.find((id) => app.data.byId.get(id).slot === f && !S.votes[id] && !sk.has(id)) || null;
  }
  const d = daily(app);
  return d.ids.find((id) => !S.votes[id] && !sk.has(id)) || null;
}

function toolbar(app) {
  const f = app.ui.filter || "all";
  const present = new Set(app.data.items.map((it) => it.slot));
  const chips = [["all", t("slot.all")], ...SLOTS.filter((s) => present.has(s.k)).map((s) => [s.k, t("slot." + s.k)])];
  let right = "";
  if (f === "all") {
    const d = daily(app);
    const S = app.ls();
    const done = d.ids.filter((id) => S.votes[id]).length;
    right = `<span class="progress-txt">${t("disc.today", { done, total: d.ids.length })}</span><div class="progress-bar"><i style="width:${(done / Math.max(1, d.ids.length)) * 100}%"></i></div>`;
  }
  return `<div class="toolbar"><div class="chips">${chips.map(([k, l]) => `<button class="chip ${f === k ? "on" : ""}" data-act="filter" data-v="${k}">${esc(l)}</button>`).join("")}</div><div class="tb-right">${right}</div></div>`;
}

export function render(app) {
  const id = currentId(app);
  if (!id) return toolbar(app) + doneState(app);
  const it = app.data.byId.get(id);
  const S = app.ls();
  const M = app.model.get();
  const inf = M.info.get(id) || {};

  let why;
  if (M.cold) why = `<p class="muted small">${t("disc.cold")}</p>`;
  else {
    const near = nearestLiked(app, id);
    const tags = whyTags(app, id);
    const pct = inf.pct != null ? inf.pct : 50;
    const C = 2 * Math.PI * 24;
    why = `<div class="why">
      <div class="meter" title="${t("disc.matchTitle")}"><svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" fill="none" stroke="var(--line)" stroke-width="3"/><circle cx="28" cy="28" r="24" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${((C * pct) / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/></svg><b>${pct}</b></div>
      <div class="why-lines">
        ${near ? `<button class="nearest" data-act="item" data-id="${esc(near.it.id)}">${img(near.it, { cls: "mini" })}<span>${t("disc.nearest", { name: `<b>${esc(near.it.brand)}</b>`, pct: Math.round(near.sim * 100) })}</span></button>` : ""}
        <div class="why-tags">${tags.plus.map((x) => `<span class="wt p">+ ${esc(x)}</span>`).join("")}${tags.minus.map((x) => `<span class="wt n">− ${esc(x)}</span>`).join("")}${!tags.plus.length && !tags.minus.length ? `<span class="wt">${t("disc.explore")}</span>` : ""}</div>
      </div></div>`;
  }

  const partner = app.state.profile.partner || [];
  const rel = relation(it.a.color, partner);
  const duo = rel ? `<div class="block"><div class="block-title"><span class="eyebrow">${t("disc.withPartner")}</span></div>
    <div class="duo"><div class="duo-sw"><i style="background:${hex(it.a.color)}" title="${esc(lab("color", it.a.color))}"></i><span>+</span>${partner.map((c) => `<i style="background:${hex(c)}" title="${esc(lab("color", c))}"></i>`).join("")}</div>
    <div class="verdict"><b>${t("rel." + rel)}</b>${t("rel." + rel + ".txt")}</div></div></div>` : "";

  const rs = new Set(S.reasons[id] || []);
  const reasons = `<div class="block"><div class="block-title"><span class="eyebrow">${t("disc.reasons")}</span><span class="muted small">${t("disc.optional")}</span></div>
    <div class="reasons">${REASONS.map((r, i) => `<button class="chip ${rs.has(r) ? "on" : ""}" data-act="reason" data-id="${esc(id)}" data-v="${r}">${t("reason." + r)}<kbd>${i + 1}</kbd></button>`).join("")}</div></div>`;

  return `${toolbar(app)}
  <div class="disc ${app.ui.enter ? "card-enter" : ""}">
    <div class="disc-card">${swipeCard(app, it)}</div>
    <div class="disc-info">
      <div class="eyebrow meta">${metaLine(it)}</div>
      <h1 class="title">${esc(it.title)}</h1>
      <div class="price">${priceHtml(it, { prices: app.data.prices })}${inf.over ? `<span class="over">${t("disc.overBudget")}</span>` : ""}</div>
      <div class="block"><div class="block-title"><span class="eyebrow">${t("disc.why")}</span></div>${why}</div>
      ${duo}
      ${reasons}
      <div class="vote-dock">${voteBar(id, S.votes[id])}
        <div class="minor"><button data-act="undo">${t("common.undo")} <kbd>Z</kbd></button><button data-act="skip">${t("disc.skip")} <kbd>Space</kbd></button>${it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener">${t("item.open")} ↗ <kbd>O</kbd></a>` : ""}</div>
      </div>
    </div>
  </div>`;
}

function doneState(app) {
  const f = app.ui.filter || "all";
  if (f !== "all") return `<div class="empty card-enter"><div class="mark">Fin.</div><h2>${t("disc.slotDone")}</h2><div class="actions"><button class="btn solid" data-act="filter" data-v="all">${t("slot.all")}</button></div></div>`;
  return `<div class="empty card-enter"><div class="mark">Fin.</div><h2>${t("disc.doneTitle")}</h2><p>${t("disc.doneText")}</p>
    <div class="actions"><button class="btn solid" data-act="more">${t("disc.more")}</button><button class="btn" data-act="go" data-v="style">${t("disc.seeStyle")}</button><button class="btn ghost" data-act="go" data-v="list">${t("disc.seeList")}</button></div></div>`;
}

function vote(app, v) {
  const id = currentId(app);
  if (!id) return;
  flyOut($("#swipe"), v, () => {
    app.vote(id, v);
    app.ui.imgIdx = 0;
    app.ui.enter = true;
    app.render();
    app.ui.enter = false;
  });
}

export const actions = {
  vote: (app, el) => vote(app, el.dataset.v),
  undo: (app) => { if (app.undo()) app.render(); },
  skip: (app) => { const id = currentId(app); if (id) { skipped(app).add(id); app.ui.imgIdx = 0; app.render(); } },
  filter: (app, el) => { app.ui.filter = el.dataset.v; app.ui.imgIdx = 0; app.render(); },
  reason: (app, el) => {
    const S = app.ls();
    const s = new Set(S.reasons[el.dataset.id] || []);
    s.has(el.dataset.v) ? s.delete(el.dataset.v) : s.add(el.dataset.v);
    if (s.size) S.reasons[el.dataset.id] = [...s]; else delete S.reasons[el.dataset.id];
    app.commit();
    el.classList.toggle("on");
  },
  more: (app) => {
    const S = app.ls();
    const d = daily(app);
    const have = new Set(d.ids);
    const M = app.model.get();
    const add = mmr(app, M.order.filter((id) => !have.has(id)).slice(0, 40), DAILY);
    if (!add.length) return app.toast(t("disc.allSeen"));
    d.ids = [...d.ids, ...add];
    d.round = (d.round || 1) + 1;
    app.save();
    app.render();
  },
};

export function mount(app) {
  attachSwipe($("#swipe"), (v) => vote(app, v), (fx) => {
    const it = app.data.byId.get(currentId(app));
    if (!it || it.images.length < 2) return;
    const n = it.images.length;
    app.ui.imgIdx = ((app.ui.imgIdx || 0) + (fx < 0.35 ? -1 : 1) + n) % n;
    app.render();
  });
}

export function onKey(app, e) {
  const map = { ArrowLeft: "nope", ArrowDown: "meh", ArrowRight: "like", ArrowUp: "superlike" };
  if (map[e.key]) { vote(app, map[e.key]); return true; }
  const id = currentId(app);
  if (e.key === "z" || e.key === "Z") { actions.undo(app); return true; }
  if (e.key === " ") { actions.skip(app); return true; }
  if ((e.key === "o" || e.key === "O") && id) { const u = app.data.byId.get(id).url; if (u) window.open(u, "_blank", "noopener"); return true; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= REASONS.length && id) {
    const el = document.querySelector(`[data-act="reason"][data-v="${REASONS[n - 1]}"]`);
    if (el) actions.reason(app, el);
    return true;
  }
  return false;
}
