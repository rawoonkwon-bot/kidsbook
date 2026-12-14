// v427: 큰 서랍 — 휴대폰 저장 공간(localStorage, 약 5MB)이 차지 않게, 큰 칸은 IndexedDB에 둬요
// 옮기는 칸: 잠수네 기록(kbc:jam:v1) · 합치기 기준점(kbc:syncSnap). 바코드 기록(kbc:records:v1) 등 나머지는 그대로 localStorage
// - 앱 켤 때 한 번 다 읽어 메모리에 두고(읽기는 그대로 바로바로), 쓸 때는 메모리 + IndexedDB
// - 처음 옮길 때: IndexedDB에 쓰고 다시 읽어 한 글자도 다르지 않은 걸 확인한 뒤에만 localStorage 칸을 비움
// - localStorage에 그 칸이 다시 생겼으면(예전 버전 앱이 씀) 그게 더 새것 → IndexedDB로 옮김
// - IndexedDB를 못 쓰는 기기는 예전처럼 localStorage. 옮긴 뒤 IndexedDB가 잠깐 안 열리면 그 칸은 메모리에만 두고(쓰지 않음) 다음에 다시
export const BIG_KEYS = new Set(["kbc:jam:v1", "kbc:syncSnap"]);
const FLAG = "kbc:big"; // "1" = 큰 칸이 IndexedDB에 있음
const DB = "kbc-store", ST = "kv";
let db = null, mode = "ls"; // ls = 예전처럼 · idb = 큰 서랍 · mem = 옮겼는데 이번엔 못 열림(메모리만)
const cache = new Map();
let chain = Promise.resolve(), lastErr = null;
const errFns = new Set();
export const onBigError = (fn) => errFns.add(fn);
const bc = typeof BroadcastChannel === "function" ? new BroadcastChannel("kbc-big") : null;

const timeout = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error("timeout")), ms))]);
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
function open(ver) {
  return new Promise((res, rej) => {
    const q = ver ? indexedDB.open(DB, ver) : indexedDB.open(DB);
    q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains(ST)) q.result.createObjectStore(ST); };
    q.onsuccess = () => {
      const d = q.result;
      // 칸(kv)이 없는 서랍이면(다른 코드가 먼저 만든 빈 서랍 등) 판 번호를 올려 칸을 만들어요
      if (!d.objectStoreNames.contains(ST)) { const v = d.version + 1; d.close(); open(v).then(res, rej); return; }
      d.onversionchange = () => d.close(); res(d);
    };
    q.onerror = () => rej(q.error);
    q.onblocked = () => rej(new Error("blocked"));
  });
}
const done = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error("abort")); });
async function idbGet(keys) {
  const t = db.transaction(ST, "readonly"), s = t.objectStore(ST), out = {};
  await Promise.all(keys.map(async (k) => { out[k] = await req(s.get(k)); }));
  return out;
}
async function idbPut(entries) { // [[k, v|null]] 한 번에 (null = 지움)
  const t = db.transaction(ST, "readwrite"), s = t.objectStore(ST);
  for (const [k, v] of entries) v === null ? s.delete(k) : s.put(v, k);
  await done(t);
}
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export async function bigInit() {
  const was = lsGet(FLAG) === "1";
  if (typeof indexedDB === "undefined") { mode = was ? "mem" : "ls"; return mode; }
  for (let i = 0; i < (was ? 3 : 1) && !db; i++) {
    try { db = await timeout(open(), 4000); } catch { db = null; if (was) await new Promise((r) => setTimeout(r, 300)); }
  }
  if (!db) { mode = was ? "mem" : "ls"; return mode; }
  try {
    const keys = [...BIG_KEYS], have = await timeout(idbGet(keys), 4000);
    const move = keys.filter((k) => lsGet(k) !== null).map((k) => [k, lsGet(k)]);
    if (move.length) {
      await timeout(idbPut(move), 15000);
      const back = await timeout(idbGet(move.map(([k]) => k)), 8000);
      for (const [k, v] of move) if (back[k] !== v) throw new Error("verify " + k);
      for (const [k, v] of move) have[k] = v;
    }
    for (const k of keys) if (typeof have[k] === "string") cache.set(k, have[k]);
    localStorage.setItem(FLAG, "1");
    for (const [k] of move) localStorage.removeItem(k); // 확인한 뒤에만 비움
    mode = "idb";
  } catch (e) {
    cache.clear();
    mode = was ? "mem" : "ls"; // 처음 옮기다 실패하면 localStorage 그대로 (아무것도 안 지웠어요)
    lastErr = e;
  }
  if (bc) bc.onmessage = (ev) => { const { k, v } = ev.data || {}; if (BIG_KEYS.has(k) && mode !== "ls") { if (v === null) cache.delete(k); else cache.set(k, v); } };
  return mode;
}
export const bigMode = () => mode;
export const bigLastError = () => lastErr;
// 앱이 다 쓰기를 기다릴 때 (로그아웃 등)
export const bigFlush = () => chain;

function write(k, v) {
  if (v === null) cache.delete(k); else cache.set(k, v);
  if (mode !== "idb") return; // mem: 이번엔 메모리에만
  try { bc?.postMessage({ k, v }); } catch { /* 다른 탭에 못 알려도 괜찮아요 */ }
  chain = chain.then(() => idbPut([[k, v]])).catch((e) => { lastErr = e; for (const fn of errFns) { try { fn(e); } catch { /* 넘어감 */ } } });
}
// localStorage와 같은 모양: 큰 칸만 큰 서랍으로
export const ls = {
  getItem: (k) => (BIG_KEYS.has(k) && mode !== "ls" ? (cache.has(k) ? cache.get(k) : null) : localStorage.getItem(k)),
  setItem: (k, v) => { if (BIG_KEYS.has(k) && mode !== "ls") write(k, String(v)); else localStorage.setItem(k, v); },
  removeItem: (k) => { if (BIG_KEYS.has(k) && mode !== "ls") write(k, null); else localStorage.removeItem(k); },
};
