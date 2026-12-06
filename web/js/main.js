/* 入口：启动、路由、全局事件 */
import { t, setLang, detectLang } from "./i18n.js";
import * as store from "./store.js";
import { loadIndex, loadLine } from "./data.js";
import { createModel } from "./model.js";
import { LIKED } from "./config.js";
import { $, $$, toast, closeSheet, sheetOpen, today, esc } from "./ui.js";
import { openItem } from "./components.js";
import * as onboarding from "./views/onboarding.js";
import * as discover from "./views/discover.js";
import * as style from "./views/style.js";
import * as list from "./views/list.js";
import * as settings from "./views/settings.js";

const VIEWS = { onboarding, discover, style, list };
const app = { ui: {}, view: "discover", state: null, index: null, data: null, model: null };
window.__atelier = app; // 便于调试

app.ls = () => store.lineState(app.state, app.state.profile.line);
app.save = () => store.save(app.state);
app.commit = () => { if (app.model) app.model.bump(); store.save(app.state); };
app.toast = toast;

app.vote = (id, v) => {
  const S = app.ls();
  S.history.push({ id, prev: S.votes[id] || null, planPrev: S.plan[id] ? { ...S.plan[id] } : null });
  if (S.history.length > 50) S.history.shift();
  S.votes[id] = v;
  const it = app.data.byId.get(id);
  if (LIKED.has(v)) {
    if (!S.plan[id]) S.plan[id] = { s: "want", at: new Date().toISOString(), price: it ? it.now : null };
  } else if (S.plan[id] && S.plan[id].s === "want") delete S.plan[id];
  app.commit();
};

app.undo = () => {
  const S = app.ls();
  const h = S.history.pop();
  if (!h) { toast(t("common.nothingToUndo")); return false; }
  if (h.prev) S.votes[h.id] = h.prev; else delete S.votes[h.id];
  if (h.planPrev) S.plan[h.id] = h.planPrev; else delete S.plan[h.id];
  if (app.ui.skipped) app.ui.skipped.delete(h.id);
  app.ui.imgIdx = 0;
  app.commit();
  return true;
};

app.switchLine = async (line) => {
  if (!app.index.lines[line]) return;
  if (!app.data || app.data.line !== line) {
    app.data = await loadLine(app.index, line);
    app.model = createModel(app);
  }
  app.state.profile.line = line;
  app.ui.filter = "all";
  app.ui.skipped = new Set();
  app.ui.imgIdx = 0;
  app.commit();
};

app.applyTheme = () => {
  const pref = app.state.profile.theme;
  const th = pref || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = th;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = th === "dark" ? "#13120f" : "#f3efe8";
};

app.replaceState = async (s) => {
  app.state = s;
  store.save(s, true);
  setLang(s.profile.lang || detectLang());
  app.applyTheme();
  app.ui = {};
  let line = s.profile.line;
  if (!line || !app.index.lines[line]) line = Object.keys(app.index.lines)[0];
  app.data = null;
  await app.switchLine(line);
  app.go(s.profile.onboarded ? "discover" : "onboarding");
};

function chrome() {
  for (const el of $$("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of $$("[data-i18n-label]")) el.setAttribute("aria-label", t(el.dataset.i18nLabel));
  for (const b of $$("[data-nav]")) b.classList.toggle("on", b.dataset.nav === app.view);
  const S = app.ls();
  const want = Object.entries(S.votes).filter(([id, v]) => LIKED.has(v) && app.data.byId.has(id) && (!S.plan[id] || S.plan[id].s === "want")).length;
  for (const el of $$("[data-badge=list]")) el.textContent = want ? String(want) : "";
}

app.render = () => {
  const V = VIEWS[app.view];
  document.body.dataset.view = app.view;
  $("#view").innerHTML = V.render(app);
  if (V.mount) V.mount(app);
  chrome();
};

app.go = (v) => {
  if (!VIEWS[v]) v = "discover";
  if (v !== "onboarding" && !app.state.profile.onboarded) v = "onboarding";
  if (v === "onboarding" && app.state.profile.onboarded && !app.ui.ob) v = "discover";
  app.view = v;
  if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
  app.ui.imgIdx = 0;
  window.scrollTo(0, 0);
  app.render();
};

/* ---------------- 全局事件 ---------------- */
const SHEET = {
  closeSheet: () => closeSheet(),
  vote: (app_, el) => {
    app.vote(el.dataset.id, el.dataset.v);
    closeSheet();
    app.render();
    toast(t("vote.saved", { v: t("vote." + el.dataset.v) }));
  },
};
const GLOBAL = {
  go: (app_, el) => { closeSheet(); app.go(el.dataset.v); },
  settings: (app_, el) => settings.open(app, el.dataset.v),
  closeSheet: () => closeSheet(),
  item: (app_, el) => openItem(app, el.dataset.id),
};

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  const inSheet = !!el.closest("#sheet");
  const chain = inSheet ? [SHEET, settings.actions, GLOBAL] : [VIEWS[app.view].actions, GLOBAL];
  for (const h of chain) {
    if (h && h[act]) {
      e.preventDefault();
      try { await h[act](app, el, e); } catch (err) { console.error(err); toast(t("common.error")); }
      return;
    }
  }
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches && e.target.matches("input, textarea, select")) return;
  if (sheetOpen()) { if (e.key === "Escape") closeSheet(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Enter" && e.target.matches && e.target.matches('[role="button"][data-act]')) { e.target.click(); return; }
  const V = VIEWS[app.view];
  if (V.onKey && V.onKey(app, e)) e.preventDefault();
});

window.addEventListener("hashchange", () => {
  const v = location.hash.slice(1);
  if (v && v !== app.view && VIEWS[v]) app.go(v);
});
window.addEventListener("pagehide", () => { if (app.state) store.save(app.state, true); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => app.state && app.applyTheme());

/* ---------------- 启动 ---------------- */
async function boot() {
  app.state = await store.load();
  setLang(app.state.profile.lang || detectLang());
  app.applyTheme();
  try {
    app.index = await loadIndex();
    let line = app.state.profile.line;
    if (!line || !app.index.lines[line]) line = Object.keys(app.index.lines)[0];
    await app.switchLine(line);
  } catch (err) {
    console.error(err);
    $("#view").innerHTML = `<div class="empty"><div class="mark">Hm.</div><h2>${t("boot.failTitle")}</h2><p>${t("boot.failText")}</p><p class="muted small">${esc(err.message)}</p><div class="actions"><button class="btn solid" onclick="location.reload()">${t("boot.retry")}</button></div></div>`;
    return;
  }
  const vs = app.state.metrics.visits;
  if (vs[vs.length - 1] !== today()) { vs.push(today()); if (vs.length > 90) vs.shift(); }
  app.save();
  const want = location.hash.slice(1);
  app.go(app.state.profile.onboarded ? (VIEWS[want] && want !== "onboarding" ? want : "discover") : "onboarding");

  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if ("serviceWorker" in navigator && (!local || location.search.includes("sw=1"))) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
boot();
