// v292: 잠수네에서 가져온 기록을 가볍게 저장 (휴대폰 저장 공간·계정에 올리는 양 줄이기)
// 잠수네 가져오기(sujunet.js buildSujuNetRecords)가 만든 기록은 모양이 정해져 있어서
// [id, 제목, 지은이, 출판사, 영역, 시리즈, 쪽수, 읽은 날, 횟수, 별점, 우리집책장, (잠수네 단계)] 한 줄로 줄였다가 똑같이 되살릴 수 있음.
// 되살렸을 때 원래와 한 글자라도 다르면(엄마가 고친 기록 등) 줄이지 않고 그대로 둠 → 잃는 것 없음.
// 저장 모양: { 아이 id: [ [..한 줄..], ... ] }  · 앱 안에서는 늘 되살린 기록(바코드 기록과 같은 모양)으로 씀

const AT = (day) => Date.parse(`${day}T12:00:00+09:00`) || 0;

// 한 줄 → 기록 (sujunet.js 의 기록과 칸 순서까지 같게)
export function jamExpand(it, kid) {
  const [id, title, authors, publisher, category, series, pages, day, reads, score, flags, lv] = it;
  const home = Number(flags) & 1, focus = Number(flags) & 2; // v493: 10번 칸 = 1 우리집 책장 · 2 집중듣기
  const sessions = [], finishes = [];
  for (let k = 1; k <= reads; k++) {
    sessions.push({ from: 1, to: pages || null, day, ...(k > 1 ? { round: k } : {}) });
    finishes.push({ round: k, day, at: AT(day) });
  }
  const r = {
    id, kid, isbn: "", title, authors, publisher, cover: "", description: "", category, series,
    ...(pages ? { totalPages: pages } : {}),
    sessions,
    ...(home ? { home: true } : {}),
    ...(focus ? { shelf: "focus" } : {}),
    done: true,
    ...(score ? { score } : {}),
    note: "", bonus: false, finishes, bonusRounds: [],
    ...(reads > 1 ? { round: reads } : {}),
    doneDay: day, date: `${day}T12:00:00+09:00`,
  };
  if (lv) r.srcLevel = lv;
  return r;
}

// 칸 순서와 상관없이 같은지 보려고 열쇠를 정렬해서 글자로
const canon = (x) => (x === null || typeof x !== "object" ? JSON.stringify(x)
  : Array.isArray(x) ? `[${x.map(canon).join(",")}]`
  : `{${Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(x[k])}`).join(",")}}`);

// 기록 → 한 줄 (줄일 수 없으면 null)
export function jamItem(r) {
  if (!r || r.isbn !== "" || r.cover !== "" || typeof r.id !== "string" || typeof r.kid !== "string" || !r.kid) return null;
  const day = r.doneDay, reads = r.round || 1;
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(reads) || reads < 1 || reads > 50) return null;
  if (r.done !== true || r.note !== "" || r.bonus !== false || !Array.isArray(r.sessions) || r.sessions.length !== reads) return null;
  const pages = r.totalPages ?? 0, score = r.score ?? 0;
  if ((pages && !Number.isInteger(pages)) || (score && !Number.isFinite(score))) return null;
  if ([r.title, r.authors, r.publisher, r.category, r.series].some((v) => v === undefined)) return null;
  if (r.shelf !== undefined && r.shelf !== "focus") return null; // v493: 집중듣기만 줄여요 (다른 칸으로 옮긴 기록은 그대로)
  const it = [r.id, r.title, r.authors, r.publisher, r.category, r.series, pages, day, reads, score, (r.home ? 1 : 0) | (r.shelf === "focus" ? 2 : 0)];
  if (r.srcLevel) it.push(String(r.srcLevel));
  // 폰·계정에는 글자(JSON)로 저장되니, 글자로 바꿨다 되살린 것이 원래와 똑같을 때만 줄임
  return canon(jamExpand(JSON.parse(JSON.stringify(it)), r.kid)) === canon(r) ? it : null;
}

// 한 번 확인한 기록은 기억 (기록을 고치면 글자가 달라져서 다시 확인함) — 수천 권 집에서 저장할 때마다 느려지지 않게
const memo = new WeakMap();
function jamItemFast(r) {
  if (!r || typeof r !== "object" || r.isbn !== "" || r.cover !== "") return null;
  const s = JSON.stringify(r), m = memo.get(r);
  if (m && m.s === s) return m.it;
  const it = jamItem(r);
  memo.set(r, { s, it });
  return it;
}

// 기록 목록 → { records: 그대로 둘 기록, jam: 줄인 것 }
export function jamPack(list) {
  const records = [], jam = {};
  for (const r of list || []) {
    const it = jamItemFast(r);
    if (it) (jam[r.kid] ||= []).push(it); else records.push(r);
  }
  return { records, jam };
}

// 되살리기: 그대로 둔 기록 + 줄인 것 (id가 겹치면 그대로 둔 기록을 씀 — 예전 버전 앱이 같은 기록을 올린 경우)
export function jamUnpack(records, jam) {
  const out = [...(records || [])], have = new Set(out.map((r) => r?.id));
  if (jam && typeof jam === "object" && !Array.isArray(jam)) {
    for (const [kid, items] of Object.entries(jam)) {
      if (!Array.isArray(items)) continue;
      for (const it of items) if (Array.isArray(it) && !have.has(it[0])) { have.add(it[0]); out.push(jamExpand(it, kid)); }
    }
  }
  return out;
}

// 계정에 올릴 모양: 잠수네 단계(나만 보는 칸)는 뺌
export function jamPublic(jam) {
  const out = {};
  for (const [kid, items] of Object.entries(jam || {})) out[kid] = items.map((it) => it.slice(0, 11));
  return out;
}
export const jamEmpty = (jam) => !jam || !Object.values(jam).some((a) => a?.length);
