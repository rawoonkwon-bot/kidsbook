// v414: 다른 앱·개인 엑셀 기록 가져오기 — 첫 줄의 칸 이름을 보고 알아서 맞춰요 (기기 안에서만, 바깥 검색 없음)
// 개인이 만든 아무 엑셀(.xlsx)·CSV. 우리 '책 기록 엑셀로 받기' 파일을 다시 올려도 돼요.
import { readSujuNetRows } from "./sujunet.js";

// 칸 이름 → 뜻 (띄어쓰기·괄호는 떼고 비교)
const KEYS = {
  title: /^(책?제목|도서명|서명|책이름|title|booktitle|name)$/,
  authors: /^(지은이|저자|작가|글|작가글|글쓴이|author|authors|writer)$/,
  publisher: /^(출판사|펴낸곳|publisher)$/,
  isbn: /^(isbn|isbn13|isbn10|바코드)$/,
  day: /^(다읽은날|읽은날|읽은날짜|완독일|완독날짜|날짜|기록일|일자|date|finished|dateread)$/,
  shelf: /^(책장|구분|종류|분류|언어|type|language)$/,
  score: /^(별점|평점|점수|평가|rating|stars|score)$/,
  note: /^(메모|한줄평|감상|느낌|후기|코멘트|note|notes|review|comment)$/,
  pages: /^(쪽수|페이지|페이지수|쪽|pages)$/,
  reads: /^(횟수|읽은횟수|count)$/,
  series: /^(시리즈|series)$/,
};
const norm = (h) => String(h || "").toLowerCase().replace(/[\s()[\]_\-·.:]/g, "");
// v711: 잠수네 책벌레에서 받은 파일인지 (칸 이름이나 제목 앞 단계 표시로)
export function isJamFile(rows) {
  if (!rows?.length) return false; const h = Object.keys(rows[0]).map(norm);
  if (["우리집책장", "읽은날짜", "영역"].filter((x) => h.includes(x)).length >= 2) return true;
  const t = rows.slice(0, 300), n = t.filter((r) => Object.values(r).some((v) => /^\s*\[J[KD]?[\d-]+\]/.test(String(v)))).length; return n >= Math.max(3, t.length * 0.1);
}
export function mapHeaders(heads) {
  const m = {};
  for (const h of heads) { const n = norm(h); for (const [k, re] of Object.entries(KEYS)) if (!m[k] && re.test(n)) { m[k] = h; break; } }
  return m;
}

// CSV (쉼표 · 따옴표 · 줄바꿈 지원). 엑셀에서 '다른 이름으로 저장 → CSV'한 파일
function parseCsv(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === "," || c === "\t") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const clean = rows.map((r) => r.map((x) => String(x).trim())).filter((r) => r.some((x) => x));
  const [head = [], ...body] = clean;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
function decodeText(buf) {
  const u8 = new Uint8Array(buf);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(u8).replace(/^﻿/, ""); }
  catch { return new TextDecoder("euc-kr").decode(u8); } // 한글 엑셀이 CSV로 저장하면 EUC-KR인 경우가 많아요
}
export async function readAnyRows(file) {
  const buf = await file.arrayBuffer(), sig = new Uint8Array(buf.slice(0, 4));
  if (sig[0] === 0xD0 && sig[1] === 0xCF) throw new Error("old-xls");
  if (sig[0] === 0x50 && sig[1] === 0x4B) return readSujuNetRows(buf); // xlsx (zip)
  return parseCsv(decodeText(buf));
}

