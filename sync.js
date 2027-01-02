// 로그인(이메일)과 기록 동기화 — Supabase
// 기록은 휴대폰(localStorage)에 먼저 저장하고, 로그인돼 있으면 잠시 뒤 계정(userdata 표)에 올림
import { jamPack, jamUnpack, jamPublic, jamEmpty } from "./jam.js";
import { bigInit, ls, bigFlush, bigMode } from "./bigstore.js";
const URL_ERR = (() => { try { const q = new URLSearchParams(`${location.hash.slice(1)}&${location.search.slice(1)}`); return `${q.get("error_description") || ""} ${q.get("error_code") || ""}`; } catch { return ""; } })(); /* v718: 로그인 모듈이 주소를 지우기 전에 */
const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm";
// v292: jam = 잠수네에서 가져온 기록을 가볍게 줄인 것 (jam.js) — 폰에도 계정에도 따로 둠
const KEYS = { kids: "kbc:kids:v1", cats: "kbc:cats:v1", records: "kbc:records:v1", journal: "kbc:journal:v1", wish: "kbc:wish:v1", jam: "kbc:jam:v1" };
const SYNCED = new Set(Object.values(KEYS));
const CFG = "kbc:sbcfg", SUSER = "kbc:syncUser", SAT = "kbc:syncedAt", DIRTY = "kbc:dirty", EMAIL = "kbc:email", SNAP = "kbc:syncSnap";
// JAMV: 계정에 있는 잠수네 기록(jam)의 지문 — 같으면 올리지도 받지도 않음 ("" = 계정에 없음)
const JAMV = "kbc:jamV";
// v427: 큰 칸(잠수네 기록·합치기 기준점)은 IndexedDB(큰 서랍)에 — 아래에서 쓰기 전에 먼저 열어 둬요
await bigInit();
export { bigMode };
// 예전 버전 앱에서 로그아웃하면 잠수네 칸이 남을 수 있음 → 로그인 안 된 폰에 계정 지문(JAMV)까지 남아 있으면 그 계정 것이니 지움
// (로그인 없이 쓰는 폰의 잠수네 칸은 JAMV가 없어서 그대로)
if (!ls.getItem("kbc:syncUser") && ls.getItem(JAMV) !== null) { ls.removeItem(KEYS.jam); ls.removeItem(JAMV); }

// 비밀번호 재설정 메일 링크로 들어왔는지 (Supabase가 주소를 정리하기 전에 확인)
export const RECOVERY = /type=recovery/.test(location.hash);

// v708: 아이 기기 (엄마가 만든 번호로 들어온 로그인) — { kid, nick, del }. 서버도 이 로그인을 알아보고 따로 막아요
const KIDF = "kbc:kidDev";
let kidDev = null;
export const kidDevice = () => kidDev;
const jwtOf = (t) => { try { return JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { return {}; } };
async function kidCheck(session) {
  const was = readJSON(KIDF, null), am = jwtOf(session?.access_token || "").amr || [];
  if (!was && am.some((m) => /password|oauth/.test(m?.method || m))) return; // 비밀번호 · 카카오로 들어온 보통 로그인
  try {
    const { data, error } = await withTimeout(sb.rpc("kid_me"), 6000); if (error) throw error;
    kidDev = data?.kid ? data : null;
    if (kidDev) ls.setItem(KIDF, JSON.stringify(kidDev)); else ls.removeItem(KIDF);
  } catch { kidDev = was; } // 인터넷이 느리면 지난번 것
}
let sb = null, user = null, isPublic = true, timer = null, pushing = null, edits = 0;
const readJSON = (k, d) => { try { return JSON.parse(ls.getItem(k)) ?? d; } catch { return d; } };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error("timeout")), ms))]);

async function client() {
  if (sb) return sb;
  let cfg = readJSON(CFG, null);
  try {
    const r = await withTimeout(fetch("/api/config", { cache: "no-store" }), 5000);
    if (r.ok) { cfg = await r.json(); ls.setItem(CFG, JSON.stringify(cfg)); }
  } catch { /* 오프라인이면 저장해 둔 설정 사용 */ }
  if (!cfg?.url || !cfg?.key) throw new Error("no config");
  const { createClient } = await withTimeout(import(LIB), 10000);
  sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" } });
  return sb;
}

// ---------- 휴대폰 기록 읽기 / 쓰기 ----------
// 기록(records)은 늘 되살린 모양(잠수네 기록 포함)으로 주고받음. 폰에 쓸 때만 줄여서 두 칸에 나눠 씀
const readRecords = () => jamUnpack(readJSON(KEYS.records, []), readJSON(KEYS.jam, {}));
function writeRecords(list) {
  const oj = ls.getItem(KEYS.jam), or = ls.getItem(KEYS.records);
  // 잠수네 칸은 한 번 생기면 비어도 "{}"로 남김 → 칸이 없으면 '사라진 것'으로 알아볼 수 있음 (fetchRow)
  const p = jamPack(list), j = jamEmpty(p.jam) ? (oj === null ? null : "{}") : JSON.stringify(p.jam), r = JSON.stringify(p.records);
  if (oj === j && or === r) return false;
  const put = (k, v) => (v === null ? ls.removeItem(k) : ls.setItem(k, v));
  // 줄어드는 칸을 먼저 써서 자리를 비움 (예: 처음 옮길 때 기록 칸이 450만 → 몇 글자로 줄고 잠수네 칸이 생김)
  // 두 번째 칸에서 저장 공간이 모자라면 첫 칸을 원래대로 되돌림 → 기록을 잃지 않음 (오류는 예전처럼 앱에 알림)
  const steps = [[KEYS.records, r, or], [KEYS.jam, j, oj]].filter(([, v, o]) => v !== o)
    .sort((a, b) => ((a[1] || "").length - (a[2] || "").length) - ((b[1] || "").length - (b[2] || "").length));
  const done = [];
  try { for (const [k, v, o] of steps) { put(k, v); done.push([k, o]); } }
  catch (e) { for (const [k, o] of done.reverse()) { try { put(k, o); } catch { /* 되돌릴 자리도 없으면 그대로 */ } } throw e; }
  return true;
}
function readLocal() {
  return { kids: readJSON(KEYS.kids, []), cats: readJSON(KEYS.cats, null), records: readRecords(), journal: readJSON(KEYS.journal, []), wish: readJSON(KEYS.wish, []) };
}
// 앱이 기록 전체를 읽고 쓸 때 (app.js recLoad / recSave)
export const loadRecords = () => readRecords();
export function saveRecords(list) { if (writeRecords(list)) touched(KEYS.records); }
function writeLocal(d) {
  ls.setItem(KEYS.kids, JSON.stringify(d.kids || []));
  if (d.cats) ls.setItem(KEYS.cats, JSON.stringify(d.cats)); else ls.removeItem(KEYS.cats);
  writeRecords(d.records || []);
  ls.setItem(KEYS.journal, JSON.stringify(d.journal || []));
  ls.setItem(KEYS.wish, JSON.stringify(d.wish || []));
}
// '나만보기'(비밀 메모)는 공개 기록(userdata)에 넣지 않고, 나만 읽을 수 있는 userprivate 표에 따로 저장
const isSecret = (j) => j.cat === "secret";
// 잠수네 단계(srcLevel)도 공개 기록에는 넣지 않고 userprivate 의 levels { 기록 id: 단계 } 에 따로 두었다가, 내 기기로 불러올 때만 기록에 다시 붙임
const withSecrets = (d, priv) => {
  const lv = priv?.data?.levels || {};
  return { ...(d || {}), records: ((d || {}).records || []).map((r) => (lv[r.id] ? { ...r, srcLevel: lv[r.id] } : r)),
    journal: [...((d || {}).journal || []).filter((j) => !isSecret(j)), ...((priv?.data?.journal) || [])],
    wish: priv?.data?.wish || [] }; // 나중에 볼 책: 나만 보는 표에만
};
const hasData = (d) => (d.kids?.length || 0) + (d.records?.length || 0) + (d.journal?.length || 0) > 0;

// 두 기록 합치기 (같은 자녀·같은 책·같은 날 기록은 한 번만)
function mergeData(base, extra) {
  const out = { kids: [...(base.kids || [])], cats: base.cats ? [...base.cats] : extra.cats || null,
    records: (base.records || []).map((r) => ({ ...r, sessions: [...(r.sessions || [])] })), journal: [...(base.journal || [])],
    wish: [...(base.wish || []), ...(extra.wish || []).filter((w) => !(base.wish || []).some((x) => x.id === w.id))] };
  const kidMap = {};
  for (const k of extra.kids || []) {
    const same = out.kids.find((x) => x.id === k.id) || out.kids.find((x) => x.nick === k.nick);
    if (same) { kidMap[k.id] = same.id; if (same.grade == null && k.grade != null) { same.grade = k.grade; same.gradeYear = k.gradeYear; } }
    else { out.kids.push({ ...k }); kidMap[k.id] = k.id; }
  }
  if (out.cats && extra.cats) for (const c of extra.cats) if (!out.cats.some((x) => x.key === c.key)) out.cats.push({ ...c });
  const kidOf = (id) => (id && kidMap[id]) || id;
  const sKey = (s) => `${s.day}|${s.from ?? ""}|${s.to ?? ""}|${s.round || 1}`;
  for (const r of extra.records || []) {
    const kid = kidOf(r.kid);
    const same = out.records.find((x) => x.id === r.id) || out.records.find((x) => x.isbn && x.isbn === r.isbn && x.kid === kid);
    if (!same) { out.records.push({ ...r, kid }); continue; }
    const have = new Set(same.sessions.map(sKey));
    for (const s of r.sessions || []) if (!have.has(sKey(s))) same.sessions.push(s);
    for (const f of ["totalPages", "score", "note", "bonus", "category", "cover", "description", "home", "ar", "gr"]) if (!same[f] && r[f]) same[f] = r[f];
    for (const f of r.finishes || []) if (!(same.finishes || []).some((x) => x.round === f.round)) same.finishes = [...(same.finishes || []), f];
    if (r.bonusRounds) same.bonusRounds = [...new Set([...(same.bonusRounds || []), ...r.bonusRounds])];
    if (!same.srcLevel && r.srcLevel) same.srcLevel = r.srcLevel;
    if ((r.round || 1) > (same.round || 1)) { same.round = r.round; same.done = !!r.done; same.doneAt = r.doneAt; same.doneDay = r.doneDay; }
    else if (r.done && !same.done && (r.round || 1) === (same.round || 1)) { same.done = true; same.doneAt = r.doneAt; same.doneDay = r.doneDay; }
  }
  for (const j of extra.journal || []) if (!out.journal.some((x) => x.id === j.id)) out.journal.push({ ...j, kid: kidOf(j.kid) });
  return out;
}

// ---------- 세 갈래 합치기 ----------
// 지난번 계정과 맞췄을 때의 모습(SNAP: 기록마다 지문)을 기억해 두고,
// 이 기기에서 바뀐 것 · 다른 기기에서 바뀐 것 · 지운 것을 구분해서 합침 (다른 기기 기록을 덮어쓰지 않게)
const fp = (x) => { const t = JSON.stringify(x ?? null); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length.toString(36); };
const idMap = (list) => Object.fromEntries((list || []).filter((x) => x && x.id != null).map((x) => [x.id, fp(x)]));
const snapOf = (d) => ({ kd: idMap(d.kids), cats: fp(d.cats || null), rec: idMap(d.records), jr: idMap(d.journal), ws: idMap(d.wish) });
const readSnap = () => readJSON(SNAP, null);
const saveSnap = (d) => { try { ls.setItem(SNAP, JSON.stringify(snapOf(d))); } catch { /* 저장 공간이 모자라면 다음에 */ } };
function pick3(L = [], R = [], S) {
  const Lm = new Map(L.filter((x) => x?.id != null).map((x) => [x.id, x])), Rm = new Map(R.filter((x) => x?.id != null).map((x) => [x.id, x]));
  const out = [];
  for (const x of L) {
    if (x?.id == null) { out.push(x); continue; }
    const r = Rm.get(x.id), s = S?.[x.id], same = s && fp(x) === s; // same = 이 기기에서는 안 바뀜
    if (r) out.push(same ? r : x);
    else if (!same) out.push(x); // 이 기기에서 새로 쓰거나 고친 것 (안 바뀌었는데 계정에 없으면 다른 기기에서 지운 것)
  }
  for (const r of R) {
    if (r?.id == null || Lm.has(r.id)) continue;
    const s = S?.[r.id];
    if (s && fp(r) === s) continue; // 이 기기에서 지운 것
    out.push(r); // 다른 기기에서 새로 쓴 것
  }
  return out;
}
function merge3(local, remote, S) {
  const kids = pick3(local.kids, remote.kids, S?.kd);
  const cats = S && fp(local.cats || null) === S.cats ? remote.cats || null : local.cats || remote.cats || null;
  const records = pick3(local.records, remote.records, S?.rec), journal = pick3(local.journal, remote.journal, S?.jr);
  const wish = S && !S.ws && !(local.wish || []).length ? remote.wish || [] : pick3(local.wish, remote.wish, S?.ws);
  return { kids, cats, records, journal, wish };
}
// 계정 기록이 이 기기에 들어오면 화면도 다시 그리도록 앱에 알림
const remoteFns = new Set();
export const onRemote = (fn) => remoteFns.add(fn);
const notify = () => { for (const fn of remoteFns) { try { fn(); } catch (e) { console.error(e); } } };

