/* 引导：欢迎 → 男装/女装 → 预算 → 另一半（可跳过）→ 滑 20 张种子图 → 风格卡 */
import { t, setLang, getLang } from "../i18n.js";
import { BUDGETS, PARTNER_COLORS, SEED_COUNT, LINES } from "../config.js";
import { lab, hex, isLight } from "../data.js";
import { esc, img, attachSwipe, flyOut, $ } from "../ui.js";
import { swipeCard, voteBar, styleCard } from "../components.js";
import { taste } from "../model.js";
import { shareCard } from "../share.js";

const STEPS = ["welcome", "line", "budget", "partner", "seeds", "reveal"];
const ob = (app) => app.ui.ob || (app.ui.ob = { step: "welcome" });

function seedList(app) {
  const S = app.ls();
  const ok = (id) => { const it = app.data.byId.get(id); return it && it.wearable !== false; };
  return [...app.data.seeds.filter(ok).slice(0, SEED_COUNT), ...(S.seeds.extra || []).filter(ok)];
}
function nextSeed(app) {
  const S = app.ls();
  return seedList(app).find((id) => !S.votes[id]) || null;
}

function progress(app, step) {
  const i = STEPS.indexOf(step);
  return `<div class="ob-steps">${STEPS.slice(1, 5).map((s, k) => `<i class="${k + 1 <= i ? "on" : ""}"></i>`).join("")}</div>`;
}

export function render(app) {
  const o = ob(app);
  const P = app.state.profile;
  switch (o.step) {
    case "welcome": {
      return `<section class="ob ob-welcome card-enter">
        <div class="ob-lang"><button class="link" data-act="ob-lang">${getLang() === "zh" ? "English" : "中文"}</button></div>
        <div class="ob-mark">Atelier</div>
        <h1 class="ob-title">${t("ob.hero")}</h1>
        <p class="ob-sub">${t("ob.heroSub")}</p>
        <ol class="ob-how">
          <li><b>1</b><span>${t("ob.how1")}</span></li>
          <li><b>2</b><span>${t("ob.how2")}</span></li>
          <li><b>3</b><span>${t("ob.how3")}</span></li>
        </ol>
        <button class="btn solid lg" data-act="ob-next">${t("ob.start")}</button>
        <p class="ob-fine">${t("ob.private")}</p>
      </section>`;
    }
    case "line": {
      return `<section class="ob card-enter">${progress(app, "line")}
        <h2 class="ob-q">${t("ob.qLine")}</h2>
        <div class="opt-list">${LINES.map((l) => {
          const ok = !!app.index.lines[l];
          return `<button class="opt ${P.line === l ? "on" : ""}" data-act="ob-line" data-v="${l}" ${ok ? "" : "disabled"}>
            <span class="opt-t">${t("line." + l)}</span><span class="opt-d">${ok ? t("ob.lineCount", { n: app.index.lines[l].count }) : t("ob.soon")}</span></button>`;
        }).join("")}</div>
      </section>`;
    }
    case "budget": {
      return `<section class="ob card-enter">${progress(app, "budget")}
        <h2 class="ob-q">${t("ob.qBudget")}</h2>
        <p class="ob-hint">${t("ob.budgetHint")}</p>
        <div class="opt-list">${BUDGETS.map((b) => `<button class="opt ${P.budget === b.k ? "on" : ""}" data-act="ob-budget" data-v="${b.k}"><span class="opt-t">${t("budget." + b.k)}</span></button>`).join("")}</div>
        <button class="btn ghost" data-act="ob-back">${t("common.back")}</button>
      </section>`;
    }
    case "partner": {
      const sel = new Set(P.partner || []);
      return `<section class="ob card-enter">${progress(app, "partner")}
        <h2 class="ob-q">${t("ob.qPartner")}</h2>
        <p class="ob-hint">${t("ob.partnerHint")}</p>
        ${swatchPicker(sel)}
        <div class="ob-actions">
          <button class="btn ghost" data-act="ob-skip-partner">${t("ob.skip")}</button>
          <button class="btn solid" data-act="ob-next" ${sel.size ? "" : "disabled"}>${t("common.next")}</button>
        </div>
      </section>`;
    }
    case "seeds": {
      const list = seedList(app);
      const id = nextSeed(app);
      if (!id) return revealGate(app);
      const S = app.ls();
      const done = list.filter((x) => S.votes[x]).length;
      const it = app.data.byId.get(id);
      return `<section class="ob ob-seeds">
        <div class="seed-head"><span class="eyebrow">${t("ob.seedTitle")}</span><span class="count">${done + 1} / ${list.length}</span></div>
        <div class="seed-bar"><i style="width:${(done / list.length) * 100}%"></i></div>
        <div class="seed-stage ${app.ui.enter ? "card-enter" : ""}">${swipeCard(app, it)}</div>
        <div class="seed-meta"><span class="eyebrow">${esc(it.brand)}</span><span class="t">${esc(it.title)}</span></div>
        ${voteBar(id, null)}
        <div class="seed-foot"><button class="link" data-act="undo">${t("common.undo")}</button><span class="muted">${t("ob.seedTip")}</span></div>
      </section>`;
    }
    case "reveal": {
      const d = taste(app);
      return `<section class="ob ob-reveal">
        <div class="reveal-intro"><span class="eyebrow">${t("ob.revealEyebrow")}</span><h2 class="ob-q">${t("ob.revealTitle")}</h2></div>
        <div class="reveal-card">${styleCard(app, d)}</div>
        <div class="ob-actions">
          <button class="btn" data-act="share-card">${t("card.save")}</button>
          <button class="btn solid lg" data-act="ob-finish">${t("ob.startBrowsing")} →</button>
        </div>
        <p class="ob-fine">${t("ob.revealFine")}</p>
      </section>`;
    }
  }
  return "";
}

