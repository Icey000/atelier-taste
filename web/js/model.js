/* 推荐模型（移植自 v6）：视觉原型 + 属性偏好 + 探索，可解释；全部在浏览器里算。 */
import { REWARD, LIKED, ARCHETYPES, BUDGETS, toEur } from "./config.js";
import { vecOf, lab } from "./data.js";

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const unit = (v) => { const n = Math.sqrt(dot(v, v)) || 1; for (let i = 0; i < v.length; i++) v[i] /= n; return v; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const zscore = (arr) => {
  const xs = arr.filter((x) => x != null);
  if (xs.length < 2) return arr.map(() => 0);
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1;
  return arr.map((x) => (x == null ? 0 : (x - m) / sd));
};
const dimOf = (tag) => tag.slice(0, tag.indexOf(":"));
const valOf = (tag) => tag.slice(tag.indexOf(":") + 1);

export function createModel(app) {
  let cache = null;
  let ver = 0;
  let built = -1;
  return {
    bump() { ver++; },
    get() {
      if (built !== ver || !cache) { cache = build(app); built = ver; }
      return cache;
    },
  };
}

function build(app) {
  const D = app.data;
  const S = app.ls();
  const P = app.state.profile;
  const t0 = performance.now();

  const sig = {};
  for (const [id, v] of Object.entries(S.votes)) if (D.byId.has(id) && v in REWARD) sig[id] = REWARD[v];

  // 「打动 / 劝退你的是」→ 对应维度加权
  const rc = {};
  for (const [id, rs] of Object.entries(S.reasons || {})) if (sig[id] !== undefined) for (const r of rs) rc[r] = (rc[r] || 0) + 1;
  const boost = (k) => 1 + Math.min(1, (rc[k] || 0) / 5);
  const dimW = { collar: boost("collar"), fabric: boost("fabric"), color: boost("color"), fit: boost("fit"), brand: 0.7, category: 1, pattern: 1 };
  const wVis = 0.6 * (1 + Math.min(0.3, (rc.vibe || 0) / 15));
  const wPrice = boost("price");

  // 属性偏好：向「你的平均口味」收缩的平滑平均（拒掉的远多于喜欢时，向 0 收缩会让冷门属性显得好）
  const vals = Object.values(sig);
  const g = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const attr = {};
  for (const id in sig) for (const a of D.byId.get(id).tags) {
    const s = attr[a] || (attr[a] = { n: 0, sum: 0 });
    s.n++; s.sum += sig[id];
  }
  for (const a in attr) { attr[a].mean = (attr[a].sum + 3 * g) / (attr[a].n + 3); attr[a].rel = attr[a].mean - g; }
  const attrScore = (it) => {
    let s = 0, w = 0;
    for (const a of it.tags) { const wt = dimW[dimOf(a)] || 1; s += (attr[a] ? attr[a].mean : g) * wt; w += wt; }
    return w ? s / w : 0;
  };

  // 视觉原型
  let pos = null, neg = null;
  const liked = [], rated = [];
  if (D.vecs) {
    const P1 = new Float32Array(D.dim), N1 = new Float32Array(D.dim);
    let hp = false, hn = false;
    for (const id in sig) {
      const it = D.byId.get(id);
      const v = vecOf(D, it);
      rated.push(it);
      if (sig[id] >= 0.6) liked.push(it);
      if (sig[id] > 0.3) { hp = true; for (let i = 0; i < D.dim; i++) P1[i] += sig[id] * v[i]; }
      if (sig[id] < -0.3) { hn = true; for (let i = 0; i < D.dim; i++) N1[i] -= sig[id] * v[i]; }
    }
    if (hp) pos = unit(P1);
    if (hn) neg = unit(N1);
  }
  const cold = !pos;

  const budget = BUDGETS.find((b) => b.k === P.budget) || BUDGETS[BUDGETS.length - 1];
  const pool = D.items.filter((it) => it.available !== false && it.wearable !== false);
  // 已买的单品：别再推几乎一样的
  const bought = Object.entries(S.plan || {}).filter(([id, p]) => p.s === "bought" && D.byId.has(id)).map(([id]) => vecOf(D, D.byId.get(id))).filter(Boolean);
  const info = new Map();
  const visArr = [], attrArr = [];
  for (const it of pool) {
    const v = vecOf(D, it);
    const vis = v && pos ? dot(v, pos) - (neg ? 0.4 * dot(v, neg) : 0) : null;
    const a = attrScore(it);
    let dup = false;
    if (v) for (const b of bought) if (dot(v, b) > 0.9) { dup = true; break; }
    info.set(it.id, { vis, a, dup });
    visArr.push(vis); attrArr.push(a);
  }
  const zv = zscore(visArr), za = zscore(attrArr);
  pool.forEach((it, i) => {
    const x = info.get(it.id);
    let s = cold ? za[i] : wVis * zv[i] + 0.4 * za[i];
    const eur = toEur(it.now, it.cur);
    x.over = budget.max !== Infinity && eur != null && eur > budget.max * 1.1;
    if (x.over) s -= 0.8 * wPrice;
    if (x.dup) s -= 1.5;
    x.base = s;
  });
  // 契合度 = 在全库里的百分位（不含预算惩罚，只看口味）
  const byTaste = [...pool].sort((p, q) => tasteOf(info.get(p.id)) - tasteOf(info.get(q.id)));
  byTaste.forEach((it, r) => { info.get(it.id).pct = Math.round((r / Math.max(1, byTaste.length - 1)) * 100); });

  // 第二阶段：只给前 300 个候选算「新鲜度」，避免全库 × 全部已评 的平方开销
  const unrated = pool.filter((it) => sig[it.id] === undefined).sort((p, q) => info.get(q.id).base - info.get(p.id).base);
  const head = unrated.slice(0, 300);
  if (D.vecs && rated.length) {
    const sample = rated.slice(-150);
    const nov = head.map((it) => {
      const v = vecOf(D, it);
      let mx = 0;
      for (const r of sample) { const s = dot(v, vecOf(D, r)); if (s > mx) mx = s; }
      return 1 - mx;
    });
    const zn = zscore(nov);
    head.forEach((it, i) => { info.get(it.id).score = info.get(it.id).base + (cold ? 0.3 : 0.15) * zn[i]; });
  }
  for (const it of pool) { const x = info.get(it.id); if (x.score == null) x.score = x.base; }
  const order = [...head.sort((p, q) => info.get(q.id).score - info.get(p.id).score), ...unrated.slice(300)].map((it) => it.id);

  return { sig, attr, g, info, cold, liked, rated, order, ms: Math.round(performance.now() - t0) };

  function tasteOf(x) { return cold ? x.a : 0.6 * (x.vis || 0) + 0.4 * x.a; }
}

export function nearestLiked(app, id) {
  const D = app.data, M = app.model.get();
  const it = D.byId.get(id);
  const v = vecOf(D, it);
  if (!v) return null;
  let best = null, bs = 0;
  for (const l of M.liked) {
    if (l.id === id) continue;
    const s = dot(v, vecOf(D, l));
    if (s > bs) { bs = s; best = l; }
  }
  return best ? { it: best, sim: bs } : null;
}

export function whyTags(app, id) {
  const M = app.model.get();
  const it = app.data.byId.get(id);
  const scored = it.tags.map((a) => ({ a, s: M.attr[a] ? M.attr[a].rel : 0, n: M.attr[a] ? M.attr[a].n : 0 })).filter((x) => x.n >= 2);
  const plus = scored.filter((x) => x.s > 0.06).sort((a, b) => b.s - a.s).slice(0, 3);
  const minus = scored.filter((x) => x.s < -0.1).sort((a, b) => a.s - b.s).slice(0, 2);
  const name = (x) => lab(dimOf(x.a), valOf(x.a));
  return { plus: plus.map(name), minus: minus.map(name) };
}

// MMR 打散：避免连续出现同款
export function mmr(app, ids, k = ids.length, lambda = 0.75) {
  const D = app.data, M = app.model.get();
  if (ids.length <= 2) return ids.slice(0, k);
  const sc = ids.map((id) => M.info.get(id).score);
  const lo = Math.min(...sc), hi = Math.max(...sc), span = hi - lo || 1;
  const pool = ids.map((id, i) => ({ id, rel: (sc[i] - lo) / span, v: vecOf(D, D.byId.get(id)) }));
  const out = [];
  while (pool.length && out.length < k) {
    let bi = 0, bs = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      let red = 0;
      for (const p of out.slice(-3)) { const s = c.v && p.v ? dot(c.v, p.v) : 0; if (s > red) red = s; }
      const val = lambda * c.rel - (1 - lambda) * red;
      if (val > bs) { bs = val; bi = i; }
    }
    out.push(pool.splice(bi, 1)[0]);
  }
  return out.map((x) => x.id);
}

