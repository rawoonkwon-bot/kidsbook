// 잠수네 진행글에서 옮긴 글 속에 풀어진 표(학습노트 시간표 · 책 단계표)를 볼 때만 표로 그려 줘요. 저장된 글은 안 바꿔요
// 어느 칸인지 확실할 때만 칸에 넣고, 아니면 숫자만 차례로 보여 줘요 (지어내지 않기)
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const VAL = /^(\d+[hm]|\d+일|[\d,]+|\d+(\.\d+)?%|-|\d+점(\([\d.]+%\))?|(적응|발전|심화|고수)\d)$/;
const KNOWN = /^(JD|JK|J)(\d+|-)$|듣기|책읽기|소계|총시간|총계|총 쪽수|기록일수|평균|교재|기타|수학|일기|교실|애니|영화|드라마|유튜브|다큐|어린이/;
const M12 = /^((?:\d{1,2}월 ){11}\d{1,2}월) ?(.*)$/, YR = /^(20\d\d)년 (20\d\d)년 ?(구분)?$/;
const QH = /^(한글책|영어책)? ?((?:\d{1,2}월~\d{1,2}월 ){3}\d{1,2}월~\d{1,2}월)$/, RATIO = /^(1: ?[\d.]+|-)( (1: ?[\d.]+|-)){3}$/;
// 한 줄 → [{ l: 이름, v: [값…] }]. 이름이 앞에도 뒤에도 올 수 있고, 여러 줄이 한 줄로 붙기도 함. 표 줄이 아니면 null
function parseRow(line) {
  const runs = [];
  for (const w of line.trim().split(/\s+/)) { const v = VAL.test(w), r = runs.at(-1); if (r && r.v === v) r.t.push(w); else runs.push({ v, t: [w] }); }
  if (runs.some((r) => !r.v && r.t.join(" ").length > 16)) return null;
  const nv = runs.reduce((s, r) => s + (r.v ? r.t.length : 0), 0), nm = (r) => r.t.join(" ");
  if (!runs.some((r) => !r.v && KNOWN.test(nm(r))) && (nv < 2 || runs.length > 2) && !(runs.length === 1 && nv)) return null;
  if (runs.length === 1) return [runs[0].v ? { l: "", v: runs[0].t } : { l: nm(runs[0]), v: [] }];
  if (runs[0].v) return runs.length === 2 ? [{ l: nm(runs[1]), v: runs[0].t }] : null;
  const out = []; for (let i = 0; i < runs.length; i += 2) out.push({ l: nm(runs[i]), v: runs[i + 1]?.t || [] });
  return out;
}
const hm = (v) => { const o = []; for (const t of v) { if (/^\d+m$/.test(t) && /^\d+h$/.test(o.at(-1) || "")) o[o.length - 1] += " " + t; else o.push(t); } return o; };
const num = (s) => { const m = /^(?:(\d+)h)? ?(?:(\d+)m)?$/.exec(s); return m && (m[1] || m[2]) ? (+m[1] || 0) * 60 + (+m[2] || 0) : /^[\d,]+$/.test(s) ? +s.replace(/,/g, "") : NaN; };
const isSum = (c) => { const n = c.map(num), t = n.pop(); return n.length > 0 && n.every((x) => x >= 0) && Math.abs(n.reduce((a, b) => a + b, 0) - t) < 1; };
// 표 줄 모으기: 빈 줄·다시 나온 머리줄은 건너뜀. 끝난 자리(e)까지
function rowsFrom(L, i, first, skip) {
  const rows = []; let e = i, wait = null;
  const put = (rs) => { for (const r of rs) {
    if (!r.l) { const p = rows.at(-1); if (p?.late && r.v.every((x) => /%$/.test(x))) p.v.push(...r.v); else { wait = r; rows.push(r); } continue; }
    if (!r.v.length && wait) { wait.l = r.l; wait.late = true; wait = null; continue; }
    wait = null; rows.push(r);
  } };
  if (first) { const r = parseRow(first); if (r) put(r); }
  for (let k = i; k < L.length && k - e < 7; k++) {
    const t = L[k].trim(); if (!t) continue;
    const s = skip(k); if (s) { k += s - 1; continue; }
    const r = parseRow(t); if (!r) break;
    put(r); e = k + 1;
  }
  return { rows: rows.filter((r) => r.l || r.v.length), e };
}
const cell = (s) => `<td>${s === "-" ? "" : esc(s)}</td>`;
const wide = (l, v, n) => `<tr><th>${esc(l)}</th><td colspan="${n}" class="jt-w">${v.map((x) => `<span>${esc(x)}</span>`).join("")}</td></tr>`;
const wrap = (cap, head, body, note) => `<div class="jt"><table>${cap ? `<caption>${esc(cap)}</caption>` : ""}<thead>${head}</thead><tbody>${body}</tbody></table></div>${note ? `<p class="jt-n">달을 알 수 없는 줄은 숫자만 차례로 적었어요.</p>` : ""}`;
function monthHead(L, k) {
  const y = YR.exec(L[k].trim()); if (!y) return null;
  for (let j = k + 1, n = 0; j < L.length && n < 5; j++, n++) {
    const t = L[j].trim(), m = M12.exec(t);
    if (m) return { y1: +y[1], y2: +y[2], ms: m[1].split(" "), rest: m[2], end: j + 1 };
    if (t && !/^(구분|합계|단계|종류|영역|계|\s)+$/.test(t)) return null;
  }
  return null;
}
function monthTable(L, k, cap, date) {
  const h = monthHead(L, k); if (!h || h.y2 !== h.y1 + 1) return null;
  const { rows, e } = rowsFrom(L, h.end, h.rest, (q) => { const g = monthHead(L, q); return g && !g.rest && g.y1 === h.y1 ? g.end - q : 0; });
  if (rows.filter((r) => r.v.length > 1).length < 2) return null;
  const f = parseInt(h.ms[0]), cut = 13 - f;
  let at = 0; if (date) { const p = h.ms.findIndex((m, i) => parseInt(m) === date[1] && date[0] === (i < cut ? h.y1 : h.y2)); at = p + 1; } /* 쓴 달까지만 숫자가 있을 수 있음 */
  const cs = rows.map((r) => ({ l: r.l, c: hm(r.v) })), tot = cs.some((r) => r.c.length > 2 && isSum(r.c)), full = new Set();
  let note = false;
  const body = cs.map(({ l, c }) => {
    const blank = (n) => "<td></td>".repeat(n), n = c.length, dot = c.some((x) => /[가-힣](?<!일)|%|점/.test(x));
    if (!n) return `<tr><th>${esc(l)}</th>${blank(12 + (tot ? 1 : 0))}</tr>`;
    if (at && !dot && n === at && !(tot && isSum(c))) return `<tr><th>${esc(l)}</th>${c.map(cell).join("")}${blank(12 - at + (tot ? 1 : 0))}</tr>`;
    if (at && !dot && tot && n === at + 1) return `<tr><th>${esc(l)}</th>${c.slice(0, -1).map(cell).join("")}${blank(12 - at)}${cell(c.at(-1))}</tr>`;
    note = true;
    if (tot && isSum(c)) return wide(l, c.slice(0, -1), 12).replace("</tr>", cell(c.at(-1)) + "</tr>");
    return wide(l, c, 12 + (tot ? 1 : 0));
  }).join("");
  const head = `<tr><th rowspan="2">구분</th><th colspan="${cut}">${h.y1}년</th>${cut < 12 ? `<th colspan="${12 - cut}">${h.y2}년</th>` : ""}${tot ? `<th rowspan="2">합계</th>` : ""}</tr><tr>${h.ms.map((m) => `<th>${m}</th>`).join("")}</tr>`;
  return { html: wrap(cap, head, body, note), end: e };
}
function quarterTable(L, k, cap) {
  const h = QH.exec(L[k].trim()); if (!h) return null;
  const rows = []; let e = k + 1;
  for (let j = k + 1; j < L.length && j - e < 5; j++) {
    const t = L[j].trim(); if (!t) continue;
    const g = QH.exec(t); if (g) { if (g[1] && h[1] && g[1] !== h[1]) break; continue; }
    if (t === "한글책" && RATIO.test((L[j + 1] || "").trim())) { rows.push({ l: "한글책 : 영어책", c: L[j + 1].trim().replace(/1: /g, "1:").split(" ") }); j += (L[j + 2] || "").trim() === ": 영어책" ? 2 : 1; e = j + 1; continue; }
    const r = parseRow(t); if (!r || r.length > 1) break;
    const v = r[0].v, c = [];
    if (v.length === 8 && v.every((x, i) => x === "-" || /%$/.test(x) === (i % 2 === 1))) for (let i = 0; i < 8; i += 2) c.push(v[i] === "-" ? "-" : v[i] + "|" + v[i + 1]);
    rows.push({ l: r[0].l, c: c.length ? c : v, w: !c.length }); e = j + 1;
  }
  if (rows.filter((r) => !r.w && r.c.length === 4).length < 3) return null;
  const two = (s) => { const [a, b] = s.split("|"); return `<td>${a === "-" ? "" : esc(a)}${b ? ` <small>${esc(b)}</small>` : ""}</td>`; };
  return { html: wrap(cap, `<tr><th>${h[1] || "구분"}</th>${h[2].split(" ").map((m) => `<th>${m}</th>`).join("")}</tr>`, rows.map((r) => (r.w ? wide(r.l, r.c, 4) : `<tr><th>${esc(r.l)}</th>${r.c.map(two).join("")}</tr>`)).join(""), false), end: e };
}
// 글 줄들 → 표가 있으면 { 줄번호: { html, end } }, 없으면 null. 잠수네에서 옮긴 글(「원래 쓴 날」로 시작)만
export function jinTables(L) {
  const d = /^원래 쓴 날: (\d{4})\.(\d{1,2})/.exec(L[0] || ""); if (!d && !/^원래 제목: /.test(L[0] || "")) return null;
  const out = {}; let any = false;
  for (let k = 0; k < L.length; k++) {
    const c = /^.{1,12}》.*20\d\d년.*$/.test(L[k].trim()) ? 1 : 0; if (k + c >= L.length) break;
    const t = quarterTable(L, k + c, c ? L[k].trim() : "") || monthTable(L, k + c, c ? L[k].trim() : "", d && [+d[1], +d[2]]);
    if (t) { out[k] = t; any = true; k = t.end - 1; }
  }
  return any ? out : null;
}
