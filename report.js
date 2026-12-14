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
export function reportHtml(recs, shelfOf, kidName, today, arOf = () => null) {
  const ym = today.slice(0, 7), yr = today.slice(0, 4);
  const months = []; { let [y, m] = ym.split("-").map(Number); for (let i = 0; i < 12; i++) { months.unshift(`${y}-${String(m).padStart(2, "0")}`); if (--m < 1) { m = 12; y--; } } }
  const byM = new Map(months.map((k) => [k, { ko: 0, en: 0, focus: 0 }])), arM = new Map(months.map((k) => [k, Array(AN).fill(0)]));
  const cnt = { ko: 0, en: 0, focus: 0 }, au = new Map(), se = new Map();
  let mBooks = 0, yBooks = 0, mMin = 0, yMin = 0, all = 0; const mDays = new Set(), stars = [], band = BANDS.map(() => 0), unk = []; let enAll = 0;
  for (const r of recs) {
    const sh = shelfOf(r), fin = (r.finishes || []).filter((f) => f.day);
    if (!fin.length && !(r.sessions || []).length) continue;
    if (fin.length) { cnt[sh] = (cnt[sh] || 0) + 1; all++; }
    for (const f of fin) {
      const k = f.day.slice(0, 7); if (byM.has(k)) { byM.get(k)[sh]++; const a = sh === "en" && arOf(r); if (a) arM.get(k)[Math.min(AN - 1, Math.floor(a))]++; }
      if (k === ym) mBooks++; if (f.day.startsWith(yr)) yBooks++;
    }
    for (const s of r.sessions || []) {
      if (!s.day) continue;
      if (s.day.startsWith(ym)) { mDays.add(s.day); mMin += s.minutes || 0; }
      if (s.day.startsWith(yr)) yMin += s.minutes || 0;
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
    return `<div class="rp-bar${k === ym ? " now" : ""}"><b>${tot || ""}</b><span class="rp-stack">${seg}</span><small>${+k.slice(5)}월</small></div>`;
  }).join("");
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const list = (arr) => arr.length ? `<ol class="rp-ol">${arr.map(([n, c]) => `<li><span>${esc(n)}</span><b>${c}권</b></li>`).join("")}</ol>` : `<p class="rp-none">아직 없어요</p>`;
  const share = ["ko", "en", "focus"].filter((s) => cnt[s]).map((s) => `<i style="flex:${cnt[s]};background:${SH[s][1]}"></i>`).join("");
  const legend = ["ko", "en", "focus"].filter((s) => cnt[s]).map((s) => `<span><i style="background:${SH[s][1]}"></i>${SH[s][0]} ${cnt[s].toLocaleString()}권 (${Math.round((cnt[s] / all) * 100)}%)</span>`).join("");
  // 영어책 AR 단계: 띠별 권수 + 요즘(최근 20권) 가운데값과 그 전 20권
  let arHtml = "";
  if (enAll) {
    const bmax = Math.max(1, ...band, unk.length);
    // 달마다 AR 단계별 권수 표 (잠수네식) — 그달 가장 많이 읽은 단계에 표시
    const mRows = months.filter((k) => arM.get(k).some(Boolean)), cols = AH.map((_, i) => i).filter((i) => mRows.some((k) => arM.get(k)[i]));
    const arTbl = mRows.length ? `<div class="rp-arm"><table><thead><tr><th class="c0">AR</th>${cols.map((i) => `<th>${AH[i]}</th>`).join("")}</tr></thead><tbody>${mRows.map((k) => { const v = arM.get(k), top = Math.max(...v); return `<tr${k === ym ? ' class="now"' : ""}><td>${k.slice(2, 4)}.${+k.slice(5)}월</td>${cols.map((i) => `<td${v[i] === top ? ' class="mx"' : ""}>${v[i] || ""}</td>`).join("")}</tr>`; }).join("")}</tbody></table><p>숫자는 그달 다 읽은 영어책 권수예요 (집중듣기는 빼요). 칸 위 숫자는 AR 점대(3 = AR 3.0~3.9)이고, 초록 칸이 그달 가장 많이 읽은 단계예요. 다시 읽은 책도 세요. AR이 없고 렉사일만 있는 책은 렉사일을 AR로 대략 바꿔서 넣었어요.</p></div>` : "";
    const rows = band.map((n, i) => (n ? `<div class="rp-lv"><span>${BANDS[i]}</span><i><em style="width:${(n / bmax) * 100}%;background:${BC[i]}"></em></i><b>${n.toLocaleString()}권</b></div>` : "")).join("");
    arHtml = `<h4 class="rp-h">영어책 AR 단계 <small>다 읽은 영어책 ${enAll.toLocaleString()}권</small></h4>
  ${arTbl}
  <div class="rp-lvs">${rows}${unk.length ? `<button type="button" class="rp-lv rp-unk" data-rpunk><span>AR 모름</span><i><em style="width:${(unk.length / bmax) * 100}%"></em></i><b>${unk.length.toLocaleString()}권 ›</b></button>` : ""}</div>
  ${unk.length ? `<div class="rp-unkl" id="rpUnk" hidden><p class="rp-none">책을 누르면 기록이 열려요. AR을 적으면 리포트에 바로 들어가고, 다른 집 같은 책에도 채워져요. 바나나북코드가 매일 새벽 모르는 책의 AR도 찾아서 채워요.</p><ol class="rp-ol rp-st">${unk.sort((a, b) => b.d.localeCompare(a.d)).slice(0, 300).map((x) => `<li><button type="button" data-rpid="${esc(x.id)}"><span>${esc(x.t)}</span><b>${md(x.d)}</b></button></li>`).join("")}</ol></div>` : ""}`;
  }
  // ★5: 몇 권인지 + 최근 5권, 나머지는 펼쳐 보기
  stars.sort((a, b) => b.d.localeCompare(a.d));
  const sCnt = ["ko", "en", "focus"].filter((k) => stars.some((x) => x.sh === k)).map((k) => `${SH[k][0]} ${stars.filter((x) => x.sh === k).length}`).join(" · ");
  const sRow = (x) => `<li><span>${esc(x.t)}</span><b>${md(x.d)}</b></li>`;
  const starHtml = stars.length ? `<h4 class="rp-h">★5를 준 책 ${stars.length.toLocaleString()}권 <small>${sCnt}</small></h4>
  <ol class="rp-ol rp-st">${stars.slice(0, 5).map(sRow).join("")}</ol>
  ${stars.length > 5 ? `<details class="rp-more"><summary>나머지 ${(stars.length - 5).toLocaleString()}권 보기</summary><ol class="rp-ol rp-st" start="6">${stars.slice(5, 300).map(sRow).join("")}</ol></details>` : ""}` : "";
  return `<div class="rp">
  <div class="rp-tiles">
    <div><small>${+ym.slice(5)}월에 다 읽은 책</small><b>${mBooks.toLocaleString()}권</b></div>
    <div><small>${+ym.slice(5)}월 읽은 시간</small><b>${mMin ? hm(mMin) : "–"}</b></div>
    <div><small>${+ym.slice(5)}월 기록한 날</small><b>${mDays.size}일</b></div>
    <div><small>${yr}년 다 읽은 책</small><b>${yBooks.toLocaleString()}권</b></div>
  </div>
  <h4 class="rp-h">최근 12달 다 읽은 책</h4>
  <div class="rp-bars">${bars}</div>
  <div class="rp-leg">${["ko", "en", "focus"].map((s) => `<span><i style="background:${SH[s][1]}"></i>${SH[s][0]}</span>`).join("")}</div>
  ${arHtml}
  <h4 class="rp-h">지금까지 다 읽은 책 ${all.toLocaleString()}권</h4>
  ${all ? `<div class="rp-share">${share}</div><div class="rp-leg col">${legend}</div>` : `<p class="rp-none">아직 다 읽은 책이 없어요</p>`}
  <div class="rp-two">
    <div><h4 class="rp-h">많이 읽은 작가</h4>${list(top(au))}</div>
    <div><h4 class="rp-h">많이 읽은 시리즈</h4>${list(top(se))}</div>
  </div>
  ${starHtml}
  <p class="rp-foot">${esc(kidName)} · ${today.replace(/-/g, ".")} 기준 · 읽은 시간은 기록할 때 적은 시간만 더해요</p>
</div>`;
}