// ---------- 계정에 올리기 ----------
const jamVer = (pub) => (jamEmpty(pub) ? "" : fp(pub));
const jamSorted = (j) => Object.fromEntries(Object.keys(j || {}).sort().map((k) => [k, [...(j[k] || [])].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0))]));
// 계정 기록 받기. 잠수네 기록(jam)은 지문이 이 기기가 아는 것과 다를 때만 받음 (같으면 이 기기 것을 그대로 씀)
async function fetchRow() {
  for (let tries = 0; tries < 3; tries++) {
    const [{ data: row0, error }, { data: priv, error: e2 }] = await Promise.all([
      sb.from("userdata").select("data, is_public, updated_at, jam_v").eq("user_id", user.id).maybeSingle(),
      sb.from("userprivate").select("data").eq("user_id", user.id).maybeSingle(),
    ]);
    if (error) throw error;
    if (e2) throw e2;
    if (!row0) return null;
    const jv = row0.jam_v || "", known = ls.getItem(JAMV);
    let jam;
    // 이 기기에 잠수네 기록이 있었는데(지문이 있음) 칸이 없음 = 칸이 사라진 것 (다 지운 건 "{}"로 남음)
    const lost = !!known && ls.getItem(KEYS.jam) === null;
    if (known !== null && known === jv && !lost) jam = readJSON(KEYS.jam, {});
    else if (!jv) jam = {};
    else {
      const { data: j, error: e3 } = await sb.from("userdata").select("jam, jam_v").eq("user_id", user.id).maybeSingle();
      if (e3) throw e3;
      if ((j?.jam_v || "") !== jv) continue; // 그 사이 다른 기기가 저장함 → 처음부터 다시
      jam = j.jam || {};
      if (lost) { // 사라진 칸을 계정 것(+ 나만 보는 잠수네 단계)으로 먼저 되살려 둠 → 합칠 때 '이 기기에서 지움'으로 잘못 보지 않게
        const lv = priv?.data?.levels || {};
        const fixed = Object.fromEntries(Object.entries(jam).map(([k, items]) => [k, (items || []).map((it) => (lv[it[0]] ? [...it.slice(0, 11), lv[it[0]]] : it))]));
        ls.setItem(KEYS.jam, JSON.stringify(fixed));
      }
    }
    const d = row0.data || {};
    return { ...row0, jam_v: jv, data: withSecrets({ ...d, records: jamUnpack(d.records || [], jam) }, priv) };
  }
  throw new Error("busy");
}
// 계정과 맞췄을 때: 언제 것인지(SAT) + 잠수네 기록 지문(JAMV)을 같이 기억
const setSynced = (row) => { ls.setItem(SAT, row.updated_at); ls.setItem(JAMV, row.jam_v || ""); if (row.data) savePushSnap(row.updated_at, pubOf(row.data).pub); };
const clearSynced = () => { ls.removeItem(SAT); ls.removeItem(JAMV); };
// ---------- v370: 바뀐 책만 올리기 ----------
// 계정에 올라가 있는 모양(pub: 잠수네 뺀 기록 · 나만보기 뺀 일기)을 기록마다 지문으로 기억(PSNAP, 그때의 updated_at과 함께)
// → 다음 저장 때 새로 생기거나 고친 것 · 지운 id만 보냄 (책 한 권 기록에 190KB → 1~2KB). 안 맞으면 예전처럼 통째로
const PSNAP = "kbc:pushSnap";
function pubOf(local) {
  const { wish = [], ...rest } = local;
  const packed = jamPack(local.records || []);
  const pub = { ...rest, records: packed.records.map(({ srcLevel, ...r }) => r), journal: (local.journal || []).filter((j) => !isSecret(j)) };
  return { pub, packed, wish };
}
const savePushSnap = (sat, pub) => { try { ls.setItem(PSNAP, JSON.stringify({ sat, rec: idMap(pub.records), jr: idMap(pub.journal) })); } catch { ls.removeItem(PSNAP); } };
function deltaOf(list, snapMap) {
  const up = [], seen = new Set();
  for (const x of list || []) {
    if (x?.id == null) return null; // id 없는 것이 있으면 통째로
    if (seen.has(x.id)) return null; // 같은 id가 둘이면 통째로
    seen.add(x.id);
    if (snapMap[x.id] !== fp(x)) up.push(x);
  }
  return { up, del: Object.keys(snapMap).filter((id) => !seen.has(id)), n: (list || []).length };
}
async function pushDelta(sat, pub, jamCols) {
  const ps = readJSON(PSNAP, null);
  if (!ps || ps.sat !== sat || !ps.rec || !ps.jr) return undefined;
  const R = deltaOf(pub.records, ps.rec), J = deltaOf(pub.journal, ps.jr);
  if (!R || !J) return undefined;
  const { records, journal, ...set } = pub;
  const args = { p_base: sat, p_set: set, p_rec_up: R.up, p_rec_del: R.del, p_rec_n: R.n, p_jr_up: J.up, p_jr_del: J.del, p_jr_n: J.n,
    p_send_jam: !!jamCols, p_jam: jamCols?.jam ?? null, p_jam_v: jamCols?.jam_v ?? null };
  if (JSON.stringify(args).length > JSON.stringify(pub).length * 0.6) return undefined; // 많이 바뀌었으면 통째로가 간단
  const { data, error } = await sb.rpc("userdata_apply", args);
  if (error) return undefined; // 서버 함수가 없거나 권수가 안 맞음 → 통째로
  return data?.[0] || null; // null = 다른 기기가 먼저 저장함
}
// 계정이 그 사이 바뀌었으면(다른 기기에서 저장) 먼저 합치고, 바뀌지 않았을 때만 올림 (최대 3번 다시 시도)
async function pushNow() {
  if (!user || !sb) return;
  for (let tries = 0; tries < 4; tries++) {
    const startEdits = edits;
    const sat = ls.getItem(SAT);
    if (!sat) {
      const row = await fetchRow();
      if (row) { writeLocal(merge3(readLocal(), row.data || {}, readSnap())); setSynced(row); notify(); continue; }
    }
    const local = readLocal();
    const secrets = (local.journal || []).filter(isSecret);
    const { pub, packed, wish } = pubOf(local);
    const levels = Object.fromEntries((local.records || []).filter((r) => r.srcLevel).map((r) => [r.id, String(r.srcLevel).slice(0, 12)]));
    // 잠수네 기록은 계정에 있는 것과 다를 때만 올림 (호박부부님 댁 기준 평소 저장 5MB → 몇 KB)
    // v364: 기기마다 기록 순서가 달라도(합치기 뒤 등) 같은 지문이 나오게 아이·기록 id 순서로 정렬 — 전엔 순서만 달라도 잠수네 1MB+를 매번 다시 올림
    const jamPub = jamSorted(jamPublic(packed.jam)), jv = jamVer(jamPub), sendJam = jv !== ls.getItem(JAMV);
    const cols = { data: pub, ...(sendJam ? { jam: jv ? jamPub : null, jam_v: jv || null } : {}) };
    let res;
    if (sat) {
      res = await pushDelta(sat, pub, sendJam ? { jam: cols.jam, jam_v: cols.jam_v } : null);
      if (res === undefined) {
        const { data, error } = await sb.from("userdata").update(cols).eq("user_id", user.id).eq("updated_at", sat).select("updated_at, is_public");
        if (error) throw error;
        res = data?.[0];
      }
      if (!res) { // 다른 기기가 먼저 저장함 → 계정 기록과 합친 뒤 다시
        const row = await fetchRow();
        if (row) { writeLocal(merge3(readLocal(), row.data || {}, readSnap())); setSynced(row); notify(); edits++; continue; }
        clearSynced(); continue;
      }
    } else {
      const { data, error } = await sb.from("userdata").insert({ user_id: user.id, ...cols }).select("updated_at, is_public").single();
      if (error) { if (error.code === "23505") continue; throw error; } // 그 사이 다른 기기가 처음 저장함
      res = data;
    }
    // 아이 기기는 비공개 메모 · 나중에 볼 책을 받지 않으니 올리지도 않아요 (엄마 것을 빈칸으로 덮지 않게)
    const { error: e2 } = kidDev ? { error: null } : await sb.from("userprivate").upsert({ user_id: user.id, data: { journal: secrets, wish, ...(Object.keys(levels).length ? { levels } : {}) } }, { onConflict: "user_id" });
    if (e2) throw e2;
    ls.setItem(SAT, res.updated_at); ls.setItem(JAMV, jv);
    savePushSnap(res.updated_at, pub);
    saveSnap(local);
    isPublic = res.is_public;
    if (edits === startEdits) ls.removeItem(DIRTY);
    return;
  }
  throw new Error("busy");
}
// 앱을 다시 볼 때 · 1분마다: 다른 기기에서 저장한 기록이 있으면 받아 옴 (이 기기에 안 올린 기록이 있으면 합쳐서 올림)
export function refresh() {
  if (!user || !sb) return Promise.resolve();
  pushing = (pushing || Promise.resolve()).then(async () => {
    try {
      if (ls.getItem(DIRTY)) { await pushNow(); return; }
      const { data: head, error } = await sb.from("userdata").select("updated_at").eq("user_id", user.id).maybeSingle();
      if (error || !head || head.updated_at === ls.getItem(SAT)) return;
      const row = await fetchRow();
      if (!row) return;
      if (ls.getItem(DIRTY)) { await pushNow(); return; }
      writeLocal(row.data || {}); setSynced(row); saveSnap(row.data || {}); isPublic = row.is_public;
      notify();
    } catch { /* 다음에 다시 */ }
  });
  return pushing;
}
let lastCheck = Date.now();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - lastCheck > 15000) { lastCheck = Date.now(); refresh(); } });
// v351: 켜 둔 채로는 3분마다 (전엔 1분) — 다른 앱에 갔다 오면 바로 확인하는 건 그대로
setInterval(() => { if (document.visibilityState === "visible" && Date.now() - lastCheck > 170000) { lastCheck = Date.now(); refresh(); } }, 180000);
export function flush() {
  clearTimeout(timer); timer = null;
  if (!ls.getItem(DIRTY) || !user) return Promise.resolve();
  pushing = (pushing || Promise.resolve()).then(async () => { try { await client(); await pushNow(); } catch { /* 다음에 다시 */ } });
  return pushing;
}
// 앱이 기록을 저장할 때마다 불림
export function touched(key) {
  if (!SYNCED.has(key) || !ls.getItem(SUSER)) return;
  edits++;
  ls.setItem(DIRTY, "1");
  clearTimeout(timer);
  timer = setTimeout(flush, 1500);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
window.addEventListener("online", () => flush());

// ---------- 계정과 휴대폰 기록 맞추기 ----------
async function reconcile() {
  // v377: 이 기기가 계정과 맞춰 둔 때(SAT)와 계정의 마지막 저장 때가 같으면 기록 전체를 다시 받지 않아요 (앱 열 때마다 받던 것 → 바뀐 때만)
  const sat0 = ls.getItem(SAT);
  const whole = ls.getItem(KEYS.records) !== null && !(ls.getItem(JAMV) && ls.getItem(KEYS.jam) === null); // 이 기기 기록 칸이 사라졌으면 예전처럼 받음
  if (sat0 && whole && ls.getItem(SUSER) === user.id) {
    const { data: head, error } = await sb.from("userdata").select("updated_at, is_public").eq("user_id", user.id).maybeSingle();
    if (!error && head && head.updated_at === sat0) {
      isPublic = head.is_public;
      if (ls.getItem(DIRTY)) await pushNow();
      else if (!readSnap()) saveSnap(readLocal());
      return;
    }
  }
  const row = await fetchRow();
  const local = readLocal();
  const su = ls.getItem(SUSER);
  if (row) isPublic = row.is_public;
  if (su !== user.id) {
    // 이 휴대폰에서 처음 로그인: 로그인 전에 쓰던 기록은 계정으로 옮기고, 다른 계정의 기록은 비움
    const mine = su ? { kids: [], cats: null, records: [], journal: [] } : local;
    const merged = row ? (hasData(mine) ? mergeData(row.data || {}, mine) : row.data || {}) : mine;
    writeLocal(merged);
    ls.setItem(SUSER, user.id);
    ls.removeItem(SNAP);
    if (row) setSynced(row); else clearSynced();
    if (!row || hasData(mine)) { ls.setItem(DIRTY, "1"); await pushNow(); }
    else { saveSnap(merged); ls.removeItem(DIRTY); }
    return;
  }
  if (!row) { clearSynced(); ls.setItem(DIRTY, "1"); await pushNow(); return; }
  const newer = row.updated_at !== ls.getItem(SAT);
  const dirty = !!ls.getItem(DIRTY);
  if (newer && dirty) { writeLocal(merge3(local, row.data || {}, readSnap())); setSynced(row); await pushNow(); }
  else if (newer) { writeLocal(row.data || {}); setSynced(row); saveSnap(row.data || {}); }
  else if (dirty) await pushNow();
  else if (!readSnap()) saveSnap(local); // 계정과 같은 상태: 합치기 기준점을 처음 만들어 둠
}

// 앱 시작할 때: 로그인 확인 + 기록 맞추기
// 돌려주는 값: { user } 또는 { user: null } 또는 { user: null, error: true }(인터넷 없음)
// v296: 예전 주소에서 「새 주소로 가기」를 누르면 로그인을 그대로 넘겨요 (#kbcmove=…). 예전 주소의 로그인은 지움
export async function moveTo(url) {
  const base = String(url).replace(/#.*$/, "");
  try { await withTimeout(flush(), 8000); } catch { /* 못 올린 기록은 계정에 남아 있지 않아도 이 기기에 그대로 */ }
  if (!user) return base;
  try {
    const c = await client();
    const { data } = await c.auth.getSession(); const s = data?.session;
    if (!s?.access_token || !s?.refresh_token) return base;
    try { c.auth.stopAutoRefresh?.(); } catch { /* 없어도 괜찮아요 */ }
    // 같은 로그인을 두 주소가 번갈아 새로 고치면 둘 다 풀릴 수 있어서, 예전 주소 쪽 로그인 정보는 지워요 (서버의 로그인은 그대로)
    for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token/.test(k)) ls.removeItem(k);
    return `${base}#kbcmove=${encodeURIComponent(btoa(JSON.stringify({ a: s.access_token, r: s.refresh_token })))}`;
  } catch { return base; }
}
async function takeMove() {
  const m = /[#&]kbcmove=([^&]+)/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search); // 주소창에서 바로 지움
  try {
    const t = JSON.parse(atob(decodeURIComponent(m[1])));
    const c = await client();
    const { data } = await c.auth.getSession();
    if (data?.session) return; // 이미 로그인돼 있으면 그대로
    await withTimeout(c.auth.setSession({ access_token: t.a, refresh_token: t.r }), 8000);
  } catch { /* 못 받으면 보통처럼 로그인 화면 */ }
}
const wipe = () => { for (const k of [...SYNCED, SUSER, SAT, DIRTY, EMAIL, SNAP, JAMV, PSNAP, KIDF, "kbc:activeKid"]) ls.removeItem(k); };
// 아이로 들어가기: 여덟 자리 번호 → 서버(kid-join)가 아이 기기용 로그인을 줘요
export async function kidJoin(code, name) {
  const c = await client(), cfg = readJSON(CFG, null);
  const r = await withTimeout(fetch(`${cfg.url}/functions/v1/kid-join`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.key }, body: JSON.stringify({ code, name }) }), 20000);
  const d = await r.json();
  if (d?.err || !d?.a) return { err: d?.err || "server" };
  const { error } = await c.auth.setSession({ access_token: d.a, refresh_token: d.r }); if (error) throw error;
  ls.setItem(KIDF, JSON.stringify({ kid: d.kid, nick: d.nick, del: !!d.del }));
  return { ok: true };
}
export const kidCodeNew = (kid, del) => rpc("kid_code_new", { p_kid: kid, p_del: !!del });
export const kidList = () => rpc("kid_list");
export const kidNewsOpen = async () => { const d = await rpc("kid_news_open"); return { all: !!d?.all, paths: d?.paths || [] }; }; // v790: 우리 집이 이미 연 신문
export const kidCut = (id) => rpc("kid_cut", { p_id: id });
export async function boot() {
  await takeMove();
  try {
    const c = await client();
    const { data } = await withTimeout(c.auth.getSession(), 6000);
    user = data.session?.user || null;
    if (user) await kidCheck(data.session);
  } catch {
    const id = ls.getItem(SUSER); kidDev = readJSON(KIDF, null);
    if (id) return { user: { id, email: ls.getItem(EMAIL) || "" }, offline: true };
    return { user: null, error: true };
  }
  if (!user) { const kidOut = !!ls.getItem(KIDF); if (kidOut) { wipe(); kidDev = null; } return { user: null, kidOut }; } // v708: 엄마가 끊은 아이 기기
  // v246: 서버에서 지워진 계정이 폰에 남아 있으면(예: 합친 빈 계정) 조용히 로그아웃하고 로그인 화면으로
  try {
    const c = await client();
    const { error } = await withTimeout(c.auth.getUser(), 6000);
    if (error && (error.status === 403 || error.status === 404 || /not.?found|does not exist|user_not_found/i.test(`${error.code || ""} ${error.message || ""}`))) {
      await c.auth.signOut({ scope: "local" }).catch(() => {});
      const kidOut = !!ls.getItem(KIDF);
      wipe();
      user = null; kidDev = null;
      return { user: null, kidOut };
    }
  } catch { /* 인터넷이 느리면 그냥 진행 */ }
  ls.setItem(EMAIL, user.email || "");
  try { await withTimeout(reconcile(), 10000); } catch { /* 인터넷이 느리면 휴대폰 기록으로 먼저 시작 */ }
  return { user };
}

// ---------- 로그인 · 가입 ----------
const KO_ERR = [
  [/database error saving new user|signup_paused|signups? not allowed/i, "아직 가입하지 않은 계정이에요. 승인코드를 넣고 가입하거나, 전에 쓰던 방법으로 로그인해 주세요."], /* v719 */
  [/invalid login credentials/i, "이메일이나 비밀번호가 맞지 않아요."],
  [/email not confirmed/i, "메일함에서 인증 링크를 먼저 눌러 주세요."],
  [/already registered|already been registered/i, "이미 가입된 이메일이에요. 로그인해 주세요."],
  [/password should be at least|weak password/i, "비밀번호는 6자 이상으로 해 주세요."],
  [/rate limit|too many|security purposes/i, "잠시 뒤에 다시 해 주세요."],
  [/invalid.*email|unable to validate email/i, "이메일 주소를 다시 확인해 주세요."],
];
export const koError = (e) => KO_ERR.find(([re]) => re.test(e?.message || ""))?.[1] || "문제가 생겼어요. 인터넷 연결을 확인하고 다시 해 주세요.";

export async function signIn(email, password) {
  const c = await client();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  user = data.user;
  ls.setItem(EMAIL, user.email || "");
  await withTimeout(reconcile(), 15000).catch(() => {});
}
// 카카오 · 구글로 시작하기 (v245): 그 사이트에 갔다가 돌아오면 저절로 로그인돼요
export async function signInWith(provider) {
  const c = await client();
  const { error } = await c.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
  if (error) throw error;
}
// 지금 계정에 카카오 연결 (v246): 기존 회원이 설정에서 한 번 눌러 두면 다음부터 카카오로 같은 계정에 들어와요
export async function linkWith(provider) {
  const c = await client();
  const { error } = await c.auth.linkIdentity({ provider, options: { redirectTo: location.origin + location.pathname } });
  if (error) throw error;
}
export async function linked(provider) {
  const c = await client();
  const { data, error } = await c.auth.getUserIdentities();
  if (error) throw error;
  return (data?.identities || []).some((i) => i.provider === provider);
}
// v268: 카카오로 가입한 계정에 이메일 로그인도 켜기 — 비밀번호를 정하고, 이메일을 바꾸면 확인 메일이 감
export async function loginInfo() {
  const c = await client();
  const { data } = await c.auth.getUser();
  const u = data?.user; if (!u) return null;
  const prov = (u.identities || []).map((i) => i.provider);
  return { email: u.email || "", hasEmail: prov.includes("email") || !!u.user_metadata?.pw_set, prov };
}
export async function setEmailLogin(email, password) {
  const c = await client();
  const { data } = await c.auth.getUser();
  const cur = (data?.user?.email || "").toLowerCase(), want = String(email || "").trim().toLowerCase();
  const change = !!want && want !== cur;
  const { error } = await c.auth.updateUser({ ...(change ? { email: want } : {}), password, data: { pw_set: true } }, { emailRedirectTo: location.origin });
  if (error) throw error;
  return { confirm: change, email: change ? want : cur };
}
// v718: 새 회원을 받는 중인지 (서버가 정해요) · 카카오에서 돌아온 주소의 오류 글
export const joinOpen = () => withTimeout(rpc("join_open"), 6000).then((v) => v !== false);
export const joinRefused = () => /database error saving new user|signup_paused|signups? not allowed/i.test(URL_ERR);
// v719: 승인코드 — 맞으면 이 기기에 열쇠를 두고, 가입할 때(이메일) 또는 돌아온 뒤(카카오) 그 열쇠로 확인해요
const JKEY = "kbc:joinKey";
export async function joinCheck(code) {
  const k = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const r = await withTimeout(rpc("join_code_check", { p_code: code, p_key: k }), 10000);
  if (r === "ok") ls.setItem(JKEY, k);
  return r;
}
/* 들어와도 되는 계정이면 true. 서버가 답을 못 하면 그냥 지나가요 (서버가 쓰기를 따로 막아요) */
export async function joinPassed() {
  try {
    if (!(await withTimeout(rpc("join_waiting"), 8000))) { ls.removeItem(JKEY); return true; }
    const k = ls.getItem(JKEY); if (!k) return false;
    const ok = (await withTimeout(rpc("join_claim", { p_key: k }), 8000)) === true; if (ok) ls.removeItem(JKEY); return ok;
  } catch { return true; }
}
export const joinCodes = () => rpc("join_code_list").then((d) => d || []), joinMake = (memo) => rpc("join_code_make", { p_memo: memo }), joinMemo = (code, memo) => rpc("join_code_memo", { p_code: code, p_memo: memo }), joinCancel = (code) => rpc("join_code_cancel", { p_code: code }), adminIdle = () => rpc("admin_idle").then((d) => d || []);
// 가입: 인증 메일이 가면 true
export async function signUp(email, password) {
  const c = await client();
  const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: location.origin, ...(ls.getItem(JKEY) ? { data: { join_key: ls.getItem(JKEY) } } : {}) } });
  if (error) throw error;
  if (data.user && data.user.identities?.length === 0) throw new Error("already registered");
  if (data.session) { user = data.user; ls.setItem(EMAIL, user.email || ""); await withTimeout(reconcile(), 15000).catch(() => {}); return false; }
  return true;
}
export async function sendReset(email) {
  const c = await client();
  const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
  if (error) throw error;
}
export async function newPassword(password) {
  const c = await client();
  const { error } = await c.auth.updateUser({ password });
  if (error) throw error;
}
// 로그아웃: 먼저 올리고, 이 휴대폰의 기록은 비움(계정에 남아 있음)
export async function signOut() {
  await flush();
  if (ls.getItem(DIRTY)) throw new Error("unsynced");
  const c = await client();
  if (kidDev) { const { data } = await c.auth.getSession(); await rpc("kid_cut", { p_id: jwtOf(data?.session?.access_token || "").session_id }).catch(() => {}); }
  await c.auth.signOut({ scope: "local" }); // v708: 이 기기만 (엄마가 컴퓨터에서 로그아웃해도 아이 기기는 그대로)
  for (const k of [...SYNCED, SUSER, SAT, DIRTY, EMAIL, SNAP, JAMV, PURL, PSNAP, KIDF, "kbc:activeKid"]) ls.removeItem(k);
  urlCache.clear();
  await bigFlush(); // 큰 서랍에서도 다 지운 뒤에
}
export const currentEmail = () => user?.email || ls.getItem(EMAIL) || "";
// v359: 예전 계정과 합치기 — 카카오로 처음 들어와 새로 생긴 빈 계정만 스스로 지우고(서버가 별명·아이·기록·글이 없을 때만 지움) 이 휴대폰에서 로그아웃
export const myProviders = () => user?.app_metadata?.providers || [user?.app_metadata?.provider].filter(Boolean);
// v600: 보호자 확인 · 개인정보 동의 (날짜만 계정에 남아요)
export const guardianOk = () => rpc("guardian_ok");
// v708: 우리 집 기기 (한 집 5대) — 서버 my_dev_conf.on_ 이 켜져 있을 때만 일해요
export const devCheck = (dev, kind, name, back = false) => rpc("dev_check", { p_dev: dev, p_kind: kind, p_name: name, p_back: back });
export const devList = (dev) => rpc("dev_list", { p_dev: dev });
export const devDrop = (id, dev) => rpc("dev_drop", { p_id: id, p_dev: dev });
export const devName = (id, name, dev) => rpc("dev_name", { p_id: id, p_name: name, p_dev: dev });
export const guardianAgree = (ver) => rpc("guardian_agree", { p_ver: ver });
export const deleteMeIfEmpty = () => goneBy("delete_me_if_empty");
export const deleteMe = (nick) => goneBy("delete_me", { p_confirm: nick }); // 회원 탈퇴 (서버가 별명을 다시 확인)
async function goneBy(fn, args) {
  await rpc(fn, args);
  const c = await client();
  await c.auth.signOut({ scope: "local" }).catch(() => {});
  for (const k of [...SYNCED, SUSER, SAT, DIRTY, EMAIL, SNAP, JAMV, PURL, PSNAP, "kbc:activeKid"]) ls.removeItem(k);
  urlCache.clear();
  await bigFlush(); // 큰 서랍에서도 다 지운 뒤에
}
export const unsynced = () => !!ls.getItem(DIRTY);

// ---------- 공개 · 둘러보기 ----------
export const getPublic = () => isPublic;
export async function setPublic(v) {
  const c = await client();
  await flush();
  const { error } = await c.from("userdata").update({ is_public: v }).eq("user_id", user.id);
  if (error) throw error;
  isPublic = v;
}
// 공개한 다른 집들의 자녀 목록
export async function listPublic() {
  const c = await client();
  const { data, error } = await c.rpc("public_homes", { p_offset: 0, p_limit: 80 }); // v349: 기록 전체 대신 색인(rx_user)에서 아이 목록만
  if (error) throw error;
  return data || [];
}
// 한 집의 기록 (보기만)
// v362: 잠수네 기록은 나만 보기 — 남의 책장을 볼 때는 앱에서 기록한 책만 받아요 (잠수네 기록은 1MB 가까이 돼서 받지 않음)
export async function fetchUser(id) {
  const c = await client();
  const { data, error } = await c.from("userdata").select("data").eq("user_id", id).maybeSingle();
  if (error) throw error;
  return data?.data ? { ...data.data, records: jamUnpack(data.data.records || [], null) } : null;
}