// 날짜: 엑셀 숫자 · 2026-04-02 · 2026.4.2 · 2026/4/2 · 2026년 4월 2일 · 26.4.2
function toDay(s) {
  s = String(s || "").trim(); if (!s) return "";
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000).toISOString().slice(0, 10);
  const m = s.match(/^(\d{2,4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  if (!m) return "";
  let y = +m[1]; if (y < 100) y += 2000;
  const mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
const toShelf = (s) => { s = norm(s); return /영|en|eng/.test(s) ? "en" : /집|듣|focus|listen/.test(s) ? "focus" : /한|ko|kor/.test(s) ? "ko" : ""; };
const toScore = (s) => {
  s = String(s || "").trim(); if (!s) return null;
  const stars = (s.match(/★/g) || []).length; if (stars) return Math.min(5, stars);
  const n = parseFloat(s); if (!isFinite(n) || n <= 0) return null;
  return Math.max(1, Math.min(5, Math.round(n > 5 ? n / 2 : n))); // 10점 만점이면 반으로
};
const toIsbn = (s) => { const d = String(s || "").replace(/[^0-9Xx]/g, ""); return d.length === 13 || d.length === 10 ? d.toUpperCase() : ""; };

// 행 → 기록. existing: 이 아이의 기존 기록, today: 'YYYY-MM-DD'
export function buildAnyRecords(rows, kidId, existing, today) {
  const map = mapHeaders(Object.keys(rows[0] || {}));
  if (!map.title) return { map, toAdd: [], skipped: [], noDay: 0, error: "no-title" };
  const seen = new Set();
  for (const r of existing) { for (const f of r.finishes || []) seen.add(`${r.title}|${f.day}`); for (const s of r.sessions || []) seen.add(`${r.title}|${s.day}`); }
  const toAdd = [], skipped = []; let noDay = 0;
  for (const row of rows) {
    const title = String(row[map.title] || "").replace(/\s+/g, " ").trim(); if (!title) continue;
    let day = map.day ? toDay(row[map.day]) : ""; if (!day) { day = today; noDay++; }
    const key = `${title}|${day}`; if (seen.has(key)) { skipped.push(title); continue; } seen.add(key);
    const pages = parseInt(row[map.pages], 10) || 0, reads = Math.max(1, Math.min(20, parseInt(row[map.reads], 10) || 1));
    const sessions = [], finishes = [];
    for (let k = 1; k <= reads; k++) { sessions.push({ from: 1, to: pages || null, day, ...(k > 1 ? { round: k } : {}) }); finishes.push({ round: k, day, at: Date.parse(`${day}T12:00:00+09:00`) || 0 }); }
    const shelf = map.shelf ? toShelf(row[map.shelf]) : "", score = map.score ? toScore(row[map.score]) : null;
    toAdd.push({
      id: crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2),
      kid: kidId, isbn: map.isbn ? toIsbn(row[map.isbn]) : "", title,
      authors: String(row[map.authors] || "").trim(), publisher: String(row[map.publisher] || "").trim(),
      cover: "", description: "", category: "", series: String(row[map.series] || "").replace(/\s+/g, " ").trim(),
      ...(shelf ? { shelf } : {}), ...(pages ? { totalPages: pages } : {}),
      sessions, done: true, ...(score ? { score } : {}), note: String(row[map.note] || "").trim().slice(0, 500),
      bonus: false, finishes, bonusRounds: [], ...(reads > 1 ? { round: reads } : {}),
      doneDay: day, date: `${day}T12:00:00+09:00`,
    });
  }
  return { map, toAdd, skipped, noDay };
}

// 양식 (CSV, 엑셀에서 바로 열려요)
export function templateCsv() {
  const rows = [["책장", "책제목", "지은이", "쪽수", "다 읽은 날", "별점", "메모", "ISBN"],
    ["한글책", "마당을 나온 암탉", "황선미", "200", "2026-12-01", "5", "잎싹이 멋있었다", ""],
    ["영어책", "Magic Tree House 1", "Mary Pope Osborne", "70", "2026-12-03", "4", "", ""],
    ["집중듣기", "Charlotte's Web", "E. B. White", "", "2026-12-05", "", "", ""]];
  return "﻿" + rows.map((r) => r.map((x) => (/[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(",")).join("\r\n");
}
