/* 本机存储：IndexedDB 为主，localStorage 镜像兜底。没有账号，数据不离开这台设备。 */

const KEY = "atelier_state_v1";
let db = null;
let timer = null;

export function blank() {
  return {
    v: 1,
    profile: { line: null, budget: "any", partner: [], lang: null, theme: null, onboarded: false, createdAt: new Date().toISOString() },
    lines: {},
    // 只在本机统计，用来自查「上手难不难、风格卡有没有人存」
    metrics: { visits: [], seedStart: 0, seedDone: 0, cardSave: 0, cardShare: 0 },
    updatedAt: null,
  };
}

export function lineState(s, line) {
  if (!s.lines[line]) s.lines[line] = { votes: {}, reasons: {}, plan: {}, daily: null, seeds: { i: 0, extra: [] }, history: [] };
  return s.lines[line];
}

function openDb() {
  return new Promise((res) => {
    try {
      if (!("indexedDB" in window)) return res(null);
      const r = indexedDB.open("atelier", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch (_) {
      res(null);
    }
  });
}

function idb(mode, fn) {
  return new Promise((res, rej) => {
    const t = db.transaction("kv", mode);
    const req = fn(t.objectStore("kv"));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
  });
}

function upgrade(s) {
  const b = blank();
  if (!s || typeof s !== "object") return b;
  return {
    ...b,
    ...s,
    profile: { ...b.profile, ...(s.profile || {}) },
    metrics: { ...b.metrics, ...(s.metrics || {}) },
    lines: s.lines && typeof s.lines === "object" ? s.lines : {},
  };
}

export async function load() {
  db = await openDb();
  let fromDb = null;
  let fromLs = null;
  if (db) {
    try { fromDb = await idb("readonly", (st) => st.get(KEY)); } catch (_) { fromDb = null; }
  }
  try { fromLs = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { fromLs = null; }
  // 两边都有时取更新的（页面关闭时 IndexedDB 可能来不及写完）
  let s = fromDb;
  if (fromLs && (!s || String(fromLs.updatedAt || "") > String(s.updatedAt || ""))) s = fromLs;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  return upgrade(s);
}

function writeNow(s) {
  s.updatedAt = new Date().toISOString();
  const json = JSON.stringify(s);
  try { localStorage.setItem(KEY, json); } catch (_) { /* 满了就只靠 IndexedDB */ }
  if (db) idb("readwrite", (st) => st.put(JSON.parse(json), KEY)).catch(() => {});
}

export function save(s, now = false) {
  clearTimeout(timer);
  if (now) return writeNow(s);
  timer = setTimeout(() => writeNow(s), 250);
}

export async function wipe() {
  clearTimeout(timer);
  try { localStorage.removeItem(KEY); } catch (_) {}
  if (db) await idb("readwrite", (st) => st.delete(KEY)).catch(() => {});
}

export function toBackup(s) {
  return { app: "atelier", kind: "backup", v: 1, exportedAt: new Date().toISOString(), state: s };
}

export function fromBackup(obj) {
  const s = obj && obj.app === "atelier" && obj.state ? obj.state : obj;
  if (!s || typeof s !== "object" || !s.profile || !s.lines) throw new Error("bad backup");
  return upgrade(s);
}