// ---------- 함께 쓰는 책 목록 (바코드로 못 찾은 책을 회원이 등록) ----------
// 이 책을 읽은 친구들의 별점·한 줄 독후감 (공개한 집 + 우리 집, 이름 대신 학년만)
// 책 페이지: 별점 분포 + 한줄평 (공개 책장 + 우리 집) · order: new(최신순) | score(별점순)
export async function bookPage(isbn, title, limit = 5, order = "new") {
  if (!user) return null;
  const c = await client();
  const { data, error } = await c.rpc("book_page", { p_isbn: isbn || "", p_title: (title || "").slice(0, 200), p_limit: limit, p_order: order });
  if (error) throw error;
  return data;
}
export async function bookRatings(isbn, title, limit = 5) {
  if (!user) return null;
  const c = await client();
  const { data, error } = await c.rpc("book_ratings2", { p_isbn: isbn || "", p_title: (title || "").slice(0, 200), p_limit: limit });
  if (error) throw error;
  return data;
}
// 우리가 정리한 추천 도서 목록(book_intros)에 있는 책이면 한 줄 소개를 돌려줌 (로그인 없이도 읽기 가능)
// 제목은 띄어쓰기·기호를 빼고 맞춤. "(양장본)" 같은 괄호와 ":", " - " 뒤 부제는 빼고 한 번 더 찾음
const titleKey = (t) => (t || "").replace(/[^0-9A-Za-z가-힣]/g, "");
const introMem = new Map(); // v351: 추천 목록 한 줄 소개는 잘 안 바뀌어서 앱을 켜 둔 동안 기억 (기기 저장 공간은 기록에 양보)
// v444: 추정 단계 표 — jam_ar_est(J 단계 → AR 범위), book_jlv(영어책 J 단계), book_kolv(한글 수준 추정). 못 읽으면 조용히 빈 값
// 교과연계도서 바나나 목록 (kb_list: ISBN·제목 열쇠) — 3일에 한 번 서버에서, 그 사이엔 기기 보관함(kbc-data-v1). 못 받으면 지난 것 또는 null
let kbP = null;
const KB_URL = "/__kb_list_v3"; // v3: bi·bk(교과수업 연계도서)만
export function kbList() {
  if (!kbP) kbP = (async () => {
    let old = null;
    try { const c = await caches.open("kbc-data-v1"); c.delete("/__kb_list_v2").catch(() => {}); const r = await c.match(KB_URL); if (r) { old = await r.json(); if (Date.now() - (old.at || 0) < 3 * 864e5) return old; } } catch {}
    try {
      const c = await client();
      const { data, error } = await withTimeout(c.rpc("kb_list"), 8000);
      if (error || !data?.bi) throw error;
      const o = { at: Date.now(), v: data.v, bi: data.bi, bk: data.bk || [] };
      try { const cc = await caches.open("kbc-data-v1"); await cc.put(KB_URL, new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } })); } catch {}
      return o;
    } catch { return old; }
  })();
  return kbP;
}
// v717: AR이 없는 쉬운 영어책 — en_early() → { b: 보드북 제목 열쇠, y: 유아 제목 열쇠 } · 하루 보관
export async function enEarly() {
  const U = "/__en_early_v2"; let old = null;
  try { const c = await caches.open("kbc-data-v1"), r = await c.match(U); if (r) { old = await r.json(); if (Date.now() - (old.at || 0) < 864e5) return old; } } catch {}
  try {
    const c = await client(), { data, error } = await withTimeout(c.rpc("en_early"), 8000);
    if (error || !data?.y) throw error;
    const o = { at: Date.now(), b: data.b || [], y: data.y, p: data.p || [], f: data.f || [], e: data.e || [] };
    try { const cc = await caches.open("kbc-data-v1"); await cc.put(U, new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } })); } catch {}
    return o;
  } catch { return old; }
}
// 교과수업 연계도서(class_books) 한 학년 — 책방 서랍 「교과서·교과연계」의 수업 연계 탭
export async function classBooks(grade) {
  try {
    const c = await client();
    const { data, error } = await withTimeout(c.from("class_books").select("id,sem,subj,unit,goal,title,author,pub,isbn,cover").eq("grade", grade).order("id"), 8000);
    if (error) throw error;
    return data || [];
  } catch { return null; }
}
const estMem = new Map();
const koGr = async (c, keys) => { const { data, error } = await c.rpc("book_grade_of", { p: keys }); return { data: (data || []).map(([k, lv]) => ({ k, lv })), error }; }; // 한글책 학년 · 「초3~4?」는 어림
export async function bookEst(kind, keys) { // kind "ko" → "초중" 같은 글자, "en" → J 단계 숫자
  keys = [...new Set((keys || []).filter((k) => k && k.length >= 2))];
  if (!keys.length) return null;
  const mk = kind + ":" + keys.join("|");
  if (estMem.has(mk)) return estMem.get(mk);
  try {
    const c = await client();
    const q = kind === "ko" ? koGr(c, keys) : c.from("book_jlv").select("k,jk").in("k", keys);
    const { data, error } = await withTimeout(q, 4000);
    if (error) return null;
    let v = null;
    for (const k of keys) { const r = (data || []).find((x) => x.k === k); if (r) { v = kind === "ko" ? r.lv : r.jk; break; } }
    estMem.set(mk, v); if (estMem.size > 500) estMem.delete(estMem.keys().next().value);
    return v;
  } catch { return null; }
}
// v579: 바나나 도서관 — lib_book (회원 책 전체 + 교보 BEST, 읽은 집 수는 숫자만) · 칸별 권수
export async function libCounts(lang, best) {
  try { const c = await client(), { data, error } = await withTimeout(c.rpc("lib_counts", { p_lang: lang, p_best: !!best }), 8000); return error ? null : data; } catch { return null; }
}
export async function libCountsTag(tag) {
  try { const c = await client(), { data, error } = await withTimeout(c.rpc("lib_counts_tag", { p_tag: tag }), 8000); return error ? null : data; } catch { return null; }
}
export async function libCover(k, au) { // v628: 제목 열쇠로 도서관 표지 하나 (지은이를 둘 다 알면 맞아야)
  if (!k || k.length < 2) return "";
  try {
    const c = await client(), { data, error } = await withTimeout(c.from("lib_book").select("k,author,cover").eq("k", k).limit(1), 4000);
    const b = !error && data?.[0], n = (x) => String(x || "").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
    if (!b?.cover) return "";
    const x = n(au), y = n(b.author);
    return !x || !y || y.includes(x) || x.includes(y) ? b.cover : "";
  } catch { return ""; }
}
export async function libPhrase(p, n = 40) { // v720: 제목이나 시리즈에 그 말이 통째로 든 영어책
  const c = await client(), w = p.replace(/[%_,()"\\*]/g, " ").trim(), { data, error } = await withTimeout(c.from("lib_book").select("title,author,isbn,series,cover,houses").eq("lang", "en").or(`title.ilike."%${w}%",series.ilike."%${w}%"`).order("houses", { ascending: false }).limit(n), 5000);
  return error ? [] : data || [];
}
export async function libList(o, from = 0, n = 60) { // o: { lang, best, shelf, sub, grade, ar, q, sort }
  try {
    const c = await client();
    let q = c.from("lib_book").select("k,title,author,isbn,series,cover,pub_date,shelf,sub,grade,ar,best,src,warn,aw,awd,aw_year,tag,ser,ser_n,ser_no,ser_top,ser_kind,ser_lo,ser_hi,ar_est,ed", from ? {} : { count: "exact" }).eq("lang", o.lang);
    if (o.serIn) q = q.in("ser", o.serIn).eq("ser_dup", false); /* v717: 출판사 단계 하나(시리즈 이름 여러 개) */
    else if (o.ser) q = q.eq("ser", o.ser).eq("ser_dup", false); /* 시리즈 하나 펼쳐 보기 */
    else if (!o.tag && !o.prize && !o.q) q = q.eq("ser_top", true); /* 목록에서는 시리즈를 한 칸으로 */
    else if (o.q) q = q.or("ser_top.eq.true,ser.not.is.null"); /* 뺀 책은 찾기에도 안 나오게 */
    if (o.serOnly) q = o.serKind ? q.eq("ser_kind", o.serKind) : q.not("ser", "is", null);
    if (o.best) q = q.eq("best", true);
    if (o.tag) q = q.contains("tag", [o.tag]);
    if (o.prize) {
      q = q.not("aw", "is", null);
      if (o.award && o.medal) q = q.contains("awd", JSON.stringify([{ a: o.award, r: "M" }]));
      else if (o.award) q = q.contains("aw", [o.award]);
      else {
        if (o.awards) q = q.overlaps("aw", o.awards);
        if (o.medal) q = q.eq("aw_m", true);
      }
    }
    if (o.shelf === "기타") q = q.is("shelf", null); else if (o.shelf) q = q.eq("shelf", o.shelf);
    if (o.sub) q = q.eq("sub", o.sub);
    if (o.grade && o.best && o.lang === "ko") q = q.eq("bg", o.grade); /* BEST는 학년마다 100권 묶음 */
    else if (o.grade) q = q.overlaps("grade", o.grade.startsWith("초") ? [o.grade, "초등"] : [o.grade]);
    const ars = Array.isArray(o.ar) ? o.ar : o.ar != null ? [o.ar] : []; /* v579: AR 여러 칸 (8 = 8 이상) */
    if (ars.length) q = q.or(ars.flatMap((a) => (a >= 8 ? ["and(ser_lo.is.null,ar.gte.8)", "ser_hi.gte.8"] : [`and(ser_lo.is.null,ar.gte.${a},ar.lt.${a + 1})`, `and(ser_lo.lt.${a + 1},ser_hi.gte.${a})`])).join(",")); /* 시리즈는 범위가 겹치면 */
    if (o.q && o.au && /(^|\s)[A-Za-z]\./.test(o.q)) q = q.ilike("author", `%${o.q.replace(/[%_,()"\\*]/g, " ").trim().split(/[\s.]+/).filter(Boolean).join("%")}%`); /* v671: 머리글자 이름 (J.K. Rowling = J. K. Rowling) */
    else if (o.q) for (const w of o.q.replace(/[%_,()"\\*]/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 6)) q = o.au ? q.ilike("author", `%${w}%`) : q.or(`title.ilike."%${w}%",author.ilike."%${w}%",alt.ilike."%${w}%"`); /* v600: 제목·작가 (낱말마다 둘 중 하나에) · 묶은 다른 판 제목(노부영 등) */
    if (o.ser) q = q.order("ser_no", { nullsFirst: false }).order("title");
    else if (o.sort === "year") q = q.order("aw_year", { ascending: false, nullsFirst: false }).order("houses", { ascending: false });
    else if (o.sort === "new") q = q.order("pub_date", { ascending: false, nullsFirst: false });
    else if (o.sort === "ar" || o.sort === "ard") q = q.order("ar_from", { ascending: o.sort === "ar", nullsFirst: false }).order("houses", { ascending: false }); /* v620: AR순 (시리즈는 가장 쉬운 권 기준, AR 모르는 책은 맨 뒤) */
    else if (o.sort === "abc") q = o.serOnly ? q.order("ser_sort") : q.order("title");
    else if (o.serOnly) q = q.order("ser_hs", { ascending: false, nullsFirst: false }).order("ser_sort"); /* 시리즈는 많이 읽은 순 */
    else if (o.best) q = q.order("br");
    else q = q.order("houses", { ascending: false }).order("pub_date", { ascending: false, nullsFirst: false });
    const { data, error, count } = await withTimeout(q.order("k").range(from, from + n - 1), 9000);
    return error ? null : { rows: data || [], count: count ?? null };
  } catch { return null; }
}
// v521: 영어 시리즈(ORT 단계 등) 같은 책들의 AR 범위 — en_series_ar (매일 새로 맞춤)
const esMem = new Map();
// v576: 책 분류(도서관 분류를 쉬운 말로 묶은 장르) — [[isbn, 제목열쇠], …] 순서대로 장르(없으면 null)
export async function bookGenres(pairs) {
  if (!pairs?.length) return [];
  try {
    const c = await client(), { data, error } = await withTimeout(c.rpc("book_genre_get", { p: pairs.slice(0, 200) }), 8000);
    if (error) return null;
    return Array.isArray(data) ? data : null;
  } catch { return null; }
}
export async function enSeriesAr(keys) {
  keys = [...new Set((keys || []).filter((k) => k && k.length >= 4))]; if (!keys.length) return null;
  const mk = keys.join("|"); if (esMem.has(mk)) return esMem.get(mk);
  try {
    const c = await client(), { data, error } = await withTimeout(c.from("en_series_ar").select("k,series,lo,hi").in("k", keys), 4000);
    if (error) return null;
    let v = null; for (const k of keys) { const r = (data || []).find((x) => x.k === k); if (r) { v = { lo: Number(r.lo), hi: Number(r.hi), series: r.series }; break; } }
    esMem.set(mk, v); return v;
  } catch { return null; }
}
// v469: 단계별 기록 — 여러 책의 추정 단계를 한 번에 (200개씩 나눠 물어봐요). en → J 단계 숫자, ko → 유아~고등
export async function bookEstMany(kind, keys) { // v483: 60개씩(한글 주소가 길어 200개면 잘림), 실패한 묶음은 out.done에 안 넣어 다음에 다시 물어봐요
  const out = new Map(); out.done = new Set(); keys = [...new Set((keys || []).filter((k) => k && k.length >= 2))];
  try {
    const c = await client(), parts = [];
    for (let i = 0; i < keys.length; i += 60) parts.push(keys.slice(i, i + 60));
    let at = 0;
    const one = async () => {
      while (at < parts.length) {
        const part = parts[at++];
        try {
          const q = kind === "ko" ? koGr(c, part) : c.from("book_jlv").select("k,jk").in("k", part);
          const { data, error } = await withTimeout(q, 8000);
          if (error) continue;
          for (const r of data || []) out.set(r.k, kind === "ko" ? r.lv : r.jk);
          for (const k of part) out.done.add(k);
        } catch { /* 다음 묶음 */ }
      }
    };
    await Promise.all([one(), one(), one()]);
  } catch { /* 조용히 */ }
  return out;
}
export async function bookIntro(title) {
  const t = (title || "").trim();
  if (!t) return null;
  if (introMem.has(t)) return introMem.get(t);
  const v = await bookIntroNet(t);
  if (v !== undefined) { introMem.set(t, v); if (introMem.size > 500) introMem.delete(introMem.keys().next().value); }
  return v ?? null;
}
async function bookIntroNet(t) {
  const noParen = t.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  const keys = [...new Set([t, noParen, noParen.split(/\s*[:：=]\s*|\s+-\s+/)[0]].map(titleKey).filter((k) => k.length >= 2))];
  if (!keys.length) return null;
  try {
    const c = await client();
    const { data, error } = await withTimeout(c.from("book_intros").select("one_line").in("title_key", keys).limit(1), 3000);
    if (error) return undefined; // 못 물어봤으면 기억하지 않아요
    if (!data?.length) return null;
    return data[0].one_line || null;
  } catch { return undefined; }
}
export async function sharedBook(isbn) {
  if (!user || !/^\d{13}$/.test(isbn || "")) return null;
  const c = await client();
  const { data, error } = await c.from("books").select("title, authors, publisher, cover, pages").eq("isbn", isbn).maybeSingle();
  if (error || !data) return null;
  return { title: data.title, authors: data.authors ? data.authors.split(", ").filter(Boolean) : [], publisher: data.publisher || "",
    cover: data.cover || "", pages: data.pages || null, description: "", category: "", source: "회원이 등록한 책" };
}
// v632: 우리 DB에 쌓인 쪽수 — 바코드 번호 먼저, 없으면 제목·지은이로 (서버 book_pages)
export async function pagesFind(isbn, title, author) {
  if (!user || (!isbn && !title)) return null;
  const { data, error } = await (await client()).rpc("book_pages_find", { p_isbn: isbn || "", p_title: String(title || "").slice(0, 200), p_author: String(author || "").slice(0, 200) });
  const x = !error && data?.[0]; return x?.pages > 0 ? { pages: x.pages, src: x.src } : null;
}
// v632: 바코드를 찍으면 맨 먼저 우리 DB · v640: 회원 등록 책 + 도서관 책을 한 번에 (서버 book_find) — asked: 바깥에 한 번 물어본 책
export async function ourBook(isbn) {
  if (!user || !/^\d{13}$/.test(isbn || "")) return null;
  const { data: d, error } = await (await client()).rpc("book_find", { p_isbn: isbn });
  if (error) throw error;
  if (!d) return null;
  return { title: d.title || "", authors: d.authors ? d.authors.split(", ").filter(Boolean) : [], publisher: d.publisher || "", cover: d.cover || "", pages: d.pages > 0 ? d.pages : null,
    description: d.description || "", category: d.category || "", series: d.series || "", source: "우리 DB", lib: d.src === "lib", asked: !!d.asked, same: d.same || null };
}
export async function bookFill(list) { // v751: 엑셀로 받을 때 우리 도서관의 지은이 · 출판사 · 수준 · AR → Map(순서 → [지은이, 출판사, 수준, 어림, AR])
  const out = new Map(); if (!user) return out; const c = await client();
  for (let a = 0; a < list.length; a += 1500) { const { data, error } = await c.rpc("book_fill", { p: list.slice(a, a + 1500).map((r, i) => [a + i, r.isbn || "", r.title || ""]) }); if (error) throw error; for (const [i, ...v] of data || []) out.set(i, v); }
  return out;
}
const KL_G = { 초저: "초1~2", 초중: "초3~4", 초고: "초5~6", 청소년: "중등", "고등+": "고등+" };
export async function koLvOf(isbn, title) { // v722: 우리 표의 한글책 단계 (그림책처럼 유아일 수도 있는 책은 비워 둠)
  if (!user) return null;
  const { data: d, error } = await withTimeout((await client()).rpc("ko_lv_of", { p_isbn: isbn || "", p_title: title || "" }), 6000);
  return error || !d || d.also || !KL_G[d.lv] ? null : { g: KL_G[d.lv], sure: !!d.sure, src: d.src || "" };
}
export async function enKindOf(isbn, title, series, pages) { // v726: 영어책 종류 · 시리즈 (우리가 정함, 모르면 비움)
  if (!user) return null;
  const { data: d, error } = await withTimeout((await client()).rpc("en_kind_of", { p_isbn: isbn || "", p_title: title || "", p_series: series || "", p_pages: pages > 0 ? Math.round(pages) : null }), 6000);
  if (error) throw error;
  return d ? { kind: d.kind || "", ser: d.ser || "", no: d.no || "" } : null;
}
// v640: 바깥에서 찾은 책 정보를 우리 DB에 (빈 칸만 채움) → 다음부터는 바깥에 안 물어봄
export async function infoSave(isbn, b) {
  if (!user || !/^\d{13}$/.test(isbn || "") || !b?.title) return;
  await (await client()).rpc("book_info_save", { p_isbn: isbn, p: { title: b.title, authors: (Array.isArray(b.authors) ? b.authors.join(", ") : b.authors || ""), publisher: b.publisher || "", cover: b.cover || "",
    pages: b.pages > 0 ? b.pages : null, description: b.description || "", category: b.category || "", series: b.series || "", source: b.source || "" } });
}
export async function pagesAdd(isbn, title, author, pages) {
  if (!user || !(pages >= 4 && pages <= 3000)) return;
  await (await client()).rpc("book_pages_add", { p_isbn: isbn || "", p_title: String(title || "").slice(0, 200), p_author: String(author || "").slice(0, 200), p_pages: pages });
}
// 쪽수 정보가 없던 책에 회원이 적은 전체 쪽수를 함께 쓰는 책 목록에 남김 (이미 쪽수가 있으면 그대로)
export async function sharePages(b) {
  if (!user || !/^\d{13}$/.test(b.isbn || "") || !b.title || !(b.pages > 0 && b.pages < 5000)) return;
  const c = await client();
  await c.rpc("share_book_pages", { p_isbn: b.isbn, p_title: b.title.slice(0, 200), p_authors: (b.authors || "").slice(0, 200),
    p_publisher: (b.publisher || "").slice(0, 100), p_cover: /^https:\/\//.test(b.cover || "") ? b.cover.slice(0, 500) : "", p_pages: b.pages });
}
// AR 지수: 회원이 적은 값 (가장 최근에 적은 값 하나)
// 영어책 소개 (v240): 저장해 둔 소개 읽기·처음 받은 소개 저장
export async function bookDesc(isbn) {
  if (!/^\d{13}$/.test(isbn || "")) return null;
  try { const c = await client(); const { data } = await c.from("book_desc").select("description").eq("isbn", isbn).maybeSingle(); return data?.description || null; } catch { return null; }
}
export async function saveBookDesc(isbn, desc, src) {
  if (!user) return;
  try { const c = await client(); await c.rpc("save_book_desc", { p_isbn: isbn, p_desc: desc, p_src: src }); } catch { /* 저장 못 해도 화면엔 보임 */ }
}
// v335: 영어 책 소개 「한국어로 보기」 — 켜져 있는지, 저장된 글 읽기, 새로 옮기기(로그인한 회원만)
let koOnP = null;
export const koOn = () => (koOnP = koOnP || fetch("/api/ko").then((r) => r.json()).then((j) => !!j?.on).catch(() => false));
export async function bookKo(isbn) {
  if (!/^\d{13}$/.test(isbn || "")) return null;
  try { const c = await client(); const { data } = await c.from("book_ko").select("ko").eq("isbn", isbn).maybeSingle(); return data?.ko || null; } catch { return null; }
}
export async function koMake(isbn, text) { // 돌려주는 것: { ko } 또는 { err: "login" | "limit" | "fail" }
  if (!user) return { err: "login" };
  try {
    const c = await client(); const { data } = await c.auth.getSession(); const tok = data?.session?.access_token;
    if (!tok) return { err: "login" };
    const r = await fetch("/api/ko", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` }, body: JSON.stringify({ text }) });
    if (r.status === 401) return { err: "login" };
    if (r.status === 429) return { err: "limit" };
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.ko) return { err: "fail" };
    if (/^\d{13}$/.test(isbn || "")) c.rpc("save_book_ko", { p_isbn: isbn, p_ko: j.ko }).then(() => {}, () => {});
    return { ko: j.ko };
  } catch { return { err: "fail" }; }
}
// v339: DB에 넣어 둔 영어책 수준 줄 (book_lv). 못 읽으면 빈 목록
// v494: AR 목록 중 앱 파일(arref.js)에 아직 없는 새 줄 (DB ar_ref, in_file=false) — 앱을 다시 안 올려도 바로 붙게
export async function arExtra() {
  try { const c = await client(); const { data } = await withTimeout(c.from("ar_ref").select("k,ar,au").eq("in_file", false).limit(5000), 5000); return data || []; } catch { return []; }
}
export async function lvExtra() {
  try { const c = await client(); const { data } = await withTimeout(c.from("book_lv").select("k,au,line").limit(5000), 5000); return data || []; } catch { return []; }
}
// v351: 책 한 권 정보 한 번에 (AR · AR 찾아 준 사람 · 렉사일 · 고친 제목) — 10분 동안 기억, 같은 책은 한 번만 물어요
const binfo = new Map(); // isbn → { at, p }
function bookInfo(isbn) {
  const h = binfo.get(isbn);
  if (h && Date.now() - h.at < 10 * 60 * 1000) return h.p;
  const p = client().then((c) => c.rpc("book_info", { p_isbn: isbn })).then(({ data, error }) => { if (error) throw error; return data || {}; });
  binfo.set(isbn, { at: Date.now(), p });
  p.catch(() => binfo.delete(isbn));
  if (binfo.size > 300) binfo.delete(binfo.keys().next().value);
  return p;
}
export const bookInfoForget = (isbn) => binfo.delete(isbn); // 적거나 고친 뒤에는 새로
export async function bookAr(isbn) {
  if (!/^\d{13}$/.test(isbn || "")) return null;
  if (user) { try { const d = await bookInfo(isbn); return d.ar != null ? Number(d.ar) : null; } catch { /* 따로 물어요 */ } }
  try { const c = await client(); const { data } = await c.from("book_ar").select("ar").eq("isbn", isbn).maybeSingle(); return data ? Number(data.ar) : null; } catch { return null; }
}
export async function setBookAr(isbn, ar) {
  if (!user || !/^\d{13}$/.test(isbn || "") || !(ar > 0 && ar < 15)) return;
  const c = await client();
  const { data, error } = await c.rpc("set_book_ar", { p_isbn: isbn, p_ar: ar });
  bookInfoForget(isbn);
  if (error) throw error;
  return data; // "ok" · "same" · "locked"(다른 회원이 처음 적은 값)
}
// v296: 제목(+지은이)으로 우리 책 목록에서 ISBN 찾기 (ISBN 없이 기록한 책의 AR·렉사일용)
export async function findIsbn(title, author = "") {
  if (!title) return null;
  const c = await client();
  const { data, error } = await c.rpc("book_isbn_find", { p_title: String(title).slice(0, 300), p_author: String(author || "").slice(0, 200) });
  if (error) throw error;
  return /^97[89]\d{10}$/.test(data || "") ? data : null;
}
// 렉사일 (v282): 한 권 값 · 적기
export async function bookLex(isbn) {
  if (!/^\d{13}$/.test(isbn || "")) return null;
  if (user) { try { return (await bookInfo(isbn)).lex || null; } catch { /* 따로 물어요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("book_lex_get", { p_isbn: isbn });
  if (error) throw error;
  return data || null;
}
export async function setBookLex(isbn, lex) {
  if (!user || !/^\d{13}$/.test(isbn || "")) return "bad";
  const c = await client();
  const { data, error } = await c.rpc("set_book_lex", { p_isbn: isbn, p_lex: lex === "NP" ? null : lex }); /* v720: NP는 비움 */
  bookInfoForget(isbn);
  if (error) throw error;
  return data;
}
// AR 한 권: 누가 찾아 줬는지 · 🙏 수 · 내가 눌렀는지 · 내가 고칠 수 있는지
export async function arMeta(isbn) {
  if (!/^\d{13}$/.test(isbn || "")) return null;
  if (user) { try { return (await bookInfo(isbn)).meta || null; } catch { /* 따로 물어요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("book_ar_meta", { p_isbn: isbn });
  if (error) throw error;
  return data || null;
}
export async function arThanks(isbn) {
  const c = await client();
  const { data, error } = await c.rpc("toggle_ar_thanks", { p_isbn: isbn });
  bookInfoForget(isbn);
  if (error) throw error;
  return data;
}
export async function lexLinePut(k, au, lex) { // v500: 렉사일을 제목 + 작가 성으로도 (book_lv 줄)
  const c = await client(); const { data, error } = await c.rpc("lex_line_put", { p_k: k, p_au: au || "", p_lex: lex }); if (error) throw error; return data;
}
export async function attStamps(uid) { // v498: 개근 도장 (한 달 · 1년) — 누구나 볼 수 있어요
  if (!uid) return [];
  const c = await client();
  const { data, error } = await c.from("att_stamps").select("kid,ym,kind,days").eq("user_id", uid);
  if (error) throw error;
  return data || [];
}
export async function arRefPut(k, au, ar) { // v497: 바코드 없는 책 AR — 제목 열쇠 + 작가 성으로 (AR 목록에 새 줄)
  const c = await client();
  const { error } = await c.rpc("ar_ref_put", { p_k: k, p_au: au, p_ar: ar });
  if (error) throw error;
}
export async function arHelpers(t0, t1) {
  const c = await client();
  const { data, error } = await c.rpc("ar_helpers", { t0: new Date(t0).toISOString(), t1: new Date(t1).toISOString() });
  if (error) throw error;
  return data || [];
}
export async function shareBook(b) {
  if (!user || !/^\d{13}$/.test(b.isbn || "") || !b.title) return;
  const c = await client();
  await c.from("books").upsert({ isbn: b.isbn, title: b.title.slice(0, 200), authors: (b.authors || "").slice(0, 200),
    publisher: (b.publisher || "").slice(0, 100), cover: /^https:\/\//.test(b.cover || "") ? b.cover.slice(0, 500) : "",
    pages: b.pages > 0 && b.pages < 5000 ? b.pages : null }, { onConflict: "isbn", ignoreDuplicates: true });
}

// v377: 표지 보관함에 있는 책 번호 전부 (isbn/번호.webp) — 하루 한 번 (서버 cover_isbns)
export async function coverOwnList() {
  const { data, error } = await (await client()).rpc("cover_isbns");
  if (error) throw error;
  return (data || []).filter((x) => /^\d{13}$/.test(x));
}
// v376: 여러 권을 한 번에 (이미 있는 책은 그대로)
export async function shareBooks(list) {
  if (!user) return;
  const rows = list.filter((b) => /^\d{13}$/.test(b.isbn || "") && b.title).map((b) => ({ isbn: b.isbn, title: String(b.title).slice(0, 200),
    authors: (Array.isArray(b.authors) ? b.authors.join(", ") : b.authors || "").slice(0, 200), publisher: (b.publisher || "").slice(0, 100),
    cover: /^https:\/\//.test(b.cover || "") ? b.cover.slice(0, 500) : "", pages: b.pages > 0 && b.pages < 5000 ? b.pages : null }));
  const c = await client();
  for (let i = 0; i < rows.length; i += 200) await c.from("books").upsert(rows.slice(i, i + 200), { onConflict: "isbn", ignoreDuplicates: true });
}

// ---------- 일기 사진 (비공개 보관함, 공개한 회원 것만 다른 사람도 볼 수 있음) ----------
const BUCKET = "photos";
const urlCache = new Map(); // 경로 → [주소, 끝나는 때(ms)]
export const canUpload = () => !!user;
export const sbClient = () => client(); // v371: 독후감 책장(essay.js)에서 씀
// 작은 미리보기 사진: 같은 자리에 "_t.webp" (목록·작은 칸은 이걸 받고, 누르면 원본)
export const thumbOf = (p) => String(p || "").replace(/\.[a-z0-9]+$/i, "") + "_t.webp";
const withThumbs = (list) => [...list, ...list.map(thumbOf)];
const isPriv = (p) => String(p).split("/")[1] === "private";
// 사진 주소: 비밀 사진은 1시간, 나머지는 7일 쓰는 주소를 받아 휴대폰에 기억해 둠 → 같은 사진은 다시 안 받음
const PURL = "kbc:purl:v1", WEEK = 7 * 86400, KEEP_MS = 86400000;
let purlLoaded = false, purlT = 0;
function purlLoad() {
  if (purlLoaded) return; purlLoaded = true;
  const now = Date.now(), m = readJSON(PURL, {});
  for (const [k, v] of Object.entries(m || {})) if (Array.isArray(v) && v[1] - now > KEEP_MS && !urlCache.has(k)) urlCache.set(k, v);
}
function purlSave() {
  clearTimeout(purlT);
  purlT = setTimeout(() => {
    const now = Date.now();
    const keep = [...urlCache].filter(([k, v]) => !isPriv(k) && v[1] - now > KEEP_MS).slice(-1500);
    try { ls.setItem(PURL, JSON.stringify(Object.fromEntries(keep))); } catch { /* 자리 없으면 기억 안 함 */ }
  }, 800);
}
const fresh = (p) => { const v = urlCache.get(p); return v && v[1] - Date.now() > (isPriv(p) ? 5 * 60000 : KEEP_MS) ? v[0] : ""; };
async function signPaths(paths) {
  purlLoad();
  const need = [...new Set(paths)].filter((p) => p && !fresh(p));
  if (!need.length || !user) return;
  try {
    const c = await client(), now = Date.now();
    for (const [list, ttl] of [[need.filter(isPriv), 3600], [need.filter((p) => !isPriv(p)), WEEK]]) {
      if (!list.length) continue;
      const { data } = await c.storage.from(BUCKET).createSignedUrls(list, ttl);
      for (const d of data || []) if (d.signedUrl) urlCache.set(d.path, [d.signedUrl, now + ttl * 1000]); else if (d.path) noThumb.add(d.path);
    }
    purlSave();
  } catch { /* 인터넷 없음 */ }
}
// folder: "private"(비밀 메모, 나만) · "board"(게시판, 회원 모두) · "blog" · ""(일기, 공개 규칙 따름)
// thumb: 작은 미리보기 (있으면 같이 올림, 못 올려도 원본은 그대로)
export async function uploadPhoto(blob, folder = "", thumb = null) {
  if (!user) throw new Error("login");
  const c = await client();
  if (folder === true) folder = "private";
  const type = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
  const path = `${user.id}/${folder ? `${folder}/` : ""}${crypto.randomUUID()}.${type === "image/webp" ? "webp" : "jpg"}`;
  const { error } = await c.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: String(WEEK), upsert: false });
  if (error) throw error;
  if (thumb) { try { await c.storage.from(BUCKET).upload(thumbOf(path), thumb, { contentType: thumb.type || "image/webp", cacheControl: String(WEEK), upsert: false }); } catch { /* 미리보기 없이 */ } }
  return path;
}
// 사진 주소(원본)
export async function photoUrls(paths) {
  await signPaths(paths);
  return paths.map((p) => fresh(p) || urlCache.get(p)?.[0] || "");
}
// 작은 미리보기 주소 (미리보기가 없는 옛 사진은 원본 주소)
const noThumb = new Set();
export async function thumbUrls(paths) {
  const tp = paths.map((p) => (p && !noThumb.has(thumbOf(p)) ? thumbOf(p) : ""));
  await signPaths(tp.filter(Boolean));
  const miss = paths.filter((p, i) => p && !(tp[i] && fresh(tp[i])));
  if (miss.length) await signPaths(miss);
  return paths.map((p, i) => (tp[i] && fresh(tp[i])) || fresh(p) || "");
}
export async function deletePhotos(paths) {
  const mine = (paths || []).filter((p) => user && p.startsWith(`${user.id}/`));
  if (!mine.length) return;
  try { const c = await client(); await c.storage.from(BUCKET).remove(withThumbs(mine)); } catch { /* 다음에 */ }
}
// ---------- 게시판 첨부 파일 (문서만, 회원끼리 내려받기) ----------
const FILES = "files";
export const FILE_TYPES = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ppt: "application/vnd.ms-powerpoint",
  hwp: "application/x-hwp", hwpx: "application/hwp+zip", txt: "text/plain", csv: "text/csv" };
export const fileExt = (name) => (String(name || "").match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
// folder: board(게시판, 회원 누구나) · blog(공개 글이면 회원, 아니면 나만) · jr(포폴 메모, 책장 공개면 회원) · private(나만)
export async function uploadFile(file, folder = "board") {
  if (!user) throw new Error("login");
  const ext = fileExt(file.name), type = FILE_TYPES[ext];
  if (!type) throw new Error("type");
  const c = await client();
  const path = `${user.id}/${["board", "blog", "jr", "private", "wb"].includes(folder) ? folder : "board"}/${crypto.randomUUID()}.${ext}`;
  const { error } = await c.storage.from(FILES).upload(path, file.type === type ? file : file.slice(0, file.size, type), { contentType: type, upsert: false }); // v686: 종류를 안 알려 주는 파일(한글 등)도
  if (error) throw error;
  return path;
}
// 내려받기 주소 (2분 동안 쓸 수 있는 링크, 원래 파일 이름으로 받아져요)
export async function fileUrl(path, name) {
  const c = await client();
  const { data, error } = await c.storage.from(FILES).createSignedUrl(path, 120, { download: name || true });
  if (error) throw error;
  return data.signedUrl;
}
export async function deleteFiles(paths) {
  const mine = (paths || []).filter((p) => user && (admin || p.startsWith(`${user.id}/`)));
  if (!mine.length) return;
  try { const c = await client(); await c.storage.from(FILES).remove(mine); } catch { /* 다음에 */ }
}

// ---------- 엄마 별명 · 게시판 ----------
let profile = null, admin = false;
export const myNick = () => profile?.nick || "";
export const myFace = () => profile?.face || null;
export const myBlogCats = () => (Array.isArray(profile?.blog_cats) ? profile.blog_cats : []);
export const amAdmin = () => admin;
export const myId = () => user?.id || "";
// 별명이 없으면 null, 인터넷 문제로 모르면 예외
export async function loadProfile() {
  if (!user) return null;
  const c = await client();
  const [{ data: p, error }, { data: a }] = await Promise.all([
    c.from("profiles").select("nick, face, tu_seen, blog_cats").eq("user_id", user.id).maybeSingle(),
    c.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (error) throw error;
  profile = p || null; admin = !!a;
  try { await loadCornerHeads(); } catch { /* 코너장 표시는 다음에 */ }
  return profile;
}
export async function setNick(nick, face = profile?.face || null) {
  const c = await client();
  const { error } = await c.from("profiles").upsert({ user_id: user.id, nick, face }, { onConflict: "user_id" });
  if (error) throw new Error(error.code === "23505" ? "taken" : error.message);
  profile = { ...profile, nick, face };
}
// 사용법(튜토리얼)을 봤다고 표시 — 계정당 한 번만 저절로 열려요
export async function markTutorialSeen() {
  if (!user) return;
  const c = await client();
  await c.from("profiles").update({ tu_seen: true }).eq("user_id", user.id);
  if (profile) profile.tu_seen = true;
}
const cnt = (x) => (Array.isArray(x) ? x[0]?.count || 0 : 0);
// 하트 개수는 서버가 세어 준 숫자(like_count)만 받아요. 누가 눌렀는지는 글 주인만 읽을 수 있어요 (예전 방식은 예비)
async function withLikes(run) { let r = await run("like_count"); if (r.error) r = await run("likes(count)"); return r; }
const nLike = (p) => (typeof p.like_count === "number" ? p.like_count : cnt(p.likes));
// v406: 홈에서 따로 받던 게시판 4가지(새 글 5 · 게시판 새 글 표시 · 사랑방 코너 최신 · 팝업)를 요청 하나로 (1분 안에는 다시 안 받음)
let bmD = null, bmAt = 0, bmP = null;
function boardMini() {
  if (bmD && Date.now() - bmAt < 60000) return Promise.resolve(bmD);
  if (bmP) return bmP;
  bmP = client().then((c) => c.rpc("board_mini")).then(({ data, error }) => { if (error || !data) throw error || new Error("board_mini"); bmD = data; bmAt = Date.now(); return data; })
    .finally(() => { bmP = null; });
  return bmP;
}
const bmTry = () => boardMini().catch(() => null); // 서버 함수가 없거나 실패하면 예전처럼 따로 받아요
export async function listPosts(board) {
  const c = await client();
  const { data, error } = await withLikes((lc) => c.from("posts")
    .select(`id, board, title, body, photos, pinned, views, topic, created_at, publish_at, user_id, profiles(nick, face), comments(count), ${lc}`)
    .eq("board", board).is("topic->>corner", null).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(300));
  if (error) throw error;
  return (data || []).map((p) => ({ ...p, nick: p.profiles?.nick || "(알 수 없음)", face: p.profiles?.face || null, nComments: cnt(p.comments), nLikes: nLike(p) }));
}
// 게시판마다 남이 올린 가장 최근 글의 시각 (새 글 표시용)
export async function boardNews() {
  // v377: 홈 한 번에(home_bundle)를 1분 안에 받았으면 거기 같이 온 것을 씀 — 아니면 예전처럼 따로 (무거운 홈 묶음을 이것 때문에 다시 받지 않음)
  if (hbP) await hbP.catch(() => {}); // 홈 묶음을 받는 중이면 기다렸다가 씀
  let data = hbFresh("bnews");
  if (!Array.isArray(data)) {
    const bm = await bmTry(); // v406
    if (Array.isArray(bm?.bnews)) data = bm.bnews;
    else {
      const c = await client();
      const r = await c.from("posts").select("board, created_at, user_id").is("topic->>corner", null).order("created_at", { ascending: false }).limit(40);
      if (r.error) throw r.error;
      data = r.data;
    }
  }
  const out = {};
  for (const p of data || []) if (p.user_id !== user?.id && !out[p.board]) out[p.board] = p.created_at;
  return out;
}
// v323: 바나나 사랑방 코너장 (글방쪽지 gb · 신문 읽어주는 엄마 news)
let corners = [], heads = new Map();
export const myCorners = () => corners;
export const cornerOf = (uid) => heads.get(uid) || [];
// v356: 코너 목록은 서버 corners 표 (관리자가 만들고 고침) — 지난번 목록을 먼저 쓰고, 받으면 "kbc:corners"
const CN_DEF = [
  { key: "news", name: "신문 읽어주는 엄마", icon: "📰", color: "#B83F7A", note: "의견 받는 중", intro: "", link: "", link_label: "", sort: 1, hidden: false },
  { key: "gb", name: "글방쪽지", icon: "📜", color: "#2F5D3A", note: "예정 · 안내 보기", intro: "", link: "", link_label: "", sort: 2, hidden: false }];
let cnInfo = (() => { try { const v = JSON.parse(ls.getItem("kbc:cn") || "null"); return Array.isArray(v) && v.length ? v : CN_DEF; } catch { return CN_DEF; } })();
export const cornersAll = () => cnInfo;
export const cornersShown = () => cnInfo.filter((x) => !x.hidden);
export const cornerInfo = (k) => cnInfo.find((x) => x.key === k) || null;
export async function loadCorners() {
  const c = await client();
  const { data, error } = await c.from("corners").select("key, name, icon, color, note, intro, link, link_label, link_note, sort, hidden, mode, start_day, end_day, lead_mark").order("sort").order("created_at");
  if (error || !data?.length) return cnInfo;
  const sig = JSON.stringify(data), changed = sig !== JSON.stringify(cnInfo);
  cnInfo = data; try { ls.setItem("kbc:cn", sig); } catch {}
  if (changed) dispatchEvent(new Event("kbc:corners"));
  return cnInfo;
}
export const adminCornerSave = (o) => rpc("admin_corner_save", { p: o });
export const cornerMarkSet = (k, n) => rpc("corner_mark_set", { p_corner: k, p_mark: n }); // v653: 팀장 얼굴
export const pastTeams = () => rpc("past_teams", {}); // v559: 지난 팀방 (끝난 다음 날 0:05부터)
export const cornerDatesSave = (k, s, e) => rpc("corner_dates_save", { k, p_start: s || null, p_end: e || null }); // v559: 신청 링크 코너 시작·끝나는 날
export const cornerHeadSave = (o) => rpc("corner_head_save", { p: o }); // v395: 코너장이 자기 코너 안내·링크 고치기
// v398: 코너 신청서 (회원 → 대장님) · 날짜별 인증 코너
export async function cornerAppAdd(o) { const c = await client(); const { error } = await c.from("corner_apps").insert(o); if (error) throw error; }
export async function myCornerApps() { if (!user) return []; const c = await client(); const { data, error } = await c.from("corner_apps").select("id, name, start_day, mode, status, memo, corner, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10); if (error) throw error; return data || []; }
export async function cornerAppCancel(id) { const c = await client(); const { error } = await c.from("corner_apps").delete().eq("id", id); if (error) throw error; }
export const adminCornerApps = () => rpc("admin_corner_apps");
export async function adminCornerAppDays() { const c = await client(); const { data, error } = await c.from("corner_apps").select("id, days, wday, gate").order("created_at", { ascending: false }).limit(100); if (error) throw error; return new Map((data || []).map((x) => [x.id, x])); } // v609
export const adminCornerAppDecide = (id, status, memo = "") => rpc("admin_corner_app_decide", { p_id: id, p_status: status, p_memo: memo });
export const cornerBoard = (k) => rpc("corner_board", { p_corner: k });
// v422: 팀방 — 모집 정보·참가자 · 참가 신청(선착순) · 참가 취소
export const cornerJoinInfo = (k) => rpc("corner_join_info", { p_corner: k });
export const teamCmtCan = (post) => rpc("team_cmt_can", { p_post: post }); // v685: 이 글에 댓글을 달 수 있는지 (인증 팀방은 팀원만)
export const teamStatus = () => rpc("team_status", {});
export const myTeamMiss = () => rpc("my_team_miss", {}); // v610: 내가 결석한 날 (매일 팀방)
export const myTeams = () => rpc("my_teams", {}); // v523: 우리 집 아이가 참가한 팀방 (끝난 것 포함) // v523: 팀방 모집 중·마감·진행 중 (코너 이름순 정렬용)
export const myTeamBan = () => rpc("my_team_ban"); // v651: 결석 3번으로 탈락하면 한 달 쉬기
export const adminTeamBans = () => rpc("admin_team_bans");
export const adminTeamBanLift = (id) => rpc("admin_team_ban_lift", { p_id: id });
export const cornerJoin = (k, kid, nick, grade) => rpc("corner_join", { p_corner: k, p_kid_id: kid, p_kid_nick: nick, p_grade: grade });
export const cornerLeave = (k, kid) => rpc("corner_leave", { p_corner: k, p_kid_id: kid });
// v423: 팀방 보드 — 대문글 순서 · 예약결석 · 참가자(탈락) / 팀장 순서 바꾸기 / 예약결석 걸기·풀기
export const teamBoard = (k) => rpc("team_board", { p_corner: k });
export const teamOrder = (k, users) => rpc("team_order", { p_corner: k, p_users: users });
export const teamGateSet = (k, g) => rpc("team_gate_set", { p_corner: k, p_gate: g }); // v514: 대문글 돌아가며 / 팀장 혼자
export const teamAbsentMove = (k, u, from, to) => rpc("team_absent_move", { p_corner: k, p_user: u, p_from: from, p_to: to }); // v515: 팀장·관리자 예약결석 날짜 바꾸기
export const teamQuitAsk = (k, kid, msg) => rpc("team_quit_ask", { p_corner: k, p_kid_id: kid, p_msg: msg }); // v514: 그만두기 쪽지
export const teamQuitCancel = (id) => rpc("team_quit_cancel", { p_id: id });
export const teamQuitDecide = (id, ok) => rpc("team_quit_decide", { p_id: id, p_ok: ok });
export const teamSwap = (k, a, b) => rpc("team_swap", { p_corner: k, p_a: a, p_b: b }); // v472: 두 사람 차례 맞바꾸기 (팀장)
export const teamCover = (k, day, on) => rpc("team_day_cover", { p_corner: k, p_day: day, p_on: on }); // v681: 그날 대문글만 팀장이 대신
export const teamAbsent = (k, day, on, user = null) => rpc("team_absent", { p_corner: k, p_day: day, p_on: on, p_user: user });
export async function cornerDaysAdd(rows) { const c = await client(); const { error } = await c.from("corner_days").insert(rows); if (error) throw error; }
export async function cornerDayDel(id) { const c = await client(); const { error } = await c.from("corner_days").delete().eq("id", id); if (error) throw error; }
export async function cornerCheckSave(o) { const c = await client(); const { error } = await c.from("corner_checks").upsert({ ...o, user_id: user.id }, { onConflict: "day_id,user_id" }); if (error) throw error; }
export async function cornerCheckDel(id) { const c = await client(); const { error } = await c.from("corner_checks").delete().eq("id", id); if (error) throw error; }
export async function cornerCheckLike(id, on) { const c = await client(); const r = on ? await c.from("corner_check_likes").insert({ check_id: id }) : await c.from("corner_check_likes").delete().eq("check_id", id).eq("user_id", user.id); if (r.error && r.error.code !== "23505") throw r.error; }
// v358: 신문 PDF · 게시판/블로그 첨부 파일을 누른 횟수 (누를 때만 한 줄, 같은 파일 30초 안에 또 누르면 한 번)
export const fileDlAdd = (kind, path, label = "") => { if (user && path) rpc("file_dl_add", { p_kind: kind, p_path: path, p_label: String(label || "").slice(0, 100) }).catch(() => {}); };
export const adminFileDlStats = (days = 30) => rpc("admin_file_dl_stats", { p_days: days });
export async function loadCornerHeads() {
  const c = await client();
  loadCorners().catch(() => {});
  const { data, error } = await c.from("corner_heads").select("user_id, corner");
  if (error) throw error;
  heads = new Map();
  for (const r of data || []) heads.set(r.user_id, [...(heads.get(r.user_id) || []), r.corner]);
  corners = user ? heads.get(user.id) || [] : [];
  dispatchEvent(new Event("kbc:corners")); // v356: 내가 코너장인 준비 중 코너도 사랑방에 보이게
  return heads;
}
// v351: 사랑방 빨간 점용 — 두 코너의 가장 새 글 제목·시각만 (요청 하나, 가볍게)
export async function cornerLatest() {
  const bm = await bmTry(), keys = cnInfo.map((x) => x.key), now = Date.now(); // v406: 요청 하나 묶음에서
  let data = Array.isArray(bm?.corner) ? bm.corner.filter((p) => keys.includes(p.cn) && Date.parse(p.created_at) <= now) : null, error = null;
  if (!data) ({ data, error } = await (await client()).from("posts").select("id, title, created_at, cn:topic->>corner, nw:topic->news").in("topic->>corner", cnInfo.map((x) => x.key)).lte("created_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(40)); // v360: 예약 글은 공개 뒤에
  if (error) throw error;
  const out = {};
  for (const p of data || []) {
    if (!out[p.cn]) out[p.cn] = p;
    if (p.cn === "news" && p.nw && (p.nw.ed || "kid") === "kid" && !out.newsIssue) out.newsIssue = p; // v352: 홈 꼬리표용 가장 새 어린이판
  }
  return out;
}
// 뉴베리방 — 주마다 글(워크북 파일 포함) · 인증글 / 워크북 받기(한 주에 바나나 3개, 다시 받기 무료) / 내가 받은 주
export async function nbPosts() {
  const c = await client();
  const { data, error } = await c.from("posts").select("id, title, created_at, publish_at, user_id, team:topic->>team, day:topic->>day, files:topic->files, profiles(nick), comments(count)")
    .eq("topic->>corner", "newbery").not("topic->>team", "is", null).order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return (data || []).map((p) => ({ ...p, nick: p.profiles?.nick || "(알 수 없음)", nComments: cnt(p.comments) }));
}
export const wbOpen = (id) => rpc("wb_open", { p_post: id });
export const wbMine = () => rpc("wb_mine", {});
export async function listTeamPosts(corner) { // v581: 팀방 글 전부 — 본문 없이 가볍게 (목록·출석부)
  const c = await client();
  const { data, error } = await c.from("posts").select("id, title, created_at, publish_at, user_id, team:topic->>team, day:topic->>day, pin:topic->pin, pinAt:topic->pinAt, profiles(nick), comments(count)")
    .eq("topic->>corner", corner).not("topic->>team", "is", null).order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return (data || []).map((p) => ({ ...p, topic: { corner, team: p.team, day: p.day, ...(p.pin != null ? { pin: p.pin } : {}), ...(p.pinAt != null ? { pinAt: p.pinAt } : {}) }, nick: p.profiles?.nick || "(알 수 없음)", nComments: cnt(p.comments) }));
}
export async function teamCmts(ids) { // v635: 팀방 목록에서 출석글 아래 보여 줄 댓글
  if (!ids.length) return [];
  const { data, error } = await (await client()).from("comments").select("post_id, user_id, body, created_at, profiles(nick)").in("post_id", ids).order("created_at", { ascending: false }).limit(400);
  if (error) throw error;
  return (data || []).map((x) => ({ p: x.post_id, u: x.user_id, b: String(x.body || "").replace(/\s+/g, " ").trim(), nick: x.profiles?.nick || "(알 수 없음)" }));
}
export async function listCornerPosts(corner) {
  const c = await client();
  const { data, error } = await withLikes((lc) => c.from("posts").select(`id, title, body, photos, views, created_at, publish_at, user_id, topic, profiles(nick), comments(count), ${lc}`)
    .eq("topic->>corner", corner).order("created_at", { ascending: false }).limit(100)); // v345: 조회 · 하트도 (관리자 코너 통계)
  if (error) throw error;
  return (data || []).map((p) => ({ ...p, nick: p.profiles?.nick || "(알 수 없음)", nComments: cnt(p.comments), nLikes: nLike(p) }));
}
// ---------- v352: 신문 읽어주는 엄마 — 같이 읽기 ----------
// 신문 = 코너 글 topic.news {ed: kid|teen, no, day, items:[{k,t,q}]} + 붙인 PDF · 같이 읽은 기록 = news_reads
export async function fileViewUrl(path) {
  const c = await client();
  const { data, error } = await c.storage.from(FILES).createSignedUrl(path, 600);
  if (error) throw error;
  return data.signedUrl;
}
export async function newsReads(postId) {
  const c = await client();
  const { data, error } = await c.from("news_reads").select("id, user_id, kids, with_who, secs, line, minutes, pub, read_day, created_at, profiles(nick), news_read_likes(count)")
    .eq("post_id", postId).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  const ids = (data || []).map((r) => r.id);
  let mine = new Set();
  if (ids.length && user) { const { data: lk } = await c.from("news_read_likes").select("read_id").eq("user_id", user.id).in("read_id", ids); mine = new Set((lk || []).map((x) => x.read_id)); }
  return (data || []).map((r) => ({ ...r, nLikes: cnt(r.news_read_likes), liked: mine.has(r.id), mine: r.user_id === user?.id }));
}
export async function newsReadCounts(postIds) {
  if (!postIds.length) return {};
  const c = await client();
  const { data, error } = await c.rpc("news_read_counts", { post_ids: postIds });
  if (error) throw error;
  return Object.fromEntries((data || []).map((r) => [r.post_id, r.homes]));
}
export async function addNewsRead(r) {
  const c = await client();
  const { data, error } = await c.from("news_reads").insert({ ...r, user_id: user.id }).select("id").single();
  if (error) throw error;
  return data.id;
}
export async function likeNewsRead(id, on) {
  const c = await client();
  const { error } = on ? await c.from("news_read_likes").insert({ read_id: id, user_id: user.id }) : await c.from("news_read_likes").delete().eq("read_id", id).eq("user_id", user.id);
  if (error && error.code !== "23505") throw error;
}
export async function teamGatePost(k, day) { // v700: 그 팀방 그날의 대문글 하나 (없으면 null)
  const c = await client();
  const { data, error } = await c.from("posts").select("id").eq("topic->>corner", k).eq("topic->>team", "gate").eq("topic->>day", day).limit(1);
  if (error) throw error;
  return data?.[0] ? getPost(data[0].id) : null;
}
export async function getPost(id) {
  const c = await client();
  const [{ data: post, error }, { data: comments }, { data: mine }] = await Promise.all([
    withLikes((lc) => c.from("posts").select(`id, board, title, body, photos, pinned, popup, views, topic, created_at, publish_at, updated_at, user_id, profiles(nick, face), ${lc}`).eq("id", id).maybeSingle()),
    c.from("comments").select("id, parent_id, body, photo, created_at, edited_at, user_id, profiles(nick, face)").eq("post_id", id).order("created_at"),
    c.from("likes").select("post_id").eq("post_id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  if (error) throw error;
  if (!post) return null;
  return { ...post, nick: post.profiles?.nick || "(알 수 없음)", face: post.profiles?.face || null, nLikes: nLike(post), liked: !!mine,
    comments: (comments || []).map((x) => ({ ...x, nick: x.profiles?.nick || "(알 수 없음)", face: x.profiles?.face || null })) };
}
export async function savePost({ id, board, title, body, photos, topic = null, publish }) {
  const c = await client();
  const pa = publish === undefined ? {} : { publish_at: publish }; // v360: 코너 글 예약 올리기 (null = 지금 올리기)
  if (id) {
    const { error } = await c.from("posts").update({ board, title, body, photos, topic, ...pa }).eq("id", id); bmD = null; // v406
    if (error) throw error;
    return id;
  }
  const { data, error } = await c.from("posts").insert({ board, title, body, photos, topic, ...pa }).select("id").single(); bmD = null; // v406
  if (error) throw error;
  return data.id;
}
export async function deletePost(post) {
  const c = await client();
  const { error } = await c.from("posts").delete().eq("id", post.id); bmD = null; // v406
  if (error) throw error;
  const files = [...(post.photos || []), ...(post.topic?.photo ? [post.topic.photo] : [])];
  if (files.length) { try { await c.storage.from(BUCKET).remove(withThumbs(files)); } catch { /* 무시 */ } }
  const docs = (post.topic?.files || []).map((f) => f.path).filter(Boolean);
  if (docs.length) { try { await c.storage.from(FILES).remove(docs); } catch { /* 무시 */ } }
}
export async function setPinned(id, pinned) {
  const c = await client();
  const { error } = await c.from("posts").update({ pinned }).eq("id", id); bmD = null; // v406
  if (error) throw error;
}
// 앱을 켤 때 띄울 소식 (관리자가 '팝업으로 알리기'를 켠 글 중 가장 최근 것)
export async function setPopup(id, popup) {
  const c = await client();
  const { error } = await c.from("posts").update(popup ? { popup, pinned: true } : { popup }).eq("id", id); bmD = null; // v406
  if (error) throw error;
}
export async function latestPopup() {
  if (hbP) await hbP.catch(() => {});
  const hp = hbFresh("popup"); // v377: 홈 묶음에 같이 와요 (1분 안에 받은 것)
  if (hp !== undefined) return hp || null;
  const bm = await bmTry(); if (bm && "popup" in bm) return bm.popup || null; // v406
  const c = await client();
  const { data, error } = await c.from("posts").select("id, title, body, created_at").eq("popup", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data || null;
}
// 전체 백업 (관리자만 받아요)
export async function adminBackup() {
  const c = await client();
  const { data, error } = await c.rpc("admin_backup");
  if (error) throw error;
  return data || null;
}
// 서버 사용량 (관리자만 숫자를 받아요)
export async function adminUsage() {
  const c = await client();
  const { data, error } = await c.rpc("admin_usage");
  if (error) throw error;
  return data || null;
}
export async function toggleLike(id, on) {
  const c = await client();
  const { error } = on ? await c.from("likes").insert({ post_id: id }) : await c.from("likes").delete().eq("post_id", id).eq("user_id", user.id);
  if (error && error.code !== "23505") throw error;
}
export async function addComment(postId, body, parentId = null, photo = null) {
  const c = await client();
  const { error } = await c.from("comments").insert({ post_id: postId, body, parent_id: parentId, ...(photo ? { photo } : {}) }); // v568: 사진 한 장
  if (error) throw error;
}
export async function deleteComment(id, photo = null) {
  const c = await client();
  const { error } = await c.from("comments").delete().eq("id", id);
  if (error) throw error;
  if (photo) { try { await c.storage.from(BUCKET).remove(withThumbs([photo])); } catch { /* 무시 */ } } // v568
}

// ---------- 조회수 · 인기글 · 엄마 페이지 ----------
// 조회수 올리기 (같은 사람은 하루 1번, 내 글은 안 셈) → 새 조회수
export async function bumpView(id) {
  const c = await client();
  const { data, error } = await c.rpc("bump_view", { pid: id });
  if (error) throw error;
  return typeof data === "number" ? data : null;
}
// 홈: 방금 올라온 한줄평 + 요즘 별 다섯 개 인기책 (공개 책장만)
// v285: 요즘 별 다섯 개 인기책 — 한글책(ko=true) / 영어책(ko=false) 따로, 표지 있는 책만
// ---------- v350: 홈 한 번에 (home_bundle) + 지난번 홈을 먼저 보여 주기 ----------
// 한줄평 · 엄마책장 · 별 다섯 개 · 이웃 소식 · 바나나그램을 요청 하나로 받아요.
// 기기에 지난번 홈을 기억해 두었다가 앱을 열면 그걸 바로 쓰고, 새 것이 오면 "kbc:home" 알림을 보내 다시 그려요.
let hbD = null, hbAt = 0, hbP = null, hbStale = false, hbUid = null;
const hbKey = () => "kbc:hb:" + (user?.id || "");
function hbLocal() {
  if (hbUid !== user?.id) { hbD = null; hbAt = 0; hbStale = false; hbUid = user?.id; } // 다른 계정이면 새로
  if (hbD) return hbD;
  try { const v = JSON.parse(ls.getItem(hbKey()) || "null"); if (v?.d) { hbD = v.d; hbAt = 0; hbStale = true; } } catch { /* 없어요 */ }
  return hbD;
}
const hbFresh = (k) => (hbD && hbUid === user?.id && !hbStale && Date.now() - hbAt < 60000 && k in hbD ? hbD[k] : undefined);
export function homeBundle(maxAge = 60000) {
  if (!user) return Promise.resolve(null);
  hbLocal();
  if (hbD && !hbStale && Date.now() - hbAt < maxAge) return Promise.resolve(hbD);
  if (hbP) return hbP;
  hbP = client().then((c) => c.rpc("home_bundle")).then(({ data, error }) => {
    if (error) throw error;
    const again = hbStale || !!hbD; hbD = data; hbAt = Date.now(); hbStale = false;
    try { ls.setItem(hbKey(), JSON.stringify({ d: data, at: hbAt })); } catch { /* 공간이 모자라면 기억만 못 해요 */ }
    if (again) window.dispatchEvent(new Event("kbc:home")); // 먼저 보여 준 것을 새 것으로
    return data;
  }).finally(() => { hbP = null; });
  return hbP;
}
// 홈 칸들이 부르는 곳: 지난번 것이 있으면 바로 주고(새 것은 뒤에서 받아 와요), 없으면 기다려요
async function hbPart(k) {
  const loc = hbLocal();
  if (loc && (hbStale || Date.now() - hbAt >= 60000)) { homeBundle().catch(() => {}); return loc[k]; }
  return (await homeBundle())?.[k];
}
export async function homeTop5(ko, days = 60, top = 12) {
  if (!user) return [];
  if (days === 60 && top === 16) { try { return (await hbPart(ko ? "top_ko" : "top_en")) || []; } catch { /* 따로 받아요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("home_top5", { p_days: days, p_ko: ko, p_top: top });
  if (error) throw error;
  return data || [];
}
// v483: 홈 「친구들이 보는 영상」 — 공개한 집의 영어영상, 최근 한 달, 두 집 이상 본 영상 (누가 봤는지는 안 옴)
export async function videoHide() { // v503: 목록에서 뺄 영상 열쇠 (관리자가 넣음)
  const c = await client(); const { data, error } = await c.from("video_hide").select("k"); if (error) throw error; return (data || []).map((x) => x.k);
}
export async function libWorkbooks() { // v664: 학습서 목록 (v667부터 로그인한 회원 모두) · v678: 우리가 모은 목록(lib_wb_list, 시리즈·출판사)과 합치기
  const c = await client(); const [a, b] = await Promise.all([
    c.from("lib_workbook").select("k,title,cover,kind,grade,subject,houses,uses,last_day").order("houses", { ascending: false }).order("uses", { ascending: false }).limit(2000),
    c.from("lib_wb_list").select("isbn,subject,type,school,series,pub,vol,title,cover,so,vo").order("so").order("vo").limit(1000)]);
  if (a.error) throw a.error;
  const key = (t) => String(t || "").trim().replace(/[\s·,.:()\[\]-]+/g, "").toLowerCase(), by = new Map((a.data || []).map((r) => [r.k, r])), used = new Set();
  const list = (b.error ? [] : b.data || []).map((r) => { const m = by.get(key(r.title)); if (m) used.add(m.k); return { ...r, grade: r.school, houses: m?.houses || 0, uses: m?.uses || 0, last_day: m?.last_day || null }; });
  return [...(a.data || []).filter((r) => !used.has(r.k)), ...list];
}
let fansP = null;
export function libFans() { // v665: 덕후들 책장 [{f, title, author, cover, isbn, bands}] — 함께 읽은 책이 앞에 (누가·몇 명은 안 옴)
  return fansP ||= (async () => { const c = await client(); const { data, error } = await c.rpc("lib_fans"); if (error) { fansP = null; throw error; } return data || []; })().catch((e) => { fansP = null; throw e; });
}
export async function libVideos() { // 바나나 영상 목록 (지금은 관리자만)
  const c = await client(); const { data, error } = await c.rpc("lib_videos"); if (error) throw error; return data || [];
}
export async function libVideoLevels() { // 영어 영상 듣기 단계 { 영상 열쇠: 1~6 }
  if (!user) return {};
  const c = await client(); const { data, error } = await c.rpc("lib_video_levels"); if (error) throw error; return data || {};
}
export async function listenNames() { // 회원들이 영어영상에 적은 영상 이름 [{k, t, en, c, n, ks}] (찾기에서 먼저)
  if (!user) return [];
  const c = await client(); const { data, error } = await c.rpc("listen_names"); if (error) throw error; return data || [];
}
export async function libVideoLv(k, lv) { // 관리자: 듣기 단계 바꾸기 (lv 빈칸 = 단계 없음)
  const c = await client(); const { error } = await c.rpc("lib_video_lv", { p_k: k, p_lv: lv }); if (error) throw error;
}
export async function videoAliases() { // v602: 같은 영상 짝 [{k, main, title, en, cover}] (매일 새벽 늘어남)
  const c = await client(); const { data, error } = await c.from("video_alias").select("k,main,title,en,cover").not("main", "is", null).limit(1000); if (error) throw error; return data || [];
}
// v506: 영상 페이지 — 본 집 수·학년별, 영상 DB 소개. 소개가 없으면 서버에서 찾아 저장
export async function videoPage(title) {
  if (!user) return null;
  const c = await client();
  const { data, error } = await c.rpc("video_page", { p_title: title });
  if (error) throw error;
  return data || null;
}
export async function videoInfoFind(title) {
  if (!user) return null;
  try {
    const c = await client(); const { data } = await c.auth.getSession(); const tok = data?.session?.access_token;
    const r = await fetch(`/api/ytsearch?info=1&q=${encodeURIComponent(title)}`, { headers: tok ? { Authorization: `Bearer ${tok}` } : {} });
    const j = await r.json().catch(() => null); if (!r.ok || !j || j.error) return null;
    c.rpc("video_info_put", { p_title: title, p_about: j.about || "", p_src: j.mv ? "tmdbmv" : j.src || "", p_url: j.url || "", p_cover: j.cover || "", p_ott: j.ott || [] }).then(() => {}, () => {});
    return j;
  } catch { return null; }
}
export async function homeVideosBand(band = "", days = 30, top = 40) { // v502: 학년별 (pre 유아 · e12 · e34 · e56 · mid 중등)
  if (!user) return [];
  const c = await client();
  const { data, error } = await c.rpc("home_videos_band", { p_days: days, p_top: top, p_band: band || "" });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}
export async function homeVideos(days = 30, top = 10) {
  if (!user) return [];
  const c = await client();
  const { data, error } = await c.rpc("home_videos", { p_days: days, p_top: top });
  if (error) throw error;
  return data || [];
}
// v295: 홈 「엄마책장」 — 공개한 집의 엄마(어른)가 읽은 책, 순위 없이 최근 순서
export async function homeMoms(limit = 40) {
  if (!user) return [];
  if (limit === 60) { try { return (await hbPart("moms")) || []; } catch { /* 따로 받아요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("home_moms", { p_limit: limit });
  if (error) throw error;
  return data || [];
}
// v495: 엄마책장 더 보기 — 쪽마다 24권, 별점 평균(반 별), 전체 권수
export async function homeMomsPage(page = 1, size = 24, sort = "new") {
  if (!user) return { total: 0, items: [] };
  const c = await client();
  const { data, error } = await c.rpc("home_moms_page", { p_page: page, p_size: size, p_sort: sort });
  if (error) throw error;
  return data || { total: 0, items: [] };
}
export async function homeFeed(notes = 3, days = 60, top = 8) {
  if (!user) return null;
  if (notes === 10 && days === 60 && top === 1) { try { return await hbPart("feed"); } catch { /* 따로 받아요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("home_feed", { p_notes: notes, p_days: days, p_top: top });
  if (error) throw error;
  return data;
}
// v300: 이번 주(월요일부터)의 한줄평 — 하트 많은 순, 같으면 긴 글 순
export async function weekNotes(n = 3) {
  if (!user) return [];
  const c = await client();
  let { data, error } = await c.rpc("week_notes", { p_n: n, p_span: "month" }); // v408: 이번 달 (서버가 예전이면 이번 주)
  if (error) ({ data, error } = await c.rpc("week_notes", { p_n: n }));
  if (error) throw error;
  return data || [];
}
// 최근 2주 글 가운데 좋아요·댓글·조회수가 많은 글
export async function listPopular(n = 6) {
  const c = await client();
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const { data, error } = await withLikes((lc) => c.from("posts")
    .select(`id, board, title, body, photos, topic, views, created_at, user_id, profiles(nick, face), comments(count), ${lc}`)
    .gte("created_at", since).lte("created_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(500));
  if (error) throw error;
  // v557: 인기글은 게시판 글만 — 팀방·코너 글은 「팀방·코너」 탭(listPopularCorner)으로
  const byScore = (a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at);
  const all = (data || []).filter((p) => !p.topic?.corner && p.board !== "qna") // v558: 질문 글은 빼요 (새글 탭에서 보여요)
    .map((p) => ({ ...p, nick: p.profiles?.nick || "(알 수 없음)", face: p.profiles?.face || null, nComments: cnt(p.comments), nLikes: nLike(p) }))
    .map((p) => ({ ...p, score: hotOf(p.nLikes * 3 + p.nComments * 2 + (p.views || 0), p.created_at) }))
    .filter((p) => p.score > 0).sort(byScore);
  return all.slice(0, n);
}
// v557: 홈 게시판 「팀방·코너」 탭 — 최근 2주 팀방 진행글·대문글(공지 빼고) + 코너장이 쓴 코너 글(신문 코너도 허드슨님 글만 · 회원 글은 빼고)
export async function listPopularCorner(n = 5) {
  const c = await client();
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const { data, error } = await withLikes((lc) => c.from("posts")
    .select(`id, board, title, body, photos, topic, views, created_at, user_id, profiles(nick, face), comments(count), ${lc}`)
    .not("topic->>corner", "is", null).gte("created_at", since).lte("created_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(300));
  if (error) throw error;
  if (!heads.size) await loadCornerHeads().catch(() => {});
  const ok = (p) => { const k = p.topic?.corner; if (p.topic?.team) return p.topic.team !== "notice"; return cornerOf(p.user_id).includes(k); };
  return (data || []).filter(ok)
    .map((p) => ({ ...p, nick: p.profiles?.nick || "(알 수 없음)", face: p.profiles?.face || null, nComments: cnt(p.comments), nLikes: nLike(p) }))
    .map((p) => ({ ...p, score: p.nLikes * 3 + p.nComments * 2 + (p.views || 0) }))
    // v558: 오래된 글이 계속 위에 있지 않게 — 하루 지날 때마다 점수를 조금씩 낮춰 새 글과 섞어요 (이틀 지나면 절반쯤)
    .map((p) => ({ ...p, hot: p.score / (1 + Math.max(0, Date.now() - Date.parse(p.created_at)) / 86400000 / 2) }))
    .sort((a, b) => b.hot - a.hot || b.created_at.localeCompare(a.created_at)).slice(0, n);
}
// v298: 홈 게시판·블로그 「새글」 탭 — 최신순 n개 (블로그는 공개 글만, 바나나그램 빼고)
export async function listNewPosts(n = 5) {
  const bm = n <= 5 ? await bmTry() : null; // v406: 홈 새 글 5개는 묶음에서
  if (Array.isArray(bm?.new5)) return bm.new5.slice(0, n).map((p) => ({ ...p, nick: p.nick || "(알 수 없음)", face: p.face || null, nComments: p.n_comments || 0, nLikes: p.like_count || 0 }));
  const c = await client();
  const { data, error } = await withLikes((lc) => c.from("posts")
    .select(`id, board, title, created_at, user_id, profiles(nick, face), comments(count), ${lc}`)
    .is("topic->>corner", null).order("created_at", { ascending: false }).limit(n));
  if (error) throw error;
  return (data || []).map((p) => ({ ...p, nick: p.profiles?.nick || "(알 수 없음)", face: p.profiles?.face || null, nComments: cnt(p.comments), nLikes: nLike(p) }));
}
export async function listNewBlogs(n = 5) {
  const c = await client();
  const { data, error } = await c.from("blogs")
    .select("id, title, photos, topic, views, created_at, user_id, profiles(nick, face), blog_comments(count), blog_likes(count)")
    .eq("is_public", true).order("created_at", { ascending: false }).limit(n * 15);
  if (error) throw error;
  // v571: 한 사람이 한꺼번에 많이 올려도 새 글 칸을 다 덮지 않게 — 한 사람당 한 줄(가장 최근 글), 나머지는 「+N개」
  const all = (data || []).filter((b) => !b.topic?.short), more = new Map(), top = [];
  for (const b of all) { if (more.has(b.user_id)) more.set(b.user_id, more.get(b.user_id) + 1); else { more.set(b.user_id, 0); top.push(b); } }
  return top.slice(0, n).map((b) => ({ ...b, more: more.get(b.user_id) || 0 }))
    .map((b) => ({ ...b, nick: b.profiles?.nick || "(알 수 없음)", face: b.profiles?.face || null, nComments: cnt(b.blog_comments), nLikes: cnt(b.blog_likes) }));
}
// 홈 블로그 인기글: 모든 회원의 공개 블로그 글 (최근 2주, 바나나그램 빼고) — 게시판 인기글과 같은 점수
// v558: 인기 점수는 하루 지날 때마다 조금씩 낮춰 새 글과 섞어요 (이틀 지나면 절반)
const hotOf = (score, at) => score / (1 + Math.max(0, Date.now() - Date.parse(at)) / 86400000 / 2);
export async function listPopularBlogs(n = 5) {
  const c = await client();
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const { data, error } = await c.from("blogs")
    .select("id, title, photos, topic, views, created_at, user_id, profiles(nick, face), blog_comments(count), blog_likes(count)")
    .eq("is_public", true).gte("created_at", since).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data || []).filter((b) => !b.topic?.short)
    .map((b) => ({ ...b, nick: b.profiles?.nick || "(알 수 없음)", face: b.profiles?.face || null, nComments: cnt(b.blog_comments), nLikes: cnt(b.blog_likes) }))
    .map((b) => ({ ...b, score: hotOf(b.nLikes * 3 + b.nComments * 2 + (b.views || 0), b.created_at) }))
    .filter((b) => b.score > 0)
    .sort((a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at)).slice(0, n);
}
// 친구들 책장 구경: 책장을 공개한 엄마들 (요즘 기록한 순, 20명씩)
const PAGE = 20;
async function withProfiles(rows) {
  if (!rows.length) return [];
  const c = await client();
  const { data, error } = await c.from("profiles").select("user_id, nick, face").in("user_id", rows.map((r) => r.user_id));
  if (error) throw error;
  const pm = new Map((data || []).map((p) => [p.user_id, p]));
  return rows.filter((r) => pm.has(r.user_id)).map((r) => ({ user_id: r.user_id, nick: pm.get(r.user_id).nick, face: pm.get(r.user_id).face || null,
    kids: Array.isArray(r.kids) ? r.kids : [], updated_at: r.updated_at }));
}
export async function listMoms(offset = 0, lim = PAGE) { // v409: 홈 '요즘 책 읽는 집'은 더 많이
  const c = await client();
  const { data, error } = await c.rpc("public_homes", { p_offset: offset, p_limit: lim }); // v349: 색인에서
  if (error) throw error;
  return { list: await withProfiles(data || []), more: (data || []).length === lim };
}
// 별명으로 찾기 (책장을 공개한 집만)
export async function searchMoms(q) {
  const s = String(q || "").replace(/[%_,()\\]/g, "").trim();
  if (!s) return [];
  const c = await client();
  const { data: ps, error } = await c.from("profiles").select("user_id").ilike("nick", `%${s}%`).neq("user_id", user.id).limit(40);
  if (error) throw error;
  if (!ps?.length) return [];
  const { data, error: e2 } = await c.rpc("public_homes_in", { p_uids: ps.map((p) => p.user_id) }); // v349: 색인에서
  if (e2) throw e2;
  return (await withProfiles(data || [])).slice(0, 20);
}
export async function profileOf(uid) {
  const c = await client();
  const { data } = await c.from("profiles").select("nick, face, blog_cats").eq("user_id", uid).maybeSingle();
  return data || null;
}
// 내 블로그 카테고리 목록 저장: [{ id, name }] (순서 = 보이는 순서)
export async function setBlogCats(list) {
  const c = await client();
  const { error } = await c.from("profiles").update({ blog_cats: list }).eq("user_id", user.id);
  if (error) throw error;
  if (profile) profile.blog_cats = list;
}
// v747: 서버에 있는 지금 카테고리 목록 받아 오기 (다른 기기에서 바꾼 것까지)
export async function pullBlogCats() {
  const c = await client();
  const { data, error } = await c.from("profiles").select("blog_cats").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (profile && data) profile.blog_cats = data.blog_cats;
}
// 이웃: 내가 추가한 엄마들 (상대 허락 없이, 나만 보는 목록)
export async function myFollows() {
  const c = await client();
  const { data, error } = await c.from("follows").select("target, created_at, notify").eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) throw error;
  if (!data?.length) return [];
  const { data: ps, error: e2 } = await c.from("profiles").select("user_id, nick, face").in("user_id", data.map((f) => f.target));
  if (e2) throw e2;
  const pm = new Map((ps || []).map((p) => [p.user_id, p]));
  return data.filter((f) => pm.has(f.target)).map((f) => ({ user_id: f.target, nick: pm.get(f.target).nick, face: pm.get(f.target).face || null, notify: !!f.notify }));
}
// v488: 블로그 새 글 알림 켜기/끄기 (켜면 이웃으로도 추가)
export async function setNotify(target, on) {
  const c = await client();
  if (on) { const { error } = await c.from("follows").insert({ target }); if (error && error.code !== "23505") throw error; }
  const { error } = await c.from("follows").update({ notify: on, notify_at: on ? new Date().toISOString() : null }).eq("user_id", user.id).eq("target", target);
  if (error) throw error;
}
export async function setFollow(target, on) {
  const c = await client();
  const { error } = on ? await c.from("follows").insert({ target }) : await c.from("follows").delete().eq("user_id", user.id).eq("target", target);
  if (error && error.code !== "23505") throw error;
}
// 한 엄마가 쓴 글 (글감 포함)
export async function postsBy(uid) {
  const c = await client();
  const { data, error } = await c.from("posts").select("id, board, title, topic, views, pinned, created_at, publish_at, user_id")
    .eq("user_id", uid).order("created_at", { ascending: false }).limit(300);
  if (error) throw error;
  return data || [];
}

// ---------- 엄마 블로그 ----------
const BLOG_COLS = "id, title, body, photos, topic, tags, cat, is_public, nb, views, created_at, updated_at, user_id, like_count, cmt_count"; // v279: 목록에 하트·댓글 수
// 한 엄마의 블로그 글 (남의 블로그는 공개 글만 — 서버가 걸러 줌)
// v363: 목록은 본문 앞 300자만 (body_pv) — 글을 열 때 getBlog가 본문 전체를 받아요. full: 내보내기·가져오기처럼 본문 전체가 필요할 때
export async function blogList(uid, full = false) {
  const c = await client();
  const q = (cols) => c.from("blogs").select(cols).eq("user_id", uid).order("created_at", { ascending: false }).limit(300);
  let { data, error } = await q(full ? BLOG_COLS : BLOG_COLS.replace("body,", "body:body_pv,"));
  if (error && !full) ({ data, error } = await q(BLOG_COLS)); // 서버에 body_pv가 없으면 예전처럼
  if (error) throw error;
  return data || [];
}
export async function getBlog(id) {
  const c = await client();
  // v351: 글 · 하트 수 · 내가 눌렀나를 한꺼번에 (전엔 글을 받은 뒤에 하트를 물어 두 번 기다렸어요)
  const lcP = c.from("blogs").select("like_count").eq("id", id).maybeSingle().then((r) => (r.error ? c.from("blog_likes").select("blog_id", { count: "exact", head: true }).eq("blog_id", id).then((o) => o.count || 0) : r.data?.like_count || 0)).catch(() => 0);
  const mineP = c.from("blog_likes").select("blog_id").eq("blog_id", id).eq("user_id", user.id).maybeSingle().then((r) => r.data).catch(() => null);
  const { data, error } = await c.from("blogs").select(BLOG_COLS + ", profiles(nick, face)").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [lc, mine] = await Promise.all([lcP, mineP]);
  return { ...data, nick: data.profiles?.nick || "(알 수 없음)", face: data.profiles?.face || null, nLikes: lc || 0, liked: !!mine };
}
// v310: 스크랩 (블로그 글 · 게시판 글) — 내 스크랩은 나만, 글쓴이는 누가 했는지 이름만
export async function setScrap(kind, id, on) {
  const c = await client();
  const { error } = on ? await c.from("scraps").insert({ kind, target: id, user_id: user.id }) : await c.from("scraps").delete().eq("kind", kind).eq("target", id).eq("user_id", user.id);
  if (error && error.code !== "23505") throw error;
}
// v488: 스크랩 폴더 (나만 보는 목록) · 글마다 담은 폴더
export async function scrapFolders() {
  const c = await client();
  const { data, error } = await c.from("scrap_folders").select("list").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return Array.isArray(data?.list) ? data.list : [];
}
export async function setScrapFolders(list) {
  const c = await client();
  const { error } = await c.from("scrap_folders").upsert({ user_id: user.id, list, updated_at: new Date().toISOString() });
  if (error) throw error;
}
export async function setScrapIn(kind, id, folders) {
  const c = await client();
  const { error } = await c.from("scraps").update({ folders }).eq("user_id", user.id).eq("kind", kind).eq("target", id);
  if (error) throw error;
}
export async function setScrapTags(kind, id, tags) { // v606: 스크랩 태그 (나만)
  const c = await client();
  const { error } = await c.from("scraps").update({ tags }).eq("user_id", user.id).eq("kind", kind).eq("target", id);
  if (error) throw error;
}
export async function myScrapCounts() { // v488: 내 블로그 글별 스크랩 수 (나만)
  const c = await client();
  const { data, error } = await c.rpc("my_scrap_counts");
  if (error) throw error;
  return new Map((data || []).map((r) => [r.id, r.n]));
}
export async function myScraps() {
  const c = await client();
  const { data, error } = await c.rpc("my_scraps_v2");
  if (error) throw error;
  return data || [];
}
export async function scrapWho(kind, id) {
  const c = await client();
  const { data, error } = await c.rpc("scrap_who", { p_kind: kind, p_id: id });
  if (error) throw error;
  return data || [];
}
export async function likeBlog(id, on) {
  const c = await client();
  const { error } = on ? await c.from("blog_likes").insert({ blog_id: id, user_id: user.id }) : await c.from("blog_likes").delete().eq("blog_id", id).eq("user_id", user.id);
  if (error && error.code !== "23505") throw error;
}
export async function saveBlog({ id, title, body, photos, topic = null, tags = [], cat = null, is_public = true, nb = false }) {
  const c = await client();
  // v316: PDF 등에서 섞여 들어온 보이지 않는 특수 문자(널 문자 등)는 데이터베이스가 받지 않으므로 지움
  const clean = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
  title = clean(title); body = clean(body);
  const row = { title, body, photos, topic, tags, cat, is_public, nb };
  if (id) {
    const { error } = await c.from("blogs").update(row).eq("id", id);
    if (error) throw error;
    return id;
  }
  const { data, error } = await c.from("blogs").insert(row).select("id").single();
  if (error) throw error;
  return data.id;
}
// v325: 내 바나나 — 서버가 기록에서 직접 세요 (합계 + 최근 받은 내역)
// v431: 신문 PDF — 한 호에 한 번만 바나나 2개 ({ ok, paid, total } · 모자라면 ok:false)
export async function newsPdfOpen(path, label) {
  const c = await client();
  const { data, error } = await c.rpc("news_pdf_open", { p_path: path, p_label: label || "" });
  if (error) throw error;
  return data;
}
// v431: 연산 학습지 — 지금 바나나 수(캐시 없이) · 인쇄할 때 -1 (뽑은 묶음마다 한 번)
export async function myBananaTotal() {
  const c = await client();
  const { data, error } = await c.rpc("my_banana_total");
  if (error) throw error;
  return Number(data) || 0;
}
export async function wsCharge(tok, label) {
  const c = await client();
  const { data, error } = await c.rpc("ws_charge", { p_tok: tok, p_label: label || "" });
  if (error) throw error;
  return data;
}
// v550: 한자 그림 카드(처음 열 때) · 한자 학습지(인쇄) — 계정마다 하루 1개
export async function hjCharge(kind) {
  const c = await client();
  const { data, error } = await c.rpc("hj_charge", { p_kind: kind });
  if (error) throw error;
  return data;
}
// v539: 한자 「매일 이어서 뽑기」 진도 — 아이별 (표가 없거나 못 받으면 null → 앱은 이 기기 기억만 씀)
export async function hjProgGet() {
  try { const c = await client(); if (!user) return null; const { data, error } = await c.from("hj_progress").select("kid_id, k, v").eq("user_id", user.id); return error ? null : data; } catch { return null; }
}
export async function hjProgPut(kid, k, v) {
  try { const c = await client(); if (!user) return; await c.from("hj_progress").upsert({ user_id: user.id, kid_id: kid, k, v, updated_at: new Date().toISOString() }, { onConflict: "user_id,kid_id,k" }); } catch {}
}
// v431: 끝까지 마친 팀방 (끝난 지 14일 안) — 축하 창
export async function myTeamDone() {
  const c = await client();
  const { data, error } = await c.rpc("my_team_done");
  if (error) throw error;
  return data || [];
}
export async function myBananas(limit = 30) {
  const c = await client();
  const { data, error } = await c.rpc("my_bananas", { p_limit: limit });
  if (error) throw error;
  return data;
}
// 이웃 소식: 공개한 짧은 글 (사진 · 300자)
export async function shortFeed(before = null, limit = 12) {
  if (!before && limit === 20 && user) { try { return (await hbPart("sn")) || []; } catch { /* 따로 받아요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("short_feed", { p_limit: limit, p_before: before });
  if (error) throw error;
  return data || [];
}
// v302: 홈 이웃 소식 — 내가 이웃으로 추가한 사람들의 최근 블로그 새 글 · 포트폴리오 업데이트 (나만 봄)
export async function neighborNews(days = 7) {
  if (days === 7 && user) { try { return (await hbPart("nn")) || []; } catch { /* 따로 받아요 */ } }
  const c = await client();
  const { data, error } = await c.rpc("neighbor_news", { p_days: days });
  if (error) throw error;
  return data || [];
}
export async function setBlogCatMany(ids, cat) { // v561: 블로그 글 여러 개 카테고리 한꺼번에 옮기기 (고친 날짜는 그대로)
  if (!ids.length) return;
  const c = await client();
  const { error } = await c.from("blogs").update({ cat: cat || null }).in("id", ids).eq("user_id", user.id);
  if (error) throw error;
}
export async function setBlogSee(id, cols) { // { is_public, nb }
  const c = await client();
  const { error } = await c.from("blogs").update(cols).eq("id", id);
  if (error) throw error;
}
export async function deleteBlog(b) {
  const c = await client();
  const { error } = await c.from("blogs").delete().eq("id", b.id);
  if (error) throw error;
  const files = [...(b.photos || []), ...(b.topic?.photo ? [b.topic.photo] : [])];
  if (files.length) { try { await c.storage.from(BUCKET).remove(withThumbs(files)); } catch { /* 무시 */ } }
  const docs = (b.topic?.files || []).map((f) => f.path).filter(Boolean);
  if (docs.length) await deleteFiles(docs);
}
export async function bumpBlogView(id) {
  const c = await client();
  const { data, error } = await c.rpc("bump_blog_view", { bid: id });
  if (error) throw error;
  return typeof data === "number" ? data : null;
}

// ---------- 블로그 댓글 · 알림 ----------
export async function blogComments(blogId) {
  const c = await client();
  // v299: 비밀 댓글은 서버에서 내용을 가려서 보내요 (주인·쓴 사람·관리자만 내용이 와요)
  const { data, error } = await c.rpc("blog_comments_list", { p_blog: blogId });
  if (error) throw error;
  // v504: 서버가 얼굴(face)을 글자로 보내 줘서 그림이 안 나왔어요 → 다시 모양으로 바꿔요
  const fc = (f) => { if (!f) return null; if (typeof f === "object") return f; try { return JSON.parse(f); } catch { return null; } };
  return (data || []).map((x) => ({ ...x, nick: x.nick || "(알 수 없음)", face: fc(x.face) }));
}
export async function addBlogComment(blogId, body, parentId = null, secret = false) {
  const c = await client();
  const { error } = await c.from("blog_comments").insert({ blog_id: blogId, body, parent_id: parentId, ...(secret ? { is_secret: true } : {}) });
  if (error) throw error;
}
export async function deleteBlogComment(id) {
  const c = await client();
  const { error } = await c.from("blog_comments").delete().eq("id", id);
  if (error) throw error;
}
// ---------- 방명록 (블로그마다 · 비밀글은 주인과 쓴 사람만) ----------
// 블로그 글 수 (나만 보기 글도 숫자만 셈)
export async function blogCount(uid) {
  if (!user) throw new Error("login");
  const c = await client();
  const { data, error } = await c.rpc("blog_count", { p_user: uid });
  if (error) throw error;
  return data;
}
export async function guestbook(owner) {
  const c = await client();
  const { data, error } = await c.from("guestbook").select("id, owner, parent_id, body, secret, photo, created_at, edited_at, user_id, profiles!guestbook_user_id_fkey(nick, face)").eq("owner", owner).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data || []).map((x) => ({ ...x, nick: x.profiles?.nick || "(알 수 없음)", face: x.profiles?.face || null }));
}
export async function addGuest(owner, body, secret = false, parentId = null, photo = null) { // v566: 사진 한 장 (photo = 올린 사진 경로)
  const c = await client();
  const { error } = await c.from("guestbook").insert({ owner, body, secret, parent_id: parentId, ...(photo ? { photo } : {}) });
  if (error) throw error;
}
// v296: 방명록 하트 — { 글 id: { n, mine } }
export async function guestLikes(owner) {
  if (!user) return {};
  const c = await client();
  const { data, error } = await c.rpc("guest_likes", { p_owner: owner });
  if (error) throw error;
  return Object.fromEntries((data || []).map((x) => [x.gb_id, { n: x.n, mine: !!x.mine }]));
}
export async function toggleGuestLike(id) {
  const c = await client();
  const { data, error } = await c.rpc("toggle_guest_like", { p_id: id });
  if (error) throw error;
  return data ? { n: data.n || 0, mine: !!data.mine } : null;
}
export async function deleteGuest(id, photo = null) {
  const c = await client();
  const { error } = await c.from("guestbook").delete().eq("id", id);
  if (error) throw error;
  if (photo) { try { await c.storage.from(BUCKET).remove(withThumbs([photo])); } catch { /* 무시 */ } } // v566
}
// ---------- 책 응원 (다른 집 아이 책 기록에 👏 + 짧은 한 줄) ----------
export async function cheers(owner, recId) {
  const c = await client();
  const { data, error } = await c.from("book_cheers").select("id, body, created_at, user_id, profiles!book_cheers_user_id_fkey(nick, face)").eq("owner", owner).eq("rec_id", recId).order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map((x) => ({ ...x, nick: x.profiles?.nick || "(알 수 없음)" }));
}
export async function addCheer(owner, kid, recId, title, body) {
  const c = await client();
  const { error } = await c.from("book_cheers").upsert({ owner, kid, rec_id: recId, title: (title || "").slice(0, 200), body: (body || "").slice(0, 100), user_id: user.id }, { onConflict: "owner,rec_id,user_id" });
  if (error) throw error;
}
export async function deleteCheer(id) {
  const c = await client();
  const { error } = await c.from("book_cheers").delete().eq("id", id);
  if (error) throw error;
}
// 내 글에 달린 새 댓글 · 내 댓글에 달린 답글
// 알림을 마지막으로 본 때 (휴대폰에서 보면 컴퓨터에서도 N이 꺼지게 계정에 저장)
export async function alertSeen() {
  const c = await client();
  const { data } = await c.from("profiles").select("alert_seen").eq("user_id", user.id).maybeSingle();
  return data?.alert_seen ? Date.parse(data.alert_seen) : 0;
}
export async function markAlertSeen(t = Date.now()) {
  try { const c = await client(); await c.from("profiles").update({ alert_seen: new Date(t).toISOString() }).eq("user_id", user.id); } catch { /* 다음에 */ }
}
// 알림 하나씩 읽음 (v241): 눌러 본 알림 표시 — 기기끼리 같이 쓰게 계정에 저장
export async function alertRead() {
  const c = await client();
  const { data } = await c.from("profiles").select("alert_read").eq("user_id", user.id).maybeSingle();
  return Array.isArray(data?.alert_read) ? data.alert_read : [];
}
export async function markAlertRead(keys) {
  try { const c = await client(); await c.from("profiles").update({ alert_read: keys }).eq("user_id", user.id); } catch { /* 다음에 */ }
}
// v299: 내가 쓴 글 모아 보기 — 게시판 글·블로그 글·댓글 (최근 것부터 n개)
export async function myWritings(n = 60) {
  const c = await client(), me = user?.id; if (!me) return [];
  const [p, b, pc, bc] = await Promise.all([
    c.from("posts").select("id, title, body, created_at").eq("user_id", me).order("created_at", { ascending: false }).limit(n),
    c.from("blogs").select("id, title, created_at").eq("user_id", me).order("created_at", { ascending: false }).limit(n),
    c.from("comments").select("post_id, body, created_at, posts(title)").eq("user_id", me).order("created_at", { ascending: false }).limit(n),
    c.from("blog_comments").select("blog_id, body, created_at, blogs(title)").eq("user_id", me).order("created_at", { ascending: false }).limit(n),
  ]);
  for (const r of [p, b, pc, bc]) if (r.error) throw r.error;
  const cut = (t) => String(t || "").replace(/\s+/g, " ").trim();
  return [
    ...(p.data || []).map((x) => ({ kind: "post", ref: x.id, title: x.title, body: "", created_at: x.created_at })),
    ...(b.data || []).map((x) => ({ kind: "blog", ref: x.id, title: x.title, body: "", created_at: x.created_at })),
    ...(pc.data || []).map((x) => ({ kind: "cmt", ref: x.post_id, title: x.posts?.title, body: cut(x.body), created_at: x.created_at })),
    ...(bc.data || []).map((x) => ({ kind: "bcmt", ref: x.blog_id, title: x.blogs?.title, body: cut(x.body), created_at: x.created_at })),
  ].sort((a, z) => z.created_at.localeCompare(a.created_at)).slice(0, n);
}
export async function myAlerts(since) {
  const c = await client();
  const { data, error } = await c.rpc("my_alerts_v2", { since: new Date(since).toISOString() }); // v299: 하트·새 회원 포함
  if (error) throw error;
  return data || [];
}

// ---------- 친구 찾기: 같은 학년 · 같은 책 ----------
export async function momsByGrade(gi, sy, offset = 0) {
  const c = await client();
  const { data, error } = await c.rpc("moms_by_grade", { gi, sy, off: offset });
  if (error) throw error;
  return { list: await withProfiles(data || []), more: (data || []).length === PAGE };
}
// 우리 아이 책장과 겹치는 책이 많은 집 순서
export async function momsSameBooks(isbns) {
  if (!isbns.length) return [];
  const c = await client();
  const { data, error } = await c.rpc("moms_same_books", { isbns });
  if (error) throw error;
  const n = new Map((data || []).map((r) => [r.user_id, Number(r.n)]));
  return (await withProfiles(data || [])).map((m) => ({ ...m, n: n.get(m.user_id) || 0 }));
}

// ---------- 이번 달 독서왕 (학년대별 이번 달 스탬프 순위 · 공개 책장만) ----------
export async function readingKings(sy, t0, t1) {
  const c = await client();
  const { data, error } = await c.rpc("reading_kings", { sy, t0, t1 });
  if (error) throw error;
  return data || [];
}

// 관리자: 회원 최근 활동 (최근 N일) · 한 회원의 최근 활동 10개
// v286: 회원별 아이 학년 (어른 제외, 학년은 해마다 저절로 올라감)
export async function adminKidGrades() {
  const c = await client();
  const { data, error } = await c.rpc("admin_kid_grades");
  if (error) throw error;
  return data || [];
}
export async function adminActivity(days = 7) {
  const c = await client();
  const { data, error } = await c.rpc("admin_activity", { p_days: days });
  if (error) throw error;
  return data || [];
}
export async function adminTimeline(uid, days = 7) {
  const c = await client();
  const { data, error } = await c.rpc("admin_timeline", { uid, p_days: days });
  if (error) throw error;
  return data || [];
}

// ---------- 신고 · 관리자 ----------
export async function report(kind, target) {
  const c = await client();
  const { error } = await c.from("reports").insert({ kind, target });
  if (error && error.code !== "23505") throw error; // 이미 신고한 글이면 그냥 넘어가요
}
async function rpc(name, args = {}) {
  const c = await client();
  const { data, error } = await c.rpc(name, args);
  if (error) throw error;
  return data;
}
export const adminMembers = () => rpc("admin_members").then((d) => d || []);
export const adminWritings = (uid) => rpc("admin_writings", { uid }).then((d) => d || []);
export const adminReports = () => rpc("admin_reports").then((d) => d || []);
export const adminDelete = (k, tid) => rpc("admin_delete", { k, tid });
export const adminDismiss = (k, tid) => rpc("admin_dismiss", { k, tid });
export const adminDeleteAll = (uid) => rpc("admin_delete_all", { uid });
export const adminSetBan = (uid, on_) => rpc("admin_set_ban", { uid, on_ });
export const adminDeleteUser = (uid, confirm) => rpc("admin_delete_user", { uid, confirm }); // 회원 내보내기 (v238)
// "AR이 다른가요? 알려 주기" (v238)
export const sendArRequest = (isbn, title, cur, ar, src) => rpc("send_ar_request", { p_isbn: isbn, p_title: title || "", p_cur: cur, p_ar: ar, p_src: src || "" });
export const sendVideoReq = (k, lv, why) => rpc("send_lib_video_req", { p_k: k, p_lv: lv, p_why: why || "" }); // 영상 단계가 다르다고 알리기
export const adminVideoReqs = async () => (await rpc("admin_lib_video_reqs")) || [];
export const adminVideoLvVotes = async () => (await rpc("admin_video_lv_votes")) || []; // v725
export const videoLvSigned = async () => (await rpc("video_lv_signed")) || []; // v747
export const videoLvHold = (k, on, why) => rpc("video_lv_hold_set", { p_k: k, p_on: !!on, p_why: why || "" }); // 보류
export const adminVideoLvSet = (k, lv) => rpc("admin_video_lv_set", { p_k: k, p_lv: lv });
export const adminVideoResolve = (id, apply) => rpc("admin_lib_video_resolve", { p_id: id, p_apply: !!apply });
export const adminArRequests = () => rpc("admin_ar_requests");
export const adminIsbnTodo = () => rpc("admin_isbn_todo"); // v317: ISBN을 아직 안 찾아본 책 수
export const adminArResolve = (id, apply) => rpc("admin_ar_resolve", { p_id: id, p_apply: !!apply });
// 연산 프린트 사용 기록 (v278): 만든 · 인쇄 · QR 정답 횟수만, 문제 내용은 안 남겨요
// v414: 별 다섯 개 인기책 순위 — 학년 띠별 (all/lo/mid/hi/ms)
export async function homeTopBand(ko, days = 60, band = "all") {
  const c = await client();
  const { data, error } = await c.rpc("home_top_band", { p_days: days, p_ko: ko, p_top: 50, p_band: band });
  if (error) throw error;
  return data || [];
}
// v528: 한글책 인기책을 책 수준 띠로 (yu·lo·mid·hi·ms·none)
export async function homeTopKo(days = 60, band = "lo") {
  const c = await client();
  const { data, error } = await c.rpc("home_top_ko", { p_days: days, p_top: 50, p_band: band });
  if (error) throw error;
  return data || [];
}
// v525: 영어책 인기책을 AR 띠로 (a1~a6 · none)
export async function homeTopAr(days = 60, band = "all") {
  const c = await client();
  const { data, error } = await c.rpc("home_top_ar", { p_days: days, p_top: 50, p_band: band });
  if (error) throw error;
  return data || [];
}
// v414: 리포트 — 회원들이 채운 AR을 ISBN 여러 개로 한 번에 (최대 300개씩)
export async function bookArMany(isbns) {
  const c = await client(), out = new Map(), list = [...new Set(isbns.filter((x) => /^\d{10,13}$/.test(x || "")))];
  for (let i = 0; i < list.length; i += 300) {
    const { data, error } = await c.from("book_ar").select("isbn, ar").in("isbn", list.slice(i, i + 300));
    if (error) throw error;
    for (const d of data || []) out.set(d.isbn, Number(d.ar));
  }
  return out;
}
// v415: 리포트 — 렉사일만 있는 책 (AR이 없을 때 대략 AR로 바꿔 세요)
export async function bookLexMany(isbns) {
  const c = await client(), out = new Map(), list = [...new Set(isbns.filter((x) => /^\d{10,13}$/.test(x || "")))];
  for (let i = 0; i < list.length; i += 300) {
    const { data, error } = await c.rpc("book_lex_many", { p_isbns: list.slice(i, i + 300) });
    if (error) throw error;
    for (const d of data || []) if (d.lex != null) out.set(d.isbn, Number(d.lex));
  }
  return out;
}
export const memberCount = () => rpc("member_count"); // v411
export const wsLogAdd = (kind, step, n = 1) => rpc("ws_log_add", { p_kind: kind, p_step: step || "", p_n: n }).catch(() => {});
export const adminWsStats = (days = 7) => rpc("admin_ws_stats", { p_days: days });
export const adminFlow = (day = null) => rpc("admin_flow", { p_day: day }); // v489: 회원 흐름 (관리자)
export const adminToday = () => rpc("admin_today"); // v644: 관리 첫 화면 — 오늘과 어제 (관리자)
export const adminEssayViews = (days = 7, uid = null) => rpc("admin_essay_views", { p_days: days, p_uid: uid }); // v675: 바나나문집 본 사람 (관리자)
export const adminVisits = (uid, days = 7) => rpc("admin_visits", { p_uid: uid, p_days: days }); // v644: 한 회원이 언제 와서 무엇을 봤나 (관리자)
export const nbGrades = (uids) => rpc("nb_grades", { p_uids: uids }).then((d) => new Map((d || []).map((x) => [x.user_id, x.grades || []]))); // v644: 이웃 아이 학년 (공개한 집만)
export async function bookCats(isbns) { // v644: 우리 DB가 아는 분야 (통계의 미분류 줄이기 — 기록은 안 바꿔요)
  const out = new Map(); for (let i = 0; i < isbns.length; i += 500) for (const x of (await rpc("book_cats", { p_isbns: isbns.slice(i, i + 500) })) || []) out.set(x.isbn, x.category); return out;
}
export async function shelfFields(titles) { // v655: 제목 → [분야, 표지] (분야별 책장). 모르는 책은 빠져요
  const out = new Map(); titles = [...new Set(titles)]; const parts = []; for (let i = 0; i < titles.length; i += 800) parts.push(titles.slice(i, i + 800));
  let at = 0; await Promise.all(Array.from({ length: 2 }, async () => { while (at < parts.length) for (const x of (await rpc("shelf_fields", { p_titles: parts[at++] })) || []) out.set(x.t, [x.f, x.c || ""]); }));
  return out;
}
export const fieldMates = (f, gi) => rpc("field_mates", { p_field: f, p_gi: gi }); // v655: 같은 분야를 좋아하는 같은 학년~위 학년 (공개한 집만)
export const kidFields = (uid, kid) => rpc("kid_fields", { p_uid: uid, p_kid: kid }); // v655: 공개한 집 아이가 1년 동안 읽은 한글책의 분야별 권수만 (책 이름은 안 와요)
export async function statKinds(titles) { // v645: 제목으로 책 종류(영어책)·분야(한글책) — 옛 기록 제목 끝의 군더더기 글자는 서버가 떼고 찾아요
  const out = new Map(), parts = []; titles = [...new Set(titles)]; for (let i = 0; i < titles.length; i += 500) parts.push(titles.slice(i, i + 500));
  let at = 0; await Promise.all(Array.from({ length: 2 }, async () => { while (at < parts.length) for (const x of (await rpc("stat_kinds", { p_titles: parts[at++] })) || []) if (x.v) out.set(x.t, x.v); }));
  return out;
}
export const adminJamHomes = () => rpc("admin_jam_homes"); // v490: 잠수네 기록 가져온 집 (관리자)
export async function appPing(secs = 0, screen = null, open = false) { // v489: 오늘 앱 연 것 · 머문 시간 · 화면 (하루 한 줄)
  if (!user) return; try { const c = await client(); await c.rpc("app_ping", { p_secs: secs, p_screen: screen, p_open: open }); } catch { /* 못 남겨도 괜찮아요 */ }
}
// v287: 책 고르기 화면을 연 횟수 · 그 안에서 누른 목록 (관리자만 숫자를 봐요)
// v350: 메뉴 누른 기록은 모아 두었다가 2분마다 · 앱을 내릴 때 한 번에 보내요 (서버 요청 줄이기)
//        코너(sar_)는 코너 통계·이동 때문에 지금처럼 바로 보내요
const pickQ = []; let pickT = 0;
export function pickLogAdd(item) {
  if (String(item).startsWith("sar_") || item === "share") return rpc("pick_log_add", { p_item: item }).catch(() => {}); // v433: share는 바로 (공유 창으로 앱을 떠나도 남게)
  const now = Date.now();
  if (pickQ.some((q) => q.item === item && now - q.at < 10000)) return Promise.resolve(); // 10초 안 같은 것은 한 번만
  pickQ.push({ item, at: now });
  if (pickQ.length >= 30) pickFlush(); else if (!pickT) pickT = setTimeout(pickFlush, 120000);
  return Promise.resolve();
}
export function pickFlush() {
  clearTimeout(pickT); pickT = 0;
  if (!pickQ.length || !user) return;
  const q = pickQ.splice(0), now = Date.now();
  rpc("pick_log_add_many", { p_items: q.map((x) => x.item), p_ago: q.map((x) => Math.round((now - x.at) / 1000)) }).catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") pickFlush(); });
// v350: 알림 한 번에 — 알림 · 마지막으로 본 때 · 읽은 알림 · 나를 이웃으로 둔 사람
export async function alertsBundle(since) {
  const c = await client();
  const { data, error } = await c.rpc("alerts_bundle", { since: new Date(since).toISOString() });
  if (error) throw error;
  return { list: data?.alerts || [], seen: data?.seen ? Date.parse(data.seen) : 0, read: Array.isArray(data?.read) ? data.read : [], followers: data?.followers || [] };
}
export const adminPickStats = (days = 7) => rpc("admin_pick_stats", { p_days: days });
// v705: 부관리자 — 설정을 열 때 한 번만 물어봐요 (등록된 분만 화면이 열리고, 숫자와 처리할 일만 와요)
export const admTodo = () => rpc("adm_todo"); // v747
let subOk = null; export const isSub = async () => { if (!user) return false; if (subOk?.[0] !== user.id) { const id = user.id, v = !!(await rpc("is_sub")); subOk = [id, v]; } return subOk[1]; };
export const subHome = () => rpc("sub_home"), gradeMenu = (days = 14) => rpc("grade_menu", { p_days: days }), subFlow = (day = null) => rpc("sub_flow", { p_day: day }), subStat = (what, days = 7) => rpc("sub_stat", { p_what: what, p_days: days });
export const subApp = (id, st, memo = "") => rpc("sub_app", { p_id: id, p_status: st, p_memo: memo }), subAr = (id, on) => rpc("sub_ar", { p_id: id, p_apply: on }), subVd = (id, on) => rpc("sub_vd", { p_id: id, p_apply: on }), subRep = (k, id, hide) => rpc("sub_rep", { p_kind: k, p_id: id, p_hide: hide });
export const adminSubList = () => rpc("admin_sub_list"), adminSubFind = (q) => rpc("admin_sub_find", { p_nick: q }), adminSubSet = (uid, on) => rpc("admin_sub_set", { p_uid: uid, p_on: on }), adminSubUndo = (id) => rpc("admin_sub_undo", { p_id: id });
export const adminMenuStats = (days = 7) => rpc("admin_menu_stats", { p_days: days }); // v334: 메뉴 사용
// v322: 바나나 사랑방 코너별 누른 기록 (관리자만)
export const adminSarStats = (days = 7) => rpc("admin_sar_stats", { p_days: days });
// v323: 코너장 임명 · 코너장이 보는 자기 코너 통계
export const adminCornerSet = (uid, corner, on) => rpc("admin_corner_set", { p_user: uid, p_corner: corner, p_on: !!on });
export const cornerSarStats = (days = 7) => rpc("corner_sar_stats", { p_days: days });
export const isBanErr = (e) => /banned/.test(e?.message || "");

// v364: 책 표지 보관함 — 미국 Open Library 표지(한 장 2초 넘게)를 책 번호별로 한 번만 받아 covers 버킷에 둠
// key: "isbn/9780...webp" 또는 "id/12345.webp" · 이미 있으면 그대로(덮어쓰지 않음)
export async function coverPut(key, blob) {
  if (!user || !/^(isbn|id)\/[0-9X]{1,13}\.webp$/.test(key)) return false;
  const c = await client();
  const { error } = await c.storage.from("covers").upload(key, blob, { contentType: /^image\/(webp|jpeg)$/.test(blob.type) ? blob.type : "image/webp", cacheControl: "31536000", upsert: false }); // v376: 아이폰은 jpg
  return !error || /exist|duplicate/i.test(error.message || "");
}

// v767: 회원이 바꾼 표지 — 관리자가 확인한 뒤 도서관에 (확인 전 그림은 공개 보관함에 안 올려요)
export const coverAsk = (x) => rpc("cover_ask", { p_title: x.title, p_isbn: x.isbn, p_lang: x.lang, p_old: x.old, p_img: x.img });
export const coverAskOff = (t) => rpc("cover_ask_off", { p_title: t });
export const adminCoverReqs = () => rpc("admin_cover_reqs");
export const adminCoverKeep = (id) => rpc("admin_cover_done", { p_id: id, p_key: null });
export async function adminCoverUse(id, img) {
  const c = await client(), b = await (await fetch(img)).blob(), key = `mem/${[...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("")}.webp`;
  const { error } = await c.storage.from("covers").upload(key, b, { contentType: b.type, cacheControl: "31536000", upsert: false }); if (error) throw error;
  return rpc("admin_cover_done", { p_id: id, p_key: key });
}

// ---------- 엄마 얼굴 사진 (작게 줄여서 avatars 버킷의 내 폴더에) ----------
export async function uploadAvatar(blob) {
  const c = await client();
  const path = `${user.id}/${Date.now()}.jpg`;
  const { error } = await c.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false }); // v350: 이름이 늘 새것이라 오래 기억해도 돼요
  if (error) throw error;
  // 예전 사진은 지움 (남아도 문제는 없음)
  try {
    const { data: old } = await c.storage.from("avatars").list(user.id);
    const gone = (old || []).map((x) => `${user.id}/${x.name}`).filter((x) => x !== path);
    if (gone.length) await c.storage.from("avatars").remove(gone);
  } catch { /* 다음에 */ }
  return c.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
export async function removeAvatar() {
  try {
    const c = await client();
    const { data: old } = await c.storage.from("avatars").list(user.id);
    if (old?.length) await c.storage.from("avatars").remove(old.map((x) => `${user.id}/${x.name}`));
  } catch { /* 다음에 */ }
}

// ---------- 기록(책·영어영상·메모…) 하나하나의 하트 · 댓글 ----------
export async function recReacts(owner, ids) {
  const out = new Map(ids.map((id) => [id, { n: 0, mine: false, c: 0 }]));
  if (!ids.length) return out;
  const c = await client();
  // v377: 하트 수와 댓글 수를 요청 하나로 (서버 rec_reacts) — 없으면 예전처럼 둘로
  const one = await c.rpc("rec_reacts", { p_owner: owner, p_ids: ids });
  if (!one.error) {
    for (const x of one.data || []) { const o = out.get(x.rec_id); if (o) { o.n = x.n; o.mine = !!x.mine; o.c = x.c; } }
    return out;
  }
  const [ls, { data: cs }] = await Promise.all([
    c.rpc("rec_like_counts", { p_owner: owner, p_ids: ids }).then((r) => (r.error ? c.from("rec_likes").select("rec_id, user_id").eq("owner", owner).in("rec_id", ids) : r)),
    c.from("rec_comments").select("rec_id").eq("owner", owner).in("rec_id", ids),
  ]);
  if (ls.error) throw ls.error;
  for (const l of ls.data || []) { const o = out.get(l.rec_id); if (!o) continue; if (typeof l.n === "number") { o.n = l.n; o.mine = !!l.mine; } else { o.n++; if (l.user_id === user?.id) o.mine = true; } }
  for (const x of cs || []) { const o = out.get(x.rec_id); if (o) o.c++; }
  return out;
}
// 하트를 누른 회원 (글·기록 주인에게만 읽혀요) → [{ user_id, nick, face }]
export async function likers(kind, id, owner = null) {
  const c = await client();
  if (kind === "gb") { const { data, error } = await c.rpc("guest_likers", { p_id: id }); if (error) throw error; return (data || []).map((x) => ({ user_id: x.user_id, nick: x.nick, face: null })); } // v519: 방명록 하트 (쓴 사람만)
  const q = kind === "post" ? c.from("likes").select("user_id").eq("post_id", id)
    : kind === "blog" ? c.from("blog_likes").select("user_id").eq("blog_id", id)
    : kind === "cmt" ? c.from("comment_likes").select("user_id").eq("tb", owner).eq("comment_id", id) // v518: 댓글 하트 (댓글 쓴 사람만 읽혀요)
    : c.from("rec_likes").select("user_id").eq("owner", owner).eq("rec_id", id).order("created_at", { ascending: false });
  const { data, error } = await q.limit(200);
  if (error) throw error;
  const ids = [...new Set((data || []).map((x) => x.user_id))];
  if (!ids.length) return [];
  const { data: ps, error: e2 } = await c.from("profiles").select("user_id, nick, face").in("user_id", ids);
  if (e2) throw e2;
  const pm = new Map((ps || []).map((p) => [p.user_id, p]));
  return ids.filter((u) => pm.has(u)).map((u) => ({ user_id: u, nick: pm.get(u).nick, face: pm.get(u).face || null }));
}
// v256: 댓글 하트 (게시판 comments · 블로그 blog_comments)
export async function cmtLikeCounts(tb, ids) {
  const out = new Map(ids.map((id) => [id, { n: 0, mine: false }]));
  if (!ids.length || !user) return out;
  const c = await client();
  const { data, error } = await c.rpc("comment_like_counts", { p_tb: tb, p_ids: ids });
  if (error) throw error;
  for (const l of data || []) { const o = out.get(l.comment_id); if (o) { o.n = l.n; o.mine = !!l.mine; } }
  return out;
}
export async function likeCmt(tb, id, on) {
  const c = await client();
  const { error } = on ? await c.from("comment_likes").insert({ tb, comment_id: id, user_id: user.id })
    : await c.from("comment_likes").delete().eq("tb", tb).eq("comment_id", id).eq("user_id", user.id);
  if (error && error.code !== "23505") throw error;
}
export async function likeRec(owner, recId, on) {
  const c = await client();
  const { error } = on ? await c.from("rec_likes").insert({ owner, rec_id: recId, user_id: user.id })
    : await c.from("rec_likes").delete().eq("owner", owner).eq("rec_id", recId).eq("user_id", user.id);
  if (error && error.code !== "23505") throw error;
}
export async function recComments(owner, recId) {
  const c = await client();
  const { data, error } = await c.from("rec_comments").select("id, body, created_at, edited_at, user_id, profiles!rec_comments_user_id_fkey(nick, face)").eq("owner", owner).eq("rec_id", recId).order("created_at");
  if (error) throw error;
  return (data || []).map((x) => ({ ...x, nick: x.profiles?.nick || "(알 수 없음)", face: x.profiles?.face || null }));
}
// v414: 회원 → 관리자 '알려주세요'
export async function feedbackAdd(topic, body) { const c = await client(); const { error } = await c.from("feedback").insert({ topic: String(topic || "").slice(0, 60), body: String(body).slice(0, 1000) }); if (error) throw error; }
export async function adminFeedback() {
  const c = await client(); const { data, error } = await c.from("feedback").select("id, user_id, topic, body, created_at, done, reply, reply_at").order("done").order("created_at", { ascending: false }).limit(50); if (error) throw error;
  const ids = [...new Set((data || []).map((f) => f.user_id))], nk = new Map();
  if (ids.length) { const { data: ps } = await c.from("profiles").select("user_id, nick").in("user_id", ids); for (const p of ps || []) nk.set(p.user_id, p.nick); }
  return (data || []).map((f) => ({ ...f, profiles: { nick: nk.get(f.user_id) || "" } }));
}
export async function feedbackReply(id, reply) { const c = await client(); const { error } = await c.from("feedback").update({ reply: String(reply).slice(0, 3000), reply_at: new Date().toISOString(), done: true }).eq("id", id); if (error) throw error; } // v765: 답글을 보내면 확인한 것으로
export async function feedbackDone(id, done) { const c = await client(); const { error } = await c.from("feedback").update({ done }).eq("id", id); if (error) throw error; }
export async function addRecComment(owner, recId, title, body) {
  const c = await client();
  const { error } = await c.from("rec_comments").insert({ owner, rec_id: recId, title: (title || "").slice(0, 200), body: body.slice(0, 300), user_id: user.id });
  if (error) throw error;
}
export async function deleteRecComment(id) {
  const c = await client();
  const { error } = await c.from("rec_comments").delete().eq("id", id);
  if (error) throw error;
}

// 신청 링크 팀방 팀장: 별명으로 회원 찾기 · 방명록 비밀글로 한꺼번에
export async function linkFind(corner, names) { const c = await client(); const { data, error } = await c.rpc("link_find", { p_corner: corner, p_names: names }); if (error) throw error; return data || []; }
export async function teamNote(corner, users, body) { const c = await client(); const { data, error } = await c.rpc("team_note_send", { p_corner: corner, p_users: users, p_body: body }); if (error) throw error; return data || 0; } // v709: 팀장 → 팀원 쪽지
// v727: 몰입데이 입장권
const mdRpc = async (f, o) => { const c = await client(); const { data, error } = await c.rpc(f, o); if (error) throw error; return data; };
export const mdGet = (id) => mdRpc("md_get", { p_id: id });
export const mdPay = (id) => mdRpc("md_pay", { p_id: id });
export const mdList = (k) => mdRpc("md_list", { p_corner: k });
export const mdMake = (k, title, link, until) => mdRpc("md_make", { p_corner: k, p_title: title, p_link: link, p_until: until });
export const mdSend = (id, users, body) => mdRpc("md_send", { p_id: id, p_users: users, p_body: body });
export const mdPeople = (k) => mdRpc("md_people", { p_corner: k });
export const mdUntil = (id, until) => mdRpc("md_until", { p_id: id, p_until: until });
export const mdCancel = (id) => mdRpc("md_cancel", { p_id: id });
export async function linkSend(corner, users, body) { const c = await client(); const { data, error } = await c.rpc("link_send", { p_corner: corner, p_users: users, p_body: body }); if (error) throw error; return data || 0; }

// ---------- 내 댓글·답글 고치기 (게시판 · 블로그 · 방명록 · 책 기록) ----------
const EDIT_TABLES = new Set(["comments", "blog_comments", "guestbook", "rec_comments"]);
export async function editComment(table, id, body, secret = null) { // secret: 방명록 비밀글 바꾸기 (null이면 그대로)
  if (!EDIT_TABLES.has(table) || !user) throw new Error("edit");
  const c = await client();
  const { data, error } = await c.from(table).update({ body, ...(secret === null ? {} : { secret }) }).eq("id", id).eq("user_id", user.id).select(`id, body, edited_at${secret === null ? "" : ", secret"}`);
  if (error) throw error;
  if (!data?.length) throw new Error("not mine");
  return data[0];
}

// ---------- 서로 이웃: 나를 이웃으로 추가한 사람 (서로 이웃 기능을 켠 뒤에 추가한 것만) ----------
export async function myFollowers() {
  const c = await client();
  const { data, error } = await c.rpc("follower_events", { since: "2000-01-01T00:00:00Z" });
  if (error) throw error;
  return (data || []).map((x) => x.uid);
}

// ---------- 회원이 고친 책 제목·시리즈 (같은 ISBN을 찍는 다른 회원에게도) ----------
export async function bookFix(isbn) {
  if (!user || !/^\d{13}$/.test(isbn || "")) return null;
  try { return (await bookInfo(isbn)).fix || null; } catch { /* 따로 물어요 */ }
  const c = await client();
  const { data, error } = await c.from("book_fixes").select("title, series").eq("isbn", isbn).maybeSingle();
  if (error) throw error;
  return data || null;
}
export async function fixBookTitle(isbn, title, series) {
  if (!user || !/^\d{13}$/.test(isbn || "") || !title) return;
  const c = await client();
  const { error } = await c.rpc("fix_book_title", { p_isbn: isbn, p_title: title.slice(0, 200), p_series: (series || "").slice(0, 100) });
  bookInfoForget(isbn);
  if (error) throw error;
}

// 같은 시리즈 책 (공개 책장 기록 + 회원이 고친 제목) · 권 번호 순
export async function seriesBooks(series) {
  if (!user || !series) return [];
  const c = await client();
  const { data, error } = await c.rpc("series_books", { p_series: String(series).slice(0, 100) });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}
// v443: 가져온 잠수네 기록 지우기 직전 — 서버에 7일 백업 + 영어책 단계 분석 한 번 (로그인한 회원만)
export async function jamWipePrep(kid, n) {
  if (!user) return null;
  const c = await client();
  const { data, error } = await c.rpc("jam_wipe_prep", { p_kid: kid, p_n: n });
  if (error) throw error;
  return data;
}

// v455: 한줄평 모두 보기 — 공개 한줄평 새 글 순 (before 시각보다 앞의 것 limit개)
export async function notesPage(before = null, limit = 20) {
  const c = await client();
  const { data, error } = await c.rpc("notes_page", { p_before: before, p_limit: limit });
  if (error) throw error;
  return data || [];
}
// v661: 바나나문집 — 다른 집에 보이는 글 (서버가 공개 범위를 보고 아이 글만 줌) · 작품 목록 사진 읽기
export const essayView = (owner, kid, essay) => (user && owner ? rpc("essay_view_add", { p_owner: owner, p_kid: kid || null, p_essay: essay || null }).catch(() => {}) : Promise.resolve()); // v674: 남의 집 문집 본 기록
export const essayShared = async (uid) => (user ? (await rpc("essay_shared", { p_uid: uid })) || [] : []);
export async function worksPhoto(b64) {
  const c = await client(); const { data } = await c.auth.getSession(); const tok = data?.session?.access_token;
  const r = await fetch("/api/level", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok || ""}` }, body: JSON.stringify({ works: b64 }) });
  const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error(j?.error || "fail");
  return j;
}

// v712: 회원이 고른 한글책 학년 (비우면 지움). 두 집이 같게 고르면 밤에 book_grade 로
export async function videoLvPick(t, lv, cover) { try { if (!t || !user) return; const c = await client(); await c.rpc("video_lv_pick", { p_t: t, p_lv: lv, p_cv: cover || "" }); } catch { /* 내 기록에는 이미 적었어요 */ } } // v725
export async function gradePick(k, g) { try { if (!k || !user) return; const c = await client(); await c.rpc("grade_pick", { p_k: k, p_g: g || null }); } catch { /* 내 기록에는 이미 적었어요 */ } }
