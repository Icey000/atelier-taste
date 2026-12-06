/* 风格卡导出为图片（1080×1440），可直接分享到社交平台 */
import { t, getLang } from "./i18n.js";
import { lab, hex, isLight } from "./data.js";
import { archeName, archeBlurb, formulaParts } from "./components.js";
import { downloadBlob, toast } from "./ui.js";

const W = 1080, H = 1440;
const SERIF = `"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun",Georgia,serif`;
const SANS = `system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif`;

function loadImg(src) {
  return new Promise((res) => {
    if (!src) return res(null);
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
    setTimeout(() => res(null), 6000);
  });
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let cur = "";
  // 中文按字断行，英文按词断行
  const tokens = /[㐀-鿿]/.test(text) ? [...text] : text.split(/(\s+)/);
  for (const tok of tokens) {
    const next = cur + tok;
    if (ctx.measureText(next).width > maxW && cur.trim()) { lines.push(cur.trim()); cur = tok.trimStart(); } else cur = next;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

function cover(ctx, im, x, y, w, h) {
  const r = Math.max(w / im.width, h / im.height);
  const sw = w / r, sh = h / r;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}

function plainFormula(d) {
  if (d.likes < 1) return t("style.formulaEmpty");
  const { zh, cats, colors, details, brand } = formulaParts(d);
  if (zh) return `${details.length ? details.join(" · ") + " 的" : ""}${cats.join("与") || "单品"}${colors.length ? `，${colors.join("与")}为主色` : ""}${brand ? `，以 ${brand} 为锚` : ""}。`;
  return `${cats.join(" & ") || "Pieces"}${colors.length ? ` in ${colors.join(" & ")}` : ""}${details.length ? `, with ${details.join(", ")}` : ""}${brand ? ` — anchored by ${brand}` : ""}.`;
}

export async function renderCard(d) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const ink = "#1b1916", ink2 = "#565049", paper = "#f3efe8", line = "#d6cdbf";
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
  const M = 84;

  ctx.fillStyle = ink2;
  ctx.font = `600 24px ${SANS}`;
  ctx.textBaseline = "alphabetic";
  const eb = t("card.eyebrow").toUpperCase();
  if ("letterSpacing" in ctx) ctx.letterSpacing = "4px";
  ctx.fillText(eb, M, 120);
  const date = new Date().toLocaleDateString(getLang() === "zh" ? "zh-CN" : "en-GB", { year: "numeric", month: "short", day: "numeric" });
  ctx.textAlign = "right"; ctx.fillText(date, W - M, 120); ctx.textAlign = "left";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.fillStyle = line; ctx.fillRect(M, 146, W - 2 * M, 2);

  ctx.fillStyle = ink;
  ctx.font = `700 104px ${SERIF}`;
  let y = 280;
  for (const l of wrap(ctx, archeName(d), W - 2 * M).slice(0, 2)) { ctx.fillText(l, M, y); y += 116; }
  ctx.fillStyle = ink2;
  ctx.font = `400 34px ${SANS}`;
  y -= 56;
  for (const l of wrap(ctx, archeBlurb(d), W - 2 * M).slice(0, 2)) { ctx.fillText(l, M, y); y += 50; }

  // 三张心动单品
  // 多取几张候选，跳过加载失败或不允许跨域读取的
  const cand = d.mood.slice(0, 8);
  const loaded = await Promise.all(cand.map((it) => loadImg(it.images[0])));
  const pairs = cand.map((it, k) => [it, loaded[k]]).filter(([, im]) => im).slice(0, 3);
  const items = pairs.map(([it]) => it);
  const ims = pairs.map(([, im]) => im);
  const top = Math.max(y + 24, 400);
  const gap = 18, ih = 470;
  const iw = items.length ? (W - 2 * M - gap * (items.length - 1)) / items.length : 0;
  items.forEach((it, k) => {
    const x = M + k * (iw + gap);
    ctx.fillStyle = hex(it.a.color);
    ctx.fillRect(x, top, iw, ih);
    if (ims[k]) cover(ctx, ims[k], x, top, iw, ih);
  });
  y = top + (items.length ? ih : 0) + 86;

  ctx.fillStyle = ink;
  ctx.font = `500 40px ${SERIF}`;
  for (const l of wrap(ctx, plainFormula(d), W - 2 * M).slice(0, 3)) { ctx.fillText(l, M, y); y += 58; }

  // 色盘
  const pal = d.palette.slice(0, 5);
  const sum = pal.reduce((a, b) => a + b.w, 0);
  if (sum) {
    y += 20;
    let x = M;
    const pw = W - 2 * M, ph = 96;
    for (const p of pal) {
      const w = (p.w / sum) * pw;
      const h = hex(p.c);
      ctx.fillStyle = h; ctx.fillRect(x, y, w, ph);
      if (w > 90) {
        ctx.fillStyle = isLight(h) ? ink : paper;
        ctx.font = `500 24px ${SANS}`;
        ctx.fillText(lab("color", p.c), x + 16, y + ph - 20);
      }
      x += w;
    }
    y += ph;
  }

  ctx.fillStyle = line; ctx.fillRect(M, H - 130, W - 2 * M, 2);
  ctx.fillStyle = ink2; ctx.font = `400 26px ${SANS}`;
  ctx.fillText(t("card.footer"), M, H - 78);
  ctx.fillStyle = ink; ctx.font = `italic 400 44px Georgia, ${SERIF}`;
  ctx.textAlign = "right"; ctx.fillText("Atelier", W - M, H - 74); ctx.textAlign = "left";

  return new Promise((res) => {
    try { c.toBlob((b) => res(b), "image/png"); } catch (_) { res(null); } // 图片跨域被污染时 toBlob 会抛错
  });
}

export async function shareCard(app, d) {
  toast(t("card.rendering"));
  let blob = await renderCard(d);
  if (!blob) {
    // 有图片不允许跨域读取：去掉商品图重画一张
    blob = await renderCard({ ...d, mood: [] });
  }
  if (!blob) return toast(t("card.failed"));
  const name = `atelier-style-${new Date().toISOString().slice(0, 10)}.png`;
  const file = new File([blob], name, { type: "image/png" });
  const m = app.state.metrics;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: archeName(d), text: t("card.shareText") });
      m.cardShare++; app.save();
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  downloadBlob(name, blob);
  m.cardSave++; app.save();
  toast(t("card.saved"));
}
