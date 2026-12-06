/* 设置面板（底部弹层）：系列、预算、另一半、语言、主题、数据、隐私 */
import { t, getLang, setLang } from "../i18n.js";
import { BUDGETS, LINES } from "../config.js";
import { esc, openSheet, closeSheet, downloadBlob, pickFile, toast } from "../ui.js";
import { swatchPicker, togglePartner } from "./onboarding.js";
import * as store from "../store.js";

export function open(app, focus) {
  app.ui.settingsFocus = focus || null;
  openSheet(html(app), "settings");
  if (focus) setTimeout(() => { const el = document.getElementById("set-" + focus); if (el) el.scrollIntoView({ block: "start" }); }, 60);
}
function refresh(app) {
  const body = document.querySelector("#sheet .sheet");
  if (!body) return;
  const st = body.scrollTop;
  body.innerHTML = `<button class="sheet-x" data-act="closeSheet" aria-label="${t("common.close")}">×</button>` + html(app);
  body.scrollTop = st;
}

function html(app) {
  const P = app.state.profile;
  const m = app.state.metrics;
  const theme = P.theme || "system";
  return `<div class="settings-body">
    <h2 class="sheet-title">${t("set.title")}</h2>

    <section class="set-sec"><h3>${t("set.line")}</h3>
      <div class="seg">${LINES.map((l) => `<button class="${P.line === l ? "on" : ""}" data-act="set-line" data-v="${l}" ${app.index.lines[l] ? "" : "disabled"}>${t("line." + l)}${app.index.lines[l] ? "" : ` · ${t("ob.soon")}`}</button>`).join("")}</div>
    </section>

    <section class="set-sec"><h3>${t("set.budget")}</h3>
      <div class="seg wrap">${BUDGETS.map((b) => `<button class="${P.budget === b.k ? "on" : ""}" data-act="set-budget" data-v="${b.k}">${t("budget." + b.k)}</button>`).join("")}</div>
    </section>

    <section class="set-sec" id="set-partner"><h3>${t("set.partner")}</h3><p class="muted small">${t("ob.partnerHint")}</p>
      ${swatchPicker(new Set(P.partner || []))}
      ${(P.partner || []).length ? `<button class="link small" data-act="set-partner-clear">${t("set.partnerClear")}</button>` : ""}
    </section>

    <section class="set-sec"><h3>${t("set.display")}</h3>
      <div class="set-row"><span>${t("set.lang")}</span><div class="seg sm"><button class="${getLang() === "zh" ? "on" : ""}" data-act="set-lang" data-v="zh">中文</button><button class="${getLang() === "en" ? "on" : ""}" data-act="set-lang" data-v="en">English</button></div></div>
      <div class="set-row"><span>${t("set.theme")}</span><div class="seg sm">${["system", "light", "dark"].map((k) => `<button class="${theme === k ? "on" : ""}" data-act="set-theme" data-v="${k}">${t("theme." + k)}</button>`).join("")}</div></div>
    </section>

    <section class="set-sec"><h3>${t("set.data")}</h3>
      <p class="muted small">${t("set.dataHint")}</p>
      <div class="btn-row">
        <button class="btn" data-act="set-export">${t("set.export")}</button>
        <button class="btn" data-act="set-import">${t("set.import")}</button>
        <button class="btn ghost" data-act="set-redo">${t("set.redo")}</button>
        <button class="btn ghost danger" data-act="set-wipe">${t("set.wipe")}</button>
      </div>
    </section>

    <section class="set-sec"><h3>${t("set.about")}</h3>
      <p class="small">${t("set.privacy")}</p>
      <p class="muted small">${t("set.dataInfo", { n: app.data ? app.data.items.length : 0, at: app.index.generatedAt ? new Date(app.index.generatedAt).toLocaleDateString() : "—" })}${app.index.dev ? " · dev" : ""}</p>
      <p class="muted small">${t("set.metrics", { s: m.seedStart, d: m.seedDone, c: m.cardSave + m.cardShare, v: (m.visits || []).length })}</p>
    </section>
  </div>`;
}

export const actions = {
  "set-line": async (app, el) => {
    await app.switchLine(el.dataset.v);
    // 这条线还一件都没判断过：先滑种子图，别让推荐从零瞎猜
    if (!Object.keys(app.ls().votes).length && app.data.seeds.length) {
      closeSheet();
      app.ui.ob = { step: "seeds" };
      app.state.metrics.seedStart++;
      app.go("onboarding");
      return;
    }
    refresh(app);
    app.render();
  },
  "set-budget": (app, el) => { app.state.profile.budget = el.dataset.v; app.ls().daily = null; app.commit(); refresh(app); app.render(); },
  "partner-color": (app, el) => { togglePartner(app, el.dataset.v); refresh(app); app.render(); },
  "set-partner-clear": (app) => { app.state.profile.partner = []; app.save(); refresh(app); app.render(); },
  "set-lang": (app, el) => { app.state.profile.lang = el.dataset.v; setLang(el.dataset.v); app.save(); refresh(app); app.render(); },
  "set-theme": (app, el) => { app.state.profile.theme = el.dataset.v === "system" ? null : el.dataset.v; app.applyTheme(); app.save(); refresh(app); },
  "set-export": (app) => {
    const blob = new Blob([JSON.stringify(store.toBackup(app.state), null, 1)], { type: "application/json" });
    downloadBlob(`atelier-backup-${new Date().toISOString().slice(0, 10)}.json`, blob);
  },
  "set-import": async (app) => {
    const f = await pickFile("application/json,.json");
    if (!f) return;
    try {
      const s = store.fromBackup(JSON.parse(await f.text()));
      await app.replaceState(s);
      closeSheet();
      toast(t("set.imported"));
    } catch (_) {
      toast(t("set.importFailed"));
    }
  },
  "set-redo": (app) => { app.state.profile.onboarded = false; app.ui.ob = { step: "line" }; app.save(); closeSheet(); app.go("onboarding"); },
  "set-wipe": async (app) => {
    if (!confirm(t("set.wipeConfirm"))) return;
    await store.wipe();
    await app.replaceState(store.blank());
    closeSheet();
  },
};