function revealGate(app) {
  const S = app.ls();
  const likes = seedList(app).filter((id) => ["like", "superlike"].includes(S.votes[id])).length;
  // 一件都没喜欢：再补 6 张，换个方向
  if (likes < 2 && (S.seeds.extra || []).length < 12) {
    return `<section class="ob card-enter">
      <h2 class="ob-q">${t("ob.fewLikesTitle")}</h2>
      <p class="ob-hint">${t("ob.fewLikesText")}</p>
      <div class="ob-actions"><button class="btn solid" data-act="ob-more">${t("ob.moreSeeds")}</button><button class="btn ghost" data-act="ob-reveal">${t("ob.revealAnyway")}</button></div>
    </section>`;
  }
  ob(app).step = "reveal";
  app.state.profile.onboarded = true;
  app.state.metrics.seedDone++;
  app.save();
  return render(app);
}

export function swatchPicker(sel) {
  return `<div class="swatches">${PARTNER_COLORS.map((c) => {
    const h = hex(c);
    return `<button class="sw ${sel.has(c) ? "on" : ""}" data-act="partner-color" data-v="${c}" style="--c:${h};--fg:${isLight(h) ? "#1b1916" : "#f3efe8"}" aria-pressed="${sel.has(c)}"><i></i><span>${esc(lab("color", c))}</span></button>`;
  }).join("")}</div>`;
}

export function togglePartner(app, c) {
  const P = app.state.profile;
  const s = new Set(P.partner || []);
  if (s.has(c)) s.delete(c);
  else if (s.size < 3) s.add(c);
  P.partner = [...s];
  app.save();
}

function go(app, step) {
  ob(app).step = step;
  app.ui.imgIdx = 0;
  app.render();
}

export const actions = {
  "ob-lang": (app) => { app.state.profile.lang = getLang() === "zh" ? "en" : "zh"; setLang(app.state.profile.lang); app.save(); app.render(); },
  "ob-next": (app) => {
    const o = ob(app);
    const i = STEPS.indexOf(o.step);
    const nx = STEPS[i + 1];
    if (nx === "seeds") return startSeeds(app);
    go(app, nx);
  },
  "ob-back": (app) => { const o = ob(app); go(app, STEPS[Math.max(0, STEPS.indexOf(o.step) - 1)]); },
  "ob-line": async (app, el) => {
    await app.switchLine(el.dataset.v);
    go(app, "budget");
  },
  "ob-budget": (app, el) => { app.state.profile.budget = el.dataset.v; app.commit(); go(app, "partner"); },
  "partner-color": (app, el) => { togglePartner(app, el.dataset.v); app.render(); },
  "ob-skip-partner": (app) => { app.state.profile.partner = []; app.save(); startSeeds(app); },
  "ob-more": (app) => {
    const S = app.ls();
    const M = app.model.get();
    const seen = new Set(seedList(app));
    S.seeds.extra = [...(S.seeds.extra || []), ...M.order.filter((id) => !seen.has(id)).slice(0, 6)];
    app.save();
    app.render();
  },
  "ob-reveal": (app) => { app.state.profile.onboarded = true; app.state.metrics.seedDone++; app.save(); go(app, "reveal"); },
  "share-card": (app) => shareCard(app, taste(app)),
  "ob-finish": (app) => { app.state.profile.onboarded = true; app.save(); app.ui.ob = null; app.go("discover"); },
  vote: (app, el) => seedVote(app, el.dataset.v),
  undo: (app) => { if (app.undo()) app.render(); },
};

function startSeeds(app) {
  app.state.metrics.seedStart++;
  app.save();
  go(app, "seeds");
}

function seedVote(app, v) {
  const id = nextSeed(app);
  if (!id) return;
  flyOut($("#swipe"), v, () => {
    app.vote(id, v);
    app.ui.imgIdx = 0;
    app.ui.enter = true;
    app.render();
    app.ui.enter = false;
  });
}

export function mount(app) {
  const o = ob(app);
  if (o.step !== "seeds") return;
  attachSwipe($("#swipe"), (v) => seedVote(app, v), (fx) => cycleImg(app, fx));
}

function cycleImg(app, fx) {
  const id = nextSeed(app);
  const it = id && app.data.byId.get(id);
  if (!it || it.images.length < 2) return;
  const n = it.images.length;
  app.ui.imgIdx = ((app.ui.imgIdx || 0) + (fx < 0.35 ? -1 : 1) + n) % n;
  app.render();
}

export function onKey(app, e) {
  const o = ob(app);
  if (o.step !== "seeds") return false;
  const map = { ArrowLeft: "nope", ArrowDown: "meh", ArrowRight: "like", ArrowUp: "superlike" };
  if (map[e.key]) { seedVote(app, map[e.key]); return true; }
  if (e.key === "z" || e.key === "Z") { if (app.undo()) app.render(); return true; }
  return false;
}