/* ---------------- 审美档案 ---------------- */
export function taste(app) {
  const D = app.data, S = app.ls(), M = app.model.get();
  const rated = Object.keys(S.votes).filter((id) => D.byId.has(id)).map((id) => D.byId.get(id));
  const isL = (it) => LIKED.has(S.votes[it.id]);
  const isD = (it) => S.votes[it.id] === "nope" || S.votes[it.id] === "dislike";
  const L = rated.filter(isL);
  const N = rated.length;
  const st = {};
  for (const it of rated) for (const a of it.tags) {
    const x = st[a] || (st[a] = { key: a, dim: dimOf(a), val: valOf(a), n: 0, l: 0, d: 0 });
    x.n++; if (isL(it)) x.l++; if (isD(it)) x.d++;
  }
  const all = Object.values(st);
  for (const x of all) {
    const expected = N ? (x.n * L.length) / N : 0;
    x.lift = (x.l + 1) / (expected + 1);
    x.score = (x.lift - 1) * Math.log(1 + x.l);
    x.name = lab(x.dim, x.val);
  }
  const favored = all.filter((x) => x.l >= 2 && x.n >= 2 && x.lift >= 1.15).sort((a, b) => b.score - a.score);
  const avoided = all.filter((x) => x.l === 0 && x.n >= 3).sort((a, b) => b.d - a.d || b.n - a.n);
  const byDim = (dim) => all.filter((x) => x.dim === dim);

  const cats = byDim("category").filter((x) => x.l > 0).sort((a, b) => b.l - a.l || b.lift - a.lift).slice(0, 2);
  // 「无领 / 常规版型 / 纯色」这类默认值不算个人特征
  const BLAND = new Set(["collar:none", "fit:regular", "pattern:solid"]);
  const details = favored.filter((x) => ["collar", "fabric", "pattern", "fit"].includes(x.dim) && !BLAND.has(x.key)).slice(0, 3);
  const brand = byDim("brand").filter((x) => x.l >= 2).sort((a, b) => b.l - a.l || b.lift - a.lift)[0] || null;

  // 色盘：喜欢的东西里各颜色的分量
  const w = {};
  for (const [id, s] of Object.entries(M.sig)) if (s > 0.3) { const c = D.byId.get(id).a.color; if (c && c !== "unknown") w[c] = (w[c] || 0) + s; }
  const palette = Object.entries(w).map(([c, x]) => ({ c, w: x })).sort((a, b) => b.w - a.w);
  const totalW = palette.reduce((a, b) => a + b.w, 0);

  // 风格原型
  let arche = null;
  if (L.length >= 3) {
    const ranked = ARCHETYPES.map((A) => {
      let s = 0, wsum = 0;
      for (const [k, wt] of Object.entries(A.w)) {
        wsum += wt;
        const x = st[k];
        if (x) s += wt * Math.log2(x.lift) * (x.l > 0 ? 1 : 0.5);
      }
      return { id: A.id, s: s / Math.sqrt(wsum) };
    }).sort((a, b) => b.s - a.s);
    arche = ranked[0].s > 0 ? ranked[0].id : "explorer";
  }

  const judged = N;
  const loves = rated.filter((it) => S.votes[it.id] === "superlike").length;
  const conf = Math.min(1, L.length / 20) * 0.6 + Math.min(1, judged / 80) * 0.4;
  const mood = L.sort((a, b) => (S.votes[b.id] === "superlike") - (S.votes[a.id] === "superlike") || ((M.info.get(b.id) || {}).score || 0) - ((M.info.get(a.id) || {}).score || 0));
  return { judged, likes: L.length, loves, favored, avoided, byDim, cats, details, brand, palette, totalW, arche, conf, mood };
}
