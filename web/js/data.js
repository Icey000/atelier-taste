/* 数据层：读取流水线产出的静态文件（契约见 atelier-oss/docs/data-contract.md） */
import { getLang } from "./i18n.js";
import { slotOf, toEur } from "./config.js";

const BASE = "data/";
let LABELS = {};

async function getJson(p) {
  const r = await fetch(BASE + p, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
  return r.json();
}

export async function loadIndex() {
  const idx = await getJson("index.json");
  try { LABELS = await getJson(idx.labels || "labels.json"); } catch (_) { LABELS = {}; }
  return idx;
}

export function lab(dim, key) {
  if (dim === "brand") return key;
  const e = LABELS[dim] && LABELS[dim][key];
  return e ? e[getLang()] || e.en || key : key;
}
export const hex = (color) => (LABELS.color && LABELS.color[color] && LABELS.color[color].hex) || "#a89f91";
export const isLight = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || "");
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
};

const SYM = { EUR: "€", GBP: "£", USD: "$", CAD: "CA$", CNY: "¥", DKK: "kr", SEK: "kr", NOK: "kr" };
export function money(n, cur = "EUR") {
  if (n == null) return "";
  const v = n % 1 ? n.toFixed(2) : String(n);
  const s = SYM[cur] || cur;
  return ["EUR", "DKK", "SEK", "NOK"].includes(cur) ? `${v.replace(".", ",")} ${s}` : `${s}${v}`;
}

function normalize(r, row) {
  const a = r.attrs || {};
  const p = r.price || {};
  const now = p.amount == null ? null : +p.amount;
  const old = p.compareAt && now && p.compareAt > now ? +p.compareAt : null;
  const tags = [];
  for (const d of ["category", "color", "collar", "fabric", "fit", "pattern"]) if (a[d] && a[d] !== "unknown") tags.push(`${d}:${a[d]}`);
  if (r.brand) tags.push(`brand:${r.brand}`);
  const cur = p.currency || "EUR";
  return {
    ...r, row, a, now, old, cur,
    eur: toEur(now, cur),
    off: old ? Math.round((1 - now / old) * 100) : 0,
    slot: slotOf(a.category),
    images: (r.images || []).filter(Boolean),
    tags,
  };
}

export async function loadLine(index, line) {
  const L = index.lines[line];
  if (!L) throw new Error(`line ${line} not available`);
  const dim = (index.model && index.model.dim) || 768;
  const [raw, buf, seeds, prices] = await Promise.all([
    getJson(L.catalog),
    fetch(BASE + L.embeddings, { cache: "no-cache" }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null),
    L.seeds ? getJson(L.seeds).catch(() => ({ ids: [] })) : { ids: [] },
    L.prices ? getJson(L.prices).catch(() => null) : null,
  ]);
  const items = raw.map(normalize);
  // 品类认不出来的多半不是衣服（领带、鞋、包、床品），不进推荐池；行号已经定好，不影响向量对齐
  for (const it of items) it.wearable = !!it.a.category && it.a.category !== "unknown";
  let vecs = null;
  if (buf && buf.byteLength === items.length * dim) {
    const q = new Int8Array(buf);
    vecs = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) vecs[i] = q[i] / 127;
  }
  const byId = new Map(items.map((it) => [it.id, it]));
  return {
    line, dim, items, byId, vecs,
    seeds: (seeds.ids || []).filter((id) => byId.has(id)),
    prices: (prices && prices.items) || {},
    pricesAt: prices && prices.checkedAt,
    generatedAt: index.generatedAt,
  };
}

export function vecOf(D, it) {
  return D.vecs && it ? D.vecs.subarray(it.row * D.dim, (it.row + 1) * D.dim) : null;
}
