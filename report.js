// v414: 독서 리포트 — 이미 있는 기록으로 폰 안에서 바로 셈 (서버 요청 없음)
const SH = { ko: ["한글책", "#2F5D3A"], en: ["영어책", "#C89B3C"], focus: ["집중듣기", "#8FB3A8"] };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);

// AR 단계 띠: 0점대 ~ 6점 이상
const AN = 10, AH = Array.from({ length: AN }, (_, i) => (i === AN - 1 ? `${i}+` : `${i}`)); // 달마다 표: AR 0점대 ~ 9 이상
const BANDS = ["AR 1 미만", "AR 1점대", "AR 2점대", "AR 3점대", "AR 4점대", "AR 5점대", "AR 6 이상"];
const BC = ["#E9DFC4", "#E2CC8E", "#D7B35E", "#C89B3C", "#9BAE7E", "#5E8A62", "#2F5D3A"];
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;

// recs: 이 아이 기록 전부 · shelfOf(r) → ko/en/focus · arOf(r) → AR 숫자 또는 null · today 'YYYY-MM-DD'
// v497: year — 없으면 최근 12달, "2025"처럼 주면 그해 1~12월만 세요
// v499: year "all" = 지금까지 전부 (막대·표는 해마다). 최근 12달·그해·전부 — 표·막대·비율 모두 고른 기간만 세요
// v574: 같은 책은 한 권 — 잠수네에서 가져온 기록은 한 권을 여러 날 읽으면 날마다 「다 읽음」 줄이 따로 생겨서 (해리포터 52일 → 52권),
// 책장(한글·영어·집듣)마다 ISBN(없으면 제목)이 같은 기록을 한 권으로 묶어요. 다 읽은 날은 그 기간의 마지막 날 하나만 셈
const bkKey = (r, sh) => sh + "|" + (String(r.isbn || "").trim() || String(r.title || "").toLowerCase().replace(/^\[[^\]]*\]\s*/, "").replace(/\s+/g, ""));
function mergeBooks(recs, shelfOf) {
  const g = new Map(), out = [];
  for (const r of recs) {
    const sh = shelfOf(r), k = bkKey(r, sh), m = g.get(k);
    if (!m) { const c = { ...r, _sh: sh, finishes: [...(r.finishes || [])], sessions: [...(r.sessions || [])] }; g.set(k, c); out.push(c); continue; }
    m.finishes.push(...(r.finishes || [])); m.sessions.push(...(r.sessions || []));
    if (r.score === 5) m.score = 5;
    for (const f of ["ar", "authors", "series", "isbn"]) if (!m[f] && r[f]) m[f] = r[f];
    (m._more ||= []).push(r);
  }
  for (const m of out) m.finishes.sort((a, b) => String(a.day || "").localeCompare(String(b.day || "")));
  return out;
}
function build(recs0, shelfOf0, kidName, today, arOf0, year0) {
  const recs = mergeBooks(recs0, shelfOf0), shelfOf = (r) => r._sh;
  const arOf = (r) => arOf0(r) || (r._more || []).reduce((a, x) => a || arOf0(x), null);
  const ALL = year0 === "all", year = ALL ? "" : year0;
  const ym = year ? (today.startsWith(year) ? today.slice(0, 7) : `${year}-12`) : today.slice(0, 7), yr = year || today.slice(0, 4);
  const yAll = [...new Set(recs.flatMap((r) => (r.finishes || []).map((f) => f.day?.slice(0, 4)).filter(Boolean)))].sort();
  const months = []; if (ALL) months.push(...(yAll.length ? yAll : [today.slice(0, 4)])); else if (year) { for (let m = 1; m <= 12; m++) months.push(`${year}-${String(m).padStart(2, "0")}`); } else { let [y, m] = ym.split("-").map(Number); for (let i = 0; i < 12; i++) { months.unshift(`${y}-${String(m).padStart(2, "0")}`); if (--m < 1) { m = 12; y--; } } }
  const years = new Map(); for (const r of recs) for (const f of r.finishes || []) if (f.day) years.set(f.day.slice(0, 4), (years.get(f.day.slice(0, 4)) || 0) + 1);
  const yList = [...years.keys()].sort().reverse();
  const kf = (d) => (ALL ? d.slice(0, 4) : d.slice(0, 7)), inP = (d) => ALL || (year ? d.startsWith(year) : d.slice(0, 7) >= months[0]);
  let pMin = 0; const pDays = new Set();
  const byM = new Map(months.map((k) => [k, { ko: 0, en: 0, focus: 0 }])), arM = new Map(months.map((k) => [k, Array(AN).fill(0)]));
  const cnt = { ko: 0, en: 0, focus: 0 }, au = new Map(), se = new Map();
  let mBooks = 0, yBooks = 0, mMin = 0, yMin = 0, all = 0; const mDays = new Set(), yDays = new Set(), stars = [], band = BANDS.map(() => 0), unk = []; let enAll = 0;
  for (const r of recs) {
    const sh = shelfOf(r), fin0 = (r.finishes || []).filter((f) => f.day && inP(f.day)), fin = fin0.length ? [fin0[fin0.length - 1]] : []; /* v574: 한 권은 그 기간 마지막 다 읽은 날 한 번 */
    if (!fin.length && !(r.sessions || []).some((x) => x.day && inP(x.day))) continue;
    if (fin.length) { cnt[sh] = (cnt[sh] || 0) + 1; all++; }
    for (const f of fin) {
      const k = kf(f.day); if (byM.has(k)) { byM.get(k)[sh]++; const a = sh === "en" && arOf(r); if (a) arM.get(k)[Math.min(AN - 1, Math.floor(a))]++; }
      if (f.day.startsWith(ym)) mBooks++; if (f.day.startsWith(yr)) yBooks++;
    }
    for (const s of r.sessions || []) {
      if (!s.day) continue;
      if (s.day.startsWith(ym)) { mDays.add(s.day); mMin += s.minutes || 0; }
      if (s.day.startsWith(yr)) { yMin += s.minutes || 0; yDays.add(s.day); }
      if (inP(s.day)) { pMin += s.minutes || 0; pDays.add(s.day); }
    }
    if (fin.length) {
      const a = String(r.authors || "").split(/[,;·/]| 외|\(/)[0].trim(); if (a) au.set(a, (au.get(a) || 0) + 1);
      const s = String(r.series || "").trim(); if (s) se.set(s, (se.get(s) || 0) + 1);
      const last = fin[fin.length - 1].day;
      if (r.score === 5) stars.push({ t: r.title, d: last, sh });
      if (sh === "en") { enAll++; const ar = arOf(r); if (ar) band[Math.min(6, Math.floor(ar))]++; else unk.push({ id: r.id, t: r.title, d: last }); }
    }
  }
  const max = Math.max(1, ...months.map((k) => { const v = byM.get(k); return v.ko + v.en + v.focus; }));
  const bars = months.map((k) => {
    const v = byM.get(k), tot = v.ko + v.en + v.focus;
    const seg = ["focus", "en", "ko"].map((s) => (v[s] ? `<i style="height:${(v[s] / max) * 100}%;background:${SH[s][1]}" title="${SH[s][0]} ${v[s]}권"></i>` : "")).join("");
    return `<div class="rp-bar${k === (ALL ? today.slice(0, 4) : ym) ? " now" : ""}"><b>${tot || ""}</b><span class="rp-stack">${seg}</span><small>${ALL ? `${k.slice(2)}년` : `${+k.slice(5)}월`}</small></div>`;
  }).join("");
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const list = (arr) => arr.length ? `<ol class="rp-ol">${arr.map(([n, c]) => `<li><span>${esc(n)}</span><b>${c}권</b></li>`).join("")}</ol>` : `<p class="rp-none">아직 없어요</p>`;
  const share = ["ko", "en", "focus"].filter((s) => cnt[s]).map((s) => `<i style="flex:${cnt[s]};background:${SH[s][1]}"></i>`).join("");
  const legend = ["ko", "en", "focus"].filter((s) => cnt[s]).map((s) => `<span><i style="background:${SH[s][1]}"></i>${SH[s][0]} ${cnt[s].toLocaleString()}권 (${Math.round((cnt[s] / all) * 100)}%)</span>`).join("");
  // 영어책 AR 단계: 띠별 권수 + 요즘(최근 20권) 가운데값과 그 전 20권
  let arHtml = "";
  if (enAll) {
    const bmax = Math.max(1, ...band); // v497: 막대는 AR 아는 책끼리 견줘요 (모름이 많아도 막대가 안 작아지게)
    // 달마다 AR 단계별 권수 표 (잠수네식) — 그달 가장 많이 읽은 단계에 표시
    const mRows = months.filter((k) => arM.get(k).some(Boolean)), cols = AH.map((_, i) => i).filter((i) => mRows.some((k) => arM.get(k)[i]));
    const arTbl = mRows.length ? `<div class="rp-arm"><table><thead><tr><th class="c0">AR</th>${cols.map((i) => `<th>${AH[i]}</th>`).join("")}</tr></thead><tbody>${mRows.map((k) => { const v = arM.get(k), top = Math.max(...v); return `<tr${k === (ALL ? today.slice(0, 4) : ym) ? ' class="now"' : ""}><td>${ALL ? `${k}년` : `${k.slice(2, 4)}.${+k.slice(5)}월`}</td>${cols.map((i) => `<td${v[i] === top ? ' class="mx"' : ""}>${v[i] || ""}</td>`).join("")}</tr>`; }).join("")}</tbody></table><p>숫자는 ${ALL ? "그해" : "그달"} 다 읽은 영어책 권수예요 (집중듣기는 빼요). 칸 위 숫자는 AR 점대(3 = AR 3.0~3.9)이고, 초록 칸이 ${ALL ? "그해" : "그달"} 가장 많이 읽은 단계예요. 같은 책은 여러 날 읽어도 마지막 다 읽은 달에 한 권으로 세요. AR이 없고 렉사일만 있는 책은 렉사일을 AR로 대략 바꿔서 넣었어요.</p></div>` : "";
    const rows = band.map((n, i) => (n ? `<div class="rp-lv"><span>${BANDS[i]}</span><i><em style="width:${(n / bmax) * 100}%;background:${BC[i]}"></em></i><b>${n.toLocaleString()}권</b></div>` : "")).join("");
    arHtml = `<h4 class="rp-h rp-arh">영어책 AR 단계 <small>${ALL ? "지금까지" : year ? `${year}년` : "최근 12달"} 다 읽은 영어책 ${enAll.toLocaleString()}권</small>%%YD%%</h4>
  ${arTbl}
  <div class="rp-lvs">${rows}${unk.length ? `<button type="button" class="rp-lv rp-unk" data-rpunk><span>AR 모름</span><i><em style="width:${Math.min(100, (unk.length / bmax) * 100)}%"></em></i><b>${unk.length.toLocaleString()}권 ›</b></button>` : ""}</div>
  ${unk.length ? `<div class="rp-unkl" id="rpUnk" hidden><p class="rp-none">책을 누르면 기록이 열려요. AR을 적으면 리포트에 바로 들어가고, 다른 집 같은 책에도 채워져요. 바나나북코드가 매일 새벽 모르는 책의 AR도 찾아서 채워요.</p><ol class="rp-ol rp-st">${unk.sort((a, b) => b.d.localeCompare(a.d)).slice(0, 300).map((x) => `<li><button type="button" data-rpid="${esc(x.id)}"><span>${esc(x.t)}</span><b>${md(x.d)}</b></button></li>`).join("")}</ol></div>` : ""}`;
  }
  // ★5: 몇 권인지 + 최근 5권, 나머지는 펼쳐 보기
  stars.sort((a, b) => b.d.localeCompare(a.d));
  const sCnt = ["ko", "en", "focus"].filter((k) => stars.some((x) => x.sh === k)).map((k) => `${SH[k][0]} ${stars.filter((x) => x.sh === k).length}`).join(" · ");
  const sRow = (x) => `<li><span>${esc(x.t)}</span><b>${md(x.d)}</b></li>`;
  const starHtml = stars.length ? `<h4 class="rp-h">★5를 준 책 ${stars.length.toLocaleString()}권 <small>${sCnt}</small></h4>
  <ol class="rp-ol rp-st">${stars.slice(0, 5).map(sRow).join("")}</ol>
  ${stars.length > 5 ? `<details class="rp-more"><summary>나머지 ${(stars.length - 5).toLocaleString()}권 보기</summary><ol class="rp-ol rp-st" start="6">${stars.slice(5, 300).map(sRow).join("")}</ol></details>` : ""}` : "";
  const PL = ALL ? "지금까지" : year ? `${year}년` : "최근 12달";
  return { yList, years, ar: arHtml, html: `<div class="rp">
  ${year || ALL ? `<div class="rp-tiles">
    <div><small>${PL} 다 읽은 책</small><b>${all.toLocaleString()}권</b></div>
    <div><small>${PL} 읽은 시간</small><b>${pMin ? hm(pMin) : "–"}</b></div>
    <div><small>${PL} 기록한 날</small><b>${pDays.size.toLocaleString()}일</b></div>
    <div><small>${ALL ? "한 해에 평균" : "한 달에 평균"}</small><b>${Math.round(all / Math.max(1, ALL ? months.length : months.filter((k) => k <= today.slice(0, 7)).length)).toLocaleString()}권</b></div>
  </div>` : `<div class="rp-tiles">
    <div><small>${+ym.slice(5)}월에 다 읽은 책</small><b>${mBooks.toLocaleString()}권</b></div>
    <div><small>${+ym.slice(5)}월 읽은 시간</small><b>${mMin ? hm(mMin) : "–"}</b></div>
    <div><small>${+ym.slice(5)}월 기록한 날</small><b>${mDays.size}일</b></div>
    <div><small>${yr}년 다 읽은 책</small><b>${yBooks.toLocaleString()}권</b></div>
  </div>`}
  <h4 class="rp-h">${ALL ? "해마다 다 읽은 책" : year ? `${year}년 달마다 다 읽은 책` : "최근 12달 다 읽은 책"}</h4>
  <div class="rp-bars"${ALL && months.length !== 12 ? ` style="grid-template-columns:repeat(${months.length},minmax(0,1fr))"` : ""}>${bars}</div>
  <div class="rp-leg">${["ko", "en", "focus"].map((s) => `<span><i style="background:${SH[s][1]}"></i>${SH[s][0]}</span>`).join("")}</div>
  %%AR%%
  <h4 class="rp-h">${PL} 다 읽은 책 ${all.toLocaleString()}권</h4>
  ${all ? `<div class="rp-share">${share}</div><div class="rp-leg col">${legend}</div>` : `<p class="rp-none">아직 다 읽은 책이 없어요</p>`}
  <div class="rp-two">
    <div><h4 class="rp-h">많이 읽은 작가</h4>${list(top(au))}</div>
    <div><h4 class="rp-h">많이 읽은 시리즈</h4>${list(top(se))}</div>
  </div>
  ${starHtml}
  <p class="rp-foot">${esc(kidName)} · ${today.replace(/-/g, ".")} 기준 · 읽은 시간은 기록할 때 적은 시간만 더해요</p>
</div>` };
}

// v497: year — 리포트 전체를 그해 것으로 (고르는 단추는 아이 이름 옆, app.js)
export function reportHtml(recs, shelfOf, kidName, today, arOf = () => null, year = "") {
  const m = build(recs, shelfOf, kidName, today, arOf, year);
  const ar = m.ar || `<h4 class="rp-h">영어책 AR 단계 <small>${year === "all" ? "아직" : year ? `${year}년에` : "최근 12달에"} 다 읽은 영어책이 없어요</small></h4>`;
  return m.html.replace("%%AR%%", ar.replace("%%YD%%", ""));
}
// 다 읽은 책이 있는 해 (새 해부터)
export function reportYears(recs) {
  const y = new Map(); for (const r of recs) for (const f of r.finishes || []) if (f.day) y.set(f.day.slice(0, 4), (y.get(f.day.slice(0, 4)) || 0) + 1);
  return [...y].sort((a, b) => b[0].localeCompare(a[0]));
}
