import { Scanner, warmUpDetector } from "./scanner.js";
import { lookupBook, lookupQuick } from "./lookup.js";
import { toIsbn13 } from "./isbn.js";
import { readSujuNetRows, buildSujuNetRecords } from "./sujunet.js";
import * as sync from "./sync.js";
import { jamItem } from "./jam.js"; // v443: 가져온 잠수네 기록 알아보기
import { ico, toIcon, ICON_EMOJI, PICK } from "./icons.js";
import { faceSvg, validFace, FACE_COLORS, FACE_COUNT } from "./faces.js";
import { makeRich, makeRichCE, richHtml, plainText, folioHtml, folioSig, linkHtml, MARK } from "./rich.js";
import { editPhoto } from "./photoedit.js?v565";
// v564: 사진 꾸미기 — 이미 올린 사진이면 받아 와서 고쳐요
async function peEdit(p) { try { let f = p.file; if (!f) { const b = await (await fetch(p.url)).blob(); f = new File([b], "photo.jpg", { type: b.type || "image/jpeg" }); } return await editPhoto(f); } catch { toast("이 사진은 꾸미지 못했어요"); return null; } }
import { TEXTBOOK, MID_TB } from "./textbook.js";
import { MID, MID_LABELS } from "./mid.js";
import { EN, EN_LABELS } from "./enrec.js";
import { fruitSvg, fruitState, STAGES, LAPS, STEP, FRUITS, flowerSvg, butterflySvg, medalSvg, BADGES, FLOWER_COLORS, BUTTERFLY_COLORS } from "./fruits.js";
// 영어책 주제·수준 목록: 제목(관사 빼고)으로 맞추고, 짧은 제목·시리즈는 지은이 성까지 맞아야 해요. 시리즈는 제목이 그 이름으로 시작하면 맞음
const enN = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const enKey = (t) => enN(String(t || "").trim().replace(/^(the|a|an)\s+/i, ""));
const EN_ONE = new Map(), EN_SER = [];
for (const l of EN.split("\n")) { const [t, su, c, s] = l.split("\t"); if (!t || !c) continue; if (s) EN_SER.push([t, su, c]); else EN_ONE.set(t, [...(EN_ONE.get(t) || []), [su, c]]); }
function enLabels(title, authors) {
  if (!/[a-z]/i.test(String(title || "")) || /[가-힣]/.test(String(title || ""))) return [];
  const au = enN(Array.isArray(authors) ? authors.join(",") : authors), out = new Set();
  const add = (c) => { for (const i of c.split(",")) if (EN_LABELS[i]) out.add(EN_LABELS[i]); };
  const full = enKey(title);
  for (const k of new Set([full, enKey(String(title || "").split(/[:：]| - /)[0])])) {
    if (!k) continue;
    for (const [su, c] of EN_ONE.get(k) || []) if (!su || au.includes(su)) add(c);
  }
  for (const [t, su, c] of EN_SER) if (full.startsWith(t) && (!su || au.includes(su))) add(c);
  return [...out];
}
// 수준·주제 목록에 있는 책인지: 긴 제목은 제목만, 짧은 제목은 지은이까지 맞아야 해요
const MID_LONG = new Map(), MID_SHORT = new Map();
for (const l of MID.split("\n")) { const [t, au, c] = l.split("\t"); if (!t || !c) continue; if (au) MID_SHORT.set(t, [...(MID_SHORT.get(t) || []), [au, c]]); else MID_LONG.set(t, c); }
const MID_LV = ["초저", "초중", "초고", "중등", "고등"];
const MID_HIDE = new Set(["가족 낭독"]); // v243: 띠에서 빼는 분류 // 수준은 이 순서로, 나머지는 주제
function midLabel(title, authors, publisher = "") {
  const au = String(Array.isArray(authors) ? authors.join(",") : authors || "").replace(/\s/g, "");
  const pb = String(publisher || "").replace(/[^0-9a-zA-Z가-힣]/g, "");
  const pubOk = (x) => x.length >= 2 && pb.length >= 2 && (pb.includes(x) || x.includes(pb)); // 지은이를 모르는 짧은 제목은 출판사로 맞춤
  const fmt = (ls) => { // 수준(초저~고등)은 한데 묶어 "○○ 수준", 그 뒤에 주제 (주제는 네 개까지)
    const lv = MID_LV.filter((x) => ls.includes(x)), tp = [...new Set(ls.filter((x) => !MID_LV.includes(x) && !MID_HIDE.has(x)))].slice(0, 4);
    return [lv.length ? `${lv.join("·")} 수준` : "", ...tp].filter(Boolean).join(" · ");
  };
  const en = enLabels(title, authors);
  if (en.length) return fmt(en);
  for (const nt of new Set([nT(title), nT(String(title || "").split(/[:：]| - /)[0])])) {
    if (!nt) continue;
    let c = MID_LONG.get(nt);
    if (!c) c = (MID_SHORT.get(nt) || []).filter(([x]) => (x[0] === "@" ? pubOk(x.slice(1)) : au.includes(x) || au.includes(x.replace(/(외|글|원작|원저)$/, "") || x))).map((s) => s[1]).join(""); // 같은 책이 두 줄이면 합쳐서
    if (c) return fmt([...c].map((ch) => MID_LABELS[ch.charCodeAt(0) - 97]).filter(Boolean));
  }
  return "";
}
// 별점 한 줄 (v244): ★ 4.3 별점 12 · 한줄평 3 (없으면 빈 별)
const avgLine = (d) => d?.n ? `<span class="av-st">★</span><b>${Number(d.avg || 0).toFixed(1)}</b><small>별점 ${d.n}${d.nn ? ` · 한줄평 ${d.nn}` : ""}</small>` : `<span class="av-st no">★</span><small>아직 별점이 없어요</small>`;
// 책 정보 창 (v243): 제목 아래 친구들 별점 평균 (없으면 빈 별)
let sAvgKey = "";
async function paintSAvg(isbn, title) {
  const el = $("sAvg"); if (!el) return;
  const k = `${isbn || ""}|${title || ""}`; if (k === sAvgKey) return; sAvgKey = k;
  el.innerHTML = avgLine(null); el.hidden = !title;
  if (!title || PEEK || !sync.myId()) return;
  let d = null; try { d = await sync.bookPage(isbn || "", title, 1, "new"); } catch { d = null; }
  if (sAvgKey !== k || !d?.n) return;
  el.innerHTML = avgLine(d);
}
// 책 정보 창 (v243): 웬디북처럼 항목별 줄 — AR(+뉴) · 수준 · 분야 · 연령 · 주제 · 교(학년)
let sInfoArgs = null, sInfoT = 0, sLex = null; // sLex: 스캔한 책의 렉사일 { isbn, title, lex, can, ref } (v293)
const sInfoLater = () => { clearTimeout(sInfoT); sInfoT = setTimeout(paintSInfo, 30); };
// AR 적기 (v243): 항목 줄 그 자리에서 "[ 2.6 ] 저장 취소"로 바뀌어요. 저장은 원래 AR 저장 길(arEditWire)로
function arInline(e, p, repaint) {
  const t = e.target;
  if (t.closest("[data-arno]")) {
    const dd = t.closest("dd");
    dd.innerHTML = `<span class="bi-edit"><input class="bi-in" type="number" inputmode="decimal" step="0.1" min="0.1" max="14.9" placeholder="예: 2.6" aria-label="AR 지수" /><button type="button" class="bi-save" data-arsave>저장</button><button type="button" class="bi-put" data-arcancel>취소</button></span>`;
    const inp = dd.querySelector(".bi-in"); inp.focus();
    inp.addEventListener("keydown", (k) => { if (k.key === "Enter") { k.preventDefault(); dd.querySelector("[data-arsave]").click(); } });
    return true;
  }
  if (t.closest("[data-arsave]")) {
    const v = t.closest("dd").querySelector(".bi-in").value;
    if (!arNum(v)) { toast("AR 지수는 0.1부터 14.9까지 숫자로 적어 주세요"); t.closest("dd").querySelector(".bi-in").focus(); return true; }
    const x = $(p === "s" ? "sInfo" : "bpInfo")?._x;
    if (x && !x.isbn) { // v497: 바코드 번호가 없는 책(잠수네·직접 적은 책)은 제목 + 작가로 AR 목록에 넣어요
      const k = arNorm(x.title), au = String(Array.isArray(x.authors) ? x.authors[0] || "" : x.authors || "").split(/[,;·]/)[0].trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/).filter((w) => /[a-z]/.test(w)).pop() || "";
      const n = arNum(v);
      sync.arRefPut(k, au, n).then(() => {
        if (AR_REF) { const l = (AR_REF[k] = AR_REF[k] || []); if (!l.some(([a, b]) => a === n && b === au)) l.unshift([n, au]); }
        toast(`AR ${n.toFixed(1)}로 저장했어요`); repaint(); try { renderDayInline(); } catch { /* 달력 아님 */ } lvMomRepaint();
      }).catch(() => toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요"));
      return true;
    }
    $(p + "ArIn").value = v; $(p + "ArOk").click();
    setTimeout(repaint, 600); return true;
  }
  if (t.closest("[data-arcancel]")) { repaint(); return true; }
  return false;
}
// v576: 책 분류(그림책·동화·소설·과학…) — 국립중앙도서관 부가기호·KDC, 영어책은 Open Library 주제를 묶은 것(DB book_meta.genre). 여러 책을 모아서 한 번에 물어봐요
const GEN = new Map(), genCb = new Map(), genQ = new Set(); let genT = 0;
const genKey = (isbn, title) => `${/^\d{10,13}$/.test(String(isbn || "")) ? isbn : ""}|${nT(title)}`;
function genreOf(isbn, title, again) {
  const k = genKey(isbn, title); if (k === "|") return null;
  const g = GEN.get(k); if (g !== undefined) return g;
  if (again) { if (!genCb.has(k)) genCb.set(k, []); genCb.get(k).push(again); }
  if (!GEN.has(k)) { genQ.add(k); clearTimeout(genT); genT = setTimeout(genAsk, 40); }
  return null;
}
function genAsk() {
  const ks = [...genQ].slice(0, 200); if (!ks.length) return;
  ks.forEach((k) => { genQ.delete(k); GEN.set(k, undefined); });
  sync.bookGenres(ks.map((k) => k.split("|"))).then((v) => {
    if (!v) { ks.forEach((k) => GEN.delete(k)); return; }
    const fs = new Set();
    ks.forEach((k, i) => { GEN.set(k, v[i] || ""); (genCb.get(k) || []).forEach((f) => fs.add(f)); genCb.delete(k); });
    fs.forEach((f) => { try { f(); } catch { /* 창이 닫힘 */ } });
  });
  if (genQ.size) genT = setTimeout(genAsk, 40);
}
function paintGenTags(root) {
  const els = root?.querySelectorAll("[data-gk]:not([data-gd])"); if (!els?.length) return;
  const again = () => paintGenTags(root);
  els.forEach((el) => { const [i, ...t] = el.dataset.gk.split("|"); const g = genreOf(i, t.join("|"), again); if (g === null) return; el.dataset.gd = "1"; if (g) el.textContent = g; else el.remove(); });
}
// 항목 줄 HTML: 책 정보 창과 상세보기가 같이 써요. ar = { show, has, val, nu, find, put }
function infoRowsHtml(x, ar, extra = []) {
  const { title, authors, isbn, publisher } = x, en = !isKoTitle(title), rows = [];
  const est = en && ar.show && !ar.has ? enEst(title, ar.again) : null; // v444: 진짜 AR이 없을 때만 잠수네 단계로 추정한 범위
  if (en && ar.show) rows.push(["AR", (ar.has ? `<b class="bi-ar">${esc(ar.val)}</b>` : `${est ? `<span class="bi-est">${esc(est)}</span><small class="bi-ref">추정</small>` : `<span class="bi-und">미정</span>`}${ar.find ? `<a class="bi-find" href="${esc(ar.find)}" target="_blank" rel="noopener">AR 찾기 ↗</a>` : ""}${`<a class="bi-find bi-wendy" href="${esc(wendyUrl(isbn, title))}" data-t="${esc(wendyTerm(isbn, title))}" target="_blank" rel="noopener">웬디북 ↗</a>`}${ar.put ? `<button type="button" class="bi-put" data-arno>적기</button>` : ""}`) + ar.nu]);
  else if (ar.nu) rows.push(["수상", ar.nu]);
  if (en && ar.show && ar.lex) { const L = ar.lex; rows.push(["렉사일", L.txt ? `<b class="bi-lex">${esc(L.txt)}</b>${L.ref ? `<small class="bi-ref">참고값</small>` : ""}${L.edit ? `<button type="button" class="bi-put" data-lexno aria-label="렉사일 고치기">✏️</button>` : ""}` : `<span class="bi-und">미정</span><a class="bi-find" data-lexfind data-t="${esc(title)}" href="https://hub.lexile.com/find-a-book" target="_blank" rel="noopener">렉사일 찾기 ↗</a>${L.edit ? `<button type="button" class="bi-put" data-lexno>적기</button>` : ""}`]); }
  const ml = midLabel(title, authors, publisher), parts = ml ? ml.split(" · ") : [];
  const lv = (parts.find((p) => /수준$/.test(p)) || "").replace(/\s*수준$/, ""), tp = parts.filter((p) => p && !/수준$/.test(p));
  const lx = en ? lvLine(title, authors) : "";
  if (!(en && ar.has) && (lv || lx)) rows.push(["수준", [lv, lx].filter(Boolean).map(esc).join(" · ")]); // 영어책은 AR이 있으면 수준 줄은 빼요
  else if (!en && !lv) { const k = koEst(title, ar.again, x.series); if (k) rows.push(["수준", `<b class="bi-lvest">${esc(k)}</b><small class="bi-ref">추정</small>`]); } // v444: 한글책 수준 추정(잠수네 JK 단계)
  { const g = genreOf(isbn, title, ar.again); if (g) rows.push(["분류", `<span class="bi-gen">${esc(g)}</span><small class="bi-ref">도서관 분류</small>`]); } // v576
  const bf = en ? bftLine(title, authors).split(" · ") : [];
  if (bf[0]) rows.push(["분야", esc(bf[0])]);
  if (bf[1]) rows.push(["연령", esc(bf[1])]);
  if (tp.length) rows.push(["주제", tp.map(esc).join(" · ")]);
  let gs = []; try { gs = tbGrades(isbn || "", title, Array.isArray(authors) ? authors.join(",") : authors); } catch { /* 목록을 아직 못 읽음 */ }
  if (gs.length) rows.push([`<span class="bi-tb" aria-label="교과서">교</span>`, gs.map((g) => (g === "중" ? "중등" : g === "고" ? "고등" : `${g}학년`)).join(" · ")]);
  if (x.intro) rows.push(["추천", `<span class="tg tb">${esc(x.intro)}</span>`]);
  rows.push(...extra);
  if (en && (!BFT || !LV)) Promise.all([bftLoad(), lvLoad()]).then(() => ar.again?.());
  return rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
}
// v444: 추정 단계 — 진짜 값(AR·물꼬방 등)이 없을 때만. 영어는 잠수네 [J숫자] 또는 회원 잠수네 기록에서 모은 J 단계(book_jlv) → AR 범위(jam_ar_est),
// 한글은 잠수네 JK 단계로 만든 수준(book_kolv). 찾는 동안은 비워 두고, 찾으면 again()으로 다시 그림
const EST = new Map(); let JAM_EST = null, jamEstAsk = false;
function enEst(title, again) {
  if (!JAM_EST) { if (!jamEstAsk) { jamEstAsk = true; sync.jamArEst().then((v) => { JAM_EST = v; jamEstAsk = false; if (Object.keys(v).length) again?.(); }); } return null; }
  { // v521: 같은 시리즈(ORT 7단계 등) 책들의 AR 범위가 있으면 그것 먼저 (잠수네 J 범위보다 좁아요)
    const keys = [arNormLast(title), arNorm(title), arNormFull(title)].filter((k) => k && k.length >= 4), mk = "es:" + keys.join("|");
    if (keys.length && !EST.has(mk)) { EST.set(mk, undefined); sync.enSeriesAr(keys).then((v) => { EST.set(mk, v); if (v) again?.(); }); }
    const v = EST.get(mk); if (v) return v.lo === v.hi ? `${v.lo}쯤` : `${v.lo}~${v.hi}쯤`;
  }
  const m = String(title || "").match(JAM_PRE);
  let jk = m && /^j$/i.test(m[1]) && /^\d+$/.test(m[2] || "") ? Number(m[2]) : null;
  if (jk == null) {
    const keys = [arNorm(title), arNormFull(title), arNormLast(title)], mk = "en:" + keys.join("|");
    if (!EST.has(mk)) { EST.set(mk, undefined); sync.bookEst("en", keys).then((v) => { EST.set(mk, v); if (v != null) again?.(); }); return null; }
    jk = EST.get(mk);
  }
  const r = jk != null ? JAM_EST[jk] : null;
  return r ? `${r[0]}~${r[1]}쯤` : null;
}
// v516: 한글책 수준 열쇠 — 제목 전체 · 콜론 앞 · 시리즈(제목에서 숫자 앞 4글자 이상, DB book_kolv의 's:시리즈' 줄). 앞에서부터 먼저 찾은 것
function koKeys(title, series) {
  const t = String(title || ""), a = nT(t), m = a.match(/^([^0-9]{4,})[0-9]/);
  // v521: 숫자 없는 제목(「건방이의 건방진 수련기」)도 시리즈 줄로 · 책 시리즈 이름(「우리 반」)으로도
  // v528: 제목 끝 괄호 속 시리즈(「크리스마스 선물(네버랜드 세계의 걸작 그림책 74)」)도 시리즈로 · 시리즈를 알면 시리즈 수준을 제목보다 먼저 (같은 제목 다른 책 수준이 붙지 않게)
  const pm = t.match(/\(([^()]*\D)\s*#?\s*\d+\s*(?:권|편)?\s*\)\s*$/), s0 = series ? String(series) : pm ? pm[1] : "";
  const s = s0 ? nT(s0.replace(/\s*#?\s*[0-9]+\s*(권|편)?\s*$/, "").replace(/\s*시리즈\s*$/, "")) : "";
  return [...new Set([s.length >= 4 ? "s:" + s : "", a, nT(t.split(/\s*[:：]\s*/)[0]), m ? "s:" + m[1] : a.length >= 4 ? "s:" + a : "", s.length >= 2 ? "s:" + s : "", s.length >= 2 ? s + "시리즈" : ""].filter(Boolean))];
}
function koEst(title, again, series) {
  const t = String(title || ""), keys = koKeys(t, series), mk = "ko:" + keys.join("|");
  if (!EST.has(mk)) { EST.set(mk, undefined); sync.bookEst("ko", keys).then((v) => { EST.set(mk, v); if (v) again?.(); }); return null; }
  return EST.get(mk) || null;
}
function paintSInfo(force) {
  const el = $("sInfo"), x = sInfoArgs; if (!el) return;
  if (force !== true && el.querySelector(".bi-edit") && x === el._x) return; // AR 적는 중이면 그대로
  el._x = x;
  kbTitle("sTitle", x?.isbn, x?.title);
  if (!x?.title) { el.hidden = true; el.innerHTML = ""; return; }
  const arB = $("sArB"), has = !$("sAr").hidden && !arB.hidden;
  const nu = $("sUs").hidden ? "" : `<button type="button" class="bi-nu" data-us aria-label="미국 학교 추천 · 뉴베리">${$("sUs").querySelector("svg, .us-pair")?.outerHTML || ""}</button>`;
  // v292: 스캔 화면에도 렉사일 줄 (미국 학교 추천 목록 참고값이 있으면 그 값, 없으면 "미정 · 렉사일 찾기")
  // v293: 회원이 적은 값을 불러오고, 바코드 있는 책이면 여기서 바로 "적기"
  if (!sLex || sLex.isbn !== (x.isbn || "") || sLex.title !== x.title) {
    let lref = null; try { const i = usHit(x.isbn, x.title, x.authors); if (i >= 0 && US_LEX[i] && US_LEX[i] !== "NP") lref = Number(US_LEX[i]); } catch { /* 목록 없음 */ }
    const c = sLex = { isbn: x.isbn || "", title: x.title, au: Array.isArray(x.authors) ? x.authors[0] || "" : x.authors || "", lex: lref, can: true, ref: lref != null };
    if (c.isbn && !isKoTitle(x.title)) sync.bookLex(c.isbn).then((m) => { if (!m || sLex !== c || m.lex == null) return; Object.assign(c, { lex: m.lex, can: !!m.can, mine: !!m.mine, by: m.by || "", ref: false }); sInfoLater(); }).catch(() => {});
  }
  const lhas = sLex.lex != null;
  const lex = { txt: lhas ? lexTxt(sLex.lex) : "", ref: !!sLex.ref && lhas, edit: !!sLex.isbn && !!sync.myId() && !PEEK && (!lhas || sLex.can || sLex.ref) };
  el.innerHTML = infoRowsHtml(x, { show: !$("sAr").hidden, has, val: arB.textContent.replace(/^AR\s*/, ""), nu, find: $("sArFind").getAttribute("href") || "", lex, put: !!sync.myId(), again: () => { if (sInfoArgs === x) sInfoLater(); } });
  el.hidden = !el.innerHTML;
}
function paintMid(id, title, authors, isbn, publisher) {
  const el = $(id); if (!el) return;
  if (id === "sMid") { sInfoArgs = { title, authors, isbn, publisher }; sInfoLater(); paintSAvg(isbn, title); }
  if (id === "sMid" && title) { // 추천 도서 목록(book_intros)에 있으면 책 정보 표에 "추천" 한 줄 — 창은 먼저 열고 찾는 대로 채움
    const x = sInfoArgs;
    sync.bookIntro(title).then((line) => { if (line && sInfoArgs === x) { x.intro = line.replace(/\s*주제 도서$/, ""); paintSInfo(); } });
  }
  let gs = []; try { gs = tbGrades(isbn || "", title, Array.isArray(authors) ? authors.join(",") : authors); } catch { /* 목록을 아직 못 읽음 */ }
  const s = midLabel(title, authors, publisher);
  el.innerHTML = gs.map((g) => `<span class="tg tb${g === "중" ? " m" : g === "고" ? " h" : ""}">${g === "중" ? "중등" : g === "고" ? "고등" : `${g}학년`} 교과서</span>`).join("") + (s ? `<span class="tg mid">${esc(s)}</span>` : "");
  el.hidden = !gs.length && !s;
}

const $ = (id) => document.getElementById(id);

// ---------- 로그인 · 다른 집 구경 ----------
// 시작하기 전에 로그인을 확인하고 계정 기록과 맞춤 (그동안 첫 화면이 보임)
const AUTH = await sync.boot();
const PARAMS = new URLSearchParams(location.search);
const PEEK_ID = AUTH.user && !AUTH.offline ? PARAMS.get("peek") : null;
let PEEK = PEEK_ID ? await sync.fetchUser(PEEK_ID).catch(() => null) : null;
let PEEK_UID = PEEK_ID || null; // 구경 중인 집 (책 응원을 보낼 곳)
const mem = new Map();
// 엄마 별명(게시판 작성자 이름): null = 아직 없음, undefined = 인터넷 문제로 모름
let PROFILE;
if (AUTH.user && !AUTH.offline) { try { PROFILE = await sync.loadProfile(); } catch { PROFILE = undefined; } }
// v288: 구경할 때는 받은 기록을 글자로 바꿨다가 다시 읽지 않고 그대로 씀 (기록이 많은 집에서 느렸어요)
const memObj = new Map();
function fillMem(d, kid) {
  mem.clear(); memObj.clear();
  const put = (k, v) => { memObj.set(k, v); mem.set(k, ""); };
  put("kbc:kids:v1", d.kids || []);
  if (d.cats) put("kbc:cats:v1", d.cats);
  put("kbc:records:v1", d.records || []);
  put("kbc:journal:v1", d.journal || []);
  if (kid) mem.set("kbc:activeKid", kid);
}
if (PEEK) fillMem(PEEK, PARAMS.get("kid"));
// 구경할 때는 휴대폰에 아무것도 저장하지 않음(메모리에만). 내 기록은 저장하면 계정에도 올라감
const memStore = { getItem: (k) => (memObj.has(k) ? JSON.stringify(memObj.get(k)) : mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { memObj.delete(k); mem.set(k, String(v)); }, removeItem: (k) => { memObj.delete(k); mem.delete(k); } };
const localStore = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => { if (localStorage.getItem(k) === String(v)) return; localStorage.setItem(k, v); sync.touched(k); },
  removeItem: (k) => { if (localStorage.getItem(k) === null) return; localStorage.removeItem(k); sync.touched(k); },
};
let store = PEEK ? memStore : localStore;
const REC_KEY = "kbc:records:v1";
const BONUS = 50; // 독후활동 보너스 포인트
const STAMPS_PER_BOARD = 50;
const BOOK_CATS = ["문학", "자연과학", "사회과학", "역사", "예술", "언어", "기술과학", "철학", "종교", "총류", "기타"];
const SHELVES = { ko: "한글책", en: "영어책", focus: "집중듣기" };
// v288: 잠수네에서 옮긴 기록(ISBN·표지 없음)은 언제 읽은 책인지 표지로 헷갈리지 않게 책장 그림에서 빼고 목록으로만 보여 줘요
const isImp = (r) => !r.isbn && !r.cover;
var SCRAP = "_scrap", scr = { list: null, set: new Set(), at: 0 }; // v310: 내 스크랩 (맨 위에 두어 첫 화면에서도 쓸 수 있게)
function scrKey(k, id) { return `${k}:${id}`; }
const IMP = ":imp";
const shelfName = (k) => SHELVES[k];
const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);

// ---------- 날짜 (한국 시간 기준 YYYY-MM-DD) ----------
const localDay = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return localDay(d); };
const prettyDay = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  const w = "일월화수목금토"[new Date(y, m - 1, d).getDay()];
  const tag = day === daysAgo(0) ? " (오늘)" : day === daysAgo(1) ? " (어제)" : "";
  return `${m}월 ${d}일 ${w}요일${tag}`;
};
const shortDay = (day) => { const [, m, d] = day.split("-").map(Number); return `${m}월 ${d}일`; };
const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

// ---------- 저장소 ----------
// 한 권 = 기록 1개. 여러 날 읽은 내용은 sessions [{from, to, day}] 로 쌓임
// 같은 책을 여러 번 읽기: round = 지금 몇 번째 읽는지, 기록(session)마다 round, 다 읽은 회차는 finishes 에
const roundOf = (r) => r.round || 1;
const roundSessions = (r, n = roundOf(r)) => r.sessions.filter((s) => (s.round || 1) === n);
const readTo = (r) => Math.max(0, ...roundSessions(r).map((s) => s.to || 0));
const timesRead = (r) => (r.finishes || []).length;
// v250: 읽은 횟수 동그라미 색 = 책장 색 (한글책 초록 · 영어책 청록 · 집중듣기 금빛)
const rdKind = (r) => (isFo(r) ? "fo" : shelfOf(r) === "en" ? "en" : "ko");
const MAX_READS_PER_YEAR = 20;
const readsThisYear = (r) => (r.finishes || []).filter((f) => (f.day || "").startsWith(localDay().slice(0, 4))).length;
function migrate(r) {
  if (!r.sessions) {
    const day = r.date ? localDay(new Date(r.date)) : localDay();
    r.sessions = [{ from: r.pageFrom || null, to: r.pageTo || null, day }];
    delete r.pageFrom; delete r.pageTo;
  }
  if (r.done === undefined) {
    r.done = !!(r.totalPages && readTo(r) >= r.totalPages);
    if (r.done) r.doneAt = Date.parse(r.date) || Date.now();
  }
  if (!r.finishes) r.finishes = r.done ? [{ round: roundOf(r), day: r.doneDay || r.sessions.map((x) => x.day).sort().at(-1), at: r.doneAt || 0 }] : [];
  if (!r.bonusRounds) r.bonusRounds = r.bonus ? [1] : [];
  // v529: 한글책 칸에 잘못 들어간 노부영 영어 그림책은 영어책 칸으로
  if (r.shelf === "ko" && /노부영/.test(r.title || "") && /[A-Za-z]/.test(r.title || "")) r.shelf = "en";
  return r;
}
const uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const readJSON = (k, d) => { if (store === memStore && memObj.has(k)) return memObj.get(k) ?? d; try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } };

// ---------- 자녀 ----------
// 모든 기록은 자녀(kid)별로 저장. 화면에는 지금 고른 자녀의 기록만 보여 줌
const KIDS_KEY = "kbc:kids:v1", ACTIVE_KEY = "kbc:activeKid";
let kids = readJSON(KIDS_KEY, []);
let activeKid = store.getItem(ACTIVE_KEY);
if (!kids.some((k) => k.id === activeKid)) activeKid = kids[0]?.id || null;
const saveKids = () => {
  store.setItem(KIDS_KEY, JSON.stringify(kids));
  if (activeKid) store.setItem(ACTIVE_KEY, activeKid); else store.removeItem(ACTIVE_KEY);
};
const mineNow = (x) => !activeKid || !x.kid || x.kid === activeKid;
// v424: 스탬프판 칸 수 — 아이마다·한글책/영어책마다 (기본 50). kid.stampPlan.ko = [[이 스탬프 번호부터, 칸 수], ...]
//  바꾸면 지금 채우는 판부터 새 칸 수, 이미 다 채운 판·졸업장·과수원은 그대로
const stampPlanOf = (k, sh) => { const p = k?.stampPlan?.[sh === "en" ? "en" : "ko"]; return Array.isArray(p) && p.length ? p : [[0, STAMPS_PER_BOARD]]; };
function stampBoards(n, plan) {
  n = Number.isFinite(n) ? Math.max(0, n) : 0; // v508: 숫자가 아니면 판을 끝없이 만들던 것 막기
  const sizeAt = (st) => { let z = STAMPS_PER_BOARD; for (const [f, v] of plan) if (f <= st && v >= 10 && v <= 1000) z = Math.round(v); return z; };
  const done = []; let st = 0;
  for (;;) { const z = sizeAt(st); if (st + z > n) return { done, cur: { start: st, size: z, on: n - st } }; done.push({ start: st, size: z }); st += z; }
}
// 화면에 보이는 판: 방금 다 채운 판은 다음 스탬프 전까지 꽉 찬 채로 보여요
function stampNow(n, plan) {
  const b = stampBoards(n, plan), l = b.done.at(-1);
  return { ...b, view: b.cur.on === 0 && l ? { ...l, on: l.size, idx: b.done.length - 1 } : { ...b.cur, idx: b.done.length } };
}
// 과일 친구: 칸 수를 5단계로 나눠 자라요 (50칸 → 11·21·31·41)
function fruitOf(n, plan) {
  const b = stampNow(n, plan), v = b.view, per = v.size, th = [1, 2, 3, 4].map((i) => Math.round((per * i) / 5) + 1);
  let stage = 0; while (stage < 4 && v.on >= th[stage]) stage++;
  const fr = (i) => ({ idx: i, kind: FRUITS[i % FRUITS.length], lap: Math.floor(i / FRUITS.length) });
  return { b, th, cur: { ...fr(v.idx), stage, on: v.on, per, toNext: stage < 4 ? th[stage] - v.on : per - v.on }, grown: b.done.map((d, i) => ({ ...fr(i), end: d.start + d.size, size: d.size })) };
}
const kidOfNow = () => kids.find((k) => k.id === activeKid) || null;

const tickMemo = new Map(); // v288: 한 번 그리는 동안만 쓰는 계산 기억 (아래 tickGet)
// v292: 내 기록은 sync.js 가 읽고 씀(잠수네 기록은 폰에 가볍게 줄여 둠 — jam.js). 구경할 때는 메모리(memStore)
const recLoad = () => (store === localStore ? sync.loadRecords() : readJSON(REC_KEY, []));
const recSave = () => { if (store === localStore) sync.saveRecords(allRecords); else store.setItem(REC_KEY, JSON.stringify(allRecords)); };
let allRecords = recLoad().map(migrate);
let records = [];
const viewRecords = () => { records = allRecords.filter(mineNow); tickMemo.clear(); };
// 지금 보는 자녀의 기록(records)을 전체 기록에 반영해서 저장
const saveRecords = () => {
  tickMemo.clear();
  for (const r of records) if (!r.kid && activeKid) r.kid = activeKid;
  const ids = new Set(records.map((r) => r.id));
  allRecords = [...records, ...allRecords.filter((r) => !ids.has(r.id) && !mineNow(r))];
  recSave();
};
viewRecords();
saveRecords();

// ---------- 계산 ----------
const sessionPages = (s) => (s.from && s.to ? Math.max(0, s.to - s.from + 1) : s.to || 0);
const pagesOf = (r) => r.sessions.reduce((a, s) => a + sessionPages(s), 0);
const minsOf = (r) => r.sessions.reduce((a, s) => a + (s.minutes || 0), 0);
// 집중듣기는 '들은' 기록: 쪽수·포인트·스탬프·권수에 넣지 않고 시간만 셈
const isFo = (r) => shelfOf(r) === "focus";
// v288: 기록이 아주 많은 집(수천 권)에서 화면 한 번 그릴 때 같은 계산을 수십 번 되풀이해서 느렸어요 → 한 번 그리는 동안만 결과를 기억
const tickGet = (k, f) => { if (!tickMemo.size) queueMicrotask(() => tickMemo.clear()); if (!tickMemo.has(k)) tickMemo.set(k, f()); return tickMemo.get(k); };
const readRecs = () => tickGet("rr", () => records.filter((r) => !isFo(r)));
const pointsOf = (r) => isFo(r) ? 0 : pagesOf(r) + BONUS * (r.bonusRounds || (r.bonus ? [1] : [])).length;
const totalPoints = () => records.reduce((a, r) => a + pointsOf(r), 0);
const pct = (r) => (r.totalPages ? Math.min(100, Math.round((readTo(r) / r.totalPages) * 100)) : 0);
// v571: 읽던 책을 중간에 한 챕터만 들은 기록 (1쪽부터가 아닌 들은 기록) — 진도 막대 대신 「들은 쪽 16쪽 · 30분」
const readIsbns = () => tickGet("ri", () => new Set(records.filter((x) => x.isbn && !isFo(x)).map((x) => x.isbn)));
const partFo = (r) => { if (!isFo(r) || r.done || !r.isbn || !readIsbns().has(r.isbn)) return false; /* 읽은 기록이 있는 책만 — 듣기만 한 책은 늘 진도 막대 */ const ss = roundSessions(r).filter((x) => x.to); return ss.length > 0 && Math.min(...ss.map((x) => x.from || 1)) > 1; };
const heardPg = (r) => roundSessions(r).reduce((a, x) => a + (x.to ? Math.max(0, x.to - (x.from || 1) + 1) : 0), 0);
const heardMin = (r) => roundSessions(r).reduce((a, x) => a + (x.minutes || 0), 0);
const partTxt = (r) => `들은 쪽 ${heardPg(r)}쪽${heardMin(r) ? ` · ${fmtMin(heardMin(r))}` : ""}`;
// 같은 날 같은 책을 여러 번 적었을 때: 이어진 쪽은 한 구간으로, 시간은 더해서 한 줄로
function sessionsText(ss) {
  if (ss.length === 1) return sessionText(ss[0]);
  const rg = [];
  for (const s of ss.filter((x) => x.to).sort((a, b) => (a.from || a.to) - (b.from || b.to))) {
    const f = s.from || s.to, l = rg[rg.length - 1];
    if (l && f <= l[1] + 1) l[1] = Math.max(l[1], s.to); else rg.push([f, s.to]);
  }
  const m = ss.reduce((a, s) => a + (s.minutes || 0), 0);
  return (rg.length ? rg.map(([f, t]) => (f === t ? `${t}쪽` : `${f}~${t}쪽`)).join(", ") : "쪽수 없음") + (m ? ` · ${fmtMin(m)}` : "");
}
const sessionText = (s) => (s.from && s.to ? `${s.from}~${s.to}쪽` : s.to ? `~${s.to}쪽` : "쪽수 없음") + (s.minutes ? ` · ${fmtMin(s.minutes)}` : "");
const firstDay = (r) => r.sessions.map((s) => s.day).sort()[0];
const lastDay0 = (r) => { let m; for (const x of r.sessions) if (x.day && (m === undefined || x.day > m)) m = x.day; return m; };
// v288: 정렬할 때 책마다 수십 번 불려서, 한 번 그리는 동안은 책별로 기억
const lastDay = (r) => { const w = tickGet("ld", () => new WeakMap()); let v = w.get(r); if (v === undefined) { v = lastDay0(r) ?? null; w.set(r, v); } return v ?? undefined; };
// 책장 한 칸에 먼저 보여 주는 권수: 두 줄 (휴대폰 한 줄 4권 · 컴퓨터는 표지를 작게 해서 한 줄 8권)
const WIDE = matchMedia("(min-width: 900px)");
const shelfShow = () => (WIDE.matches ? 12 : 5); // v295: 홈 책장은 칸마다 한 줄만 (휴대폰 5권 · 컴퓨터 12권)
let wishOpen = false; // 나중에 볼 책: 「더 보기」로 펼침
const wlThumbs = (xs) => `<span class="wl-th" aria-hidden="true">${xs.slice(0, 3).map((w) => w.cover ? `<img src="${esc(w.cover)}" alt="" loading="lazy">` : `<i></i>`).join("")}</span>`;
let wishShow = false;
const shelfItems = {}; // 「더 보기」로 여는 책장 화면에 넘길 칸별 목록
// 책장 순서: 마지막으로 읽은 날이 최근인 책부터 (같은 날이면 원래 순서)
const byLastDay = (a, b) => (lastDay(b) || "").localeCompare(lastDay(a) || "");
// v288: 많은 책을 정렬할 때는 날짜를 한 번씩만 뽑아서 정렬 (같은 날이면 원래 순서)
const sortByLastDay = (arr) => arr.map((r, i) => [lastDay0(r) || "", i, r]).sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] < b[0] ? 1 : -1)).map((x) => x[2]);
function progressText(r) {
  const to = readTo(r);
  if (r.done) return `✅ 다 ${isFo(r) ? "들었어요" : "읽었어요"}!${r.totalPages ? ` (${r.totalPages}쪽)` : ""}${timesRead(r) > 1 ? ` · ${timesRead(r)}번 ${isFo(r) ? "들음" : "읽음"}` : ""}`;
  const v = isFo(r) ? "듣" : "읽";
  const nth = roundOf(r) > 1 ? `${roundOf(r)}번째 ${v}는 중 · ` : "";
  if (!to) return nth ? `${roundOf(r)}번째 ${v}기 시작` : "";
  if (partFo(r)) return nth + partTxt(r);
  return nth + (r.totalPages ? `진도율 ${pct(r)}% (${to} / ${r.totalPages}쪽)` : `${to}쪽까지 읽었어요`);
}
const hasHangul = (t) => /[가-힣]/.test(t || "");
// 한글책/영어책 판단: 괄호 안 (책+오디오CD) 같은 서점 설명은 빼고, 한글 글자(×2)와 영어 글자 수를 비교
const koMemo = new Map();
const isKoTitle = (t) => { t = t || ""; let v = koMemo.get(t); if (v === undefined) { v = isKoTitle0(t); if (koMemo.size > 20000) koMemo.clear(); koMemo.set(t, v); } return v; };
// v529: 노부영(제이와이북스 영어 그림책 · 세이펜 · 마더구스 · 수퍼베스트 · 송 애니메이션)은 늘 영어책
const NOBU_RE = /노부영/;
const isKoTitle0 = (t) => {
  t = t || "";
  if (NOBU_RE.test(t) && /[A-Za-z]/.test(t)) return false;
  const core = t.replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}|〈[^〉]*〉|<[^>]*>/g, " ").trim() || t;
  const ko = (core.match(/[가-힣]/g) || []).length, en = (core.match(/[A-Za-z]/g) || []).length;
  return ko * 2 >= en && ko > 0;
};
// v530: 다른 집 블로그·포트폴리오처럼 migrate 안 거친 기록도 노부영은 영어책 칸으로
const shelfOf = (r) => (r.shelf === "ko" && NOBU_RE.test(r.title || "") && /[A-Za-z]/.test(r.title || "") ? "en" : r.shelf || (isKoTitle(r.title) ? "ko" : "en"));
const stampList = (sh) => tickGet("st", () => new Map()).get(sh || "") || tickGet("st", () => new Map()).set(sh || "", stampList0(sh)).get(sh || "");
// v501: 가져온 잠수네 기록은 스탬프·졸업장·과수원에서 빼요 (앱에서 읽고 적은 책만)
const stampJam = (r) => isImp(r) && (!!jamItem(r) || (r.done === true && typeof r.doneDay === "string" && r.date === `${r.doneDay}T12:00:00+09:00` && r.description === ""));
const stampList0 = (sh) => readRecs().filter((r) => (!sh || shelfOf(r) === sh) && !stampJam(r)).flatMap((r) => (r.finishes || []).map((f) => ({ r, at: f.at || 0, round: f.round }))).sort((a, b) => a.at - b.at);

// ---------- UI 유틸 ----------
let toastTimer;
// 책 그림 (책 이모지 대신 우리 그림): BK_B = 꽂힌 책 3권 (책장·시리즈·함께 읽기) · BK_C = 쌓인 책 더미 (읽은 책·가져왔어요)
const BK_B = `<svg class="bk-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="4.5" height="16" rx="1.2" fill="#2F5D3A"/><rect x="8.5" y="3" width="4.5" height="18" rx="1.2" fill="#C89B3C"/><rect x="14.2" y="6" width="4.5" height="15.5" rx="1.2" fill="#B7C9A8" transform="rotate(-14 16.4 21)"/><rect x="4" y="8" width="2.5" height="1.4" rx=".7" fill="#fff" opacity=".7"/><rect x="9.5" y="6" width="2.5" height="1.4" rx=".7" fill="#fff" opacity=".7"/><path d="M2 21.5h20" stroke="#2F5D3A" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const BK_C = `<svg class="bk-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="15.5" width="18" height="5" rx="1.4" fill="#2F5D3A"/><rect x="5" y="10" width="15" height="5" rx="1.4" fill="#C89B3C"/><rect x="4" y="4.5" width="14" height="5" rx="1.4" fill="#B7C9A8" transform="rotate(-5 11 7)"/><path d="M5.5 18h9M7 12.5h8M6.5 7h7" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".75"/></svg>`;
function toast(msg, ms = 2400, html = false) {
  bnSoon(); // v325: 저장 알림 뒤 바나나가 늘었는지 확인
  const t = $("toast");
  // 열린 창(dialog)이 있으면 그 안으로 옮겨서 창 뒤에 가려지지 않게 (v197)
  const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  if (t.parentNode !== host) host.append(t);
  if (html) t.innerHTML = msg; else t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}
function beep() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 1320; g.gain.value = 0.08;
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.09);
    o.onended = () => ac.close();
  } catch { /* 무시 */ }
  navigator.vibrate?.(60);
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 표지가 없거나 못 불러오면 제목 글자로 대신 보여 줌
// Open Library 표지가 안 열리면(사이트 멈춤 등) 같은 ISBN의 Google Books 표지로 한 번 더 (v244)
const gbCover = (src, isbn) => { if (!/covers\.openlibrary\.org/.test(src || "")) return ""; const i = /^\d{10,13}$/.test(isbn || "") ? isbn : (String(src).match(/isbn\/(\d{10,13})/) || [])[1]; return i ? `https://books.google.com/books/content?vid=ISBN${i}&printsec=frontcover&img=1&zoom=1` : ""; };
// v376: 우리 표지 보관함 (책 번호별 200px webp 사본)
const COVER_OWN = "https://eijfdogmyoxvjwmnryct.supabase.co/storage/v1/object/public/covers/";
// v377: 책 표지는 우리 보관함 사본을 먼저 (있는 책 번호 목록을 하루 한 번 받아 둠) — 안 열리면 원래 주소로(data-orig)
const OWN_KEY = "kbc:ownCv:v1";
let OWN = null;
const ownSet = () => OWN || (OWN = (() => { try { const v = JSON.parse(localStorage.getItem(OWN_KEY) || "null"); return new Set(v?.l || []); } catch { return new Set(); } })());
const ownAdd = (isbn) => { ownSet().add(isbn); try { localStorage.setItem(OWN_KEY, JSON.stringify({ d: JSON.parse(localStorage.getItem(OWN_KEY) || "{}").d || "", l: [...OWN] })); } catch { /* 기억만 못 함 */ } };
const cvAttr = (src, isbn) => {
  const i = /^\d{13}$/.test(isbn || "") ? isbn : "";
  if (i && src && !String(src).startsWith(COVER_OWN) && ownSet().has(i)) return `src="${COVER_OWN}isbn/${i}.webp" data-isbn="${i}" data-own="1" data-orig="${esc(src)}"`;
  return `src="${esc(src || "")}"${i ? ` data-isbn="${i}"` : ""}`;
};
const ownIsbn = (im) => { const i = im.dataset.isbn || (String(im.currentSrc || im.src).match(/covers\.openlibrary\.org\/b\/isbn\/(\d{13})/) || [])[1] || ""; return /^\d{13}$/.test(i) && !String(im.src).startsWith(COVER_OWN) ? i : ""; };
// v249: 어느 화면이든 표지가 안 열리면 — Open Library 표지는 Google Books 표지로 한 번 더, 그래도 안 되면 깨진 그림(?) 대신 빈 칸
document.addEventListener("error", (e) => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement)) return;
  if (im.dataset.orig && String(im.src).startsWith(COVER_OWN)) { e.stopPropagation(); const o = im.dataset.orig; im.removeAttribute("data-orig"); im.src = o; return; } // v377: 사본이 안 열리면 원래 주소로
  const own = ownIsbn(im); // v376: 원래 표지가 안 열리면 우리 보관함 사본부터 (그림에 붙은 onerror보다 먼저)
  if (own && !im.dataset.own) { e.stopPropagation(); im.dataset.own = "1"; im.src = COVER_OWN + "isbn/" + own + ".webp"; return; }
  if (im.dataset.olblank && !im.dataset.olb) { e.stopPropagation(); olbKakao(im, im.dataset.isbn); return; } // 빈 OL 표지 · 사본도 없으면 카카오에서
  if (im.hasAttribute("data-fb")) return; // imgOr가 따로 처리하는 그림은 건너뛰어요
  if (!im.dataset.cvTry) { const fb = gbCover(im.src, im.dataset.isbn || ""); im.dataset.cvTry = "1"; if (fb) { im.src = fb; return; } }
  if (im.dataset.cvTry === "2") return;
  im.dataset.cvTry = "2"; im.classList.add("cv-broken"); im.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"; // 투명 그림 → 뒤의 옅은 바탕만 보여요
}, true);
// v376: Open Library "ISBN으로 찾기" 표지는 표지가 없으면 오류 대신 1×1 빈 그림을 줘서 빈 칸으로 남았어요
// → 1×1로 열리면 같은 ISBN으로 카카오 표지를 찾아 바꿔 보여 줘요 (회원 기록은 그대로, 찾은 표지는 이 기기에 기억)
const OLB_KEY = "kbc:olb:v1";
let OLB = null;
const olbMap = () => OLB || (OLB = (() => { try { return JSON.parse(localStorage.getItem(OLB_KEY) || "{}"); } catch { return {}; } })());
const olbWait = new Map();
// v376: 새로 저장한 책 표지를 우리 보관함(covers/isbn/번호.webp)에 사본으로 — 우리 서버(/api/cover)가 받아 주고 폰이 200px로 줄여 올림
const CK_KEY = "kbc:ck:v1";
const ckDone = () => { try { return JSON.parse(localStorage.getItem(CK_KEY) || "[]"); } catch { return []; } };
// v385: 표지를 못 찾은 책 번호 → 날짜 (30일 지나면 다시 찾아봐요)
const CKNO_KEY = "kbc:ckno:v1";
const ckNoMap = () => { try { return JSON.parse(localStorage.getItem(CKNO_KEY) || "{}"); } catch { return {}; } };
const ckNoSkip = (isbn) => { const t = ckNoMap()[isbn]; return !!t && Date.now() - t < 30 * 864e5; };
const ckNo = (isbn) => { const m = ckNoMap(); m[isbn] = Date.now(); const k = Object.keys(m); if (k.length > 2000) for (const x of k.slice(0, k.length - 2000)) delete m[x]; try { localStorage.setItem(CKNO_KEY, JSON.stringify(m)); } catch { /* 기억만 못 함 */ } };
const coverKeep = (isbn, src) => setTimeout(() => coverKeepNow(isbn, src), 4000);
async function coverKeepNow(isbn, src) {
  if (!/^\d{13}$/.test(isbn || "") || !/^https:\/\//.test(src || "") || String(src).startsWith(COVER_OWN)) return;
  const done = ckDone();
  if (done.includes(isbn) || ckNoSkip(isbn)) return;
  const mark = () => { const d = ckDone(); d.push(isbn); try { localStorage.setItem(CK_KEY, JSON.stringify(d.slice(-3000))); } catch { /* 기억만 못 함 */ } };
  {
    try {
      if ((await fetch(COVER_OWN + "isbn/" + isbn + ".webp", { method: "HEAD", cache: "no-store" })).ok) { mark(); ownAdd(isbn); return; } // 이미 있음
      const r = await fetch("/api/cover?u=" + encodeURIComponent(src));
      if (!r.ok) { ckNo(isbn); return; } // v385: 표지가 어디에도 없으면 30일 동안 다시 찾지 않음
      const url = URL.createObjectURL(await r.blob());
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      URL.revokeObjectURL(url);
      if (im.naturalWidth < 20) { ckNo(isbn); return; } // 표지 없음
      const w = Math.min(200, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth), cv = document.createElement("canvas");
      cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, h);
      let b = await new Promise((ok) => cv.toBlob(ok, "image/webp", 0.8));
      if (b && b.type !== "image/webp") b = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.82)); // 아이폰은 webp로 못 만들어서 jpg (이름은 그대로 .webp)
      if (b && b.size < 150000 && await sync.coverPut(`isbn/${isbn}.webp`, b)) { mark(); ownAdd(isbn); }
    } catch { /* 다음에 이 책을 다시 저장할 때 또 해 봐요 */ }
  }
}
// v376: 하루 한 번, 앱을 열고 조금 지나면 — 내 기록의 책 중 우리 책 목록·표지 보관함에 빠진 것을 채움 (한 번에 표지 20권까지)
const BK_DAY = "kbc:bkday:v1";
async function ownDaily() { // v377: 보관함 표지 목록을 하루 한 번 새로
  try { if (JSON.parse(localStorage.getItem(OWN_KEY) || "{}").d === localDay()) return; } catch { /* 새로 받음 */ }
  const l = await sync.coverOwnList().catch(() => null);
  if (!l) return;
  OWN = new Set(l); try { localStorage.setItem(OWN_KEY, JSON.stringify({ d: localDay(), l })); } catch { /* 기억만 못 함 */ }
}
async function bookKeepDaily() {
  if (AUTH.user && !AUTH.offline) await ownDaily();
  if (PEEK || !sync.canUpload() || localStorage.getItem(BK_DAY) === localDay()) return;
  try { localStorage.setItem(BK_DAY, localDay()); } catch { return; }
  const seen = new Set(), list = [];
  for (const r of allRecords) if (/^\d{13}$/.test(r.isbn || "") && r.title && !seen.has(r.isbn)) { seen.add(r.isbn); list.push(r); }
  if (!list.length) return;
  await sync.shareBooks(list.map((r) => ({ isbn: r.isbn, title: r.title, authors: r.authors, publisher: r.publisher, cover: r.cover, pages: r.totalPages }))).catch(() => {});
  const done = new Set(ckDone());
  let n = 0;
  for (const r of list) { if (n >= 20) break; if (done.has(r.isbn) || ckNoSkip(r.isbn) || !/^https:\/\//.test(r.cover || "")) continue; n++; await coverKeepNow(r.isbn, r.cover); }
}
setTimeout(() => { (window.requestIdleCallback || setTimeout)(() => bookKeepDaily()); }, 8000);
function olbKakao(im, isbn) { // 같은 ISBN으로 카카오 표지 찾기 (이 기기에 기억)
  im.dataset.olb = "1";
  const paint = (url) => {
    if (!im.isConnected) return;
    im.removeAttribute("data-fb"); im.onerror = null;
    if (url) { im.src = url; return; }
    // v385: 어디에도 표지가 없는 책 — 빈 네모 대신 책 제목 글자 (imgOr와 같은 모양), 제목이 없으면 옅은 바탕
    if (im.alt) im.replaceWith(Object.assign(document.createElement("div"), { className: im.className, textContent: im.alt }));
    else { im.classList.add("cv-broken"); im.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"; }
  };
  const m = olbMap();
  if (isbn in m) { paint(m[isbn]); return; }
  let p = olbWait.get(isbn);
  if (!p) {
    p = fetch(`/api/book?fast=1&isbn=${isbn}`).then((r) => (r.status === 404 ? {} : r.ok ? r.json() : Promise.reject(r.status)))
      .then((b) => { const url = /^https:\/\//.test(b?.cover || "") ? b.cover : ""; olbMap()[isbn] = url; try { localStorage.setItem(OLB_KEY, JSON.stringify(OLB)); } catch { /* 기억만 못 함 */ } return url; })
      .catch(() => "").finally(() => olbWait.delete(isbn));
    olbWait.set(isbn, p);
  }
  p.then(paint);
}
document.addEventListener("load", (e) => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement) || im.naturalWidth > 2 || im.dataset.olb) return;
  const isbn = (String(im.currentSrc || im.src).match(/covers\.openlibrary\.org\/b\/isbn\/(\d{10,13})/) || [])[1];
  if (!isbn) return;
  im.removeAttribute("data-fb"); im.onerror = null; im.dataset.isbn = isbn; im.dataset.olblank = "1";
  if (/^\d{13}$/.test(isbn) && !im.dataset.own) { im.dataset.own = "1"; im.src = COVER_OWN + "isbn/" + isbn + ".webp"; return; } // 사본이 없으면 error에서 카카오로
  olbKakao(im, isbn);
}, true);
const imgOr = (src, fallback, cls = "", isbn = "", au = "") => src
  ? `<img class="${cls}" ${cvAttr(src, isbn)} alt="${esc(fallback)}" loading="lazy"${gbCover(src, isbn) ? ` data-fb="${esc(gbCover(src, isbn))}"` : ""} onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.removeAttribute('data-fb')}else this.replaceWith(Object.assign(document.createElement('div'),{className:this.className,textContent:this.alt}))">`
  : `<div class="${cls}"${isKoTitle(fallback) ? ` data-cvq="${esc(fallback)}" data-cva="${esc(String(Array.isArray(au) ? au[0] || "" : au || "").split(/[,·]/)[0].trim())}"` : ""}>${esc(fallback)}</div>`;
// v253: 표지 없는 한글책 (잠수네에서 옮긴 기록 등) — 화면에 보이면 제목으로 카카오 책 검색해서 표지만 보여 줘요.
// 회원 기록은 바꾸지 않고, 찾은 표지는 이 기기에 기억해요 (못 찾은 책도 기억해서 다시 묻지 않음)
const CVQ_KEY = "kbc:cvq:v1";
let CVQ = null;
const cvqMap = () => CVQ || (CVQ = (() => { try { return JSON.parse(localStorage.getItem(CVQ_KEY) || "{}"); } catch { return {}; } })());
let cvqSaveT = 0;
const cvqSave = () => { clearTimeout(cvqSaveT); cvqSaveT = setTimeout(() => { try { localStorage.setItem(CVQ_KEY, JSON.stringify(CVQ)); } catch { /* 저장 공간이 차면 기억만 못 함 */ } }, 800); };
const cvqNorm = (t) => String(t || "").normalize("NFKC").toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/[^0-9a-z가-힣]/g, "");
const cvqKey = (t, a) => cvqNorm(t) + "|" + cvqNorm(a);
const cvqPaint = (el, url) => {
  if (!el.isConnected || !url) return;
  const im = document.createElement("img");
  im.className = el.className; im.alt = el.textContent; im.loading = "lazy"; im.decoding = "async"; im.dataset.fb = "1";
  im.onerror = () => { if (im.isConnected) im.replaceWith(el); };
  im.src = url; el.replaceWith(im);
};
const cvqWait = new Map(); // 열쇠 → 같은 책을 기다리는 상자들
const cvqQueue = []; let cvqBusy = 0;
async function cvqLookup(t, a) {
  const n = cvqNorm(t); if (n.length < 2) return "";
  const r = await fetch(`/api/search?src=kakao&q=${encodeURIComponent(String(t).replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim())}`);
  if (!r.ok) throw new Error("search");
  const list = ((await r.json()).results || []).filter((b) => b.cover && cvqNorm(b.title) === n);
  if (!list.length) return "";
  const an = cvqNorm(a);
  const byAu = an ? list.find((b) => (b.authors || []).some((x) => { const xn = cvqNorm(x); return xn && (xn.includes(an) || an.includes(xn)); })) : null;
  return (byAu || list[0]).cover;
}
function cvqPump() {
  while (cvqBusy < 2 && cvqQueue.length) {
    const k = cvqQueue.shift(), w = cvqWait.get(k); if (!w) continue;
    cvqBusy++;
    cvqLookup(w.t, w.a).then((url) => {
      cvqMap()[k] = url; cvqSave();
      for (const el of w.els) cvqPaint(el, url);
    }).catch(() => { /* 다음에 다시 */ }).finally(() => { cvqWait.delete(k); cvqBusy--; setTimeout(cvqPump, 120); });
  }
}
const cvqIO = "IntersectionObserver" in window ? new IntersectionObserver((ents) => {
  for (const e of ents) {
    if (!e.isIntersecting) continue;
    const el = e.target; cvqIO.unobserve(el);
    const t = el.dataset.cvq, a = el.dataset.cva || "", k = cvqKey(t, a);
    const hit = cvqMap()[k];
    if (hit !== undefined) { cvqPaint(el, hit); continue; }
    const w = cvqWait.get(k);
    if (w) w.els.push(el); else { cvqWait.set(k, { t, a, els: [el] }); cvqQueue.push(k); }
  }
  cvqPump();
}, { rootMargin: "200px" }) : null;
let cvqScanT = 0;
const cvqScan = () => {
  cvqScanT = 0;
  for (const el of document.querySelectorAll("[data-cvq]:not([data-cvo])")) {
    el.dataset.cvo = "1";
    const hit = cvqMap()[cvqKey(el.dataset.cvq, el.dataset.cva || "")];
    if (hit) cvqPaint(el, hit); else if (hit === undefined && cvqIO) cvqIO.observe(el);
  }
};
new MutationObserver(() => { if (!cvqScanT) cvqScanT = requestAnimationFrame(cvqScan); }).observe(document.documentElement, { childList: true, subtree: true });
// 표지를 못 불러오면 깨진 그림 대신 빈 상자로
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const setImg = (el, src) => { const fb = gbCover(src); el.onerror = () => { el.onerror = fb ? () => { el.onerror = null; el.src = BLANK; } : null; el.src = fb || BLANK; }; el.src = src || BLANK; };
// 표지 후보를 차례로: 못 불러오거나 1×1 빈 그림(Open Library "표지 없음")이면 다음 후보로
const setImgs = (el, list) => {
  const q = [...new Set(list.filter(Boolean).flatMap((u) => [u, gbCover(u)]).filter(Boolean))];
  const next = () => { const u = q.shift(); el.onload = u ? () => { if (el.naturalWidth < 2) next(); } : null; el.onerror = u ? next : null; el.src = u || BLANK; };
  next();
};

// 포인트 획득 효과
let burstTimer, burstDone;
function burst(n, then) {
  if (!n) { then?.(); return; }
  $("burstN").textContent = `+${n}`;
  $("burst").hidden = false;
  burstDone = () => { clearTimeout(burstTimer); $("burst").hidden = true; burstDone = null; then?.(); maybeReturn(); };
  burstTimer = setTimeout(() => burstDone?.(), 1500);
}
$("burst").addEventListener("click", () => burstDone?.());

// ---------- 탭 ----------
// v302: 자녀 고르기 칸 자리 — 홈에서는 #homeKids(동그라미 4개 위), 다른 탭에서는 원래 자리(머리줄)
function placeKidBar(tab) {
  const kb = $("kidBar"), home = $("homeKids");
  if (tab === "shelf") { if (kb.parentNode !== home) home.prepend(kb); } // v466: 내 책장 탭
  else if (kb.parentNode === home) $("usageBand").before(kb);
}
function go(tab) {
  document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.dataset.tab !== tab));
  document.querySelectorAll(".tabbar button").forEach((b) => b.toggleAttribute("aria-current", b.dataset.go === tab));
  document.querySelectorAll(".tabbar button[aria-current]").forEach((b) => b.setAttribute("aria-current", "page"));
  $("kidBar").classList.toggle("off", tab !== "shelf" && tab !== "port"); // 자녀 고르기는 내 책장·포트폴리오에서만 (v466)
  placeKidBar(tab); // v302: 홈에서는 동그라미 4개 위(내 기록 바로 위), 포트폴리오에서는 맨 위
  if (tab === "stats") { renderStats(); renderBrowse(); renderWeekNotes(); }
  placeYt(tab); // v469: 소식에서는 1년 기록표를 수학 공부 시간 옆으로 (달별 기록표 대신)
  if (tab === "port") { renderCalendar(); if (typeof mtPaint === "function") { if (PEEK) $("myTeams").hidden = true; else mtPaint(); } } // v523: 참가한 팀방은 우리 집에서만
  if (tab === "board") setTimeout(() => renderBoard()); // 게시판 코드가 아래에 있어서 한 박자 뒤에
  setTimeout(() => loadBoardNews()); // 게시판 새 글 표시 (1분에 한 번만 물어봄)
  if (tab === "home") setTimeout(() => { renderPopular(); renderNbRow(); renderShort(); renderNn(); });
  if (tab === "blog") setTimeout(() => renderMyBlog());
  window.scrollTo(0, 0);
  history.replaceState(null, "", location.pathname + location.search + (tab === "home" ? "" : `#${tab}`));
}
document.querySelectorAll(".tabbar button").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
// v551: 포트폴리오 「1년 기록표 · 참가한 팀방」 한 줄 단추 — 하나를 열면 다른 하나는 닫혀요
{
  const fb = $("pfFolds"), tb = $("pfTeamBtn"), mt = $("myTeams");
  const sync1 = () => { for (const b of fb.querySelectorAll("[data-fold]")) { const d = $(b.dataset.fold), on = !!d?.open && d.parentNode === fb.parentNode; b.classList.toggle("on", on); b.setAttribute("aria-expanded", on); } };
  fb.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fold]"); if (!b) return;
    const d = $(b.dataset.fold); if (!d) return;
    const op = !d.open;
    for (const x of fb.querySelectorAll("[data-fold]")) { const y = $(x.dataset.fold); if (y && y !== d && y.parentNode === fb.parentNode) y.open = false; }
    d.open = op; if (op && d.id === "yearTable") setTimeout(() => renderYearTable());
    sync1();
  });
  for (const id of ["yearTable", "myTeams"]) $(id)?.addEventListener("toggle", sync1);
  // 참가한 팀방 단추는 상자가 보일 때만 · 개수와 NEW 표시도 같이
  const mirror = () => { tb.hidden = mt.hidden; $("mtCnt2").textContent = ($("mtCnt").textContent || "").trim(); $("mtNew2").hidden = $("mtNew").hidden; sync1(); };
  new MutationObserver(mirror).observe(mt, { attributes: true, attributeFilter: ["hidden"], subtree: true, childList: true, characterData: true });
  mirror();
}
// v469: 포트폴리오의 「1년 기록표」를 컴퓨터 소식 탭에서는 수학 공부 시간 옆에 펼쳐 보여 줘요 (같은 표를 옮겨 와요)
const ytHome = { p: null, n: null, open: false };
function placeYt(tab) {
  const yt = $("yearTable"); if (!yt) return;
  if (!ytHome.p) { ytHome.p = yt.parentNode; ytHome.n = yt.nextSibling; }
  // 수학 공부 시간이 있으면 그 옆(휴대폰은 아래), 없으면 통계 박스 아래
  const slot = $("mathWrap") && !$("mathWrap").hidden ? $("mathYt") : $("statYt"); if (!slot) return;
  if (tab === "stats") {
    if (yt.parentNode !== slot) { if (yt.parentNode === ytHome.p) ytHome.open = yt.open; slot.appendChild(yt); }
    yt.open = true; setTimeout(() => renderYearTable());
  } else if (yt.parentNode !== ytHome.p) { ytHome.p.insertBefore(yt, ytHome.n); yt.open = ytHome.open; }
}

// ---------- 홈 ----------
const ringSvg = (frac) => {
  const r = 36, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${r}" fill="none" stroke="#E7E8EE" stroke-width="7"/>
    ${frac > 0 ? `<circle cx="42" cy="42" r="${r}" fill="none" stroke="#9DBE10" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * Math.min(1, frac)).toFixed(1)} ${c.toFixed(1)}"/>` : ""}</svg>`;
};

// 읽은 횟수: 책 쌓기 (한 번 = 한 권, 다섯 권까지)
function tallySvg(n) {
  n = Math.max(1, Math.min(n, 5));
  const C = ["#2F5D3A", "#C89B3C", "#B95A26", "#3E6E8E", "#8A5A9E"], h = n * 5 - 1;
  let body = "";
  for (let i = 0; i < n; i++) body += `<rect x="${i % 2 ? 2 : 1}" y="${h - (i + 1) * 5 + 1}" width="${i % 2 ? 14 : 16}" height="4" rx="1" fill="${C[i]}"/>`;
  return `<svg class="tally" viewBox="0 0 18 ${h}" width="18" height="${h}" aria-hidden="true">${body}</svg>`;
}
const cardHtml = (r) => `
    <li data-id="${r.id}" tabindex="0" role="button" aria-label="${esc(r.title)} 기록 보기${timesRead(r) ? ` · ${timesRead(r)}번 읽음` : ""}" title="${esc(r.title)}">
      ${imgOr(r.cover, r.title, "cover", r.isbn, r.authors)}
      ${r.done || timesRead(r) || partFo(r) ? "" : r.totalPages ? `<div class="pbar"><i style="width:${pct(r)}%"></i></div>` : ""}
      ${timesRead(r) ? `<i class="sib-n rd-n ${rdKind(r)}" title="${timesRead(r)}번 ${isFo(r) ? "들음" : "읽음"}">${timesRead(r)}</i>` : ""}
      ${(() => { const u = usHit(r.isbn, r.title, r.authors); return u >= 0 ? `<span class="us-badge" aria-label="${usMarkName(u)}">${usMark(u, 18)}</span>` : ""; })()}
      ${kbHit(r.isbn, r.title) ? `<span class="kb-badge">${kbMark(r.isbn, r.title)}</span>` : ""}
      ${r.home ? `<span class="home-badge" aria-label="우리 집 책장에 있는 책"><svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M6 1.2 1 5.6h1.6V11h2.9V7.6h1V11h2.9V5.6H11z" fill="currentColor"/></svg></span>` : ""}
    </li>`;

function render() {
  const month = localDay().slice(0, 7);
  const inMonth = (r, m) => r.sessions.some((s) => s.day.startsWith(m));
  // 숫자 링
  const monthN = readRecs().filter((r) => inMonth(r, month)).length;
  const frOf = (sh) => fruitOf(stampList(sh).length, stampPlanOf(kidOfNow(), sh)).cur;
  const pts = totalPoints();
  $("ringMonth").innerHTML = ringSvg(0) + `<b>${monthN}<small>권</small></b>`;
  for (const [sh, id] of [["ko", "ringStampKo"], ["en", "ringStampEn"]]) { const c = frOf(sh); $(id).innerHTML = ringSvg(c.on / c.per) + `<b>${c.on}<small>/${c.per}</small></b>`; }
  // 스탬프판 바로 가기 줄 (홈 내 책장 위 · 소식 통계 위)
  for (const id of ["stampStripH", "stampStripS"]) {
    const el = $(id); if (!el) continue; el.hidden = false;
    if (id === "stampStripH") $("rpStrip").hidden = !!PEEK || !records.length; // v414: 독서 리포트
    if (id === "stampStripH") $("esStrip").hidden = !!PEEK; // v372: 로그인 확인 전에 그려져도 보이게 (로그인 안 했으면 책장 안에서 안내)
    el.querySelector(".ss-t").innerHTML = `<i class="ss-medal">🏅</i> 스탬프판`;
    for (const n of el.querySelectorAll(".ss-n")) { const c = frOf(n.dataset.sh); n.innerHTML = `${fruitSvg(c.kind.k, c.stage, c.lap, "ss-fr")}<span>${n.dataset.sh === "en" ? "영어책" : "한글책"} <b>${c.on}</b>/${c.per}</span>`; }
  }
  $("ringPoint").innerHTML = ringSvg(0) + `<b style="font-size:${pts >= 10000 ? 16 : 19}px">${pts.toLocaleString()}</b>`;

  renderTbCard();
  // 요즘 읽는 중
  const reading = records.filter((r) => !r.done && !r.stopped && r.sessions.some((s) => s.to)).sort((a, b) => lastDay(b).localeCompare(lastDay(a)));
  $("readingHead").textContent = `📖 요즘 읽는 중 (${reading.length})`;
  $("reading").innerHTML = reading.map((r) => `
    <button type="button" class="read-card" data-id="${r.id}">
      ${r.cover ? `<div class="bgimg" style="background-image:url('${esc(r.cover)}')"></div>` : ""}
      <div>
        <b>${esc(r.title)}${kbMark(r.isbn, r.title)}</b>
        <p>#${shelfName(shelfOf(r))}${r.category ? ` #${esc(r.category)}` : ""}</p>
        <p>${dayDiff(firstDay(r), localDay()) + 1}일 째 읽는 중</p>
        <p>${partFo(r) ? esc(partTxt(r)) : r.totalPages ? `진도율 : ${pct(r)}% (${readTo(r)} / ${r.totalPages})` : `${readTo(r)}쪽까지 읽었어요`}</p>
        ${r.totalPages && !partFo(r) ? `<div class="bar"><i style="width:${pct(r)}%"></i></div>` : ""}
      </div>
      ${imgOr(r.cover, r.title, "rc-cover", r.isbn, r.authors)}
    </button>`).join("");

  // 책장
  const filter = $("monthFilter");
  // v288: 달마다 책 수를 한 번에 셈 (예전엔 달마다 전체 기록을 다시 훑었어요)
  const monthCnt = new Map();
  for (const r of records) for (const m of new Set(r.sessions.map((x) => x.day.slice(0, 7)))) monthCnt.set(m, (monthCnt.get(m) || 0) + 1);
  const months = [...monthCnt.keys()].sort().reverse();
  const cur = filter.value || "all";
  const homeN = records.filter((r) => r.home).length;
  filter.innerHTML = `<option value="all">전체 (${records.length})</option>` +
    (homeN || cur === "home" ? `<option value="home">우리 집 책장 (${homeN})</option>` : "") +
    months.map((m) => `<option value="${m}">${m.replace("-", "년 ")}월 (${monthCnt.get(m) || 0})</option>`).join("");
  filter.value = months.includes(cur) || cur === "home" ? cur : "all";
  const list = filter.value === "all" ? records : filter.value === "home" ? records.filter((r) => r.home) : records.filter((r) => inMonth(r, filter.value));
  // 나중에 볼 책: 기록을 시작한 책은 저절로 빠짐
  {
    let all = wishAll();
    const done = (w) => w.t !== "libcfg" && w.kid === (activeKid || null) && (w.isbn ? records.some((r) => r.isbn === w.isbn) : records.some((r) => r.title === w.title));
    if (!PEEK && all.some(done)) { all = all.filter((w) => !done(w)); store.setItem(WISH_KEY, JSON.stringify(all)); }
    const mine = PEEK ? [] : all.filter((w) => !w.t && w.kid === (activeKid || null));
    paintLibStrip(all);
    { const wc = $("wishCard"); wc.hidden = !mine.length; // v516: 책장 아래 한 줄 카드, 누르면 아래에 펼침
      if (mine.length) wc.innerHTML = `${ico("bookmark")}<span class="wl-tx"><b>나중에 볼 책 ${mine.length}권</b><small>${wishShow ? "접기" : "담아 둔 책 모아 보기"}</small></span>${wlThumbs(mine)}<span class="wl-go" aria-hidden="true">${wishShow ? "⌃" : "›"}</span>`;
      wc.classList.toggle("on", wishShow); $("wlDuo").hidden = wc.hidden && $("libStrip").hidden; }
    $("wishSec").hidden = !mine.length || !wishShow;
    $("countWish").textContent = `${mine.length}권`;
    let wm = $("moreWish");
    if (!wm) {
      wm = document.createElement("button"); wm.type = "button"; wm.id = "moreWish"; wm.className = "shelf-more side";
      $("shelfWish").before(wm);
      wm.addEventListener("click", () => { wishOpen = !wishOpen; render(); });
    }
    wm.hidden = mine.length <= shelfShow();
    wm.textContent = wishOpen ? "접기 ‹" : "더 보기 ›";
    $("shelfWish").innerHTML = (wishOpen ? mine : mine.slice(0, shelfShow())).map((w) => `<li data-w="${esc(w.id)}" tabindex="0" role="button" title="${esc(w.title)}" aria-label="${esc(w.title)} · 나중에 볼 책">${imgOr(w.cover, w.title, "cover")}<span class="wish-badge" aria-hidden="true"></span></li>`).join("");
  }
  for (const [key, suffix] of [["ko", "Ko"], ["en", "En"], ["focus", "Fo"]]) {
    const all = sortByLastDay(list.filter((r) => shelfOf(r) === key));
    const items = all.filter((r) => !isImp(r)), imp = all.filter(isImp);
    // 칸마다 한 줄만 먼저 보여 주고 나머지는 「더 보기」(칸 제목 오른쪽)로
    shelfItems[key] = items; shelfItems[key + IMP] = imp;
    $("shelf" + suffix).innerHTML = items.slice(0, shelfShow()).map(cardHtml).join("");
    let more = $("more" + suffix);
    if (!more) {
      more = document.createElement("button"); more.type = "button"; more.id = "more" + suffix; more.className = "shelf-more side";
      $("shelf" + suffix).before(more);
      more.addEventListener("click", () => openShelfPage(key));
    }
    more.hidden = items.length <= shelfShow();
    more.textContent = "더 보기 ›";
    let impB = $("imp" + suffix);
    if (!impB) {
      impB = document.createElement("button"); impB.type = "button"; impB.id = "imp" + suffix; impB.className = "shelf-more shelf-imp";
      $("shelf" + suffix).after(impB);
      impB.addEventListener("click", () => openShelfPage(key + IMP));
    }
    impB.hidden = !imp.length;
    impB.innerHTML = `${ico("list")} 잠수네에서 옮긴 기록 ${imp.length.toLocaleString()}권 · 목록 보기 ›`;
    $("shelf" + suffix).hidden = !items.length && !!imp.length;
    $("count" + suffix).textContent = `${all.length.toLocaleString()}권`;
    $("empty" + suffix).hidden = all.length > 0;
  }

  { // v426: 아이 책장이 텅 비었을 때 첫 책 안내 (과수원 바나나가 빈 책장 옆에서 기다려요)
    const fb = !PEEK && kids.length > 0 && records.length === 0;
    $("fbCard").hidden = !fb;
    for (const x of ["emptyKo", "emptyEn", "emptyFo"]) if (fb) $(x).hidden = true;
    if (fb) {
      const k = kids.find((x) => x.id === activeKid);
      $("fbT").textContent = `${k?.nick ? k.nick + " " : ""}책장이 아직 비어 있어요`;
      if (!$("fbBan").firstChild) $("fbBan").innerHTML = fruitSvg("banana", 4, 0, "fb-svg");
    }
  }
  if (!document.querySelector('.tab[data-tab="port"]').hidden) renderCalendar();
  if (!document.querySelector('.tab[data-tab="stats"]').hidden) renderStats();
  if ($("dayDialog").open && openDayKey) fillDay(openDayKey);
  if ($("shelfPage").open) paintShelfPage();
}
$("monthFilter").addEventListener("change", render);
WIDE.addEventListener("change", () => render());

// ---------- 책장 전체 보기: 「더 보기」로 여는 화면 (표지·목록 · 정렬 · 페이지 번호) ----------
const SP_VIEW_KEY = "kbc-shelf-view";
let spKey = "ko", spPageNo = 1, spSortBy = "recent", spQ = "";
const spNorm = (t) => String(t || "").toLowerCase().replace(/^\s*\[[^\]]*\]\s*/, "").replace(/[\s.,:;!?'"·\-()]/g, "");
// v479: 잠수네 한글책도 제목 앞에 단계 [JK5] (영어책은 제목에 [J4]가 원래 붙어 있어요)
const spTitle = (r) => { const t = String(r.title || ""), lv = String(r.srcLevel || ""); return lv && !/^\s*\[/.test(t) ? `[${lv}] ${t}` : t; };
const spPer = () => (WIDE.matches ? 48 : 24);
const spView = () => { try { return localStorage.getItem(SP_VIEW_KEY) === "l" ? "l" : "g"; } catch { return "g"; } };
function openShelfPage(key) {
  spKey = key; spPageNo = 1; spSortBy = "recent"; $("spSort").value = "recent"; spQ = ""; $("spQ").value = "";
  paintShelfPage();
  $("shelfPage").showModal();
  $("shelfPage").querySelector(".page-in").scrollTop = 0;
}
function spSorted() {
  let items = [...(shelfItems[spKey] || [])];
  const q = spNorm(spQ); if (q) items = items.filter((r) => spNorm(r.title).includes(q) || spNorm(r.series).includes(q)); // v479: 제목·시리즈로 찾기
  if (spSortBy === "title") { const co = new Intl.Collator("ko"); items.sort((a, b) => co.compare(String(a.title || ""), String(b.title || ""))); }
  else if (spSortBy === "score") items.sort((a, b) => (b.score || 0) - (a.score || 0) || byLastDay(a, b));
  else return sortByLastDay(items);
  return items;
}
const spStatus = (r) => {
  const fo = isFo(r), d = lastDay(r);
  const st = r.done ? `다 ${fo ? "들음" : "읽음"}${timesRead(r) > 1 ? ` · ${timesRead(r)}번` : ""}` : r.totalPages && !partFo(r) ? `${fo ? "듣는" : "읽는"} 중 · ${pct(r)}%` : `${fo ? "듣는" : "읽는"} 중`;
  return d ? `${st} · ${isImp(r) ? `${d.slice(0, 4)}년 ` : ""}${shortDay(d)}` : st; // 잠수네 기록은 언제 읽었는지 알 수 있게 해까지
};
function paintShelfPage() {
  const items = spSorted(), per = spPer(), pages = Math.max(1, Math.ceil(items.length / per));
  spPageNo = Math.min(Math.max(1, spPageNo), pages);
  const imp = spKey.endsWith(IMP), s = (spPageNo - 1) * per, part = items.slice(s, s + per), v = imp ? "l" : spView();
  $("spView").hidden = imp;
  const f = $("monthFilter").value;
  $("spHead").textContent = `${SHELVES[spKey.replace(IMP, "")] || ""}${imp ? " · 잠수네에서 옮긴 기록" : ""} · ${items.length.toLocaleString()}권${f === "home" ? " (우리 집 책장)" : f !== "all" ? ` (${f.replace("-", "년 ")}월)` : ""}`;
  [...$("spView").children].forEach((b) => { b.classList.toggle("on", b.dataset.v === v); b.setAttribute("aria-pressed", String(b.dataset.v === v)); });
  $("spList").className = v === "l" ? "sp-list" : "shelf sp-grid";
  $("spList").innerHTML = v === "l"
    ? part.map((r) => `<li data-id="${r.id}" tabindex="0" role="button">${isImp(r) ? "" : imgOr(r.cover, r.title, "sp-cv", r.isbn, r.authors)}<span class="sp-t"><b>${esc(spTitle(r))}<i class="gn-t" data-gk="${esc(genKey(r.isbn, r.title))}"></i></b><small>${esc(spStatus(r))}</small></span>${r.score ? `<span class="sp-st" aria-label="별점 ${r.score}점">${"★".repeat(r.score)}</span>` : ""}</li>`).join("")
    : part.map(cardHtml).join("");
  if (v === "l") paintGenTags($("spList")); // v576: 목록 보기 제목 옆 작은 분류
  // 페이지 번호: 처음 · 지금 앞뒤 · 끝 (사이는 …)
  const show = [...new Set([1, spPageNo - 1, spPageNo, spPageNo + 1, pages])].filter((x) => x >= 1 && x <= pages).sort((a, b) => a - b);
  let h = "", last = 0;
  for (const x of show) { if (x - last > 1) h += `<span class="gap">…</span>`; h += `<button type="button" data-p="${x}"${x === spPageNo ? ' class="on" aria-current="page"' : ""}>${x}</button>`; last = x; }
  $("spPages").innerHTML = pages > 1 ? `<button type="button" data-p="${spPageNo - 1}" aria-label="이전 쪽"${spPageNo === 1 ? " disabled" : ""}>‹</button>${h}<button type="button" data-p="${spPageNo + 1}" aria-label="다음 쪽"${spPageNo === pages ? " disabled" : ""}>›</button>` : "";
  $("spCnt").textContent = items.length ? `${s + 1}~${Math.min(items.length, s + per)}권 / ${items.length}권` : spQ.trim() ? "찾는 책이 없어요" : "책이 없어요";
}
$("spClose").addEventListener("click", () => $("shelfPage").close());
$("spView").addEventListener("click", (e) => {
  const b = e.target.closest("[data-v]"); if (!b) return;
  try { localStorage.setItem(SP_VIEW_KEY, b.dataset.v); } catch { /* 이번만 */ }
  paintShelfPage();
});
$("spSort").addEventListener("change", () => { spSortBy = $("spSort").value; spPageNo = 1; paintShelfPage(); });
$("spQ").addEventListener("input", () => { spQ = $("spQ").value; spPageNo = 1; paintShelfPage(); });
$("spPages").addEventListener("click", (e) => {
  const b = e.target.closest("[data-p]"); if (!b || b.disabled) return;
  spPageNo = Number(b.dataset.p); paintShelfPage();
  $("shelfPage").querySelector(".page-in").scrollIntoView({ block: "start" }); $("shelfPage").scrollTop = 0;
});
$("spList").addEventListener("click", (e) => { const i = e.target.closest("[data-id]")?.dataset.id; if (i) openView(i); });
$("spList").addEventListener("keydown", (e) => { if (e.key === "Enter") { const i = e.target.closest("[data-id]")?.dataset.id; if (i) openView(i); } });
{
  const openWish = (e) => { const id = e.target.closest("[data-w]")?.dataset.w; const w = id && wishAll().find((x) => x.id === id); if (w) openBookInfo(w.isbn, w.title, w.authors, w.cover); };
  $("shelfWish").addEventListener("click", openWish);
  $("shelfWish").addEventListener("keydown", (e) => { if (e.key === "Enter") openWish(e); });
}
for (const id of ["shelfKo", "shelfEn", "shelfFo", "reading"]) {
  const pick = (e) => e.target.closest("[data-id]")?.dataset.id;
  $(id).addEventListener("click", (e) => { const i = pick(e); if (i) openView(i); });
  $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { const i = pick(e); if (i) openView(i); } });
}
$("ringStampKoBtn").addEventListener("click", () => openStamp(null, "ko"));
$("ringStampEnBtn").addEventListener("click", () => openStamp(null, "en"));
for (const id of ["stampStripH"]) $(id).addEventListener("click", (e) => { const n = e.target.closest(".ss-n"); openStamp(null, n?.dataset.sh || "ko"); });

// ---------- 1) 스캔 후 책 정보 시트 ----------
let sheet = null; // { isbn, book, existing, fo }
// 같은 책이라도 "읽은 기록"과 "집중듣기 기록"은 따로 둬요 (영어책은 듣고 나서 또 읽기도 하니까)
const recsOf = (isbn) => { const all = isbn ? records.filter((r) => r.isbn === isbn) : []; return { read: all.find((r) => !isFo(r)) || null, fo: all.find(isFo) || null }; };
const bookOfRec = (r) => (r ? { title: r.title, authors: r.authors ? [r.authors] : [], publisher: r.publisher, category: r.category, pages: r.totalPages, cover: r.cover, description: r.description } : null);
// 교과서 수록도서에서 열 때(info): 기록하기 없이 책 소개 + 읽은 친구들 별점만
function sheetMode(info) {
  $("sSnu").hidden = true; usChip(-1);
  $("sSelf").hidden = $("sNote").hidden = $("sOk").hidden = $("sTiming").hidden = info;
  $("sRates").hidden = !info; if (info) $("sRates").innerHTML = `<small>읽은 친구들의 별점을 불러오는 중…</small>`;
}
// 같은 시리즈 책: 권 번호 순으로 옆으로 넘겨 보기 (✓ 우리 아이가 읽은 책 · 노란 테두리 = 지금 보는 책)
const serName = (s) => String(s || "").replace(/\s*\d+\s*(권|편)?\s*$/, "").trim();
async function paintSeries(el, series, isbn, title) {
  if (el.id === "sSeries") { $("sSerBtn").hidden = !series || !sync.myId(); el.classList.remove("open"); if (series) $("sSerBtn").innerHTML = `<b>${esc(serName(series))}</b> 시리즈 <span class="s-ser-go" aria-hidden="true">›</span>`; } // v243: 책 정보 창은 시리즈 이름만, 누르면 펼쳐요
  if (!series || !sync.myId()) { el.hidden = true; return; }
  const tok = (el._tok = (el._tok || 0) + 1);
  el.hidden = false;
  el.innerHTML = `<h4>${BK_B} 같은 시리즈 <small>· ${esc(serName(series))}</small></h4><small class="muted">불러오는 중…</small>`;
  let list = []; try { list = await sync.seriesBooks(series); } catch { list = null; }
  if (tok !== el._tok) return;
  if (!list) { el.innerHTML = `<h4>${BK_B} 같은 시리즈</h4><small class="muted">인터넷에 연결돼 있을 때 볼 수 있어요</small>`; return; }
  const norm = (t) => String(t || "").replace(/\s+/g, "");
  const myIsbn = new Set(records.map((r) => r.isbn).filter(Boolean)), myT = new Set(records.map((r) => norm(r.title))); // v362
  const mine = (b) => (b.isbn && myIsbn.has(b.isbn)) || myT.has(norm(b.title));
  const cur = (b) => (isbn && b.isbn === isbn) || (!b.isbn && norm(b.title) === norm(title));
  el._list = list;
  el.innerHTML = `<h4>${BK_B} 같은 시리즈 <small>· ${esc(serName(series))}${list.length ? ` · ${list.length}권` : ""}</small></h4>` + (list.length > 1 || (list.length === 1 && !cur(list[0]))
    ? `<div class="ser-row">${list.map((b, i) => `<button type="button" class="ser-it${cur(b) ? " me" : ""}" data-si="${i}"${b.isbn ? "" : " disabled"} title="${esc(b.title)}"><span class="ser-cv">${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy" onerror="this.remove()">` : ""}${b.no != null ? `<i class="ser-no">${b.no}</i>` : ""}${mine(b) ? `<i class="ser-ck">✓</i>` : ""}</span><span class="ser-t">${esc(b.title)}</span></button>`).join("")}</div><small class="muted ser-help">✓ ${PEEK ? "이 집 아이가" : "우리 아이가"} 읽은 책 · 노란 테두리 = 지금 보는 책</small>`
    : `<small class="muted">같은 시리즈 책을 회원들이 기록하면 여기에 모여요. 시리즈 이름은 "✏️ 제목·시리즈 고치기"로 적을 수 있어요.</small>`);
}
// 책 정보 화면: 시리즈 정보가 없으면 제목·소개 글을 보고 "시리즈인가요?" 물어보기
function sheetSerGuess(isbn, title, desc) {
  const g = guessSeries(title, desc), el = $("sSeries");
  if (!g || serNoList().includes(isbn || title)) return;
  el._guess = { isbn, ...g }; el.hidden = false;
  el.innerHTML = `<div class="ser-sug"><span>${BK_B} 시리즈인가요? <b>${esc(g.name)}</b>${g.no ? ` ${esc(g.no)}권` : ""}</span><button type="button" class="ss-yes" data-sy>맞아요</button><button type="button" class="ss-no" data-sn>아니에요</button></div>`;
}
$("sSerBtn").addEventListener("click", () => { const on = $("sSeries").classList.toggle("open"); $("sSerBtn").classList.toggle("on", on); if (on) $("sSeries").scrollIntoView({ block: "nearest", behavior: "smooth" }); });
$("sSeries").addEventListener("click", (e) => {
  const g = $("sSeries")._guess;
  if (e.target.closest("[data-sn]") && g) {
    try { localStorage.setItem(SER_NO_KEY, JSON.stringify([...serNoList(), g.isbn || g.title].slice(-300))); } catch {}
    $("sSeries").hidden = true; $("sSeries")._guess = null; return;
  }
  if (!e.target.closest("[data-sy]") || !g || !sheet) return;
  const series = `${g.name}${g.no ? ` ${g.no}` : ""}`.slice(0, 100), title = g.title.slice(0, 200);
  if (sheet.book) sheet.book = { ...sheet.book, title, series };
  for (const r of [sheet.existing, sheet.fo]) if (r) { r.title = title; r.series = series; }
  if (sheet.existing || sheet.fo) saveRecords();
  $("sTitle").textContent = title;
  $("sSeries")._guess = null;
  if (g.isbn) sync.fixBookTitle(g.isbn, title, series).then(() => toast("시리즈로 등록했어요 · 같은 책을 찍는 회원에게도 보여요", 2600)).catch(() => {});
  paintSeries($("sSeries"), series, g.isbn, title);
});
for (const id of ["sSeries", "vSeriesBox", "bpSeries"]) $(id).addEventListener("click", (e) => {
  const b = e.target.closest("[data-si]"); if (!b || b.disabled) return;
  const it = $(id)._list?.[Number(b.dataset.si)]; if (!it?.isbn) return;
  if (b.classList.contains("me")) return;
  $(id).closest("dialog")?.close();
  setTimeout(() => openSheet(it.isbn, null, { info: true, title: it.title, author: "", cover: it.cover || "" }), 50);
});
// 이 책을 읽은 친구들: 별점 평균 + 생각 (엄마 별명·얼굴 · 아이 학년 · 누르면 그 집 블로그)
function ratesHtml(d, full = false) {
  const notes = (d.notes || []).map((x) => `<li><div class="sr-who">${x.uid ? `<button type="button" class="sr-mom" data-u="${esc(x.uid)}" data-kid="${esc(x.kid || "")}">${avatar(x.nick || "친구", x.face, "av xs")}<b>${esc(x.nick || "친구")}</b></button>` : `<b>친구</b>`}${x.grade ? `<small>${esc(x.grade)}</small>` : ""}${x.score ? starsHtml(Number(x.score)) : ""}</div><span>${esc(plainText(x.note || ""))}</span></li>`).join("");
  return `<h4>이 책을 읽은 친구들</h4>` + (d.n
    ? `<div class="sr-avg">${starsHtml(Number(d.avg))}<b>${Number(d.avg).toFixed(1)}</b><small>${d.n}명이 별점을 줬어요${d.readers > d.n ? ` · 읽은 친구 ${d.readers}명` : ""}</small></div>`
    : `<p class="sr-none">${d.readers ? `읽은 친구 ${d.readers}명 · 아직 별점이 없어요` : "아직 이 책을 읽은 친구가 없어요"}</p>`) +
    (notes ? `<ul class="sr-notes">${notes}</ul>` : "") +
    (!full && (d.nn || 0) > (d.notes || []).length ? `<button type="button" class="sr-more" data-more>생각 더 보기 (모두 ${d.nn}개)</button>` : "");
}
async function fillRates(el, isbn, title, limit = 5) {
  const tok = (el._tok = (el._tok || 0) + 1);
  el._q = [isbn, title];
  let d = null;
  try { d = await sync.bookRatings(isbn, title, limit); } catch { d = null; }
  if (tok !== el._tok || el.hidden) return;
  if (!d) { el.innerHTML = `<small>읽은 친구들의 생각은 로그인하고 인터넷에 연결돼 있을 때 볼 수 있어요</small>`; return; }
  el.innerHTML = ratesHtml(d, limit >= 20);
}
const paintRates = (isbn, title) => fillRates($("sRates"), isbn, title);
for (const id of ["sRates", "vRates"]) $(id).addEventListener("click", (e) => {
  const el = $(id);
  if (e.target.closest("[data-more]")) { e.target.closest("[data-more]").disabled = true; fillRates(el, ...(el._q || ["", ""]), 20); return; }
  const m = e.target.closest(".sr-mom[data-u]"); if (!m) return;
  el.closest("dialog")?.close();
  openMom(m.dataset.u, { tab: "sh", kid: m.dataset.kid });
});
// 스캔 시트: 영어책이면 AR 지수(회원이 적은 값)와 AR 찾아보기
// AR 찾아보기는 크게, 나중에 볼 책은 그 옆에 작게
// AR 배지 + "AR 적기": 읽은 기록이 없어도 책의 AR 값만 남길 수 있어요 (p = "s" 스캔 시트, "bp" 책 페이지)
const arBadge = (p, ar) => {
  const b = p === "s" ? $("sArB") : $("bpAr");
  b.hidden = !ar; if (ar) b.textContent = `AR ${Number(ar).toFixed(1)}`;
  $(p + "ArEd").textContent = ar ? "✏️ 고치기" : "✏️ AR 적기";
  if (p === "s") $("sWendy").hidden = !!ar || !$("sWendyA").getAttribute("href");
  if (p === "s") $("sArNo").hidden = !!ar || $("sAr").hidden; // v243: 책 정보 창은 AR 없으면 한 줄만 → 책 페이지에서 찾고 적기
};
const arCur = {}; // 지금 열려 있는 책: { s: { isbn, ar }, bp: { isbn, ar } }
// 누가 찾아 줬는지 · 🙏 (처음 적은 엄마와 관리자만 「고치기」)
const arMetaCache = new Map();
const arCredHtml = (m) => !m?.by && !m?.by_me ? "" : `<span>${m.by_me ? "내가 찾아 적었어요" : `${esc(m.by)}님이 찾아 주셨어요`}</span>`; // v244: 🙏(고마워요)는 뺐어요
// AR이 이미 보이는 책 (v238): 회원이 적은 값·참고값이 있으면 관리자·처음 적은 사람 말고는 찾기·적기를 숨기고 "알려 주기"만
const arRepBtn = (p) => `<button type="button" class="ar-rep" data-arrep="${p}">AR이 다른가요? 알려 주기</button>`;
function arCredPaint(p, isbn, m) {
  const el = $(p + "ArCred"); if (!el) return;
  if (arCur[p]?.isbn !== isbn) return;
  if (m !== undefined) arCur[p].meta = m;
  m = arCur[p].meta;
  const has = m && m.ar != null, ref = !has && !!arCur[p].ref && arCur[p].ar != null, adm = sync.amAdmin();
  const lock = (has || ref) && !adm; // v243: 이미 있는 AR은 관리자만 고쳐요 (적은 사람도 "AR이 다른가요?"로 알려 주기)
  const rep = lock && !PEEK && !!sync.myId();
  el.innerHTML = has ? arCredHtml(m, isbn) + (rep ? arRepBtn(p) : "") : ref ? `<span>Bookshare·AR BookFinder 참고값</span>${rep ? arRepBtn(p) : ""}` : "";
  el.hidden = !el.innerHTML;
  if (lock && $(p + "ArForm").hidden) $(p + "ArEd").hidden = true;
  if (lock) $(p + "ArFind").hidden = true;
  if (p === "s") $("sActs").classList.toggle("has-ar", !lock);
  if (has) { arCur[p].ar = Number(m.ar); arBadge(p, Number(m.ar)); }
}
// "AR이 다른가요?" 칸
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-arrep]"); if (!b) return;
  const p = b.dataset.arrep, cur = arCur[p]; if (!cur?.isbn) return;
  let f = $(p + "ArRepF");
  if (f) { f.remove(); return; }
  f = document.createElement("div"); f.className = "ar-repf"; f.id = p + "ArRepF";
  f.innerHTML = `<b>AR이 다른가요?</b><div class="row"><input class="n" type="number" inputmode="decimal" step="0.1" min="0.1" max="14.9" placeholder="예: 4.8" aria-label="맞는 AR" /><input class="src" maxlength="80" placeholder="어디서 봤나요? (선택) 예: 책 뒤표지" aria-label="어디서 봤나요" /></div>
    <small>관리자가 확인한 뒤 고쳐요. 보낸 사람 이름은 다른 회원에게 보이지 않아요.</small><div class="acts"><button type="button" class="btn mini ghost" data-x>닫기</button><button type="button" class="btn mini" data-go>보내기</button></div>`;
  const at = p === "s" ? $("sMine") : $("bpArCred").nextSibling;
  at.parentNode.insertBefore(f, at);
  f.querySelector("[data-x]").onclick = () => f.remove();
  f.querySelector("[data-go]").onclick = async () => {
    const ar = arNum(f.querySelector(".n").value.trim());
    if (!ar) { toast("맞는 AR 숫자를 적어 주세요 (예: 4.8)"); return; }
    const title = p === "s" ? $("sTitle").textContent : $("bpTitle").textContent;
    try {
      const r = await sync.sendArRequest(cur.isbn, title, cur.ar ?? null, ar, f.querySelector(".src").value);
      if (r === "banned") { toast("지금은 보낼 수 없어요"); return; }
      toast("보냈어요. 관리자가 확인하고 고칠게요 🙏"); f.remove();
    } catch { toast("보내지 못했어요. 잠시 뒤 다시 해 주세요"); }
  };
  f.querySelector(".n").focus();
});
async function arCredit(p, isbn, fresh = false) {
  const el = $(p + "ArCred"); if (el && arCur[p]?.isbn !== isbn) { el.hidden = true; el.innerHTML = ""; }
  if (!isbn) return;
  if (!fresh && arMetaCache.has(isbn)) arCredPaint(p, isbn, arMetaCache.get(isbn));
  try { const m = await sync.arMeta(isbn); arMetaCache.set(isbn, m); arCredPaint(p, isbn, m); } catch { /* 조용히 */ }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-arty]"); if (!b) return;
  if (!sync.myId()) { toast("로그인하면 고마워요를 보낼 수 있어요"); return; }
  b.disabled = true;
  try {
    const r = await sync.arThanks(b.dataset.arty);
    if (r) { const m = { ...(arMetaCache.get(b.dataset.arty) || {}), n: r.n, mine: r.mine }; arMetaCache.set(b.dataset.arty, m);
      b.classList.toggle("on", r.mine); b.setAttribute("aria-pressed", String(r.mine)); b.textContent = `🙏 ${r.n || ""}`;
      if (r.mine) toast("고마운 마음을 보냈어요 🙏"); }
  } catch { toast("보내지 못했어요. 인터넷 연결을 확인해 주세요"); }
  b.disabled = false;
});
function arEditWire(p, onSaved) {
  const form = $(p + "ArForm"), inp = $(p + "ArIn");
  $(p + "ArEd").addEventListener("click", () => { form.hidden = !form.hidden; if (p === "bp") $(p + "ArEd").hidden = !form.hidden; if (!form.hidden) { inp.value = arCur[p]?.ar || ""; inp.focus(); } });
  const save = async () => {
    const c = arCur[p]; if (!c?.isbn) return;
    const ar = arNum(inp.value);
    if (!ar) { toast("AR 지수는 0.1부터 14.9까지 숫자로 적어 주세요"); inp.focus(); return; }
    if (!sync.myId()) { toast("로그인하면 AR 지수를 적을 수 있어요"); return; }
    let st;
    try { st = await sync.setBookAr(c.isbn, ar); } catch { toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요"); return; }
    if (st === "locked") { form.hidden = true; toast("이 책은 다른 회원이 먼저 AR을 적어 두었어요"); arCredit(p, c.isbn, true); return; }
    if (!PEEK) { // 내 기록이 있으면 거기에도 (남의 책장 구경 중이면 책 AR 값만)
      const { read, fo } = recsOf(c.isbn); let ch = false;
      for (const r of [read, fo]) if (r && !r.ar && shelfOf(r) !== "ko") { r.ar = ar; ch = true; }
      if (ch) saveRecords();
    }
    c.ar = ar; form.hidden = true; if (p === "bp") $(p + "ArEd").hidden = false; arBadge(p, ar); onSaved?.(ar);
    // v491: 남의 집 포트폴리오에서 찾아 적은 AR도 그 자리에서 바로 붙게 (앱을 다시 켜지 않아도)
    try { const m = arSrvMap(); m.set(c.isbn, ar); arSrvAsked.add(c.isbn); localStorage.setItem(AR_SRV_KEY, JSON.stringify(Object.fromEntries([...m].slice(-3000)))); } catch { /* 기억만 못 함 */ }
    try { renderDayInline(); } catch { /* 달력 아님 */ } lvMomRepaint();
    arCredit(p, c.isbn, true);
    toast(`AR ${ar.toFixed(1)}로 저장했어요`);
  };
  $(p + "ArOk").addEventListener("click", save);
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } });
}
// ---------- v282: 렉사일 적기 — 책 정보 칸의 AR 줄 바로 아래 한 줄 (AR 적기와 같은 모양) ----------
// v293: 스캔 책 정보 창에서도 씀 — cur(지금 책의 렉사일 상태), repaint(다시 그리기)를 넘겨요
function lexInline(e, cur = () => lexCur, repaint = () => paintBpInfo(true)) {
  const t = e.target;
  if (t.closest("[data-lexfind]")) return true; // 제목 복사는 아래 lexCopy (누르는 순간 바로)
  if (t.closest("[data-lexno]")) {
    const c = cur(), dd = t.closest("dd"), v = c?.lex != null && !c.ref ? lexTxt(c.lex).replace(/L$/, "") : "";
    dd.innerHTML = `<span class="bi-edit"><input class="bi-in" inputmode="text" maxlength="7" placeholder="예: 680" aria-label="렉사일" value="${esc(v)}" /><b class="lex-l">L</b><button type="button" class="bi-save" data-lexsave>저장</button><button type="button" class="bi-put" data-lexcancel>취소</button></span>`;
    const inp = dd.querySelector(".bi-in"); inp.focus();
    inp.addEventListener("keydown", (k) => { if (k.key === "Enter") { k.preventDefault(); dd.querySelector("[data-lexsave]").click(); } });
    return true;
  }
  if (t.closest("[data-lexsave]")) { lexSaveTo(cur(), t.closest("dd").querySelector(".bi-in").value).then((ok) => { if (ok && cur() === lexCur) { $("bpLexForm").hidden = true; lexShow(); } repaint(); }); return true; }
  if (t.closest("[data-lexcancel]")) { repaint(); return true; }
  return false;
}
// 처음 적은 회원 · 관리자만 고쳐요. 회원이 적은 값이 없으면 미국 학교 추천 목록의 값을 참고로 보여 줘요
// v415: 렉사일 → 대략 AR (흔히 쓰는 AR·렉사일 대응표를 이어 붙여 셈). BR은 AR 0점대로
const LEX_AR = [[0, 0.8], [25, 1.1], [100, 1.4], [200, 1.7], [300, 2.0], [350, 2.3], [400, 2.6], [450, 2.9], [500, 3.3], [550, 3.6], [600, 4.0], [650, 4.4], [700, 4.8], [750, 5.3], [800, 5.7], [850, 6.2], [900, 6.6], [950, 7.1], [1000, 7.6], [1050, 8.1], [1100, 8.6], [1150, 9.1], [1200, 9.6], [1300, 10.6]];
function lexToAr(L) {
  if (L == null || !Number.isFinite(L)) return null;
  if (L < 0) return 0.5;
  for (let i = 1; i < LEX_AR.length; i++) { const [x1, y1] = LEX_AR[i], [x0, y0] = LEX_AR[i - 1]; if (L <= x1) return Math.round((y0 + ((L - x0) / (x1 - x0)) * (y1 - y0)) * 10) / 10; }
  return 10.6;
}
const lexTxt = (n) => (n == null ? "" : n < 0 ? `BR${-n}L` : `${n}L`);
const lexNum = (v) => { const t = String(v || "").trim().toUpperCase().replace(/\s+/g, "").replace(/L$/, ""); const m = /^(BR)?(\d{1,4})$/.exec(t); if (!m) return null; const n = Number(m[2]) * (m[1] ? -1 : 1); return n >= -1000 && n <= 2200 ? n : null; };
let lexCur = null; // { isbn, title, lex, can, ref }
const lexInfo = () => { const c = lexCur; if (!c) return null; const has = c.lex != null; return { txt: has ? lexTxt(c.lex) : "", ref: !!c.ref && has, edit: !!c.isbn && !!sync.myId() && !PEEK && (!has || c.can || c.ref) }; };
function lexShow() {
  const c = lexCur, has = c?.lex != null; bpInfoLater();
  $("bpLex").hidden = !has; if (has) $("bpLex").textContent = `렉사일 ${lexTxt(c.lex)}`;
  const can = !!c?.isbn && !!sync.myId() && !PEEK && (!has || c.can);
  $("bpLexEd").hidden = !can || !$("bpLexForm").hidden; $("bpLexEd").textContent = has ? "✏️" : "✏️ 렉사일 적기";
  $("bpLexFind").hidden = has;
  $("bpLexCred").hidden = !(has && (c.ref || c.by)); $("bpLexCred").textContent = c?.ref ? "렉사일: 미국 학교 추천 목록 참고값" : c?.by ? `렉사일: ${c.mine ? "내가" : `${c.by}님이`} 찾아 적었어요` : "";
}
function lexPaint(en, title, au) {
  $("bpLexRow").hidden = !en; $("bpLexForm").hidden = true;
  if (!en) { lexCur = null; $("bpLexCred").hidden = true; return; }
  const xi = bpIsbn();
  let ref = null; try { const i = usHit(xi, title, au); if (i >= 0 && US_LEX[i] && US_LEX[i] !== "NP") ref = Number(US_LEX[i]); } catch { /* 목록 없음 */ }
  lexCur = { isbn: xi, title, au: Array.isArray(au) ? au[0] || "" : au || "", lex: ref, can: true, ref: ref != null };
  lexShow();
  if (!xi) return;
  const want = xi;
  sync.bookLex(want).then((m) => { if (!m || lexCur?.isbn !== want) return; Object.assign(lexCur, { lex: m.lex, can: !!m.can, mine: !!m.mine, by: m.by || "", ref: false }); lexShow(); }).catch(() => {});
}
$("bpLexEd").addEventListener("click", () => { $("bpLexForm").hidden = false; $("bpLexEd").hidden = true; $("bpLexIn").value = lexCur?.lex != null && !lexCur.ref ? lexTxt(lexCur.lex).replace(/L$/, "") : ""; $("bpLexIn").focus(); });
// v284: 렉사일 찾기 — 아이폰은 새 창이 열리는 순간 복사를 끊어서, 앱 안 안내창에서 "제목 복사"와 "렉사일 열기"를 따로 눌러요
const lexQ = (t) => String(t || "").replace(/\s*\([^)]*\)\s*$/, "")
  .replace(/\s*[:,-]?\s*\b(?:(?:book|books)\s*(?:and|&|\+|with)\s*(?:cd|audio\s*cd|dvd)|with\s+(?:audio\s+)?cd|boxed\s+set|box\s+set|paperback|hardcover|board\s+book)\b\.?\s*$/i, "").trim();
// v292: 기록하기·스캔 화면에서도 씀 — 제목을 넘기면 그 제목으로 (잠수네 단계 표시는 뗌)
const lexGoOpen = (t) => {
  const q = lexQ(jamOff(t ?? lexCur?.title)); if (!q) { window.open("https://hub.lexile.com/find-a-book", "_blank", "noopener"); return; }
  $("lexGoT").textContent = q; $("lexGoCopy").innerHTML = ico("copy"); $("lexGoCopy").classList.remove("done");
  $("lexGo").showModal();
};
$("lexGoCopy").addEventListener("click", () => {
  const q = $("lexGoT").textContent, b = $("lexGoCopy");
  const done = () => { b.innerHTML = ico("check"); toast("제목을 복사했어요", 1800); b.classList.add("done"); };
  const ok = copyNow(q); if (ok) done();
  try { navigator.clipboard?.writeText(q).then(done, () => { if (!ok) toast("복사가 안 되면 제목을 길게 눌러 복사해 주세요", 3500); }); } catch { if (!ok) toast("복사가 안 되면 제목을 길게 눌러 복사해 주세요", 3500); }
});
$("lexGoOpen").addEventListener("click", () => setTimeout(() => $("lexGo").close(), 300));
$("lexGoX").addEventListener("click", () => $("lexGo").close());
$("bpLexFind").addEventListener("click", (e) => { e.preventDefault(); lexGoOpen(); });
document.addEventListener("click", (e) => { const a = e.target.closest?.("a[data-lexfind]"); if (a) { e.preventDefault(); lexGoOpen(a.dataset.t || undefined); } }, true);
// 렉사일 저장 (책 페이지·스캔 책 정보 창 같이 씀). 저장되면 true
// v500: 적은 렉사일을 바로 단계에 붙여요 — 이 책 바코드로(기기에 기억) + 제목·작가 성으로(book_lv 줄, 바코드 없는 잠수네 기록에도)
function lexSpread(c, n) {
  try { const m = lxSrvMap(); m.set(c.isbn, n); localStorage.setItem(LX_SRV_KEY, JSON.stringify(Object.fromEntries(m))); } catch { /* 기억 못 해도 괜찮아요 */ }
  const k = arNorm(c.title), au = String(c.au || "").split(/[,;·]/)[0].trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/).filter((w) => /[a-z]/.test(w)).pop() || "";
  const redraw = () => { try { renderDayInline(); } catch { /* 달력 아님 */ } try { lvMomRepaint(); } catch { /* 없음 */ } };
  if (k.length >= 2) {
    const line = `렉사일 ${n < 0 ? `BR${-n}` : n}L`;
    const put = () => { const l = (LV[k] = LV[k] || []); const i = l.findIndex(([x]) => x === au); if (i < 0) l.unshift([au, line]); else if (!/렉사일/.test(l[i][1])) l[i] = [au, `${line} · ${l[i][1]}`]; redraw(); };
    if (LV) put(); else lvLoad().then(put);
    sync.lexLinePut(k, au, n).catch(() => {});
  }
  redraw();
}
async function lexSaveTo(c, raw) {
  if (!c?.isbn) { toast("바코드(ISBN)가 있는 책만 렉사일을 적을 수 있어요"); return false; }
  const n = lexNum(raw);
  if (n == null) { toast("렉사일은 숫자로 적어 주세요 (예: 680, BR100)"); return false; }
  let st; try { st = await sync.setBookLex(c.isbn, n); } catch { toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요"); return false; }
  if (st === "locked") { toast("이 책은 다른 회원이 먼저 렉사일을 적어 두었어요"); c.can = false; if (c === lexCur) { $("bpLexForm").hidden = true; lexPaint(true, c.title, ""); } return false; }
  if (st !== "ok" && st !== "same") { toast("저장하지 못했어요"); return false; }
  Object.assign(c, { lex: n, can: true, mine: true, by: sync.myNick() || "", ref: false });
  toast(`렉사일 ${lexTxt(n)}로 저장했어요`);
  lexSpread(c, n);
  if (bpNow?.isbn === c.isbn && c !== lexCur && lexCur?.isbn === c.isbn) { Object.assign(lexCur, { lex: n, can: true, mine: true, by: c.by, ref: false }); lexShow(); }
  return true;
}
async function lexSave() {
  const c = lexCur; if (!c?.isbn) return;
  if (lexNum($("bpLexIn").value) == null) { toast("렉사일은 숫자로 적어 주세요 (예: 680, BR100)"); $("bpLexIn").focus(); return; }
  if (await lexSaveTo(c, $("bpLexIn").value)) { $("bpLexForm").hidden = true; lexShow(); }
}
$("bpLexOk").addEventListener("click", lexSave);
$("bpLexIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); lexSave(); } });
// 영어책 소개 (v240): 책 정보에 소개가 없을 때만, 그 책 한 권을 Open Library → Google Books 순서로 받아 오고 저장
const enDescMem = new Map();
const cleanDesc = (t) => String(t || "").replace(/<[^>]+>/g, " ").replace(/\(\[[^\]]*\]\[\d+\]\)/g, "").replace(/\[([^\]]+)\]\[\d+\]/g, "$1")
  .split(/\n-{3,}|\n\s*\[\d+\]:/)[0].replace(/\s+/g, " ").trim();
async function enDesc(isbn, title) {
  if (!/^\d{13}$/.test(isbn || "") || !title || isKoTitle(title)) return "";
  if (enDescMem.has(isbn)) return enDescMem.get(isbn);
  const p = (async () => {
    const saved = await sync.bookDesc(isbn); if (saved) return saved;
    let d = "", src = "";
    try {
      const ed = await (await fetch(`https://openlibrary.org/isbn/${isbn}.json`)).json();
      let v = ed.description;
      if (!v && ed.works?.[0]?.key) v = (await (await fetch(`https://openlibrary.org${ed.works[0].key}.json`)).json()).description;
      d = cleanDesc(typeof v === "string" ? v : v?.value); src = "openlibrary";
    } catch { /* 다음으로 */ }
    if (d.length < 40) {
      try { const g = await (await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&fields=items(volumeInfo/description)`)).json(); d = cleanDesc(g.items?.[0]?.volumeInfo?.description); src = "googlebooks"; } catch { d = ""; }
    }
    if (d.length < 40) return "";
    sync.saveBookDesc(isbn, d, src);
    return d;
  })();
  enDescMem.set(isbn, p);
  return p;
}
const sheetArOff = () => { $("sAdm").hidden = true; $("sWendy").hidden = true; $("sWendyA").removeAttribute("href"); $("sBft").hidden = true; $("sLv").hidden = true; $("sAr").hidden = true; $("sArEd").hidden = true; $("sArCred").hidden = true; $("sArForm").hidden = true; $("sArFind").hidden = true; $("sArNo").hidden = true; $("sActs").classList.remove("has-ar"); arCur.s = null; };
function sheetAr(isbn, title, authors, myAr) {
  paintAdm(isbn, title, authors);
  paintBft($("sBft"), title, authors); paintLv($("sLv"), title, authors); paintTwin($("sTwin"), title, authors);
  if (!title || isKoTitle(title)) { sheetArOff(); return; }
  $("sWendyA").href = wendyUrl(isbn, title); $("sWendyA").dataset.t = wendyTerm(isbn, title);
  $("sArFind").href = arFindUrl(isbn, title, authors); $("sArFind").hidden = false; $("sActs").classList.add("has-ar");
  if (arCur.s?.isbn !== isbn) { arCur.s = { isbn, ar: myAr || null }; $("sArForm").hidden = true; }
  $("sAr").hidden = false; $("sArEd").hidden = !isbn || !!PEEK;
  if (!arCur.s.ar && !myAr) { const rf = arRef(title, authors); if (rf) { arCur.s.ar = rf; arCur.s.ref = true; } }
  arBadge("s", arCur.s.ar || myAr);
  $("sArRepF")?.remove(); if (isbn) arCredPaint("s", isbn, arMetaCache.get(isbn)); // 참고값이면 기다리지 않고 바로 숨김
  if (isbn && !myAr) sync.bookAr(isbn).then((ar) => { if (sheet?.isbn === isbn && ar != null && arCur.s?.isbn === isbn) { arCur.s.ar = ar; arBadge("s", ar); } });
  if (isbn) arCredit("s", isbn);
}
$("scanSheet").addEventListener("close", sheetArOff);
$("scanSheet").addEventListener("close", () => { sAvgKey = ""; });
// AR·뉴 표시가 늦게 채워져도 항목 줄을 다시 그려요 (v243)
{ const mo = new MutationObserver(sInfoLater); for (const id of ["sAr", "sArB", "sUs"]) mo.observe($(id), { attributes: true, attributeFilter: ["hidden"], childList: true, characterData: true, subtree: true }); }
$("sInfo").addEventListener("click", (e) => {
  if (arInline(e, "s", () => paintSInfo(true))) return;
  if (lexInline(e, () => sLex, () => paintSInfo(true))) return; // v293
  if (e.target.closest("[data-us]")) $("sUs").click();
});
arEditWire("s");
async function openSheet(isbn, scanInfo, opts = {}) {
  if (opts.info && isbn) { openBookPage(isbn, opts); return; } // 책 소개만 볼 때는 책 페이지로
  $("sPageBtn").hidden = !isbn || !!PEEK;
  sheetMode(!!opts.info);
  if (opts.info) paintRates(isbn, opts.title);
  if (opts.snu != null) paintSnu(opts.snu);
  if (opts.us != null) paintUs(opts.us);
  const { read: existing, fo: foRec } = recsOf(isbn);
  const ex0 = existing || foRec; // 화면에 보여 줄 내 기록
  sheet = { isbn, book: null, existing, fo: foRec };
  paintSib(isbn, ex0?.title);
  $("sSeries").hidden = true; $("sSeries")._tok = ($("sSeries")._tok || 0) + 1; $("sSerBtn").hidden = true; $("sSeries").classList.remove("open");
  $("sCat").textContent = "책 정보";
  $("sTitle").textContent = "책 정보를 찾는 중…"; $("sMid").hidden = true;
  $("sAuthor").textContent = ""; $("sPages").textContent = ""; sheetArOff();
  $("sDesc").textContent = ""; $("sDesc").classList.remove("open");
  $("sTiming").textContent = "";
  $("sMine").hidden = true; $("sMine").classList.remove("prog"); $("sJam").hidden = true;
  setImg($("sCover"), ex0?.cover);
  $("sOk").disabled = true; $("sOk").textContent = "확인"; $("sRead").hidden = true; $("sKind").hidden = true; $("sOk").hidden = false;
  $("scanSheet").showModal();

  // 회원이 고친 제목·시리즈가 있으면 그것으로 (시리즈 책이 시리즈 이름으로만 나올 때)
  let fx = null; const fixP = PEEK ? Promise.resolve(null) : sync.bookFix(isbn).catch(() => null); fixP.then((v) => { fx = v; });
  const withFix = (b, f) => (b && f ? { ...b, title: f.title, ...(f.series ? { series: f.series } : {}) } : b);
  // 제목·표지를 먼저 보여 주고(빠른 조회), 쪽수·소개는 전체 조회가 끝나면 채움
  const full = lookupBook(isbn, { needDescription: true });
  let fullDone = false; full.then(() => { fullDone = true; }, () => {});
  if (!ex0) lookupQuick(isbn).then((qb) => {
    if (!qb || fullDone || !sheet || sheet.isbn !== isbn || sheet.book) return;
    qb = withFix(qb, fx);
    sheet.book = qb; sheet.partial = true;
    $("sCat").textContent = qb.category || (isKoTitle(qb.title) ? "한글책" : "영어책");
    $("sTitle").textContent = qb.title; paintMid("sMid", qb.title, qb.authors, isbn, qb.publisher);
    $("sAuthor").textContent = `${(qb.authors || []).join(", ") || "모름"}`;
    $("sPages").textContent = [qb.publisher, qb.pages && `${qb.pages}쪽`].filter(Boolean).join(" · ");
    sheetAr(isbn, qb.title, (qb.authors || []).join(", "));
    setImg($("sCover"), qb.cover);
    if (qb.description) $("sDesc").textContent = qb.description;
    if (opts.us == null) usChip(usHit(isbn, qb.title, qb.authors));
    $("sOk").disabled = false;
  });
  let { book, ms, cached } = await full;
  // 어디에도 없으면, 다른 회원이 직접 등록해 둔 책인지 확인
  if (!book && !PEEK) book = await sync.sharedBook(isbn).catch(() => null);
  // 쪽수만 없으면, 다른 회원이 적어 둔 쪽수로 채움
  else if (book && !book.pages && !PEEK) { const sb = await sync.sharedBook(isbn).catch(() => null); if (sb?.pages) book = { ...book, pages: sb.pages, pagesBy: "member" }; }
  if (!book && sheet?.partial && sheet.isbn === isbn) book = sheet.book; // 전체 조회가 실패해도 먼저 찾은 정보는 살림
  { const f = await fixP; if (f) book = book ? withFix(book, f) : { title: f.title, ...(f.series ? { series: f.series } : {}), authors: [], publisher: "", cover: "", pages: null, description: "", category: "", source: "회원이 고친 책" }; }
  // 제목만 보고 먼저 [확인]을 눌러 기록 화면으로 갔다면, 늦게 온 쪽수를 그 화면에 채워 줌
  if ((!sheet || sheet.isbn !== isbn) && book && rec && rec.isbn === isbn && !rec.existing) {
    rec.book = { ...(rec.book || {}), ...book };
    if (book.pages && !$("rTotal").value) { $("rTotal").value = book.pages; $("rTotal").dispatchEvent(new Event("input", { bubbles: true })); }
  }
  if (!sheet || sheet.isbn !== isbn) return;
  sheet.book = book; sheet.partial = false;
  const parts = [];
  if (scanInfo) parts.push(`인식 ${(scanInfo.ms / 1000).toFixed(2)}초`);
  parts.push(cached ? "저장된 정보" : `조회 ${(ms / 1000).toFixed(2)}초${book ? ` · ${book.source}` : ""}`);
  $("sTiming").textContent = parts.join(" · ");
  $("sOk").disabled = false;

  if (!book && !ex0 && opts.info) { // 교과서 목록: 목록의 제목·지은이로라도 보여 줌
    $("sTitle").textContent = opts.title; $("sAuthor").textContent = `${opts.author || "모름"}`; paintMid("sMid", opts.title, opts.author, isbn);
    setImg($("sCover"), opts.cover); return;
  }
  if (!book && !ex0) {
    $("sTitle").textContent = "책 정보를 찾지 못했어요";
    $("sAuthor").textContent = "셀프등록에서 제목을 적으면 다른 판의 표지와 쪽수를 찾아 줘요. 한 번 등록하면 다음부터는 누구나 바로 찾아요.";
    $("sOk").textContent = "셀프등록";
    return;
  }
  const b = book || {};
  if (opts.us == null) usChip(usHit(isbn, ex0?.title || b.title, ex0?.authors || b.authors));
  $("sCat").textContent = b.category || ex0?.category || (isKoTitle(b.title || ex0?.title) ? "한글책" : "영어책");
  $("sTitle").textContent = ex0?.title || b.title; paintMid("sMid", ex0?.title || b.title, ex0?.authors || b.authors, isbn, ex0?.publisher || b.publisher);
  $("sAuthor").textContent = `${ex0?.authors || (b.authors || []).join(", ") || "모름"}`;
  const pages = ex0?.totalPages || b.pages;
  $("sPages").textContent = [ex0?.publisher || b.publisher, pages && `${pages}쪽${!ex0?.totalPages && b.pagesBy ? " (회원이 적은 쪽수)" : ""}`, b.category || ex0?.category].filter(Boolean).join(" · "); // v244: 출판사 · 쪽수 · 분류 한 줄
  sheetAr(isbn, ex0?.title || b.title, ex0?.authors || (b.authors || []).join(", "), ex0?.ar);
  setImg($("sCover"), ex0?.cover || b.cover);
  $("sDesc").textContent = b.description || ex0?.description || "";
  if (!$("sDesc").textContent) enDesc(isbn, ex0?.title || b.title).then((d) => { if (d && sheet?.isbn === isbn && !$("sDesc").textContent) $("sDesc").textContent = d; });
  if (!PEEK) paintSeries($("sSeries"), ex0?.series || b.series, isbn, ex0?.title || b.title);
  if (!PEEK && !(ex0?.series || b.series)) sheetSerGuess(isbn, ex0?.title || b.title, b.description || ex0?.description || "");
  if (existing) {
    $("sMine").hidden = false;
    const fo = isFo(existing); // 집중듣기 책은 "듣기"로
    if (existing.done) $("sMine").textContent = `${timesRead(existing)}번 다 ${fo ? "들은" : "읽은"} 책이에요 · 기록 보기 ›`;
    else { // v243: 읽는 중이면 글 대신 진도 막대
      $("sMine").innerHTML = progHtml(existing);
    }
    $("sMine").classList.toggle("link", !!existing.done); $("sMine").classList.toggle("prog", !existing.done);
    $("sOk").textContent = existing.done ? `다시 ${fo ? "듣기" : "읽기"} (${roundOf(existing) + 1}번째)` : "이어서 기록하기";
  } else if (foRec) { // 집중듣기만 한 책: 들은 기록은 따로 두고, 읽은 책으로 새로 기록
    $("sMine").hidden = false;
    $("sMine").textContent = foRec.done ? `${timesRead(foRec)}번 다 들은 책이에요 · 들은 기록 보기 ›` : `듣고 있는 책이에요 · 들은 기록 보기 ›`;
    $("sMine").classList.add("link");
    $("sOk").textContent = foRec.done ? `다시 듣기 (${roundOf(foRec) + 1}번째)` : "이어서 듣기"; // v223: 들은 책은 다시 듣기가 먼저
    $("sRead").hidden = !!PEEK;
  }
  // v297: 들은 기록이나 읽은(영어책) 기록이 있으면 「집듣 ○번 · 영어책 ○번」을 보여 주고, 어느 쪽으로 기록할지 버튼 두 개
  if (!PEEK && (foRec || (existing && shelfOf(existing) !== "ko"))) {
    const rdName = existing && shelfOf(existing) === "ko" ? "한글책" : "영어책";
    const st = (r, name, ing) => !r ? `${name} 아직` : r.done ? `${name} ${timesRead(r)}번` : `${name} ${ing}${partFo(r) ? ` ${heardPg(r)}쪽` : r.totalPages ? ` ${pct(r)}%` : ""}`;
    $("sMine").hidden = false; $("sMine").classList.remove("prog", "link");
    $("sMine").textContent = `${st(foRec, "집듣", "듣는 중")} · ${st(existing, rdName, "읽는 중")}`;
    const lab = (r, name) => !r ? `${name}으로 기록` : r.done ? `${name} ${roundOf(r) + 1}번째` : `${name} 이어서`;
    $("sKFo").textContent = lab(foRec, "집듣"); $("sKRead").textContent = lab(existing, rdName);
    const want = preferShelf === "focus" ? "fo" : preferShelf === "ko" || preferShelf === "en" ? "read" : existing ? "read" : "fo";
    $("sKFo").classList.toggle("on", want === "fo"); $("sKRead").classList.toggle("on", want === "read");
    $("sKind").hidden = false; $("sOk").hidden = true; $("sRead").hidden = true;
  }
  paintSib(isbn, ex0?.title || b.title); // 제목을 알게 되면 잠수네 기록까지 다시 찾아요
  if (!ex0) paintJam(isbn, b);
  paintWishBtn($("sWish"), { isbn, title: ex0?.title || b.title || "", authors: ex0?.authors || (b.authors || []).join(", "), cover: ex0?.cover || b.cover || "" });
  if (existing || foRec) $("sWish").hidden = true;
}
// v288: 바코드로 찍은 책이 잠수네에서 옮긴 기록(ISBN 없음)에 같은 제목으로 있으면 "읽었던 책"이라고 알려 줘요
// 제목은 [J3] 같은 단계 표시·괄호·띄어쓰기·기호를 빼고 비교 (부제 ":" 앞만도 비교). 시리즈 다른 권이 걸릴 수 있어 합치기는 엄마가 골라요
const jamKey = (t) => String(t || "").replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|〈[^〉]*〉|<[^>]*>/g, " ").toLowerCase().replace(/[^a-z0-9가-힣:]/g, "");
const jamKeys = (t) => { const k = jamKey(t), a = k.split(":")[0]; return [...new Set([k.replace(/:/g, ""), a].filter((x) => x.length >= 2))]; };
// 똑같은 제목(exact)이 먼저, 없으면 부제를 뺀 앞부분만 같은 책(비슷한 제목)
function jamFind(title) {
  const full = jamKey(title).replace(/:/g, ""); if (full.length < 2) return { hits: [], exact: false };
  const imp = records.filter(isImp);
  const exact = imp.filter((r) => jamKey(r.title).replace(/:/g, "") === full);
  if (exact.length) return { hits: sortByLastDay(exact), exact: true };
  const ks = jamKeys(title);
  return { hits: sortByLastDay(imp.filter((r) => jamKeys(r.title).some((k) => ks.includes(k)))), exact: false };
}
let jamHit = null, jamSame = [];
function paintJam(isbn, b) {
  const { hits, exact } = jamFind(b?.title); jamHit = hits[0] || null; jamSame = exact ? hits : jamHit ? [jamHit] : [];
  $("sJam").hidden = !jamHit; if (!jamHit) return;
  // 같은 책을 잠수네에서 여러 번 적었으면(줄이 여러 개거나 한 줄에 여러 번) 모두 더해서 "○번 읽음"
  const d = lastDay(jamHit) || "", n = exact ? hits.reduce((a, r) => a + Math.max(1, timesRead(r)), 0) : Math.max(1, timesRead(jamHit));
  const when = d ? `${n > 1 ? "마지막 " : ""}${d.slice(0, 4)}년 ${Number(d.slice(5, 7))}월` : "";
  if (exact) { // v533: 똑같은 제목이면 한 줄로 (제목은 위에 있으니 다시 안 써요) · 읽음·들음 따로 세요
    const c = (fo) => hits.filter((x) => isFo(x) === fo).reduce((a, r) => a + Math.max(1, timesRead(r)), 0), nr = c(false), nf = c(true);
    const d1 = hits.map((x) => lastDay(x) || "").sort().at(-1) || "", w1 = d1 ? `${d1.slice(0, 4)}년 ${Number(d1.slice(5, 7))}월` : ""; // 가장 최근 날짜만
    const chip = (fo, k, m) => `<i class="sib-n sib-ic ${k}" title="${m}번 ${fo ? "들음" : "읽음"}" aria-label="${m}번 ${fo ? "들음" : "읽음"}">${fo ? IC_EAR : IC_BOOK}${m}</i>`;
    $("sJamT").innerHTML = `📋 <b>잠수네 기록</b> ${nr ? chip(false, rdKind(hits.find((x) => !isFo(x))), nr) : ""}${nf ? chip(true, "fo", nf) : ""}${w1 ? ` · ${w1}` : ""}`;
  } else $("sJamT").innerHTML = `📋 <b>잠수네 기록에 비슷한 제목이 있어요</b> · ${n}번 ${isFo(jamHit) ? "들음" : "읽음"}${when ? ` · ${when}` : ""}${hits.length > 1 ? ` · 비슷한 제목 ${hits.length}권` : ""}<small>${esc(jamHit.title)}</small>`;
  $("sJamGo").hidden = !!PEEK;
  // v533: 똑같은 제목이면 단추는 아래에만. 집중듣기 기록이면 다시 들을 땐 「집듣 ○번째」(잠수네 기록에 이어서), 읽을 땐 읽은 기록으로 (들은 책은 읽은 책이 아니니까)
  if (exact && !PEEK && sheet && !$("sOk").hidden) {
    const cnt = (fo) => hits.filter((x) => isFo(x) === fo).reduce((a, r) => a + Math.max(1, timesRead(r)), 0);
    const nF = cnt(true), nR = cnt(false), rdName = shelfOf(hits.find((x) => !isFo(x)) || {}) === "ko" || isKoTitle(b?.title) ? "한글책" : "영어책";
    sheet.jam = true; sheet.jamFo = nF > 0; sheet.jamRd = nR > 0; $("sJamGo").hidden = true;
    if (nF) {
      $("sKFo").textContent = `집듣 ${nF + 1}번째`; $("sKRead").textContent = nR ? `${rdName} ${nR + 1}번째` : `${rdName}으로 기록`;
      const want = preferShelf === "ko" || preferShelf === "en" ? "read" : "fo";
      $("sKFo").classList.toggle("on", want === "fo"); $("sKRead").classList.toggle("on", want === "read");
      $("sKind").hidden = false; $("sOk").hidden = true; $("sRead").hidden = true;
    } else $("sOk").textContent = `다시 읽기 (${nR + 1}번째)`;
  }
}
$("sJamGo").addEventListener("click", () => { const isbn = sheet?.isbn; if (jamJoin(sheet)) openSheet(isbn, null); });
function jamJoin(s0, fo) { // v533: fo = true 들은 기록 · false 읽은 기록 · 안 주면 jamHit 종류
  const r = fo === undefined ? jamHit : jamSame.find((x) => isFo(x) === fo), isbn = s0?.isbn, b = s0?.book || {};
  if (!r || !isbn || PEEK) return null;
  // 같은 제목으로 여러 줄 있던 잠수네 기록은 한 권으로 합쳐요 (책 왼쪽 아래 읽은 횟수 숫자가 모두 더해진 값으로) · 들은 것과 읽은 것은 따로
  const same = jamSame.filter((x) => records.includes(x) && isFo(x) === isFo(r));
  if (same.length > 1) {
    const old = [...same].sort((a, c) => (lastDay0(a) || "").localeCompare(lastDay0(c) || "")); // 오래된 것부터 1번째, 2번째…
    const ss = [], fs = []; let off = 0;
    for (const x of old) {
      const n = Math.max(roundOf(x), ...(x.finishes || []).map((f) => f.round || 1), 1);
      for (const se of x.sessions || []) ss.push({ ...se, round: off + (se.round || 1) });
      for (const f of x.finishes || []) fs.push({ ...f, round: off + (f.round || 1) });
      off += n;
    }
    r.sessions = ss.map((x) => { const { round, ...rest } = x; return round > 1 ? { ...rest, round } : rest; });
    r.finishes = fs; r.round = off; r.done = true;
    if (!r.score) r.score = Math.max(0, ...old.map((x) => x.score || 0)) || r.score;
    const drop = new Set(old.filter((x) => x !== r).map((x) => x.id));
    records = records.filter((x) => !drop.has(x.id)); allRecords = allRecords.filter((x) => !drop.has(x.id));
  }
  r.isbn = isbn; if (b.cover) r.cover = b.cover; if (!r.publisher && b.publisher) r.publisher = b.publisher; if (!r.totalPages && b.pages) r.totalPages = b.pages;
  saveRecords(); render();
  toast("잠수네 기록에 이 책을 이어 붙였어요");
  return r;
}
// v307: 책 기준 우리 집 기록 — 아이마다 「○번 읽음 / 읽는 중 / 안 읽음」 (지금 고른 아이 포함)
// 바코드로 적은 기록은 ISBN으로, 잠수네에서 옮긴 기록(ISBN 없음)은 제목이 똑같은 것으로 찾아요
function paintSib(isbn, title) { const el = $("sSib"), h = sibHtml(isbn, title); el.hidden = !h; el.innerHTML = h; }
function sibHtml(isbn, title) {
  const ks = kids.filter((k) => !k.adult); // v533: 엄마(어른) 줄은 빼요
  if (!isbn || ks.length < 2 || PEEK) return "";
  const key = jamKey(title).replace(/:/g, ""), by = new Map(ks.map((k) => [k.id, []]));
  for (const r of allRecords) {
    if (!r.kid || !by.has(r.kid)) continue;
    if (r.isbn === isbn || (key.length >= 2 && isImp(r) && jamKey(r.title).replace(/:/g, "") === key)) by.get(r.kid).push(r);
  }
  return ks.map((kd) => {
    // v533: 같은 책 기록이 여러 줄이어도(잠수네에서 따로 적은 것) 들음·읽음 한 번씩 더해서 보여 줘요
    const ts = [];
    for (const fo of [false, true]) {
      const rs = by.get(kd.id).filter((r) => isFo(r) === fo); if (!rs.length) continue;
      const n = rs.reduce((a, r) => a + timesRead(r), 0), k = fo ? "fo" : rdKind(rs[0]);
      ts.push(n ? `<i class="sib-n sib-ic ${k}" title="${n}번 ${fo ? "들음" : "읽음"}" aria-label="${n}번 ${fo ? "들음" : "읽음"}">${fo ? IC_EAR : IC_BOOK}${n}</i>` : `<span class="sib-t"><small>${fo ? "듣는" : "읽는"} 중</small></span>`); // v533: 숫자만 · 책(읽음)/헤드폰(들음) 그림
    }
    return `<span class="sib-k"><b>${esc(kd.nick)}</b> ${ts.length ? ts.join(" ") : `<small>안 읽음</small>`}</span>`;
  }).join("");
}
// 진도 막대 (v243): 책 정보 창·상세보기
function progHtml(r) {
  const p = pct(r), to = readTo(r), fo = isFo(r);
  if (partFo(r)) return `<span class="sm-t"><b>${esc(partTxt(r))}</b></span>`;
  return `<span class="sm-bar${fo ? " fo" : ""}" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></span><span class="sm-t">${r.totalPages ? `<b>${p}%</b> ${to} / ${r.totalPages}쪽` : "쪽수 기록 없음"}</span>`;
}
$("sDesc").addEventListener("click", () => $("sDesc").classList.toggle("open"));
$("sSelf").addEventListener("click", () => $("scanSheet").close("self"));
$("sMine").addEventListener("click", () => { if ($("sMine").classList.contains("link")) $("scanSheet").close("view"); });
// 다 읽은 책 다시 읽기 (같은 해에 20번까지)
function startReread(r, pick = false) {
  if (readsThisYear(r) >= MAX_READS_PER_YEAR) {
    toast(`같은 책은 한 해에 ${MAX_READS_PER_YEAR}번까지 기록할 수 있어요. 내년에 다시 기록해 주세요`, 3800);
    return false;
  }
  openRecord({ existing: r, reread: true, pick });
  return true;
}
$("scanSheet").addEventListener("close", () => {
  const v = $("scanSheet").returnValue;
  const s = sheet; sheet = null;
  if (!s || (v !== "ok" && v !== "self" && v !== "view" && v !== "read" && v !== "kfo" && v !== "kread")) return; // ✕ = 검색만 하고 끝
  if ((v === "kfo" && s.jamFo && !s.fo) || (v === "kread" && s.jamRd && !s.existing)) { const r = jamJoin(s, v === "kfo"); if (r) { r.done ? startReread(r, true) : openRecord({ existing: r, pick: true }); return; } } // v533: 잠수네 집듣 기록에 이어서 듣기
  if (v === "kfo" || v === "kread") { // v297: 고른 쪽 기록으로 이어 적기 (없으면 새로)
    const fo = v === "kfo", r = fo ? s.fo : s.existing;
    if (r) { if (r.done) startReread(r, true); else openRecord({ existing: r, pick: true }); return; }
    openRecord({ isbn: s.isbn, book: s.book || bookOfRec(s.existing || s.fo), pick: true, notFocus: !fo });
    chosenShelf = fo ? "focus" : "en"; shelfManual = true; paintShelf();
    return;
  }
  if (v === "view" && (s.existing || s.fo)) { openView((s.existing || s.fo).id); return; }
  // 포트폴리오 칸에서 찍었으면 그 칸 종류(들은/읽은)의 기록으로 (같은 날 집듣한 책을 또 읽어도 따로 남게)
  const want = preferShelf === "focus" ? "fo" : preferShelf === "ko" || preferShelf === "en" ? "read" : "";
  if (want === "fo" && v === "ok" && !s.fo && s.existing) { openRecord({ isbn: s.isbn, book: s.book || bookOfRec(s.existing), pick: true }); return; }
  if (want === "fo" && s.fo && v === "ok") { s.fo.done ? startReread(s.fo, true) : openRecord({ existing: s.fo, pick: true }); return; }
  if (v === "ok" && s.jamRd && !s.jamFo && !s.existing && !s.fo) { const r = jamJoin(s, false); if (r) { r.done ? startReread(r, true) : openRecord({ existing: r, pick: true }); return; } } // v533
  if (s.existing) { s.existing.done && v === "ok" ? startReread(s.existing, true) : openRecord({ existing: s.existing, pick: true }); return; }
  if (s.fo && v === "ok" && want !== "read") { s.fo.done ? startReread(s.fo, true) : openRecord({ existing: s.fo, pick: true }); return; }
  const bk = s.book || bookOfRec(s.fo); // 들은 기록이 있으면 그 책 정보로 읽은 기록을 새로 시작
  openRecord({ isbn: s.isbn, book: bk, self: v === "self" || !bk, pick: true, notFocus: !!s.fo });
});

// ---------- 2) 책 기록 화면 ----------
let rec = null; // { existing, isbn, book, self }
let rDay = localDay();
let chosenShelf = "ko";
const paintShelf = () => {
  [...$("shelfPick").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.shelf === chosenShelf)));
  $("arRow").hidden = chosenShelf === "ko" || !!rec?.arLock; // AR 지수는 영어책·집중듣기만 · 이미 있는 책은 감춤
  // v375: 한글책·영어책도 「읽은 시간」(적고 싶을 때만) + 시간 단추 — 포트폴리오 그날 그 책 시간으로 저장 (집중듣기는 그대로 꼭 적기)
  const fo = chosenShelf === "focus";
  $("focusRow").hidden = false;
  $("timeLabel").textContent = "시간"; $("timeOpt").hidden = false; /* v567: 집중듣기도 적고 싶을 때만 */ $("timeIco").innerHTML = ico(fo ? "ear" : "clock"); // v511: 이름은 「시간」
  if ($("rState")) paintState();
  $("rDone").nextElementSibling.textContent = chosenShelf === "focus" ? "다 들음" : "완독";
};
// AR BookFinder 검색 주소: 외국 ISBN이면 ISBN으로, 한국에서 찍은 책(979-11, 978-89)이나 ISBN이 없으면 제목+작가로
// AR 참고값 (Bookshare 목록 + AR BookFinder 값 · 제목과 작가 성으로 맞춤) — 회원이 적은 값이 없을 때만 보여요
let AR_REF = null;
import("./arref.js").then(async (m) => {
  AR_REF = m.AR_REF;
  // v494: DB에 새로 넣은 AR(ar_ref in_file=false)도 더함
  const rows = await sync.arExtra();
  for (const r of rows) { if (!r?.k || r.ar == null) continue; const n = Number(r.ar), l = (AR_REF[r.k] = AR_REF[r.k] || []); if (!l.some(([a, b]) => a === n && b === (r.au || ""))) l.push([n, r.au || ""]); }
  if (rows.length) { try { renderDayInline(); } catch { /* 달력 아님 */ } }
}).catch(() => {});
// 제목 앞 잠수네 단계 표시("[J2] My Dad", "[JK5] …")는 찾을 때만 뗌 — 회원 제목은 그대로
// v290: "[JK-]"처럼 숫자 없는 단계 표시도 찾을 때 뗌 (회원 기록 제목은 그대로)
const JAM_PRE = /^\s*\[\s*(J|JK)\s*(\d{1,2}|-)?\s*\]\s*/i;
const jamLevel = (t) => { const m = JAM_PRE.exec(String(t || "")); return m && m[2] && m[2] !== "-" ? m[1].toUpperCase() + m[2] : ""; };
// v290: 바깥 검색(AR 찾기·웬디북·책 찾기)에 넣는 말에서만 단계 표시를 뗌
const jamOff = (t) => String(t || "").replace(JAM_PRE, "").trim();
const arNorm = (s) => (s || "").replace(JAM_PRE, "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().split(":")[0].split("(")[0].trim().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9]/g, "");
const arNormLast = (s) => { const t = String(s || ""), i = t.lastIndexOf(":"); return i > 0 ? arNorm(t.slice(i + 1)) : ""; }; // v507: 맨 뒤 ':' 뒤 책 제목 (Oxford Reading Tree: …: House for Sale)
const arNormFull = (s) => (s || "").replace(JAM_PRE, "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9]/g, "");
// BooksForTopics 한 줄(책 종류 · 우리 나이) — 빼려면 BFT_LINE_ON = false
const BFT_LINE_ON = true;
let BFT = null, BFT_LINES = null, bftWait = null;
const bftLoad = () => bftWait || (bftWait = import("./bft.js").then((m) => { BFT = m.BFT; BFT_LINES = m.BFT_LINES; }).catch(() => {}));
function bftLine(title, authors) {
  if (!BFT_LINE_ON || !BFT || !title || isKoTitle(title)) return "";
  const au = (Array.isArray(authors) ? authors.join(" ") : authors || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/'/g, "");
  const list = BFT[arNorm(title)]; if (!list) return "";
  const hit = au.trim() ? list.find(([, ln]) => ln.split("|").some((x) => x && au.includes(x))) : list.length === 1 ? list[0] : null;
  return hit ? BFT_LINES[hit[0]] || "" : "";
}
function paintBft(el, title, authors) {
  if (!el) return;
  const put = () => { const l = bftLine(title, authors); el.hidden = !l; el.textContent = l ? `🎒 ${l}` : ""; };
  el.hidden = true; if (!BFT_LINE_ON || !title || isKoTitle(title)) return;
  if (BFT) put(); else bftLoad().then(put);
}
// AR이 없을 때 "웬디북에서 찾아보기" 링크(모든 사용자): ISBN으로 검색, 없으면 제목
// 관리자만: 스캔 화면에 "모은 작가 있음/없음" 한 줄 (모은 AR 자료 작가 성 authors.js)
let AU = null, auWait = null;
const auLoad = () => auWait || (auWait = import("./authors.js").then((m) => { AU = m.AU; }).catch(() => {}));
// 제목으로 찾기: ISBN은 웬디북에 그 판이 없으면 0건이라, 여러 판이 다 나오는 제목을 먼저 (끝의 "(Paperback)" 같은 괄호는 뗌)
const wendyTerm = (isbn, title) => jamOff(title).replace(/\s*\([^)]*\)\s*$/, "").trim() || isbn || "";
const wendyUrl = (isbn, title) => "https://www.wendybook.com/search/result?term=" + encodeURIComponent(wendyTerm(isbn, title));
// 아이폰에서 웬디북 앱으로 열리면 검색어가 안 넘어가서: 누를 때 제목을 복사해 두고 붙여 넣게 안내
// v251: 아이폰은 웬디북 앱으로 넘어가는 순간 비동기 복사(clipboard.writeText)가 끊겨서, 누르는 그 순간 바로 복사(execCommand)도 같이 해요
const copyNow = (t) => {
  let ok = false;
  try {
    const ta = document.createElement("textarea");
    ta.value = t; ta.setAttribute("aria-hidden", "true");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0";
    // v284: 창(dialog)이 열려 있으면 그 바깥은 눌리지 않는 상태라 아이폰에서 복사가 안 돼요 → 맨 위 열린 창 안에 넣어서 복사
    const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
    host.append(ta);
    ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length);
    ok = document.execCommand("copy");
    ta.remove();
  } catch { /* 이 방법이 안 되면 아래 clipboard로 */ }
  return ok;
};
const wendyCopy = (a) => {
  const t = a.dataset.t; if (!t) return;
  const done = () => toast("제목을 복사했어요. 웬디북 검색창에 붙여 넣으세요", 3500);
  if (copyNow(t)) { done(); return; }
  try { navigator.clipboard?.writeText(t).then(done, () => {}); } catch { /* 복사 못 해도 링크는 그대로 */ }
};
["sWendyA", "rWendyA"].forEach((id) => $(id).addEventListener("click", (e) => wendyCopy(e.currentTarget)));
// v250: 책 정보 줄의 AR 미정 → "웬디북 ↗" (AR BookFinder에도 없을 때). 누르면 제목 복사
document.addEventListener("click", (e) => { const w = e.target.closest?.("a.bi-wendy"); if (w) wendyCopy(w); }, true);
function auLine(authors) {
  const raw = Array.isArray(authors) ? authors.join(", ") : String(authors || "");
  const s = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (!/[a-z]/.test(s)) return raw.trim() ? "👤 작가 이름이 한글이라 확인 못 해요" : "";
  const hits = [];
  for (const one of s.split(/,|\/|&|\band\b/)) {
    const p = one.replace(/[^a-z' -]/g, " ").split(/\s+/).filter((x) => x && !["jr", "sr", "ii", "iii"].includes(x));
    const ln = (p[p.length - 1] || "").replace(/'/g, ""); if (ln.length < 2) continue;
    if (AU[ln] && !hits.some((h) => h[0] === ln)) hits.push([ln, AU[ln]]);
  }
  return hits.length ? "👤 모은 작가: 있음 · " + hits.map(([l, n]) => `${l[0].toUpperCase() + l.slice(1)} ${n}권`).join(", ") : "👤 모은 작가: 없음";
}
function paintAdm(isbn, title, authors) {
  const el = $("sAdm"); if (!el) return;
  el.hidden = true; if (!sync.amAdmin() || PEEK || !authors) return;
  const put = () => { const l = AU ? auLine(authors) : ""; el.hidden = !l; el.textContent = l; };
  if (AU) put(); else auLoad().then(put);
}
// 쌍둥이책 한 줄(영어책 ↔ 한글판, 대표 한 권) — 누르면 그 책 페이지로 (v255). 빼려면 TWIN_ON = false
const TWIN_ON = true;
let TWIN = null, twinWait = null;
const twinLoad = () => twinWait || (twinWait = import("./twins.js").then((m) => { TWIN = m; }).catch(() => {}));
const twinKey = (s) => String(s || "").replace(JAM_PRE, "").toLowerCase().split(":")[0].split("(")[0].replace(/[^0-9a-z가-힣]/g, "");
function twinOf(title, authors) {
  if (!TWIN || !title) return null;
  if (isKoTitle(title)) { const L = TWIN.TWIN_KO[twinKey(title)]; if (!L) return null; const [t, isbn, sn] = L[0]; return { toKo: false, t, isbn, sn }; }
  const L = TWIN.TWIN_EN[arNorm(title)]; if (!L) return null;
  const au = (Array.isArray(authors) ? authors.join(" ") : authors || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const hit = /[a-z]/.test(au) ? L.find(([sn]) => au.includes(sn)) : L.length === 1 ? L[0] : null;
  return hit ? { toKo: true, t: hit[1], isbn: hit[2], sn: "" } : null;
}
function paintTwin(el, title, authors) {
  if (!el) return;
  const put = () => {
    const w = twinOf(title, authors); el.hidden = !w; if (!w) { el.innerHTML = ""; return; }
    const ar = !w.toKo ? arRef(w.t, w.sn) : null;
    el.innerHTML = `<a href="#" class="twin-go" data-isbn="${esc(w.isbn || "")}" data-t="${esc(w.t)}" data-sn="${esc(w.sn || "")}">${w.toKo ? "📗 한글판" : "📘 원서"}: <b>${esc(w.t)}</b>${ar ? ` · AR ${Number(ar).toFixed(1)}` : ""} ›</a>`;
  };
  el.hidden = true; el.innerHTML = ""; if (!TWIN_ON || !title) return;
  if (TWIN) put(); else twinLoad().then(put);
}
// 누르면: 번호를 알면 바로, 모르면 제목(+작가 성)으로 찾아 그 책 페이지로
document.addEventListener("click", async (e) => {
  const a = e.target.closest(".twin-go"); if (!a) return;
  e.preventDefault();
  const t = a.dataset.t, sn = a.dataset.sn, isbn = a.dataset.isbn;
  if (isbn) { openBookPage(isbn, { title: t }); return; }
  let hit = null;
  try {
    const r = await fetch(`/api/search?q=${encodeURIComponent(t)}`);
    const list = (r.ok ? (await r.json()).results || [] : []).filter((x) => /^97[89]\d{10}$/.test(x.isbn || ""));
    const n = twinKey(t), byAu = (x) => !sn || (x.authors || []).join(" ").toLowerCase().includes(sn);
    hit = list.find((x) => twinKey(x.title) === n && byAu(x)) || list.find((x) => twinKey(x.title).startsWith(n) && byAu(x)) || null;
  } catch {}
  if (hit) openBookPage(hit.isbn, { title: hit.title, author: (hit.authors || []).join(", "), cover: hit.cover || "" });
  else openBookPage("", { title: t });
});
// 책 수준 한 줄(렉사일·우리 단계): AR이 없는 성인책·고전 원서용. 나중에 빼려면 LV_LINE_ON = false
const LV_LINE_ON = true;
let LV = null, lvWait = null;
// v339: lv.js에 더해 DB(book_lv)에 넣어 둔 수준 줄도 합침 — 매일 채우는 줄은 앱을 다시 올리지 않아도 보임
const lvLoad = () => lvWait || (lvWait = Promise.all([import("./lv.js"), sync.lvExtra()]).then(([m, rows]) => { LV = m.LV; for (const r of rows || []) { if (!r?.k || !r.line) continue; const l = (LV[r.k] = LV[r.k] || []); if (!l.some(([a, t]) => a === (r.au || "") && t === r.line)) l.push([r.au || "", r.line]); } }).catch(() => {}));
function lvLine(title, authors) {
  if (!LV || !title || isKoTitle(title)) return "";
  let au = (Array.isArray(authors) ? authors.join(" ") : authors || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (!/[a-z]/.test(au)) au = "";
  const t = String(title).replace(JAM_PRE, ""), i = t.indexOf(":");
  for (const k of [arNorm(t), i > 0 ? arNorm(t.slice(i + 1)) : ""]) {
    const list = k && LV[k]; if (!list) continue;
    const hit = au ? list.find(([ln]) => !ln || au.includes(ln)) : list.length === 1 ? list[0] : null;
    if (hit) return hit[1];
  }
  return "";
}
function paintLv(el, title, authors) {
  if (!el) return;
  const put = () => { const l = lvLine(title, authors); el.hidden = !l; el.textContent = l ? `📏 ${l}` : ""; };
  el.hidden = true; if (!LV_LINE_ON || !title || isKoTitle(title)) return;
  if (LV) put(); else lvLoad().then(put);
}
const JAM_AR_DEF = { 1: [0.5, 0.7], 2: [0.8, 1.3], 3: [1.6, 2.2], 4: [2.6, 3.1], 5: [3.6, 4.1], 6: [4.8, 5.4], 7: [5.6, 6.2], 8: [6.5, 6.9] }; // DB jam_ar_est를 못 읽었을 때
// v484: 잠수네 J 단계와 크게 어긋나는 AR은 다른 책(같은 제목)일 수 있어 안 써요 — 예: [J3] Hickory Dickory Dock ↔ 애거사 크리스티 소설 AR 6.7
function arRef(title, authors) {
  let v = arRef0(title, authors);
  // v498: 「Magic Tree House 19: Tigers at Twilight」처럼 시리즈 이름이 앞에 붙은 제목은 콜론 뒤 제목으로도 찾아요 (책 페이지와 같은 AR)
  if (v == null) { const m = /^[^:]{2,60}?\s*#?\d{1,3}\s*:\s*(.{3,})$/.exec(String(title || "")); if (m) v = arRef0(m[1], authors); }
  if (v == null) return v;
  try {
    const m = /^J(\d+)$/i.exec(String(jamLevel(title) || "")); let j = m ? Number(m[1]) : null;
    if (j == null) j = lvEst.en.get(arNorm(title)) ?? lvEst.en.get(arNormFull(title)) ?? lvEst.en.get(arNormLast(title)) ?? null;
    const rg = j != null ? (lvJam?.[j] || JAM_AR_DEF[j]) : null, a = arNum(v);
    if (rg && a && (a < rg[0] - 1.5 || a > rg[1] + 1.5)) return null;
  } catch { /* 표를 아직 못 읽음 */ }
  return v;
}
function arRef0(title, authors) {
  if (!AR_REF || !title) return null;
  let au = (Array.isArray(authors) ? authors.join(" ") : authors || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const auKo = !!au.trim() && !/[a-z]/.test(au); if (auKo) au = "";
  // v536: 기록의 글쓴이 칸에 출판사 이름이 들어가 작가가 안 맞아도, 열쇠가 15글자 이상이고 그 제목 책이 하나뿐이면 그 값을 써요
  const pick = (list, needAuthor, key) => {
    if (!list) return null;
    if (au.trim()) { const hit = list.find(([, ln]) => ln.split("|").some((x) => x && au.includes(x))); return hit ? hit[0] : (key && key.length >= 15 && list.length === 1 ? list[0][0] : null); }
    // 작가 이름이 한글뿐(카카오: "재레드 다이아몬드")이면 비교할 수 없으니 제목에 책이 하나뿐일 때만
    if (auKo) return list.length === 1 ? list[0][0] : null;
    return !needAuthor && list.length === 1 ? list[0][0] : null;
  };
  // 그래픽노블판은 원작과 따로: 제목에서 "그래픽노블" 말을 빼고 열쇠 끝에 "gn"을 붙여 찾음 — 작가가 맞거나, 그 열쇠에 책이 하나뿐일 때
  // (그래픽노블은 그림 작가·각색 작가 이름으로 올라가 원작 작가와 다를 때가 많음).
  // 못 찾으면 원작 값을 대신 보여 주지 않도록 콜론 뒤 부제로는 찾지 않음
  const GN = /\(?\s*(an?\s+|the\s+)?graphic\s*novel(\s*(edition|version|adaptation))?\s*\)?|그래픽\s*노블/i;
  if (GN.test(String(title))) {
    const g = String(title).replace(GN, " ").replace(/\s*[:\-–—]\s*$/, "").replace(/\s+/g, " ").trim(), j = g.indexOf(":");
    for (const k of [j > 0 ? arNorm(g.slice(j + 1)) : "", arNorm(g)]) { if (!k) continue; const L = AR_REF[k + "gn"]; if (!L) continue; const v = pick(L, true) ?? (L.length === 1 ? L[0][0] : null); if (v != null) return v; }
    return pick(AR_REF[arNorm(String(title))], true);
  }
  const t = String(title).replace(JAM_PRE, ""), i = t.indexOf(":");
  // 제목 가운데 괄호("Ricky Ricotta's Giant (Mighty) Robot vs. ...")는 괄호 빼고 전체 제목으로 먼저 — 작가가 맞을 때만
  if (/\([^)]*\)\s*\S/.test(t)) { const v = pick(AR_REF[arNormFull(t.replace(/\s*\([^)]*\)/g, ""))], true); if (v != null) return v; }
  // 시리즈 책("Dog Man: Fetch-22")은 콜론 뒤 부제로 먼저 찾기 — 작가가 맞을 때만
  if (i > 0) { const v = pick(AR_REF[arNorm(t.slice(i + 1))], true); if (v != null) return v; }
  return pick(AR_REF[arNorm(t)], false, arNorm(t));
}
const arFindUrl = (isbn, title, authors) => {
  const q = /^97[89]\d{10}$/.test(isbn || "") && !/^(97911|97889)/.test(isbn) ? isbn : [jamOff(title), String(authors || "").split(",")[0]].filter(Boolean).join(" ");
  return "https://www.arbookfind.com/Search?q=" + encodeURIComponent(q.trim());
};
const arNum = (v) => { const n = Math.round(parseFloat(v) * 10) / 10; return n > 0 && n < 15 ? n : null; };
let preferShelf = null; // 포트폴리오 날짜 시트에서 스캔하면 그 책장을 먼저 골라 둠
let shelfManual = false; // 엄마가 책장을 직접 누르면 그 뒤로는 자동으로 바꾸지 않음
$("shelfPick").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (kindSwitch(b.dataset.shelf)) return; chosenShelf = b.dataset.shelf; shelfManual = true; paintShelf(); });
// 이미 들은 책을 「읽은 책」으로(또는 반대로) 고르면 그 기록을 옮기지 않고, 같은 책의 다른 기록(없으면 새 기록)을 엶 — 같은 날 집듣·읽기를 따로 남기게
function kindSwitch(to) {
  const r0 = rec?.existing;
  if (!r0 || isFo(r0) === (to === "focus")) return false;
  const twin = r0.isbn ? records.find((x) => x.isbn === r0.isbn && x !== r0 && isFo(x) === (to === "focus")) : null;
  const d = rDay;
  if (twin) openRecord({ existing: twin, reread: !!twin.done });
  else openRecord({ isbn: r0.isbn || null, self: !r0.isbn, book: bookOfRec(r0) });
  rDay = d; paintDate(); chosenShelf = to; shelfManual = true; paintShelf();
  if (!twin) $("soFar").hidden = true;
  return true;
}
// 제목·작가가 바뀌면 AR을 그 책 기준으로 다시 채움 — 칸이 비었거나 자동으로 채운 값 그대로일 때만 (직접 적은 값은 두고, 함께 쓰는 값으로 잠긴 책도 그대로)
function refreshRecAr() {
  if (!rec || rec.arLock) return;
  const t = $("rTitle").value.trim(), au = $("rAuthor").value.trim(), cur = $("rAr").value.trim();
  if (!cur || (rec.arAuto != null && String(rec.arAuto) === cur)) {
    const rf = t && !isKoTitle(t) ? arRef(t, au) : null;
    $("rAr").value = rf || ""; rec.arAuto = rf || null; rec.arShared = rf || null;
  }
  $("rArFind").href = arFindUrl(rec.isbn, t, au);
  $("rWendyA").href = wendyUrl(rec.isbn, t); $("rWendyA").dataset.t = wendyTerm(rec.isbn, t);
  $("rWendy").hidden = !t || isKoTitle(t) || !!$("rAr").value;
  $("rLexFind").dataset.t = t || ""; $("rLexFind").hidden = !t || isKoTitle(t); // v292: 기록하기 화면 렉사일 찾기
}
$("rTitle").addEventListener("change", refreshRecAr);
$("rAuthor").addEventListener("change", refreshRecAr);
// 직접 입력: 제목을 적는 동안 한글/영어에 맞춰 책장이 따라감 (집중듣기는 그대로)
$("rTitle").addEventListener("input", () => {
  const v = $("rTitle").value.trim();
  if (shelfManual || chosenShelf === "focus" || !/[A-Za-z가-힣]/.test(v)) return;
  const s = isKoTitle(v) ? "ko" : "en";
  if (s !== chosenShelf) { chosenShelf = s; paintShelf(); }
});

function paintDate() {
  const t = localDay(), y = daysAgo(1);
  const which = rDay === t ? "today" : rDay === y ? "yesterday" : "pick";
  [...$("dateChips").querySelectorAll("button")].forEach((b) => b.classList.toggle("on", b.dataset.d === which));
  const [, m, d] = rDay.split("-").map(Number);
  $("datePickBtn").innerHTML = which === "pick" ? `${ico("calendar")}<span>${m}월 ${d}일</span>` : ico("calendar"); $("datePickBtn").setAttribute("aria-label", which === "pick" ? `${m}월 ${d}일 · 날짜 고르기` : "날짜 고르기"); // v569: 달력 그림 (고른 날은 날짜 같이)
  $("dateSay").textContent = `${prettyDay(rDay)}에 읽었어요`;
  $("rDate").max = t; $("rDate").value = rDay;
}
// v511: 어제·날짜를 한 번 고르면 다음에 찍는 책도 그 날짜로 (앱을 새로 열거나 날짜가 바뀌면 오늘로)
let rDayStick = null;
const stickDay = () => { rDayStick = rDay !== localDay() ? { day: rDay, on: localDay() } : null; };
$("dateChips").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-d]"); if (!b || b.dataset.d === "pick") return;
  rDay = b.dataset.d === "today" ? localDay() : daysAgo(1); paintDate(); stickDay();
});
$("rDate").addEventListener("click", () => { try { $("rDate").showPicker(); } catch { /* 지원 안 하는 브라우저는 기본 동작 */ } });
$("rDate").addEventListener("change", () => {
  const v = $("rDate").value;
  if (v > localDay()) toast("오늘 이후 날짜는 고를 수 없어요");
  if (v) rDay = v > localDay() ? localDay() : v;
  paintDate(); stickDay();
});

// v511: 쪽 줄 — 「1쪽부터 [몇]쪽까지 · 전체 321」 (시작 쪽·전체는 글씨, 누르면 칸 · 전체를 모르면 칸으로)
{
  const pp = $("rFrom").parentElement; pp.classList.add("pp-b");
  $("rTotal").placeholder = "?";
  $("rFrom").insertAdjacentHTML("beforebegin", `<button type="button" class="pp-txt" id="rFromTxt"></button>`);
  $("rTo").insertAdjacentHTML("afterend", `<span class="pp-unit">쪽까지</span><span class="pp-unit" id="ppTotL">· 전체</span><button type="button" class="pp-txt" id="rTotTxt"></button>`);
  $("rTotal").insertAdjacentHTML("afterend", `<span class="pp-unit" id="ppTotU">쪽</span>`);
  $("rFromTxt").addEventListener("click", () => { pp.classList.add("ef"); ppPaint(); $("rFrom").focus(); $("rFrom").select?.(); });
  $("rTotTxt").addEventListener("click", () => { pp.classList.add("et"); ppPaint(); $("rTotal").focus(); $("rTotal").select?.(); });
  $("rFrom").addEventListener("change", ppPaint); $("rTotal").addEventListener("change", ppPaint);
  // 시간: +5·+10·+30·+60 작은 단추를 「시간 · 분」 옆 한 줄로
  const tr = $("focusRow").querySelector(".t-add"); if (tr) { $("focusRow").querySelector(".min-row").append(tr); tr.querySelectorAll("button").forEach((b) => { b.textContent = `+${b.dataset.add}`; }); }
}
function ppPaint(reset) {
  const pp = $("rFrom").parentElement; if (reset) pp.classList.remove("ef", "et");
  const ef = pp.classList.contains("ef"), f = $("rFrom").value || "1";
  $("rFromTxt").innerHTML = `${esc(f)} ~ <span class="pp-pen" aria-hidden="true">${ico("pencil")}</span>`; $("rFromTxt").setAttribute("aria-label", `시작 쪽 ${f}쪽 · 눌러서 고치기`); /* v569: 「1 ~ [몇] 쪽까지」 */ $("rFromTxt").hidden = ef; $("rFrom").hidden = !ef;
  const t = $("rTotal").value;
  const et = pp.classList.contains("et") || !t || document.activeElement === $("rTotal");
  $("rTotTxt").textContent = `· 전체 ${t}쪽`; $("rTotTxt").hidden = et;
  $("rTotal").hidden = $("ppTotL").hidden = $("ppTotU").hidden = !et;
}
function syncDone() {
  const on = $("rDone").checked;
  $("rTo").disabled = on;
  if (on) $("rTo").value = $("rTotal").value;
}
$("rDone").addEventListener("change", syncDone);
$("rTotal").addEventListener("input", () => { if ($("rDone").checked) $("rTo").value = $("rTotal").value; });
// 책 상태 카드: 다 읽은 책 / 읽고 있는 책 (둘 중 하나) + 우리 집 책장 (따로 켜고 끄기)
function paintState() {
  const fo = chosenShelf === "focus";
  $("stDoneB").textContent = fo ? "다 들은 책" : "다 읽은 책"; $("stDoneS").textContent = fo ? "끝까지 들었어요" : "끝까지 읽었어요";
  $("stReadB").textContent = fo ? "듣고 있는 책" : "읽고 있는 책"; $("stReadS").textContent = fo ? "지금 듣는 중" : "지금 읽는 중";
  $("rSvR").textContent = fo ? "듣는 중" : "읽는 중"; $("rSvD").textContent = fo ? "다 들음" : "다 읽음"; // v569
  const on = { done: $("rDone").checked, reading: !$("rDone").checked, home: $("rHome").checked };
  [...$("rState").children].forEach((b) => b.setAttribute("aria-pressed", String(!!on[b.dataset.s])));
}
$("rState").addEventListener("click", (e) => {
  const b = e.target.closest("[data-s]"); if (!b) return;
  const s = b.dataset.s;
  if (s === "home") $("rHome").checked = !$("rHome").checked;
  else { $("rDone").checked = s === "done"; $("rDone").dispatchEvent(new Event("change")); }
  paintState();
});

const AR_HINT = "AR만 남기려면 「AR만 저장」을, 읽은 기록과 함께 남기려면 위의 「기록」을 눌러요";
function openRecord({ existing = null, isbn = null, book = null, self = false, reread = false, pick = false, notFocus = false }) {
  rec = { existing, isbn: existing?.isbn || isbn, book, self, reread, pick, scanIsbn: pick && !existing && /^97[89]\d{10}$/.test(isbn || "") ? isbn : null }; // 바코드로 찍은 번호만 (제목으로 찾아 고른 책은 아님)
  rmReset(); // v328: 메모·사진 칸 비우기
  // 스캔해서 들어왔을 때: 누구 기록인지 고르기 (아이가 둘 이상일 때)
  $("rKidWrap").hidden = !(pick && kids.length > 1 && !PEEK);
  $("rKids").innerHTML = kids.map((k) => `<button type="button" role="radio" data-kid="${k.id}" aria-checked="${k.id === activeKid}">${esc(k.nick)}${gradeOf(k) ? ` <small>${gradeOf(k)}</small>` : ""}</button>`).join("");
  const b = book || {};
  const title = existing?.title || b.title || "";
  const authors = existing?.authors || (b.authors || []).join(", ");
  const publisher = existing?.publisher || b.publisher || "";
  const category = existing?.category || b.category || "";
  const total = existing?.totalPages || b.pages || null;
  const desc = existing?.description || b.description || "";

  setImg($("rCover"), existing?.cover || b.cover);
  $("rTitleText").textContent = title;
  $("rTitleText").hidden = self;
  $("rTitle").hidden = !self; $("rAuthor").hidden = !self;
  paintMid("rMid", title, authors, rec.isbn, publisher);
  $("rTitle").value = title; $("rAuthor").value = authors;
  $("rFind").hidden = !self; $("rFindList").hidden = true; $("rFindList").innerHTML = "";
  $("rMine").hidden = true; $("rMine").innerHTML = ""; // v453
  $("rMeta").textContent = [!self && authors, publisher, total && `${total}쪽`] // v511: 기록 창은 한 줄로 짧게 (지은이 · 출판사 · 쪽수)
    .filter(Boolean).join(" · ") || (rec.isbn ? `ISBN ${rec.isbn}` : "");
  // 한 줄 소개: 화면은 먼저 열고, 추천 도서 목록에 있으면 나중에 채움 (스캔이 느려지지 않게)
  $("rIntro").hidden = true; $("rIntro").textContent = "";
  if (title && !self) {
    const mine = rec;
    sync.bookIntro(title).then((line) => {
      if (line && rec === mine) { $("rIntro").textContent = line; $("rIntro").hidden = false; }
    });
  }
  $("rDesc").textContent = descTrim(desc); $("rDesc").classList.remove("open");
  $("rDescHead").hidden = !desc;

  // 책장 미리 고르기: 집중듣기 칸에서 왔으면 집중듣기, 아니면 제목 글자(한글/영어)가 먼저, 제목이 없을 때만 포트폴리오 칸 → ISBN 앞자리
  const byTitle = title ? (isKoTitle(title) ? "ko" : "en") : null;
  shelfManual = false;
  chosenShelf = existing ? shelfOf(existing) : (!notFocus && preferShelf === "focus") ? "focus"
    : byTitle || (preferShelf && preferShelf !== "focus" ? preferShelf : null) || (rec.isbn?.startsWith("97911") || rec.isbn?.startsWith("97889") ? "ko" : "en");
  paintShelf();
  rDay = returnDay || (rDayStick && rDayStick.on === localDay() ? rDayStick.day : localDay()); paintDate(); // v511

  let prev = existing && !reread ? readTo(existing) : 0, sibTxt = "";
  { // v571: 같은 책의 읽은 기록 · 들은 기록은 따로 두되, 중간에 한 챕터만 들었으면 (새로 적는 기록은 원래대로 1쪽부터) 다음 시작 쪽은 둘 중 더 뒤 쪽 다음부터
    const sib = rec.isbn ? recsOf(rec.isbn) : null, foNow = existing ? isFo(existing) : chosenShelf === "focus";
    const other = sib && (foNow ? sib.read : sib.fo);
    if (other && !other.done && !reread && existing && (foNow ? partFo(existing) : partFo(other)) && readTo(other) > prev) { prev = readTo(other); sibTxt = `${foNow ? "읽은" : "들은"} 기록 ${prev}쪽까지`; }
  }
  $("soFar").hidden = !prev && !reread;
  $("soFar").textContent = reread ? `${roundOf(existing) + 1}번째 ${isFo(existing) ? "듣기" : "읽기"} 시작` // v511: 짧게 (쪽 줄 옆에)
    : sibTxt || (prev ? `지난번 ${prev}쪽까지` : "");
  $("rTotal").value = total || "";
  $("rFrom").value = prev + 1; // 다음 기록은 지난번 다음 쪽부터 (고칠 수 있어요)
  $("rTo").value = ""; $("rMin").value = ""; $("rHour").value = "";
  $("rTo").placeholder = "몇"; ppPaint(true); // v511
  // 쪽수 정보가 없는 책: 적어 주면 다른 회원과 함께 써요
  rec.noPages = !total && !!rec.isbn && !self;
  $("pagesShare").hidden = !rec.noPages;
  $("rDone").checked = false; // 완독은 직접 고를 때만 (기본: 읽고 있는 책)
  $("rHome").checked = !!existing?.home;
  rStars.set(existing?.score || 0);
  // AR 지수: 내 기록에 적어 둔 값 → 없으면 다른 회원이 적은 값을 채워 둠
  $("rAr").value = existing?.ar || ""; $("arSay").textContent = AR_HINT; $("arSay").hidden = false; rec.arShared = null;
  // 회원 값이 없으면 Bookshare 참고값을 미리 채워 둠 (공유 값으로는 저장하지 않음)
  if (!existing?.ar && title && !isKoTitle(title)) { const rf = arRef(title, authors); if (rf) { $("rAr").value = rf; rec.arShared = rf; rec.arAuto = rf; } }
  $("rArFind").href = arFindUrl(rec.isbn, title, authors);
  $("rWendyA").href = wendyUrl(rec.isbn, title); $("rWendyA").dataset.t = wendyTerm(rec.isbn, title);
  $("rWendy").hidden = !title || isKoTitle(title) || !!$("rAr").value;
  $("rLexFind").dataset.t = title || ""; $("rLexFind").hidden = !title || isKoTitle(title);
  if (rec.isbn) {
    const mine = rec;
    sync.bookAr(rec.isbn).then((ar) => {
      if (rec !== mine || ar == null) return;
      // 이미 AR이 있는 책: 칸은 감추고 함께 쓰는 값을 기록에 넣어요
      rec.arShared = ar; rec.arLock = true; $("rAr").value = ar; $("arRow").hidden = true;
    });
  }
  paintState();
  $("pagesLabel").textContent = prev ? "오늘 쪽" : "쪽"; // v511: 이름은 짧게 (칸 안 글씨로 알려 줘요)
  syncDone();
  $("rTiming").textContent = rec.isbn ? `ISBN ${rec.isbn}` : "";
  paintRecSeries();
  $("rEs").hidden = !existing || !!PEEK; // v372 독후감 책장으로
  if (!$("recordPage").open) $("recordPage").showModal(); // 같은 책 기록으로 바로 옮길 때는 열린 채로
  $("recordPage").scrollTop = 0;
  if (self) setTimeout(() => $("rTitle").focus(), 50);
}
$("rDesc").addEventListener("click", () => $("rDesc").classList.toggle("open"));
// 시리즈: 제목 끝 괄호가 시리즈처럼 보이면 "시리즈인가요?" 물어보기 · ✎로 제목·시리즈 직접 고치기 (고친 내용은 같은 책을 찍는 회원 모두에게)
const SER_NO_KEY = "kbc-ser-no";
const SER_SKIP = /세이펜|CD|DVD|MP3|오디오|양장|포함|부록|구성|세트|합본|개정|특별|한정|보급|원서|번역|\bPb\b|paperback|hardcover|board\s*book|book\s*&|=|판$/i;
// 단서 순서: 제목 끝 괄호 → 책 소개 글(『…』제N권, …N권인) → 제목 모양(이름 N: 부제 · 이름 N · 이름: 부제)
// v375: 책 소개가 문장 중간에서 끊겨 오면(카카오 소개는 중간에서 잘림) 마지막으로 끝난 문장까지만 · 너무 많이 줄면 "…"
function descTrim(t) {
  const s = String(t || "").trim();
  if (!s || /[.!?。…~♡♥)\]"'”’」』]$/.test(s)) return s;
  let end = -1; for (const m of s.matchAll(/[.!?。][)\]"'”’」』]*(?=\s|$)/g)) end = m.index + m[0].length;
  return end > s.length * 0.4 ? s.slice(0, end) : s + "…";
}
function guessSeries(title, desc = "") {
  title = String(title || "").trim();
  const m = title.match(/^(.*\S)\s*\(([^()]{2,40})\)\s*$/);
  if (m && !SER_SKIP.test(m[2])) {
    const n = m[2].trim().match(/^(.*?)[\s#:.\-]*(\d{1,4})\s*(권|편|호)?$/);
    const name = (n ? n[1] : m[2]).trim();
    if (name.length >= 2) return { title: m[1].trim(), name, no: n ? n[2] : "" };
  }
  const d = String(desc || "").slice(0, 600);
  let x = d.match(/『([^』]{2,40})』\s*(?:시리즈\s*)?(?:의\s*)?(?:제\s*)?(\d{1,4})\s*(?:권|번째)/)
    || d.match(/(?:^|[\s,.'"‘“])([가-힣A-Za-z][가-힣A-Za-z0-9 ]{1,28}?)\s+(?:시리즈\s*)?(?:제\s*)?(\d{1,4})권(?:인|이|으로|째|은|의)/);
  if (x && x[1].trim().length >= 2) return { title, name: x[1].trim(), no: x[2] };
  if ((x = title.match(/^(.{2,40}?)\s*(\d{1,4})\s*권?\s*[:：]\s*\S/)) && /[가-힣A-Za-z]/.test(x[1])) return { title, name: x[1].trim(), no: x[2] };
  if ((x = title.match(/^(.{2,40}?)\s+(\d{1,3})\s*권?$/)) && /[가-힣A-Za-z]/.test(x[1])) return { title, name: x[1].trim(), no: x[2] };
  // "이름: 부제"는 부제일 때가 많아서, 소개 글에 시리즈·권 이야기가 있을 때만
  if (/시리즈|\d+\s*권/.test(d) && (x = title.match(/^([^:：]{2,25}?)\s*[:：]\s*\S/)) && /[가-힣A-Za-z]/.test(x[1])) return { title, name: x[1].trim(), no: "" };
  return null;
}
const serSplit = (s) => { const m = String(s || "").match(/^(.*?)\s*(\d{1,4})\s*(권|편|호)?$/); return m && m[1] ? { name: m[1].trim(), no: m[2] } : { name: String(s || "").trim(), no: "" }; };
const serNoList = () => { try { return JSON.parse(localStorage.getItem(SER_NO_KEY)) || []; } catch { return []; } };
const recTitle = () => rec?.existing?.title || rec?.book?.title || "";
const recSeries = () => rec?.existing?.series || rec?.book?.series || "";
const recDesc = () => rec?.existing?.description || rec?.book?.description || "";
function paintRecSeries() {
  const ok = rec && !rec.self && !PEEK;
  $("rPen").hidden = !ok; $("rEdBox").hidden = true;
  const ser = recSeries();
  $("rSerTag").hidden = !ser;
  if (ser) { const s = serSplit(ser); $("rSerTag").innerHTML = `${BK_B} ${esc(s.name)}${s.no ? ` · ${esc(s.no)}권` : ""}`; }
  // 이미 기록한 책: 알라딘·국립중앙도서관에 시리즈 정보가 있으면 저절로 넣음 (책 한 권만 조회)
  if (ok && !ser && rec.isbn && rec.existing && !rec.serLooked) {
    rec.serLooked = true; const mine = rec;
    lookupBook(rec.isbn).then(({ book }) => { if (book?.series && rec === mine && !recSeries()) applyRecSeries(recTitle(), book.series, true); }).catch(() => {});
  }
  const g = ok && !ser ? guessSeries(recTitle(), recDesc()) : null;
  const key = rec?.isbn || recTitle();
  rec && (rec.serGuess = g && !serNoList().includes(key) ? g : null);
  $("rSerSug").hidden = !rec?.serGuess;
  if (rec?.serGuess) $("rSerQ").innerHTML = `${BK_B} 시리즈인가요? <b>${esc(g.name)}</b>${g.no ? ` ${esc(g.no)}권` : ""}`;
}
function applyRecSeries(title, series, quiet = false) {
  title = String(title || "").trim().slice(0, 200); series = String(series || "").trim().slice(0, 100);
  if (!title) { toast("제목을 적어 주세요"); return false; }
  if (rec.existing) { rec.existing.title = title; if (series) rec.existing.series = series; else delete rec.existing.series; saveRecords(); }
  rec.book = { ...(rec.book || {}), title, ...(series ? { series } : {}) };
  if (!series) delete rec.book.series;
  $("rTitleText").textContent = title;
  paintMid("rMid", title, rec.existing?.authors || (rec.book.authors || []).join?.(", ") || "", rec.isbn, rec.existing?.publisher || rec.book.publisher);
  if (rec.isbn && !quiet) sync.fixBookTitle(rec.isbn, title, series).then(() => toast("고쳤어요 · 같은 책을 찍는 회원에게도 이렇게 보여요", 2600)).catch(() => toast("이 기록만 고쳤어요 (인터넷 연결을 확인해 주세요)"));
  paintRecSeries();
  return true;
}
$("rSerYes").addEventListener("click", () => { const g = rec?.serGuess; if (g) applyRecSeries(g.title, `${g.name}${g.no ? ` ${g.no}` : ""}`); });
$("rSerNo").addEventListener("click", () => {
  const key = rec?.isbn || recTitle(); if (!key) return;
  try { localStorage.setItem(SER_NO_KEY, JSON.stringify([...serNoList(), key].slice(-300))); } catch {}
  $("rSerSug").hidden = true;
});
$("rPen").addEventListener("click", () => {
  if (!$("rEdBox").hidden) { $("rEdBox").hidden = true; return; }
  const g = rec.serGuess, s = serSplit(recSeries());
  $("rEdTitle").value = g ? g.title : recTitle();
  $("rEdSer").value = g ? g.name : s.name; $("rEdNo").value = g ? g.no : s.no;
  $("rEdBox").hidden = false; $("rEdTitle").focus();
});
$("rEdCancel").addEventListener("click", () => { $("rEdBox").hidden = true; });
$("rEdSave").addEventListener("click", () => {
  const name = $("rEdSer").value.trim(), no = $("rEdNo").value.replace(/[^0-9]/g, "");
  if (applyRecSeries($("rEdTitle").value, name ? `${name}${no ? ` ${no}` : ""}` : "")) $("rEdBox").hidden = true;
});
for (const id of ["rEdTitle", "rEdSer", "rEdNo"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("rEdSave").click(); } });
// v453: 직접 적기 — 제목을 적으면 우리 집 기록(모든 아이)에서 같은 책을 찾아 한 번에 채우기 (바코드 없이 적은 책도 다시 안 적게)
let mineHits = [], mineT = 0;
const mineKid = (r) => r.kid || kids[0]?.id || "";
const mineNorm = (x) => jamOff(x).toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
function paintMine() {
  if (!rec?.self || PEEK) { $("rMine").hidden = true; return; }
  const q = mineNorm($("rTitle").value);
  if (q.length < 2) { $("rMine").hidden = true; return; }
  const seen = new Map();
  for (const r of allRecords) {
    const n = mineNorm(r.title); if (!n || !n.includes(q)) continue;
    const k = n + "|" + (mineKid(r) === activeKid ? "me" : "o");
    const o = seen.get(k); if (!o || (!o.cover && r.cover) || (!o.totalPages && r.totalPages)) seen.set(k, r);
  }
  mineHits = [...seen.values()].sort((a, b) => (mineNorm(a.title) === q ? 0 : 1) - (mineNorm(b.title) === q ? 0 : 1) || (mineKid(a) === activeKid) - (mineKid(b) === activeKid)).slice(0, 5);
  if (!mineHits.length) { $("rMine").hidden = true; return; }
  $("rMine").innerHTML = `<small>우리 집에서 읽은 책이에요 · 누르면 한 번에 채워요</small>` + mineHits.map((r, i) => {
    const who = kids.find((k) => k.id === mineKid(r))?.nick || "";
    const me = mineKid(r) === activeKid;
    return `<button type="button" class="find-item" data-m="${i}">${r.cover ? `<img ${cvAttr(r.cover, r.isbn)} alt="">` : `<span class="noimg"></span>`}
      <span><b>${esc(r.title)}</b><small>${esc([who && (me ? `${who} · 이미 책장에 있어요` : who), r.authors, r.totalPages && `${r.totalPages}쪽`].filter(Boolean).join(" · "))}</small></span></button>`;
  }).join("");
  $("rMine").hidden = false;
}
$("rTitle").addEventListener("input", () => { clearTimeout(mineT); mineT = setTimeout(paintMine, 250); });
$("rMine").addEventListener("click", (e) => {
  const t = e.target.closest("[data-m]"); if (!t || !rec) return;
  const r = mineHits[Number(t.dataset.m)]; if (!r) return;
  if (mineKid(r) === activeKid) {
    $("rMine").hidden = true;
    const ex = allRecords.find((x) => mineKid(x) === activeKid && mineNorm(x.title) === mineNorm(r.title) && !isFo(x) === (chosenShelf !== "focus"));
    if (ex) { if (ex.done) { toast("이 아이가 이미 다 읽은 책이에요 · 책장에서 「다시 읽기」를 눌러 주세요", 3500); return; } openRecord({ existing: ex }); return; }
    toast("이 아이 책장에 이미 있는 책이에요", 3000); return;
  }
  $("rTitle").value = r.title || "";
  $("rAuthor").value = r.authors || "";
  if (r.totalPages) $("rTotal").value = r.totalPages;
  rec.book = { ...(rec.book || {}), cover: r.cover || "", publisher: r.publisher || "", authors: r.authors ? [r.authors] : [], category: r.category || "" };
  setImg($("rCover"), r.cover);
  const nIsbn = rec.scanIsbn || (/^97[89]\d{10}$/.test(r.isbn || "") ? r.isbn : null);
  rec.isbn = nIsbn; $("rTiming").textContent = nIsbn ? `ISBN ${nIsbn}` : "";
  rec.arLock = false; $("arRow").hidden = false; $("rAr").value = r.ar || ""; rec.arAuto = null;
  if (!shelfManual && chosenShelf !== "focus") { const s = shelfOf(r); if (s === "ko" || s === "en") { chosenShelf = s; paintShelf(); } }
  if (!r.ar) refreshRecAr();
  $("rMine").hidden = true; $("rFindList").hidden = true;
  syncDone();
  toast(r.totalPages ? `제목·표지·쪽수(${r.totalPages}쪽)를 채웠어요` : "제목과 표지를 채웠어요");
});
// 셀프등록: 제목으로 비슷한 책을 찾아 표지·쪽수 채우기
let findResults = [];
$("rFind").addEventListener("click", async () => {
  const q = jamOff($("rTitle").value);
  if (q.length < 2) { toast("책 제목을 먼저 적어 주세요"); $("rTitle").focus(); return; }
  $("rFindList").hidden = false;
  $("rFindList").innerHTML = `<small>찾는 중…</small>`;
  try {
    const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    findResults = r.ok ? (await r.json()).results || [] : [];
    $("rFindList").innerHTML = findResults.length
      ? `<small>같은 책을 고르면 표지와 쪽수를 채워요</small>` + findResults.map((b, i) => `<button type="button" class="find-item" data-i="${i}">
          ${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="">` : `<span class="noimg"></span>`}
          <span><b>${esc(b.title)}${kbMark(b.isbn, b.title)}</b><small>${esc([(b.authors || []).join(", "), b.publisher].filter(Boolean).join(" · "))}${b.pages ? ` · ${b.pages}쪽` : ""}</small></span></button>`).join("") /* v315: 출판사도 보여 줘서 판을 고르기 쉽게 */
      : `<small>비슷한 책을 찾지 못했어요. 제목과 쪽수를 직접 적어 주세요.</small>`;
  } catch { $("rFindList").innerHTML = `<small>찾지 못했어요. 인터넷 연결을 확인해 주세요.</small>`; }
});
// 기록은 남기지 않고 AR 지수만 저장 (책마다 하나 · 모든 회원이 같이 봐요)
$("rArSave").addEventListener("click", async () => {
  if (!rec || PEEK) return;
  const ar = arNum($("rAr").value);
  if (!ar) { toast("AR 지수는 0.1부터 14.9까지 숫자로 적어 주세요"); $("rAr").focus(); return; }
  if (!sync.myId()) { toast("로그인하면 AR 지수를 저장할 수 있어요"); return; }
  // 바코드 번호를 모르면 제목(+작가·쪽수)으로 같은 책을 찾아 그 번호로 저장
  if (!rec.isbn) {
    const t = jamOff($("rTitle").value), au = $("rAuthor").value.trim().toLowerCase(), pg = Number($("rTotal").value) || 0; // v290: 잠수네 단계 표시는 떼고 같은 책 찾기
    const norm = (x) => String(x || "").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
    let hit = null;
    if (t.length >= 2) {
      $("rArSave").disabled = true;
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(t)}`);
        const list = r.ok ? (await r.json()).results || [] : [];
        const sc = (b) => (norm(b.title) === norm(t) ? 10 : -99) + (au && (b.authors || []).join(" ").toLowerCase().includes(au.split(/[ ,]/)[0]) ? 3 : 0) + (pg && b.pages && Math.abs(b.pages - pg) <= 8 ? 2 : 0);
        hit = list.filter((b) => /^97[89]\d{10}$/.test(b.isbn || "")).map((b) => [sc(b), b]).filter(([x]) => x >= 10).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
      } catch {}
      $("rArSave").disabled = false;
    }
    if (!hit) { toast("같은 책을 찾지 못해 AR만 따로 저장할 수 없어요. 제목을 확인하거나 「제목으로 표지·쪽수 찾기」로 책을 골라 주세요", 4500); return; }
    rec.isbn = hit.isbn; $("rTiming").textContent = `ISBN ${rec.isbn}`;
  }
  let st;
  try { st = await sync.setBookAr(rec.isbn, ar); } catch { toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요"); return; }
  if (st === "locked") { const sh = await sync.bookAr(rec.isbn); if (sh != null) { rec.arShared = sh; rec.arLock = true; $("rAr").value = sh; $("arRow").hidden = true; } toast(`이 책은 다른 회원이 먼저 AR ${sh ?? ""}을 적어 두었어요`); return; }
  rec.arShared = ar;
  const { read, fo } = recsOf(rec.isbn); let ch = false;
  for (const r of [read, fo]) if (r && shelfOf(r) !== "ko" && r.ar !== ar) { r.ar = ar; ch = true; }
  if (ch) saveRecords();
  toast(`AR ${ar.toFixed(1)}로 저장했어요 · 읽은 기록은 남기지 않았어요`, 3200);
});
$("rFindList").addEventListener("click", (e) => {
  const t = e.target.closest("[data-i]"); if (!t || !rec) return;
  const b = findResults[Number(t.dataset.i)];
  // 고른 책으로 바꿈: 표지·쪽수뿐 아니라 작가·ISBN·AR도 그 책 것으로 (전에 고른 다른 책 값이 남지 않게, v253)
  rec.book = { ...(rec.book || {}), cover: b.cover || "", publisher: b.publisher || "", authors: b.authors || [] };
  if ((b.authors || []).length) $("rAuthor").value = b.authors.join(", ");
  if (b.pages) $("rTotal").value = b.pages;
  setImg($("rCover"), b.cover);
  // 바코드로 찍은 번호가 있으면 그 번호가 실제 책이라 그대로 둠, 없으면 고른 책의 번호로
  const nIsbn = rec.scanIsbn || (/^97[89]\d{10}$/.test(b.isbn || "") ? b.isbn : null);
  rec.isbn = nIsbn; $("rTiming").textContent = nIsbn ? `ISBN ${nIsbn}` : "";
  rec.arLock = false; $("arRow").hidden = false; $("rAr").value = ""; rec.arAuto = null;
  refreshRecAr();
  if (nIsbn) {
    const mine = rec, want = nIsbn;
    sync.bookAr(nIsbn).then((ar) => { if (rec === mine && rec.isbn === want && ar != null) { rec.arShared = ar; rec.arLock = true; $("rAr").value = ar; $("arRow").hidden = true; } }).catch(() => {});
  }
  $("rFindList").hidden = true;
  syncDone();
  // v464: 제목 검색(카카오 등)은 쪽수를 안 줘서, 고른 책의 ISBN으로 알라딘·국립중앙도서관에 쪽수를 한 번 더 물어 채움
  const isb = /^97[89]\d{10}$/.test(b.isbn || "") ? b.isbn : null;
  if (!b.pages && isb) {
    const mine = rec, el = $("rTotal"), ph = el.placeholder;
    toast("표지를 채웠어요 · 쪽수 찾는 중…", 2000); el.placeholder = "쪽수 찾는 중…";
    fetch(`/api/book?isbn=${isb}`).then((r) => (r.ok ? r.json() : null)).then((x) => {
      if (rec !== mine) return;
      return Number(x?.pages) || sync.sharedBook(isb).then((sb) => Number(sb?.pages) || 0).catch(() => 0); // v555: 바코드처럼 회원이 적어 둔 쪽수도
    }).then((pg0) => {
      if (rec !== mine) return;
      const pg = Number(pg0) || 0;
      if (pg && !el.value) { el.value = pg; syncDone(); if ($("rDone").checked) $("rTo").value = pg; toast(`쪽수(${pg}쪽)도 채웠어요`); }
      else if (!pg && !el.value) toast("이 책은 쪽수를 찾지 못했어요. 직접 적어 주세요", 3000);
    }).catch(() => {}).finally(() => { el.placeholder = ph; });
    return;
  }
  toast(b.pages ? `표지와 쪽수(${b.pages}쪽)를 채웠어요` : "표지를 채웠어요");
});

function saveRecord() {
  if (!rec) return;
  const r0 = rec.existing;
  if (r0 && isFo(r0) !== (chosenShelf === "focus")) { kindSwitch(chosenShelf); toast("들은 기록과 읽은 기록은 따로 남겨요. 쪽수를 확인하고 저장해 주세요", 4000); return; }
  const prev = r0 && !rec.reread ? readTo(r0) : 0;
  const total = parseInt($("rTotal").value, 10) || null;
  const done = $("rDone").checked;
  if (rec.reread && readsThisYear(r0) >= MAX_READS_PER_YEAR) { toast(`같은 책은 한 해에 ${MAX_READS_PER_YEAR}번까지 기록할 수 있어요`); return; }
  const to = done ? total : parseInt($("rTo").value, 10) || null;
  const from = parseInt($("rFrom").value, 10) || prev + 1;
  const title = rec.self ? $("rTitle").value.trim() : (r0?.title || rec.book?.title || "");
  if (!title) { toast("책 제목을 적어 주세요"); $("rTitle").focus(); return; }
  if (done && !total) { toast("전체 쪽수를 적어 주세요"); $("rTotal").focus(); return; }
  if (!to) { toast("몇 쪽까지 읽었는지 적어 주세요"); $("rTo").focus(); return; }
  if (total && to > total) { toast(`전체 쪽수(${total}쪽)보다 클 수 없어요`); return; }
  // 지난 날짜를 뒤늦게 적을 때는 앞쪽 쪽수도 받음 (읽은 날짜가 마지막 기록보다 앞일 때만)
  const rs0 = r0 && !rec.reread ? roundSessions(r0) : [];
  const lastDay = rs0.reduce((m, s) => (s.day && s.day > m ? s.day : m), "");
  const backfill = !!prev && to <= prev && !!lastDay && rDay < lastDay;
  if (to <= prev && !backfill) { toast(`지난번(${prev}쪽)보다 뒤의 쪽을 적어 주세요. 지난 날 기록이면 읽은 날짜를 먼저 골라 주세요`, 3500); return; }
  const ov = backfill && rs0.some((s) => (s.from || 1) <= to && (s.to || 0) >= from) ? " · 이미 기록한 쪽과 겹쳐요" : "";
  if (from < 1 || from > to) { toast(`시작 쪽(${from}쪽)이 끝 쪽(${to}쪽)보다 클 수 없어요`); $("rFrom").focus(); return; }

  const minutes = chosenShelf === "focus" ? ((parseInt($("rHour").value, 10) || 0) * 60 + (parseInt($("rMin").value, 10) || 0)) || null : null;
  // v567: 집중듣기도 시간 없이 책만 먼저 적을 수 있어요 (그날 전체 들은 시간은 포트폴리오 제목 줄에)
  if (rDay > localDay()) { rDay = localDay(); paintDate(); toast("오늘 이후 날짜는 고를 수 없어요"); return; }
  const arIn = $("rAr").value.trim(), ar = chosenShelf === "ko" ? null : arNum(arIn);
  if (chosenShelf !== "ko" && arIn && !ar) { toast("AR 지수는 0.1부터 14.9까지 숫자로 적어 주세요"); $("rAr").focus(); return; }

  // 같은 책은 읽은 기록 하나 · 들은 기록 하나만 (같은 종류가 이미 있으면 그 기록에 이어서)
  const twin = rec.isbn ? records.find((x) => x.isbn === rec.isbn && x !== r0 && isFo(x) === (chosenShelf === "focus")) : null;
  if (twin) { // 막지 않고 그 기록으로 옮겨서 다음 회차(다 끝낸 책) 또는 이어서 적기 (v224)
    const fo = chosenShelf === "focus", again = !!twin.done;
    if (again && readsThisYear(twin) >= MAX_READS_PER_YEAR) { toast(`같은 책은 한 해에 ${MAX_READS_PER_YEAR}번까지 기록할 수 있어요`); return; }
    const d = rDay, hh = $("rHour").value, mm = $("rMin").value, tv = $("rTo").value, dn = $("rDone").checked;
    openRecord({ existing: twin, reread: again });
    rDay = d; paintDate(); $("rHour").value = hh; $("rMin").value = mm;
    if (again) { $("rTo").value = tv; $("rDone").checked = dn; } // 다음 회차는 1쪽부터라 적은 쪽수를 그대로 둠
    toast(`이미 ${fo ? "들은" : "읽은"} 책이라 ${again ? `${roundOf(twin) + 1}번째 ${fo ? "듣기" : "읽기"}로` : "그 기록에 이어서"} 적어요. 쪽수를 확인하고 저장해 주세요`, 4500);
    return;
  }
  // v496: 바코드가 없거나 판이 달라도 제목이 같은 책을 전에 적었으면 (다른 날이어도) 이어 적을지 물어봐요
  if (!r0 && !rec.sameAsked) {
    const nt = (t) => jamOff(String(t || "")).toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
    const k = nt(title), fo = chosenShelf === "focus";
    const tw2 = k.length >= 2 ? records.find((x) => nt(x.title) === k && isFo(x) === fo && !x.stopped) || records.find((x) => nt(x.title) === k && isFo(x) === fo) : null;
    if (tw2) {
      const ls = (tw2.sessions || []).reduce((a, x) => (!a || String(x.day || "") >= String(a.day || "") ? x : a), null);
      const when = ls?.day ? `${+ls.day.slice(5, 7)}/${+ls.day.slice(8, 10)}${ls.to ? ` · ${ls.to}쪽까지` : ""}` : "";
      rec.sameAsked = true;
      if (confirm(`「${tw2.title}」을(를) 전에 ${fo ? "들은" : "읽은"} 기록이 있어요${when ? ` (${when})` : ""}.\n\n확인: 그 기록에 이어 적기\n취소: 새 책으로 따로 적기`)) {
        const again = !!tw2.done;
        if (again && readsThisYear(tw2) >= MAX_READS_PER_YEAR) { toast(`같은 책은 한 해에 ${MAX_READS_PER_YEAR}번까지 기록할 수 있어요`); return; }
        const d = rDay, hh = $("rHour").value, mm = $("rMin").value, tv = $("rTo").value, dn = $("rDone").checked;
        openRecord({ existing: tw2, reread: again });
        rDay = d; paintDate(); $("rHour").value = hh; $("rMin").value = mm;
        if (again) { $("rTo").value = tv; $("rDone").checked = dn; }
        toast(`${again ? `${roundOf(tw2) + 1}번째 ${fo ? "듣기" : "읽기"}로` : "그 기록에 이어서"} 적어요. 쪽수를 확인하고 저장해 주세요`, 4500);
        return;
      }
    }
  }
  const session = { from, to, day: rDay, ...(minutes ? { minutes } : {}) }; rmAttach(session); // v328
  if (ar && rec.isbn && !PEEK && ar !== rec.arShared) sync.setBookAr(rec.isbn, ar).catch(() => {});
  if (rec.noPages && total && !PEEK) sync.sharePages({ isbn: rec.isbn, title, authors: r0?.authors || (rec.book?.authors || []).join(", "), publisher: r0?.publisher || rec.book?.publisher, cover: r0?.cover || rec.book?.cover, pages: total }).catch(() => {});
  let r;
  if (r0) {
    r = r0;
    if (rec.reread) { r.round = roundOf(r) + 1; r.done = false; delete r.doneAt; delete r.doneDay; }
    if (roundOf(r) > 1) session.round = roundOf(r);
    r.sessions.push(session);
    if (backfill) r.sessions.sort((a, b) => (a.round || 1) - (b.round || 1) || String(a.day || "").localeCompare(String(b.day || ""))); // 날짜순으로 제자리에
    delete r.stopped; // 그만 읽었던 책도 다시 기록하면 읽는 중으로
    r.shelf = chosenShelf;
    if (total) r.totalPages = total;
    if ($("rHome").checked) r.home = true; else delete r.home;
    if (rStars.get()) r.score = rStars.get(); else delete r.score;
    if (ar) r.ar = ar; else if (chosenShelf !== "ko") delete r.ar;
    records = [r, ...records.filter((x) => x.id !== r.id)]; // 최근 읽은 책이 앞으로
  } else {
    firstBook = !PEEK && records.length === 0; // v429: 이 아이 책장 첫 칸
    const b = rec.book || {};
    r = {
      id: crypto.randomUUID?.() || String(Date.now()),
      isbn: rec.isbn || "",
      title,
      authors: rec.self ? $("rAuthor").value.trim() : (b.authors || []).join(", "),
      publisher: b.publisher || "",
      cover: b.cover || "",
      description: (b.description || "").slice(0, 2000),
      category: b.category || "",
      ...(b.series ? { series: String(b.series).slice(0, 100) } : {}),
      shelf: chosenShelf,
      totalPages: total,
      sessions: [session],
      ...($("rHome").checked ? { home: true } : {}),
      ...(ar ? { ar } : {}),
      done: false, score: rStars.get() || null, note: "", bonus: false, finishes: [], bonusRounds: [],
      date: new Date().toISOString(),
    };
    records.unshift(r);
    // 새로 저장한 책은 모두 함께 쓰는 책 목록(books)에 올려 두기 (v376: 바코드로 찾은 책도) → 다음부터 누구나 바로 찾음
    if (r.isbn && !PEEK) {
      sync.shareBook({ isbn: r.isbn, title: r.title, authors: r.authors, publisher: r.publisher, cover: r.cover, pages: total }).catch(() => {});
      coverKeep(r.isbn, r.cover); // v376: 표지 그림도 우리 보관함에
    }
  }
  const gained = backfill ? Math.max(0, to - from + 1) : to - prev;
  const finished = !!(r.totalPages && to >= r.totalPages);
  if (finished && !r.done) {
    r.done = true; r.doneAt = Date.now(); r.doneDay = rDay;
    r.finishes = [...(r.finishes || []).filter((f) => f.round !== roundOf(r)), { round: roundOf(r), day: rDay, at: r.doneAt }];
  }
  rmCover(r); // v328
  // v375: 한글책·영어책에 적은 읽은 시간 → 포트폴리오 그날 기록(그 책 시간, 책 화면 「읽은 시간」과 같은 모양)
  const readMin = !isFo(r) ? ((parseInt($("rHour").value, 10) || 0) * 60 + (parseInt($("rMin").value, 10) || 0)) : 0;
  if (readMin > 0) { journal.push({ id: crypto.randomUUID?.() || String(Date.now() + 1), day: rDay, cat: shelfOf(r), book: r.id, what: r.title, minutes: readMin, text: "" }); saveJournal(); }
  saveRecords();
  $("monthFilter").value = "all";
  render();
  rec = null;
  const firstBk = firstBook; firstBook = false;
  if (isFo(r)) { // 집중듣기: 포인트·스탬프·독후활동 없이 기록만
    flow = null;
    $("recordPage").close("saved");
    if (firstBk) { fcOpen(); return; } // v429
    toast(finished ? `👂 끝까지 들었어요! (${fmtMin(minutes)})` : `👂 ${to}쪽까지 들었어요 · ${fmtMin(minutes)}${ov}`, ov ? 3500 : undefined);
    return;
  }
  flow = { r, pages: gained };
  $("recordPage").close("saved");
  if (firstBk) fcOpen(finished ? () => $("finishSheet").showModal() : null); // v429: 첫 기록은 축하부터
  else if (finished) $("finishSheet").showModal();
  else burst(gained, () => toast(`📖 ${to}쪽까지 읽었어요!${minutes ? ` · ${fmtMin(minutes)}` : ""}${ov}`, ov ? 3500 : undefined));
}
$("rSave").type = "button";
$("rSave").addEventListener("click", saveRecord);
// v569: 맨 아래 「읽는 중 / 다 읽음」 — 누르면 상태도 정하고 바로 저장 (잠수네처럼, 회원 건의)
for (const id of ["rSave2", "rSave3"]) $(id).addEventListener("click", () => { $("rDone").checked = $(id).dataset.sv === "done"; $("rDone").dispatchEvent(new Event("change")); paintState(); saveRecord(); });
// v355: 시간 칸 "+5분·+10분·+30분·+1시간" — 지금 적힌 시간에 더하고, 분이 60을 넘으면 시간으로 넘김
const tPair = (h, m) => (parseInt($(h).value, 10) || 0) * 60 + (parseInt($(m).value, 10) || 0);
const tSet = (h, m, t) => { $(h).value = Math.floor(t / 60) || ""; $(m).value = t % 60 || ""; };
document.addEventListener("click", (e) => {
  const b = e.target.closest(".t-add [data-add]"); if (!b) return;
  e.preventDefault(); const w = b.parentElement;
  tSet(w.dataset.h, w.dataset.m, Math.max(0, tPair(w.dataset.h, w.dataset.m)) + +b.dataset.add);
});
[["rHour", "rMin"], ["eHour", "eAmount"]].forEach(([h, m]) => $(m).addEventListener("change", () => { if ((parseInt($(m).value, 10) || 0) >= 60) tSet(h, m, tPair(h, m)); }));
["rFrom", "rTo", "rTotal", "rHour", "rMin"].forEach((id) => $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveRecord(); } }));
$("recordPage").addEventListener("close", () => { rec = null; });

// ---------- 3) 다 읽었을 때 마무리 ----------
let flow = null; // { r, pages }
let firstBook = false; // v429: 방금 저장한 게 이 아이 책장 첫 책인지
$("finishSheet").addEventListener("close", () => {
  const f = flow; if (!f) return;
  if ($("finishSheet").returnValue === "activity") openActivity(f.r, { pages: f.pages, fromFlow: true });
  else { flow = null; burst(f.pages, () => stampAfter(f.r.id)); } // '스탬프 바로 받기' (창을 그냥 닫아도 스탬프는 받음)
});

// ---------- 4) 독후 활동 ----------
let act = null; // { r, pages, fromFlow }
let stars = 0;
const STAR = `<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.4l7.1-.6z"/></svg>`;
// 별점 (반쪽 가능, v568): 누르면 별 한 개씩, 같은 별을 한 번 더 누르면 반 개, 또 누르면 지워요
function starWidget(el, onChange) {
  let v = 0;
  el.innerHTML = [1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-label="${n}점" data-n="${n}"><span class="sb">${STAR}</span><span class="sf">${STAR}</span></button>`).join("");
  const paint = () => [...el.children].forEach((b) => {
    const n = Number(b.dataset.n), f = Math.max(0, Math.min(1, v - (n - 1)));
    b.querySelector(".sf").style.width = `${f * 100}%`;
    b.setAttribute("aria-checked", String(Math.ceil(v) === n));
  });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const n = Number(b.dataset.n); // v568: 누르면 한 개 → 같은 별 한 번 더 누르면 반 개(5 → 4.5) → 한 번 더 누르면 지움
    v = v === n ? n - 0.5 : v === n - 0.5 ? 0 : n; paint(); onChange?.(v);
  });
  return { get: () => v, set: (x) => { v = Number(x) || 0; paint(); } };
}
const starsHtml = (v) => `<span class="stars mini">${[1, 2, 3, 4, 5].map((n) => `<span><span class="sb">${STAR}</span><span class="sf" style="width:${Math.max(0, Math.min(1, v - (n - 1))) * 100}%">${STAR}</span></span>`).join("")}</span>`;
const aStars = starWidget($("stars"), (x) => { stars = x; });
const paintStars = () => aStars.set(stars);
const rStars = starWidget($("rStars"));
$("aText").addEventListener("input", () => ($("aCount").textContent = $("aText").value.length));

function openActivity(r, ctx) {
  act = { r, ...ctx };
  setImg($("aCover"), r.cover);
  $("aTitle").textContent = r.title;
  stars = r.score || 0; paintStars();
  $("aText").value = r.note || ""; $("aCount").textContent = $("aText").value.length;
  // v463: 한줄평 고치기 (이미 남긴 독후활동) — 같은 화면, 점수는 다시 안 줌
  const ah = $("activityPage").querySelector(".act-h");
  ah.textContent = ctx?.edit ? "한줄평 고치기" : "독후 활동 시간";
  $("aSkip").textContent = ctx?.edit ? "취소" : "건너뛰기";
  aDone.textContent = ctx?.edit ? "저장" : aDone.dataset.t0;
  $("aEdTip").hidden = !ctx?.edit;
  $("activityPage").showModal();
  $("activityPage").scrollTop = 0;
}
function finishActivity(kind) {
  const a = act; if (!a) return;
  const text = $("aText").value.trim();
  if (a.edit) {
    act = null; flow = null;
    $("activityPage").close("finished");
    if (kind === "done") {
      const r = a.r, had = !!r.note;
      if (stars) r.score = stars;
      if (text) r.note = text; else delete r.note;
      saveRecords(); render();
      toast(text ? "한줄평을 고쳤어요" : had ? "한줄평을 지웠어요" : "저장했어요");
    }
    openView(a.r.id);
    return;
  }
  if (kind === "done" && !text) { toast("생각을 한 줄이라도 적어 주세요 (안 적으려면 건너뛰기)"); $("aText").focus(); return; }
  const r = a.r;
  if (stars) r.score = stars;
  let extra = 0;
  if (kind === "done") {
    r.note = text;
    r.bonusRounds = r.bonusRounds || [];
    if (!r.bonusRounds.includes(roundOf(r))) { r.bonusRounds.push(roundOf(r)); r.bonus = true; extra = BONUS; }
  }
  saveRecords(); render();
  act = null; flow = null;
  $("activityPage").close("finished");
  if (a.fromFlow) burst(a.pages + extra, () => stampAfter(r.id));
  else if (extra) burst(extra, () => toast("✏️ 독후활동을 저장했어요"));
  else toast(stars ? `★ ${stars}점을 저장했어요` : "저장했어요");
}
$("aSkip").type = "button";
$("aSkip").addEventListener("click", () => finishActivity("skip"));
const aDone = $("activityPage").querySelector('button[value="done"]');
aDone.type = "button"; aDone.dataset.t0 = aDone.textContent;
aDone.addEventListener("click", () => finishActivity("done"));
// Esc 등으로 그냥 닫혀도 건너뛰기처럼 처리 (흐름 중이면 스탬프는 받음)
$("activityPage").addEventListener("cancel", (e) => { e.preventDefault(); finishActivity("skip"); });

// ---------- 5) 독서 스탬프 (한 판 50개, 다 모으면 졸업장) ----------
const dayOfStamp = (x) => (x.r.finishes || []).find((f) => f.round === x.round)?.day || localDay(new Date(x.at || Date.now()));
let stampOn = [], stampSh = "ko";
const shWord = (sh) => sh === "en" ? "영어책" : "한글책";
const rewardKey = (sh) => sh === "en" ? "rewardEn" : "reward";
// v449: 다 읽고 나면 — 첫 스탬프·과일 친구가 자랄 때·판을 다 채울 때만 스탬프판, 평소엔 작은 알림
function stampAfter(newId) {
  const r = records.find((x) => x.id === newId);
  if (!r || isFo(r)) return openStamp(newId);
  const sh = shelfOf(r) === "en" ? "en" : "ko", n = stampList(sh).length, plan = stampPlanOf(kidNow(), sh);
  const F = fruitOf(n, plan), P = fruitOf(Math.max(0, n - 1), plan);
  if (n <= 1 || F.cur.stage !== P.cur.stage || F.grown.length !== P.grown.length || F.cur.idx !== P.cur.idx || F.cur.on >= F.cur.per) return openStamp(newId);
  toast(`<span>🎉 ${shWord(sh)} 스탬프 ${F.cur.on}/${F.cur.per}</span> <button type="button" class="tst-go" data-stampgo="${sh}">스탬프판 보기</button>`, 4000, true);
}
document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-stampgo]"); if (!b) return; $("toast").hidden = true; openStamp(null, b.dataset.stampgo); });
function openStamp(newId, sh) {
  if (newId) { const r = records.find((x) => x.id === newId); if (r) sh = shelfOf(r); }
  stampSh = sh === "en" ? "en" : "ko";
  for (const b of $("stampTabs").querySelectorAll("button")) b.setAttribute("aria-checked", String(b.dataset.sh === stampSh));
  // 아이가 둘 이상이면 스탬프판 위에서 아이를 바꿔 볼 수 있어요
  $("stampKids").hidden = kids.length < 2;
  // 아이마다 카드 한 장: 지금 키우는 과일 친구 + 한글책·영어책 스탬프 (누르면 그 아이 스탬프판이 아래에)
  const kidList = (kid, sh) => allRecords.filter((r) => (!r.kid || r.kid === kid) && !isFo(r) && shelfOf(r) === sh && !stampJam(r)).flatMap((r) => r.finishes || []).length; // v502: 위 아이 카드도 잠수네 기록 빼고 · v508: 이 주석이 .flatMap 앞에 있어 배열이 넘어가 스탬프판이 멈추던 것 고침
  $("stampKids").innerHTML = kids.length < 2 ? "" : kids.map((k) => { const ck = fruitOf(kidList(k.id, "ko"), stampPlanOf(k, "ko")).cur, ce = fruitOf(kidList(k.id, "en"), stampPlanOf(k, "en")).cur, c = stampSh === "en" ? ce : ck;
    return `<button type="button" class="sk-card${kidSx(k)}${k.id === activeKid ? " on" : ""}" data-kid="${k.id}">${fruitSvg(c.kind.k, c.stage, c.lap, "sk-fr")}<span class="sk-t"><b>${esc(k.nick)}</b><small>한글책 <em>${ck.on}</em>/${ck.per}</small><small>영어책 <em>${ce.on}</em>/${ce.per}</small></span></button>`; }).join("");
  const list = stampList(stampSh);
  const n = list.length, F = fruitOf(n, stampPlanOf(kidNow(), stampSh)), V = F.b.view, per = V.size, board = V.idx;
  const on = (stampOn = list.slice(V.start, V.start + per));
  $("stampCount").textContent = `${on.length} / ${per}`;
  $("stampSize").hidden = !!PEEK || !kidNow();
  $("stampSize").textContent = `⚙ ${per}칸`;
  $("stampBar").style.width = `${(on.length / per) * 100}%`;
  $("stampGrid").innerHTML = Array.from({ length: per }, (_, i) => {
    const x = on[i], gold = (i + 1) % 10 === 0 ? " gold" : "";
    if (!x) return `<div class="stamp${gold}" aria-label="빈 칸"></div>`;
    const r = x.r, isNew = r.id === newId && x.round === (r.finishes || []).at(-1)?.round;
    return `<button type="button" class="stamp on${gold}${isNew ? " new" : ""}" data-i="${i}" title="${esc(r.title)}${x.round > 1 ? ` (${x.round}번째)` : ""}">${r.cover ? `<img ${cvAttr(r.cover, r.isbn)} alt="">` : `<span>${esc([...r.title][0] || "")}</span>`}</button>`;
  }).join("");
  const full = on.length === per;
  $("stampDone").hidden = !full;
  $("stampDone").innerHTML = full ? `<b>🎉 ${shWord(stampSh)} ${per}권 완주!</b><button type="button" class="btn dark" data-cert="${board}">졸업장 보기</button>` : "";
  paintReward();
  paintFruit(n);
  // 지금까지 모은 스탬프 전체 (지금 판만 보이니까) + 다 채운 판 수
  const boards = F.grown.length;
  $("stampTotal").innerHTML = n ? `지금까지 ${shWord(stampSh)} 스탬프 <b>${n.toLocaleString()}개</b>${boards ? ` · 과수원 친구 <b>${boards}명</b><br><span class="st-full">🏅 ${boards}판 완주</span>` : ""}` : "";
  $("stampRule1").textContent = `${per}개를 다 채우면 졸업장을 받고 새 스탬프판이 시작돼요`;
  $("stampRule2").textContent = `스탬프 ${F.th[0] - 1}개쯤마다 과일 친구가 한 단계씩 자라요. ${per}개를 채우면 다 자란 친구가 과수원으로 가요`;
  $("certList").innerHTML = boards ? `<b>받은 졸업장</b>` + F.grown.map((g, i) => `<button type="button" data-cert="${i}">${i + 1}번째 졸업장${g.size !== STAMPS_PER_BOARD ? ` (${g.size}칸)` : ""} · ${prettyDay(dayOfStamp(list[g.end - 1]))}</button>`).join("") : "";
  if (!$("stampPage").open) $("stampPage").showModal();
  // 방금 받은 스탬프로 한 판을 다 채웠으면 졸업장을 바로 보여 줘요
  if (full && newId && on.some((x) => x.r.id === newId)) setTimeout(() => openCert(board), 1200);
}
// 과일 친구: 스탬프판 위에서 자라고, 다 자란 친구는 과수원에 모여요
const lapName = (lap) => lap >= 4 ? `파티${lap > 4 ? ` ×${lap - 3}` : ""}` : LAPS[lap]; // v502: 5바퀴째부터 「파티」(고깔모자) — 예전 황금
const friendName = (f) => `${f.lap ? lapName(f.lap) + " " : ""}${f.kind.name}`;
function paintFruit(n) {
  const { cur: c, grown, th } = fruitOf(n, stampPlanOf(kidNow(), stampSh)), per = c.per;
  const msg = c.on >= per ? `다 자랐어요! 과수원에 들어갔어요 🎉` : c.stage === 4 ? `${c.toNext}권 더 읽으면 과수원으로!` : `${c.toNext}권 더 읽으면 ${c.stage === 3 ? "다 자라요" : STAGES[c.stage + 1]}`;
  $("fruitHero").innerHTML = `${fruitSvg(c.kind.k, c.stage, c.lap, "fh-svg")}<div class="fh-t"><small>${c.idx + 1}번째 친구 · ${STAGES[c.stage]}</small><b>${esc(friendName(c))}</b><span>${msg}</span><div class="fh-dots">${STAGES.map((_, i) => `<i${i <= c.stage ? ' class="on"' : ""}></i>`).join("")}</div></div><button type="button" class="fh-bub" id="fruitBub"><b>🌱 나는 어떻게 자랄까?</b><small>눌러서 보기</small></button>`;
  $("orchardBtn").innerHTML = `<span>🌱 내 과수원 <b>${grown.length}</b></span><small class="ob-sub">${flowerSvg("#FFB347", 40, 0, "gd-mi")} 한줄평 꽃 ${noteFlowers().length}</small>`;
  // 자라는 단계 안내 (펼치면 보여요) — 글은 줄이고 그림으로
  const rng = (i) => `${i ? th[i - 1] : 0}~${i < 4 ? th[i] - 1 : per}개`;
  const lapRow = [0, 1, 2, 3, 4].map((l) => `<div class="fg-st">${fruitSvg("banana", 4, l, "fg-svg")}<small>${l * FRUITS.length + 1}번째 판~</small></div>`).join("");
  $("fruitGuide").innerHTML = `<h5>📈 스탬프 ${th[0] - 1}개쯤마다 쑥쑥</h5><div class="fg-row">${STAGES.map((t, i) => `<div class="fg-st${i === c.stage ? " now" : ""}">${fruitSvg(c.kind.k, i, c.lap, "fg-svg")}<b>${i === 4 ? "다 자람" : t}</b><small>${rng(i)}</small></div>`).join("")}</div>
    <p class="fg-go">${per}개 채우면 → 🌱 과수원으로!</p>
    <h5>🍎 키울 친구 차례</h5><div class="fg-row fg-ten">${FRUITS.map((f, i) => `<div class="fg-st${i === c.idx % FRUITS.length ? " now" : ""}">${fruitSvg(f.k, 4, c.lap, "fg-svg")}<small>${i + 1}</small></div>`).join("")}</div>
    <h5>👑 ${FRUITS.length}판마다 새 옷</h5><div class="fg-row">${lapRow}</div>`;
}
// 한줄평 꽃밭: 10자 이상 한줄평 = 꽃 한 송이 (책 한 권에 한 송이, 하루 5송이까지) · 받은 하트 = 나비
function noteFlowers() {
  const seen = new Set(), perDay = new Map(), out = [];
  const list = records.filter((r) => r.note && plainText(r.note).trim().length >= 10)
    .map((r) => ({ r, day: r.doneDay || lastDay(r) || "" })).sort((a, b) => a.day.localeCompare(b.day));
  for (const { r, day } of list) {
    const key = r.isbn || (r.title || "").replace(/\s/g, ""); if (!key || seen.has(key)) continue;
    const n = perDay.get(day) || 0; if (n >= 5) continue;
    seen.add(key); perDay.set(day, n + 1); out.push(r);
  }
  return out;
}
let gardenHearts = { key: "", n: null };
async function loadGardenHearts(flowers) {
  const owner = rxOwner(); if (!owner || AUTH.offline || !flowers.length) return 0;
  const key = `${owner}|${activeKid || "-"}|${flowers.length}`;
  if (gardenHearts.key === key && gardenHearts.n != null) return gardenHearts.n;
  const ids = flowers.map((r) => "note:" + r.id); let n = 0;
  for (let i = 0; i < ids.length; i += 120) { const m = await sync.recReacts(owner, ids.slice(i, i + 120)); for (const v of m.values()) n += v.n || 0; }
  gardenHearts = { key, n }; return n;
}
const FL_H = [46, 62, 52, 70, 44, 58, 50], FL_LEAN = [1, -1, 2, -1, 1, -2, 1];
const BF_POS = [[6, 34, -12], [46, 42, 10], [78, 30, -6], [26, 48, 8], [62, 52, -10], [88, 50, 6]];
function paintGarden(nFl, hearts) {
  const shown = Math.min(nFl, 24);
  const bed = Array.from({ length: shown }, (_, i) => flowerSvg(FLOWER_COLORS[i % FLOWER_COLORS.length], FL_H[i % 7], FL_LEAN[i % 7])).join("") + (nFl > shown ? `<span class="gd-more">+${nFl - shown}</span>` : "");
  const bfs = Array.from({ length: Math.min(hearts || 0, 6) }, (_, i) => { const [x, y, r] = BF_POS[i]; return butterflySvg(BUTTERFLY_COLORS[i % 3], "bf").replace('class="bf"', `class="bf" style="left:${x}%;top:${y}px;transform:rotate(${r}deg)"`); }).join("");
  const miniF = flowerSvg("#FFB347", 40, 0, "gd-mi"), miniB = butterflySvg("#FF9F43", "gd-mi");
  $("orchardGarden").innerHTML = `<div class="garden"><div class="gd-bfs">${bfs}</div><h4>${miniF}한줄평 꽃밭</h4><p>한줄평을 쓰면 꽃이 피고, 친구가 하트를 주면 나비가 날아와요</p>
    <div class="gd-bed">${bed || `<span class="gd-empty">아직 핀 꽃이 없어요. 다 읽은 책에 한줄평을 남겨 보세요!</span>`}</div>
    <div class="gd-cnt"><span>${miniF}꽃 <b>${nFl}</b></span><span>${miniB}나비 <b>${hearts == null ? "…" : hearts}</b></span></div></div>`;
  const val = { notes: nFl, hearts: hearts || 0 };
  $("orchardBadges").innerHTML = `<h3 class="bd-h">${medalSvg(BADGES[0].g(), true, "gd-mi")}한줄평 배지</h3><div class="bds">${BADGES.map((b) => { const v = val[b.of], on = v >= b.goal;
    return `<div class="bd${on ? "" : " off"}">${medalSvg(b.g(), on)}<b>${b.t}</b><small>${on ? "달성!" : `${Math.min(v, b.goal)}/${b.goal}`}</small></div>`; }).join("")}</div>
    <p class="gd-rule">· 꽃은 10자 이상 쓴 한줄평에, 책 한 권에 한 송이만 피어요<br>· 하루에 꽃은 5송이까지</p>`;
}
let orKinds = null;
// v501: 과수원 — 위 줄은 과일 종류(옆으로 밀기), 아래 줄은 고른 종류의 친구 카드(옆으로 밀기)
const orPickHtml = (k) => { const fs = orKinds?.byK.get(k) || [], L = orKinds?.list || []; const ymd = (d) => (d ? `${d.slice(2, 4)}.${+d.slice(5, 7)}.${+d.slice(8, 10)}` : "");
  return `<div class="or-frow">${fs.map((f) => `<div class="or-fc">${fruitSvg(f.kind.k, 4, f.lap, "or-fsvg")}<b>${esc(f.lap ? lapName(f.lap) : "첫 친구")}</b><small>${ymd(dayOfStamp(L[f.end - 1]))}</small></div>`).join("")}</div>`; };
$("orchardGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ork]"); if (!b || !orKinds || b.classList.contains("on")) return;
  for (const x of $("orchardGrid").querySelectorAll(".or-kind.on")) x.classList.remove("on");
  b.classList.add("on"); $("orPick").innerHTML = orPickHtml(b.dataset.ork);
});
function openOrchard() {
  const list = stampList(stampSh), { grown } = fruitOf(list.length, stampPlanOf(kidNow(), stampSh)), readN = grown.reduce((t, g) => t + g.size, 0);
  $("orchardTitle").textContent = `${shWord(stampSh)} 과수원`;
  $("orchardSub").textContent = grown.length ? `${shWord(stampSh)} ${readN.toLocaleString()}권을 읽고 키운 친구 ${grown.length}명` : "";
  // v502: 과일 종류별로 모아 보기 — 종류마다 한 칸(가장 최근 친구 그림 + ×몇 명), 누르면 그 종류 친구들이 펼쳐져요
  const byK = new Map(); for (const f of grown) { if (!byK.has(f.kind.k)) byK.set(f.kind.k, []); byK.get(f.kind.k).push(f); }
  const kinds = FRUITS.filter((k) => byK.has(k.k));
  $("orchardGrid").classList.toggle("or-kinds", !!grown.length);
  orKinds = { byK, list };
  $("orchardGrid").innerHTML = grown.length ? `<div class="or-krow">${kinds.map((k, n) => { const fs = byK.get(k.k), last = fs[fs.length - 1];
    return `<button type="button" class="or-kind${n ? "" : " on"}" data-ork="${k.k}">${fruitSvg(k.k, 4, last.lap, "or-svg")}<b>${esc(k.name)}</b><i class="or-n">${fs.length}명</i></button>`; }).join("")}</div><div class="or-pick" id="orPick">${orPickHtml(kinds[0].k)}</div>`
    : `<p class="or-empty">${fruitSvg("banana", 0, 0, "or-svg")}<br>아직 다 자란 친구가 없어요.<br>스탬프판 한 판을 다 채우면 첫 친구가 과수원에 와요!</p>`;
  const fl = noteFlowers();
  paintGarden(fl.length, gardenHearts.key.endsWith(`|${fl.length}`) ? gardenHearts.n : null);
  $("orchardPage").showModal();
  loadGardenHearts(fl).then((n) => { if ($("orchardPage").open) paintGarden(fl.length, n); }).catch(() => paintGarden(fl.length, 0));
}
$("orchardBtn").addEventListener("click", openOrchard);
// 말풍선을 누르면 자라는 단계 그림이 펼쳐져요 (한 번 더 누르면 접힘)
$("fruitHero").addEventListener("click", (e) => { if (!e.target.closest("#fruitBub")) return; const d = $("fruitGuideBox"); d.open = !d.open; const bb = e.target.closest("#fruitBub"); bb.classList.toggle("on", d.open); bb.querySelector("small").textContent = d.open ? "접기" : "눌러서 보기"; });
$("stampKids").addEventListener("click", (e) => { const b = e.target.closest("[data-kid]"); if (!b || b.dataset.kid === activeKid) return; setKid(b.dataset.kid); openStamp(null, stampSh); });
const kidNow = () => kids.find((k) => k.id === activeKid) || null;
function paintReward() {
  const k = kidNow(), rw = k?.[rewardKey(stampSh)] || "", per = fruitOf(stampList(stampSh).length, stampPlanOf(k, stampSh)).cur.per;
  $("rewardEdit").hidden = true;
  $("reward").innerHTML = rw
    ? `<span class="gift">${ico("gift")}</span><span><small>${per}개 모으면</small><b>${esc(rw)}</b></span>${PEEK ? "" : `<button type="button" class="link-btn" data-rw>바꾸기</button>`}`
    : PEEK ? "" : `<button type="button" class="reward-add" data-rw>${ico("gift")} ${per}개 모으면 받을 선물을 정해 주세요 ›</button>`;
  $("reward").hidden = !$("reward").innerHTML;
}
$("reward").addEventListener("click", (e) => {
  if (!e.target.closest("[data-rw]")) return;
  $("rewardIn").value = kidNow()?.[rewardKey(stampSh)] || "";
  $("reward").hidden = true; $("rewardEdit").hidden = false; $("rewardIn").focus();
});
$("rewardSave").addEventListener("click", () => {
  const k = kidNow(); if (!k || PEEK) return;
  const v = $("rewardIn").value.trim();
  if (v) k[rewardKey(stampSh)] = v; else delete k[rewardKey(stampSh)];
  saveKids(); paintReward();
  toast(v ? "선물을 정했어요" : "선물을 지웠어요");
});
$("rewardIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("rewardSave").click(); } });
$("stampGrid").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b && stampOn[b.dataset.i]) openView(stampOn[b.dataset.i].r.id); });
$("stampPage").addEventListener("click", (e) => { const b = e.target.closest("[data-cert]"); if (b) openCert(Number(b.dataset.cert)); });
$("stampTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-sh]"); if (b && b.dataset.sh !== stampSh) openStamp(null, b.dataset.sh); });
// v424: 판 크기 고르기 (30·50·100·200·직접 10~1000)
let szPick = 50;
const SZ_OPTS = [[30, "가볍게"], [50, "기본"], [100, "천권읽기"], [200, "크게"]];
function paintSize() {
  const k = kidNow(), c = fruitOf(stampList(stampSh).length, stampPlanOf(k, stampSh)).b.view;
  $("szTitle").textContent = `${k?.nick || ""} · ${shWord(stampSh)}판 크기`;
  $("szOpts").innerHTML = SZ_OPTS.map(([n, t]) => `<button type="button" data-n="${n}" class="${szPick === n ? "on" : ""}">${n}<small>${t}</small></button>`).join("");
  const on = c.on === c.size ? 0 : c.on; // 방금 다 채운 판은 그대로 두고 다음 판부터
  $("szWarn").innerHTML = szPick === c.size && on === c.on ? `지금 ${c.size}칸이에요.`
    : on >= szPick ? `지금 판에 스탬프가 ${on}개라 <b>${szPick}칸</b>으로 줄이면 이 판은 바로 완주(졸업장)되고, 남는 ${on - szPick}개는 다음 판으로 넘어가요.`
    : `<b>${on ? "지금 판" : "다음 판"}부터 ${szPick}칸</b>이 돼요.${on ? ` 찍힌 스탬프 ${on}개는 그대로예요.` : ""}<br>받은 졸업장과 과수원 친구도 그대로 남아요.`;
}
$("stampSize").addEventListener("click", () => {
  if (PEEK || !kidNow()) return;
  szPick = fruitOf(stampList(stampSh).length, stampPlanOf(kidNow(), stampSh)).b.view.size;
  $("szIn").value = ""; paintSize(); $("stampSizePage").showModal();
});
$("szOpts").addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (b) { szPick = Number(b.dataset.n); $("szIn").value = ""; paintSize(); } });
$("szIn").addEventListener("input", (e) => { const v = Math.round(Number(e.target.value)); if (v >= 10 && v <= 1000) { szPick = v; paintSize(); } });
$("szSave").addEventListener("click", () => {
  const k = kidNow(); if (!k || PEEK) return;
  const plan = stampPlanOf(k, stampSh), from = stampBoards(stampList(stampSh).length, plan).cur.start;
  const np = plan.filter(([f]) => f < from); np.push([from, szPick]);
  for (let i = np.length - 1; i > 0; i--) if (np[i][1] === np[i - 1][1]) np.splice(i, 1); // 같은 칸 수가 이어지면 하나로
  k.stampPlan = { ...(k.stampPlan || {}), [stampSh]: np };
  if (np.length === 1 && np[0][1] === STAMPS_PER_BOARD) delete k.stampPlan[stampSh];
  saveKids(); $("stampSizePage").close(); openStamp(null, stampSh); render();
  toast(`${k.nick} ${shWord(stampSh)}판을 ${szPick}칸으로 바꿨어요`);
});

// 독서 졸업장
function openCert(board) {
  const all = stampList(stampSh), g = fruitOf(all.length, stampPlanOf(kidNow(), stampSh)).b.done[board];
  if (!g) return;
  const list = all.slice(g.start, g.start + g.size);
  const k = kidNow(), d = (x) => { const [y, m, dd] = dayOfStamp(x).split("-"); return `${y}년 ${Number(m)}월 ${Number(dd)}일`; };
  $("cert").innerHTML = `
    <img class="cert-logo" src="/logo.svg" alt="">
    <p class="cert-kicker">바나나북코드</p>
    <h2>독서 졸업장</h2>
    <p class="cert-no">${shWord(stampSh)} ${board + 1}번째 스탬프판</p>
    <p class="cert-name"><b>${esc(k?.nick || "")}</b>${k && gradeOf(k) ? ` <small>${gradeOf(k)}</small>` : ""}</p>
    <p class="cert-body">위 어린이는 ${d(list[0])}부터 ${d(list.at(-1))}까지<br>${shWord(stampSh)} <b>${g.size}권</b>을 끝까지 읽었기에<br>이 졸업장을 드립니다.</p>
    ${k?.[rewardKey(stampSh)] ? `<p class="cert-reward">${ico("gift")} 약속한 선물: <b>${esc(k[rewardKey(stampSh)])}</b></p>` : ""}
    <ol class="cert-books">${list.map((x) => `<li>${esc(x.r.title)}${x.round > 1 ? ` <small>(${x.round}번째)</small>` : ""}</li>`).join("")}</ol>
    <p class="cert-date">${d(list.at(-1))}</p>`;
  $("certPage").showModal();
  $("certPage").scrollTop = 0;
}
$("certClose").addEventListener("click", () => $("certPage").close());
// 아이폰은 인쇄 창이 뜨기 전에 다음 줄로 넘어가요. 그래서 인쇄용 표시는 창을 닫을 때 지워요 (화면에는 영향 없음)
// v399: 폰은 기기·앱마다 인쇄 창이 되기도 안 되기도 해서 → 컴퓨터에서 인쇄하도록 안내
const IS_PHONE = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
$("certPrint").addEventListener("click", () => {
  if (IS_PHONE) { alert("졸업장 인쇄는 컴퓨터에서 바나나북코드에 들어가 하시면 깔끔해요.\n폰에서는 화면을 캡처해서 저장할 수 있어요."); return; }
  document.body.classList.add("printing");
  window.print(); // 누른 순간 바로 불러야 아이폰이 "자동 프린트 차단"을 띄우지 않아요
});
$("certPage").addEventListener("close", () => document.body.classList.remove("printing"));

// ---------- 책장에서 책 눌렀을 때 ----------
// ---------- 책 페이지 (책 정보 · 별점 분포 · 한줄평 · 같은 시리즈 · 책 소개) ----------
let bpNow = null;
// v296: AR·렉사일에 쓰는 ISBN — ISBN 없이 기록한 책은 같은 책의 ISBN을 찾아서(bpNow.xIsbn) 써요. 내 기록은 그대로
const bpIsbn = () => bpNow?.isbn || bpNow?.xIsbn || "";
const bpAuthors = (a) => (Array.isArray(a) ? a.join(", ") : String(a || ""));
function bpPaintHead() {
  const b0 = bpNow.book || {}, r = bpNow.peekRec;
  const myRec = !PEEK && bpNow.isbn ? (recsOf(bpNow.isbn).read || recsOf(bpNow.isbn).fo) : null; // v243: 책 자료가 늦거나 없으면 내 기록으로 채워요
  const b = myRec ? { ...b0, title: b0.title || myRec.title, authors: b0.authors?.length ? b0.authors : myRec.authors ? [myRec.authors] : b0.authors, pages: b0.pages || myRec.totalPages, series: b0.series || myRec.series, description: b0.description || myRec.description, publisher: b0.publisher || myRec.publisher } : b0;
  // v521: 회원이 기록한 제목·표지가 먼저 (같은 ISBN이 다른 나라판으로 나오는 책: Dick Whittington → 「Akıllı Çocuk」)
  const title = r?.title || myRec?.title || bpNow.title || b.title || "책 정보";
  setImgs($("bpCover"), [r?.cover, myRec?.cover, bpNow.cover, b.cover]);
  { const im = $("bpCover"), fit = () => im.classList.toggle("wide", im.naturalWidth > 0 && im.naturalWidth > im.naturalHeight * 0.85); im.classList.remove("wide"); im.onload = fit; if (im.complete) fit(); } // v520: 가로로 긴 표지는 잘리지 않게 통째로
  $("bpTitle").textContent = title; kbTitle("bpTitle", bpIsbn(), title);
  const au = r?.authors || bpAuthors(b.authors) || bpNow.author, pg0 = Number(r?.totalPages || b.pages) || 0, pages = pg0 >= 4 ? pg0 : 0, cat = b.category || r?.category; // v520: 「1쪽」 같은 잘못된 쪽수는 빼요
  $("bpMeta").innerHTML = [au && `<span class="bp-au">${esc(au)}</span>`, [b.publisher || r?.publisher, pages && `${pages}쪽`, cat].filter(Boolean).map(esc).join(" · ")].filter(Boolean).join("<br>"); // v244: 작가 / 출판사 · 쪽수 · 분류
  bpInfoArgs = { title, authors: au, isbn: bpIsbn(), publisher: b.publisher || r?.publisher || "", series: r?.series || b.series || "" };
  paintBft($("bpBft"), title, au); paintLv($("bpLv"), title, au); paintTwin($("bpTwin"), title, au);
  const ser = r?.series || b.series;
  $("bpSer").hidden = !ser;
  if (ser) { const s = serSplit(ser); $("bpSer").innerHTML = `<b>${esc(s.name)}</b> 시리즈${s.no ? ` · ${esc(s.no)}권` : ""} <span class="s-ser-go" aria-hidden="true">›</span>`; }
  const rs = !PEEK && bpNow.isbn ? recsOf(bpNow.isbn) : {}, ex = rs.read, fo = !ex && rs.fo;
  $("bpRec").hidden = !!PEEK || !bpNow.isbn || bpNow.fromView;
  // v504: 기호 위 · 짧은 글씨 아래 (기록하기 · 빌릴 책 · 나중에 볼 책)
  $("bpRec").innerHTML = `${fo ? IC_EAR : IC_BOOK}<span class="w-tx">${ex ? (ex.done ? "다시 읽기 · 기록 보기" : "이어서 기록하기") : fo ? (fo.done ? "다시 듣기 · 기록 보기" : "이어서 듣기") : "기록하기"}</span>`;
  paintWishBtn($("bpWish"), { isbn: bpNow.isbn, title, authors: au || "", cover: r?.cover || b.cover || bpNow.cover || "" });
  paintWishBtn($("bpLib"), { isbn: bpNow.isbn, title, authors: au || "", cover: r?.cover || b.cover || bpNow.cover || "" }, "lib"); // v504
  if (bpNow.fromView || bpNow.peekRec) $("bpWish").hidden = $("bpLib").hidden = !!bpNow.fromView || (!!PEEK);
  // AR 지수: 영어 제목 책만 (회원이 적은 값, 없으면 내 기록에 적은 값)
  const en = !!title && title !== "책 정보" && !isKoTitle(title);
  const myAr = !PEEK && bpNow.isbn ? (recsOf(bpNow.isbn).read?.ar || recsOf(bpNow.isbn).fo?.ar) : null;
  const own = bpNow.ar ?? myAr ?? r?.ar ?? null, refV = own == null && en ? arRef(title, au) : null;
  const ar = own ?? refV ?? null;
  const xi = bpIsbn();
  $("bpArRow").hidden = !en; $("bpArEd").hidden = !xi || !$("bpArForm").hidden;
  if (arCur.bp?.isbn !== xi) $("bpArCred").hidden = true;
  arCur.bp = { isbn: xi, ar, ref: refV != null }; arBadge("bp", ar);
  $("bpArFind").hidden = !en; if (en) $("bpArFind").href = arFindUrl(xi, title, au);
  lexPaint(en, title, au);
  $("bpArRepF")?.remove();
  if (en && xi) { arCredPaint("bp", xi, arMetaCache.get(xi)); arCredit("bp", xi); } else $("bpArCred").hidden = true;
  const desc = b.description || r?.description || "";
  $("bpDescBox").hidden = !desc; $("bpDesc").textContent = descTrim(desc); $("bpDesc").classList.remove("open");
  if (!desc && en && bpNow.isbn) { const want = bpNow.isbn; enDesc(want, title).then((d) => { if (d && bpNow?.isbn === want && !$("bpDesc").textContent) { $("bpDesc").textContent = d; $("bpDescBox").hidden = false; } }); }
  // v243: 우리 집 기록 (진도 막대 · 형제 숫자)
  const mineH = [ex && !ex.done ? `<div class="s-mine prog">${progHtml(ex)}</div>` : fo && !fo.done ? `<div class="s-mine prog">${progHtml(fo)}</div>` : "", bpNow.isbn && !PEEK ? sibHtml(bpNow.isbn, title) : ""].filter(Boolean);
  $("bpMine").innerHTML = mineH.map((h, i) => (i && !h.startsWith("<div") ? `<p class="s-sib">${h}</p>` : h.startsWith("<div") ? h : `<p class="s-sib">${h}</p>`)).join("");
  $("bpMine").hidden = !mineH.length;
  bpInfoLater();
}
// 상세보기 항목 줄 (v243): 책 정보 창과 같은 줄 + 목록
let bpInfoArgs = null, bpInfoT = 0;
const bpInfoLater = () => { clearTimeout(bpInfoT); bpInfoT = setTimeout(paintBpInfo, 30); };
function paintBpInfo(force) {
  const el = $("bpInfo"), x = bpInfoArgs; if (!el) return;
  if (force !== true && el.querySelector(".bi-edit") && x === el._x) return;
  el._x = x;
  if (!x?.title || x.title === "책 정보") { el.hidden = true; el.innerHTML = ""; return; }
  const has = !$("bpAr").hidden;
  let ui = -1; try { ui = usHit(x.isbn, x.title, x.authors); } catch { ui = -1; }
  const nu = ui >= 0 && /뉴베리/.test(usMarkName(ui)) ? `<span class="bi-nu">${usMark(ui, 22)}</span>` : "";
  const lists = [];
  if (!$("bpEra").hidden) lists.push(`<button type="button" class="bi-lk" data-era>고전 시간여행 ›</button>`);
  if (ui >= 0 && US[ui][3].some((s) => !s.startsWith("뉴베리"))) lists.push(`<span>미국 학교 추천</span>`);
  el.innerHTML = infoRowsHtml(x, { show: !$("bpArRow").hidden, has, val: $("bpAr").textContent.replace(/^AR\s*/, ""), nu, find: $("bpArFind").getAttribute("href") || "", lex: lexInfo(), put: !!sync.myId() && !has, again: () => { if (bpInfoArgs === x) bpInfoLater(); } }, lists.length ? [["목록", lists.join(" · ")]] : []);
  el.hidden = !el.innerHTML;
}
// v296: ISBN 없이 기록한 영어책(제목으로 넣은 책 등) — 같은 책의 ISBN을 찾아 AR·렉사일 보기·적기에 써요
const tKey = (t) => String(t || "").toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/[^0-9a-z가-힣]/g, "");
async function bpFindIsbn(tok) {
  const t = bpNow?.title || "", au = bpNow?.author || "";
  if (!t || t === "책 정보" || isKoTitle(t)) return;
  let isbn = null;
  try { isbn = await sync.findIsbn(t, au); } catch { isbn = null; }
  if (!isbn) {
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(t.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim())}`);
      const list = (r.ok ? (await r.json()).results || [] : []).filter((x) => /^97[89]\d{10}$/.test(x.isbn || ""));
      const k = tKey(t), sn = ((au.split(/[,&]/)[0] || "").trim().split(/\s+/).pop() || "").toLowerCase();
      const byAu = (x) => !sn || (x.authors || []).join(" ").toLowerCase().includes(sn);
      const near = (x) => { const q = tKey(x.title); return q.length >= 8 && k.length >= 8 && (q.startsWith(k) || k.startsWith(q)); };
      const hit = list.find((x) => tKey(x.title) === k && byAu(x)) || (sn ? list.find((x) => near(x) && byAu(x)) : null);
      isbn = hit?.isbn || null;
    } catch { isbn = null; }
  }
  if (!isbn || bpNow?.tok !== tok || bpNow.isbn) return;
  bpNow.xIsbn = isbn;
  bpPaintHead();
  sync.bookAr(isbn).then((ar) => { if (bpNow?.tok === tok && ar != null) { bpNow.ar = ar; bpPaintHead(); } });
}
async function openBookPage(isbn, opts = {}) {
  if (sync.myId() && !PEEK) sync.pickLogAdd("m_book"); // v334: 메뉴 세기
  const tok = {};
  bpNow = { isbn: isbn || "", title: opts.title || "", author: opts.author || "", cover: opts.cover || "", tok, order: "new", limit: 5,
    fromSheet: !!opts.fromSheet, fromView: !!opts.fromView, peekRec: opts.peekRec || null, book: null };
  bpPaintHead();
  // 남의 책장에서 열었으면: 그 집 아이 기록 (이름 대신 학년)
  const r = bpNow.peekRec;
  $("bpPeek").hidden = !r;
  if (r) {
    const k = kids.find((x) => x.id === r.kid), g = opts.peekGrade != null ? opts.peekGrade : k ? gradeOf(k) : "";
    const st = r.done ? `${isFo(r) ? "다 들었어요" : "다 읽었어요"}${timesRead(r) > 1 ? ` · ${timesRead(r)}번` : ""}` : `${isFo(r) ? "듣는 중" : "읽는 중"}${readTo(r) ? ` · ${readTo(r)}쪽까지` : ""}`;
    $("bpPeek").innerHTML = `<h4>이 집 아이 기록${g ? ` <small>${esc(g)}</small>` : ""}</h4><p class="bp-pk">${st}${r.score ? ` · ${starsHtml(Number(r.score))}` : ""}</p>${r.note ? `<p class="bp-pk-n">“${esc(plainText(r.note))}”</p>` : ""}`;
  }
  $("bpList").hidden = true;
  if (opts.snu != null) paintSnu(opts.snu, $("bpList"));
  if (opts.us != null) paintUs(opts.us, $("bpList"));
  $("bpAvg").innerHTML = ""; $("bpDist").innerHTML = `<small class="muted">별점을 불러오는 중…</small>`; $("bpNotes").innerHTML = ""; $("bpNotes").hidden = true;
  $("bpSeries").hidden = true; $("bpEra").hidden = true;
  if (!$("bookPage").open) $("bookPage").showModal();
  $("bookPage").scrollTop = 0;
  $("bpArForm").hidden = true;
  bpLoadRates();
  if (bpNow.isbn) sync.bookAr(bpNow.isbn).then((ar) => { if (bpNow?.tok === tok && ar != null) { bpNow.ar = ar; bpPaintHead(); } });
  else bpFindIsbn(tok);
  if (bpNow.isbn) {
    const [res, fx] = await Promise.all([lookupBook(bpNow.isbn, { needDescription: true }).catch(() => null), PEEK ? null : sync.bookFix(bpNow.isbn).catch(() => null)]);
    if (bpNow?.tok !== tok) return;
    let b = res?.book || null;
    if (fx) b = { ...(b || {}), title: fx.title, ...(fx.series ? { series: fx.series } : {}) };
    bpNow.book = b;
    bpPaintHead();
  }
  const ser = bpNow.peekRec?.series || bpNow.book?.series || (!PEEK && bpNow.isbn ? (recsOf(bpNow.isbn).read || recsOf(bpNow.isbn).fo)?.series : "");
  if (ser) paintSeries($("bpSeries"), ser, bpNow.isbn, $("bpTitle").textContent);
  ctBookLink();
}
async function bpLoadRates() {
  const now = bpNow, title = $("bpTitle").textContent === "책 정보" ? now.title : now.peekRec?.title || now.book?.title || now.title;
  let d = null;
  try { d = await sync.bookPage(now.isbn, title, now.limit, now.order); } catch { d = null; }
  if (bpNow !== now) return;
  if (!d) { $("bpDist").innerHTML = `<small class="muted">친구들의 별점과 한줄평은 로그인하고 인터넷에 연결돼 있을 때 볼 수 있어요</small>`; return; }
  const avg = Number(d.avg || 0), dist = d.dist || [0, 0, 0, 0, 0], mx = Math.max(1, ...dist), top = dist.indexOf(Math.max(...dist)) + 1;
  $("bpAvg").innerHTML = avgLine(d);
  $("bpDist").innerHTML = `<h4>별점 <small>회원 ${d.n}명</small></h4>` + (d.n ? `<p class="bp-few">${starsHtml(avg)} <b>${avg.toFixed(1)}</b></p>` : `<p class="sr-none">아직 별점이 없어요</p>`); // v243: 막대 없이 평균만
  const notes = (d.notes || []).map((x) => `<li><div class="sr-who">${x.uid ? `<button type="button" class="sr-mom" data-u="${esc(x.uid)}" data-kid="${esc(x.kid || "")}">${avatar(x.nick || "친구", x.face, "av xs")}<b>${esc(x.nick || "친구")}</b></button>` : `<b>친구</b>`}${x.grade ? `<small>${esc(x.grade)}</small>` : ""}${x.score ? starsHtml(Number(x.score)) : ""}${x.day ? `<small class="bp-day">${esc(x.day.slice(5).replace("-", "/"))}</small>` : ""}${nhBtn(x)}</div><span>${esc(plainText(x.note || ""))}</span></li>`).join("");
  $("bpNotes").hidden = false;
  $("bpNotes").innerHTML = `<h4>한줄평 ${d.nn || 0}${d.nn > 1 ? `<span class="bp-ord"><button type="button" data-ord="new" class="${now.order === "new" ? "on" : ""}">최신순</button><button type="button" data-ord="score" class="${now.order === "score" ? "on" : ""}">별점순</button></span>` : ""}</h4>`
    + (notes ? `<ul class="sr-notes">${notes}</ul>` : `<p class="sr-none">아직 한줄평이 없어요</p>`)
    + ((d.nn || 0) > (d.notes || []).length ? `<button type="button" class="sr-more" data-bpmore>한줄평 더 보기 (모두 ${d.nn}개)</button>` : "");
}
$("bpClose").addEventListener("click", () => $("bookPage").close());
{ const mo = new MutationObserver(bpInfoLater); for (const id of ["bpAr", "bpArRow", "bpArFind", "bpEra"]) mo.observe($(id), { attributes: true, attributeFilter: ["hidden", "href"], childList: true, characterData: true, subtree: true }); }
$("bpInfo").addEventListener("click", (e) => {
  if (arInline(e, "bp", () => paintBpInfo(true))) return;
  if (lexInline(e)) return;
  if (e.target.closest("[data-era]")) $("bpEra").querySelector("[data-ere]")?.click();
});
$("bpSer").addEventListener("click", () => { if (!$("bpSeries").hidden) $("bpSeries").scrollIntoView({ block: "start", behavior: "smooth" }); });
$("bookPage").querySelector(".bp-in").append($("bpArCred")); // "AR이 다른가요?"·누가 찾았는지는 맨 아래로
$("bpDesc").addEventListener("click", () => $("bpDesc").classList.toggle("open"));
// v335: 영어 책 소개 아래 「한국어로 보기」 — 한 번 옮긴 책은 저장해 두고 다시 씀
function koAttach(id, getIsbn) {
  const el = $(id); if (!el) return;
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "ko-btn"; btn.hidden = true; el.after(btn);
  let en = "", ko = "", showKo = false, busy = false;
  const isEn = (t) => t.length >= 40 && !/[가-힣]/.test(t) && /[A-Za-z]{3}/.test(t);
  const paint = () => { btn.textContent = busy ? "옮기는 중…" : showKo ? "원문 보기" : "한국어로 보기"; btn.disabled = busy; };
  new MutationObserver(() => {
    const t = el.textContent || "";
    if ((showKo && t === ko) || (!showKo && t === en)) return; // 우리가 바꾼 것
    en = t; ko = ""; showKo = false; busy = false; btn.hidden = true; paint();
    if (isEn(t)) sync.koOn().then((on) => { if (on && en === t) btn.hidden = false; });
  }).observe(el, { childList: true, characterData: true, subtree: true });
  btn.addEventListener("click", async () => {
    if (busy) return;
    if (showKo) { showKo = false; el.textContent = en; paint(); return; }
    const src = en, isbn = getIsbn() || "";
    if (!ko) {
      busy = true; paint();
      let k = await sync.bookKo(isbn);
      if (!k) { const r = await sync.koMake(isbn, src); k = r.ko || ""; if (!k) toast(r.err === "login" ? "로그인하면 한국어로 볼 수 있어요" : r.err === "limit" ? "오늘은 여기까지예요. 내일 다시 눌러 주세요" : "지금은 옮기지 못했어요. 잠시 뒤에 다시 눌러 주세요"); }
      busy = false;
      if (en !== src) { paint(); return; } // 그 사이 다른 책으로 바뀜
      ko = k;
    }
    if (ko) { showKo = true; el.textContent = ko; }
    paint();
  });
}
koAttach("sDesc", () => sheet?.isbn);
koAttach("rDesc", () => rec?.isbn);
koAttach("bpDesc", () => bpNow?.xIsbn || bpNow?.isbn);
$("bpNotes").addEventListener("click", (e) => {
  const o = e.target.closest("[data-ord]");
  if (o && bpNow && o.dataset.ord !== bpNow.order) { bpNow.order = o.dataset.ord; bpLoadRates(); return; }
  if (e.target.closest("[data-bpmore]") && bpNow) { e.target.closest("[data-bpmore]").disabled = true; bpNow.limit = 50; bpLoadRates(); return; }
  const m = e.target.closest(".sr-mom[data-u]"); if (!m) return;
  $("bookPage").close(); openMom(m.dataset.u, { tab: "sh", kid: m.dataset.kid });
});
$("bpWish").addEventListener("click", async () => { const el = $("bpWish"); if (el._info) { await wishAsk(el._info, ""); paintWishBtn(el, el._info); } });
$("bpLib").addEventListener("click", async () => { const el = $("bpLib"); if (el._info) { await wishAsk(el._info, "lib"); paintWishBtn(el, el._info, "lib"); } });
$("sWish").addEventListener("click", async () => { const el = $("sWish"); if (el._info) { await wishAsk(el._info, ""); paintWishBtn(el, el._info); } });
arEditWire("bp", (ar) => { if (bpNow) bpNow.ar = ar; });
$("bpRec").addEventListener("click", () => {
  if (!bpNow?.isbn) return;
  const isbn = bpNow.isbn, fromSheet = bpNow.fromSheet;
  $("bookPage").close();
  if (fromSheet && $("scanSheet").open) return; // 찍은 화면으로 돌아가서 [확인]
  const rs = recsOf(isbn), ex = rs.read || rs.fo;
  if (ex) { openView(ex.id); return; }
  openSheet(isbn, null);
});
$("sPageBtn").addEventListener("click", () => { if (sheet?.isbn) openBookPage(sheet.isbn, { title: $("sTitle").textContent, cover: sheet.book?.cover || sheet.existing?.cover || "", fromSheet: true }); });
$("sArNo").addEventListener("click", () => { if (sheet?.isbn) openBookPage(sheet.isbn, { title: $("sTitle").textContent, cover: sheet.book?.cover || sheet.existing?.cover || "", fromSheet: true }); });
$("vPageBtn").addEventListener("click", () => { if (viewing) openBookPage(viewing.isbn || "", { title: viewing.title, author: viewing.authors || "", cover: viewing.cover || "", fromView: true }); });

let viewing = null;
// 책 기록 보기에서 적은 읽은 시간 (포트폴리오 기록에 이 책 표시가 붙어 있음)
const bookTimes = (r) => journal.filter((j) => j.book === r.id && j.minutes).sort((a, b) => a.day.localeCompare(b.day));
const bookMins = (r) => bookTimes(r).reduce((a, j) => a + j.minutes, 0);
let entryBook = null; // 책 기록 보기에서 시간 적기를 눌렀을 때 그 책 id
$("vCat").innerHTML = `<option value="">미분류</option>` + BOOK_CATS.map((c) => `<option>${c}</option>`).join("");
function openView(id) {
  const r = records.find((x) => x.id === id); if (!r) return;
  if (PEEK) { openBookPage(r.isbn || "", { title: r.title, author: r.authors || "", cover: r.cover || "", peekRec: r }); return; } // 남의 책장: 책 페이지로
  viewing = r; $("vRates")._for = null; $("vSeriesBox")._for = null;
  $("vPageBtn").hidden = !!PEEK;
  fillView(r);
  $("viewDialog").showModal();
}
function fillView(r) {
  setImg($("vCover"), r.cover);
  $("vTitle").textContent = r.title; kbTitle("vTitle", r.isbn, r.title);
  $("vAuthor").textContent = r.authors || "";
  $("vSeries").textContent = r.series ? `시리즈 · ${r.series}` : "";
  $("vEditBtn").hidden = !!PEEK; $("vEditBox").hidden = true;
  paintMid("vMid", r.title, r.authors, r.isbn, r.publisher);
  { const jl = r.srcLevel || jamLevel(r.title); // v414: 내 책장에서는 단계를 직접 고를 수 있어요
    // v486: 고르는 칸은 뺐어요 (대장님 12/17). 내 잠수네 기록 단계가 있으면 그대로, 없으면 우리 DB 단계를 글씨로만
    // v526: 다시 「고치기」로 내 책 단계를 직접 고를 수 있게 (회원 요청 · 나만 보여요)
    const pick = `<button type="button" class="jk-ed" id="vJkEd">${jl ? "고치기" : "단계 적기"}</button><select id="vJk" hidden aria-label="잠수네 단계"><option value="">${jl ? "단계 지우기" : "단계 고르기"}</option>${jkOpts(r).map((o) => `<option${o === r.srcLevel ? " selected" : ""}>${o}</option>`).join("")}</select>`;
    $("vLevel").innerHTML = PEEK ? "" : (jl ? `<span class="jk-pick">잠수네 단계 <b>${esc(jl)}</b></span> <span class="only-me">(나만 보여요)</span>` : `<span class="lv-db" id="vLvDb"></span>`) + pick;
    if (!PEEK && !jl) { const paintDb = () => { const el = $("vLvDb"); if (!el || viewing?.id !== r.id) return; el.textContent = lvDbTxt(r).replace(/^ · /, ""); }; paintDb(); loadLvEst([r]).then(paintDb).catch(() => {}); } } // 내 책장에서만 (계정의 비공개 칸에 보관)
  // v522: 책 정보는 같은 모양 꼬리표 한 줄 (책장 · 쪽수 · 시간 · 단계 · 우리 집 책) — v526: 독서 포인트는 뺌 (쪽수와 헷갈려요 · 통계에 합계가 있어요)
  $("vMeta").innerHTML = [SHELVES[shelfOf(r)], r.totalPages && `${r.totalPages}쪽`, (minsOf(r) + bookMins(r)) && fmtMin(minsOf(r) + bookMins(r))].filter(Boolean).map((x) => `<span class="v-chip">${esc(x)}</span>`).join("");
  $("vMeta").append(V_LEVEL, V_HOME);
  { // v522: 진행은 얇은 한 줄 — 「✅ 다 들었어요 ━ 1번 들음」 / 「🎧 120 / 256쪽 ━ 47%」
    const fo = isFo(r), ic = fo ? "🎧" : "📖", to = readTo(r), nth = roundOf(r) > 1 && !r.done ? `${roundOf(r)}번째 · ` : "";
    const days = new Set((r.sessions || []).map((s) => s.day).filter(Boolean)).size;
    const [lab, w, tail] = r.done ? [`✅ 다 ${fo ? "들었어요" : "읽었어요"}`, 100, `${Math.max(1, timesRead(r))}번 ${fo ? "들음" : "읽음"}`]
      : partFo(r) ? [`${ic} 들은 쪽 ${heardPg(r)}쪽`, null, `${nth}${heardMin(r) ? fmtMin(heardMin(r)) : ""}`.replace(/ · $/, "")]
      : to && r.totalPages ? [`${ic} ${to} / ${r.totalPages}쪽`, pct(r), `${nth}${pct(r)}%`]
      : to ? [`${ic} ${to}쪽까지`, null, nth.replace(/ · $/, "")]
      : [`${ic} ${fo ? "듣는" : "읽는"} 중`, null, days ? `${days}일째` : ""];
    $("vProgress").innerHTML = `<b>${esc(lab)}</b>${w != null ? `<span class="v-pbar"><i style="width:${w}%"></i></span>` : ""}${tail ? `<small>${esc(tail)}</small>` : ""}`;
  }
  const rounds = roundOf(r); // 아래 「다시 읽기 (N번째)」·독후활동에서 써요
  // v511: 읽은 기록은 날짜만 짧게 (최근 날짜부터 · 누르면 그날 메모·사진) · 따로 적은 읽은 시간도 작게
  const ses = (r.sessions || []).map((s, i) => ({ s, i })).filter((x) => x.s.day).sort((a, b) => b.s.day.localeCompare(a.s.day));
  const bt = bookTimes(r);
  $("vSessions").classList.remove("vs-chips"); $("vSessions").classList.add("vs-tl"); // v522b: 들은 기록은 세로 줄 (날짜 · 쪽 · 메모)
  const td = localDay(), hasTd = ses.some(({ s }) => s.day === td);
  $("vSessions").classList.remove("vs-open");
  const nDay = new Set(ses.map(({ s }) => s.day)).size, many = nDay > 2;
  const pg = (s) => (s.from && s.to ? `${s.from}~${s.to}쪽` : s.to ? `~${s.to}쪽` : "") + (s.minutes ? `${s.from || s.to ? " · " : ""}${fmtMin(s.minutes)}` : "");
  { const t = $("vsToday"); t.hidden = !!PEEK || hasTd; t.dataset.add = td; } // v522c: ＋ 오늘 메모는 제목 줄 오른쪽
  // v526: 「읽은 시간 적기」로 넣은 시간은 같은 날 쪽수 줄에 붙여요 (그날 쪽수 기록이 없을 때만 따로 한 줄)
  const btDay = new Map(); for (const x of bt) btDay.set(x.day, (btDay.get(x.day) || 0) + (x.minutes || 0));
  const sesDays = new Set(ses.map(({ s }) => s.day)), firstOf = new Set();
  const pgT = (s) => { let m = s.minutes || 0; if (btDay.has(s.day) && !firstOf.has(s.day)) { firstOf.add(s.day); m += btDay.get(s.day); } const p = (s.from && s.to ? `${s.from}~${s.to}쪽` : s.to ? `~${s.to}쪽` : ""); return p + (m ? `${p ? " · " : ""}${fmtMin(m)}` : ""); };
  $("vSessions").innerHTML = ses.map(({ s, i }, k) => `<li data-si="${i}" class="${k >= 2 ? "vs-x" : ""}"><span class="tl-d">${shortDay(s.day)}</span><span class="tl-p">${esc(pgT(s))}</span>${s.memo || s.photos?.length ? '<i class="vs-m">✎ 메모</i>' : ""}</li>`).join("")
    + bt.filter((x) => !sesDays.has(x.day)).map((x) => `<li class="vs-t${many ? " vs-x" : ""}"><span class="tl-d">${shortDay(x.day)}</span><span class="tl-p">${ico("clock")} ${fmtMin(x.minutes)}</span></li>`).join("")
    + (!PEEK ? `<li class="vs-add vs-other${many ? " vs-x" : ""}" data-add="pick">＋ 다른 날 메모</li>` : "");
  { const all = $("vsAll"); if (all) { all.hidden = !many; all.dataset.n = nDay; all.textContent = "모두 ›"; } { const nAll = new Set([...ses.map(({ s }) => s.day), ...bt.map((x) => x.day)]).size; $("vSessCnt") && ($("vSessCnt").textContent = nAll ? `${nAll}일` : ""); } }
  $("vStars").innerHTML = r.score ? starsHtml(r.score) : "";
  $("vHome").checked = !!r.home; $("vHome").disabled = !!PEEK;
  // 다른 집 책장 구경 중에는 우리 집 책장 체크·책장 바꾸기를 안 보여 줌
  $("vHome").closest("label").hidden = !!PEEK;
  $("vShelf").closest("dd").hidden = !!PEEK; $("vShelf").closest("dd").previousElementSibling.hidden = !!PEEK;
  $("vTimes").innerHTML = ""; // v522: 몇 번 읽었는지는 진행 줄 끝에
  $("vMore").hidden = false;
  $("vTime").hidden = true; // 읽은 시간은 책마다 적지 않고 포트폴리오에서 그날 한글책·영어책 전체로 적어요
  $("vMore").textContent = r.done ? `다시 ${isFo(r) ? "듣기" : "읽기"} (${rounds + 1}번째)` : "이어서 기록하기";
  $("vSessH").textContent = isFo(r) ? "🎧 들은 기록" : "📖 읽은 기록"; VS_REC = r; vsFold(); // v330: 최근 3개만
  $("vActivity").hidden = isFo(r) || !(r.done && !(r.bonusRounds || []).includes(rounds));
  $("vScore").innerHTML = r.score ? `${starsHtml(r.score)} ${r.score}점` : "주지 않았어요";
  $("vNote").textContent = r.note || ""; // v336: 책 전체 한줄평 (날마다 생각은 기록 줄 메모)
  // v463: 한줄평 고치기 · 지운 뒤 다시 쓰기 (독후활동 점수를 이미 받은 책)
  $("vNoteDd").hidden = $("vNoteDt").hidden = !r.note && !(r.done && !isFo(r) && $("vActivity").hidden && !PEEK);
  if (!r.note) $("vNote").textContent = "아직 없어요";
  $("vNoteEd").textContent = r.note ? "✏️ 고치기" : "✏️ 쓰기";
  $("vNoteEd").hidden = !!PEEK;
  $("vRates").hidden = !sync.myId();
  $("vSeriesBox").hidden = true; // v336: 같은 시리즈는 책 페이지에서만 (기록 화면은 짧게)
  if (!$("vRates").hidden && $("vRates")._for !== r.id) { $("vRates")._for = r.id; $("vRates").innerHTML = `<small>읽은 친구들의 생각을 불러오는 중…</small>`; fillRates($("vRates"), r.isbn, r.title); }
  paintCheer(r);
  $("vCat").value = BOOK_CATS.includes(r.category) ? r.category : "";
  [...$("vShelf").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.shelf === shelfOf(r))));
  [...$("vShelf").children].forEach((x) => { x.disabled = !!PEEK; });
  $("vTotalRow").hidden = !!r.totalPages;
  $("vTotal").value = "";
  // AR 지수: 영어책·집중듣기 기록에서 적고 고치기 (내 기록만)
  const arOn = !PEEK && shelfOf(r) !== "ko";
  $("vArT").hidden = $("vArD").hidden = !arOn;
  if (arOn) {
    $("vAr").value = r.ar || ""; $("vArSay").hidden = true;
    $("vArFind").href = arFindUrl(r.isbn, r.title, r.authors);
    vArShow(r.ar);
    if (!r.ar && r.isbn) sync.bookAr(r.isbn).then((ar) => {
      if (viewing !== r || r.ar || ar == null) return;
      vArShow(ar); // v243: 다른 회원이 적은 값이 있으면 값만 보여요
    });
  }
}
// 기록 보기 AR (v243): 값이 있으면 값만, 없으면 "미정 · AR 찾기 · 적기" → 적기를 누르면 입력칸
function vArShow(ar) {
  const ed = $("vArD").querySelector(".v-ar"), sh = $("vArShow");
  ed.hidden = true;
  sh.innerHTML = ar ? `<b class="bi-ar">${Number(ar).toFixed(1)}</b>` : `<span class="bi-und">미정</span><a class="bi-find" href="${esc($("vArFind").getAttribute("href") || "#")}" target="_blank" rel="noopener">AR 찾기 ↗</a><button type="button" class="bi-put" data-varput>적기</button>`;
  sh.hidden = false;
}
$("vArShow").addEventListener("click", (e) => { if (!e.target.closest("[data-varput]")) return; $("vArShow").hidden = true; $("vArD").querySelector(".v-ar").hidden = false; $("vAr").focus(); });
$("vArSave").addEventListener("click", () => {
  if (!viewing || PEEK) return;
  const v = $("vAr").value.trim(), ar = arNum(v);
  if (v && !ar) { toast("AR 지수는 0.1부터 14.9까지 숫자로 적어 주세요"); $("vAr").focus(); return; }
  if (ar) viewing.ar = ar; else delete viewing.ar;
  saveRecords();
  if (ar && viewing.isbn) sync.setBookAr(viewing.isbn, ar).catch(() => {});
  $("vArSay").hidden = true; vArShow(ar);
  toast(ar ? `AR ${ar.toFixed(1)}로 저장했어요` : "AR 지수를 지웠어요");
});
$("vAr").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("vArSave").click(); } });
// 제목·시리즈 직접 고치기 (내 기록만)
$("vEditBtn").addEventListener("click", () => {
  if (!viewing || PEEK) return;
  $("vEditBox").hidden = !$("vEditBox").hidden;
  $("vEdTitle").value = viewing.title || ""; $("vEdSeries").value = viewing.series || "";
  if (!$("vEditBox").hidden) $("vEdTitle").focus();
});
for (const id of ["vEdTitle", "vEdSeries"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("vEdSave").click(); } });
$("vEdSave").addEventListener("click", () => {
  if (!viewing || PEEK) return;
  const t = $("vEdTitle").value.trim(), s = $("vEdSeries").value.trim();
  if (!t) { toast("제목을 적어 주세요"); $("vEdTitle").focus(); return; }
  const changed = viewing.title !== t.slice(0, 200) || (viewing.series || "") !== s.slice(0, 100);
  viewing.title = t.slice(0, 200);
  if (s) viewing.series = s.slice(0, 100); else delete viewing.series;
  saveRecords(); render(); fillView(viewing);
  // ISBN 이 있는 책이면 다른 회원도 같은 책을 찍을 때 고친 제목으로 보이게 남김
  if (changed && /^\d{13}$/.test(viewing.isbn || "") && sync.myId()) {
    sync.fixBookTitle(viewing.isbn, viewing.title, viewing.series || "").then(() => toast("책 정보를 고쳤어요 · 다른 회원도 이 제목으로 보여요", 3000)).catch(() => toast("내 기록만 고쳤어요 (인터넷 연결을 확인해 주세요)"));
  } else toast("책 정보를 고쳤어요");
});
$("vHome").addEventListener("change", () => {
  if (!viewing || PEEK) return;
  if ($("vHome").checked) viewing.home = true; else delete viewing.home;
  saveRecords(); render();
  toast($("vHome").checked ? "우리 집 책장에 넣었어요" : "우리 집 책장에서 뺐어요");
});
$("vShelf").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-shelf]"); if (!b || !viewing || PEEK) return;
  const to = b.dataset.shelf, from = shelfOf(viewing); if (to === from) return;
  // 같은 책을 읽기·집중듣기로 따로 기록할 수 있어서, 옮길 쪽에 이미 같은 책이 있으면 막음
  const twin = viewing.isbn && records.find((x) => x !== viewing && x.kid === viewing.kid && x.isbn === viewing.isbn && (x.shelf === "focus") === (to === "focus"));
  if (twin) { toast(`이미 ${SHELVES[to]}에 같은 책 기록이 있어요`); return; }
  viewing.shelf = to; saveRecords(); render(); fillView(viewing);
  toast(`${SHELVES[to]} 책장으로 옮겼어요`);
});
// v414: 잠수네 단계 직접 붙이기 (나만 보는 칸 srcLevel — 공개 기록·다른 집에는 안 나가요)
// v486: 잠수네 기록을 가져온 집에만 "잠수네 단계" 칸을 보여요
const hasJamRecs = () => { try { return allRecords.some((x) => isJamRec(x)); } catch { return false; } };
// v486: 한글책은 잠수네 JK1~JK10만, 영어책은 J0~J10만 (잠수네는 한글책을 모두 JK로 매겨요)
const jkOpts = (r) => (isKoTitle(r.title) || shelfOf(r) === "ko" ? Array.from({ length: 10 }, (_, i) => `JK${i + 1}`) : Array.from({ length: 11 }, (_, i) => `J${i}`));
const JK_OPTS = [...Array.from({ length: 9 }, (_, i) => `J${i + 1}`), ...Array.from({ length: 9 }, (_, i) => `JK${i + 1}`)];
$("vLevel").addEventListener("click", (e) => { if (!e.target.closest("#vJkEd")) return; const sel = $("vJk"); e.target.hidden = true; sel.hidden = false; try { sel.showPicker?.(); } catch { sel.focus(); } });
$("vLevel").addEventListener("change", (e) => {
  if (e.target.id !== "vJk" || !viewing || PEEK) return;
  const v = e.target.value;
  if (v) viewing.srcLevel = v; else delete viewing.srcLevel;
  saveRecords(); fillView(viewing); toast(v ? `잠수네 단계 ${v}로 적었어요 (나만 보여요)` : "잠수네 단계를 지웠어요");
});
$("vCat").addEventListener("change", () => { if (!viewing) return; viewing.category = $("vCat").value; saveRecords(); render(); toast("분야를 바꿨어요"); });
$("vTotalSave").addEventListener("click", () => {
  const t = parseInt($("vTotal").value, 10);
  if (!viewing || !t) return;
  viewing.totalPages = t;
  if (readTo(viewing) >= t && !viewing.done) {
    viewing.done = true; viewing.doneAt = Date.now(); viewing.doneDay = localDay();
    viewing.finishes = [...(viewing.finishes || []), { round: roundOf(viewing), day: localDay(), at: viewing.doneAt }];
  }
  saveRecords(); render(); fillView(viewing);
  toast(`전체 ${t}쪽으로 저장했어요`);
});
$("viewDialog").addEventListener("close", () => {
  const v = $("viewDialog").returnValue;
  const r = viewing; viewing = null;
  if (!r) return;
  if (v === "more") r.done ? startReread(r) : openRecord({ existing: r });
  else if (v === "activity") openActivity(r, { pages: 0, fromFlow: false });
  else if (v === "noteEdit") openActivity(r, { pages: 0, fromFlow: false, edit: true }); // v463
  else if (v === "time") { // 오늘 읽은 시간 적기 → 포트폴리오 그날 기록으로 저장, 끝나면 이 책으로 돌아옴
    openDayKey = localDay();
    openEntry(shelfOf(r));
    returnDay = null; entryBook = r.id;
    $("eWhat").value = r.title;
  }
  else if (v === "delete" && confirm(`'${r.title}' 기록을 모두 지울까요?${(r.sessions || []).length > 1 ? `\n읽은 날 ${new Set(r.sessions.map((s) => s.day)).size}일(${[...new Set(r.sessions.map((s) => s.day))].slice(-3).map(shortDay).join(", ")}) 기록이 모두 지워져요.\n하루만 지우려면 취소하고 날짜를 눌러 주세요.` : ""}${journal.some((j) => j.book === r.id) ? "\n포트폴리오에 적힌 이 책의 읽은 시간도 함께 지워져요." : ""}`)) {
    records = records.filter((x) => x.id !== r.id);
    const jn = journal.length; journal = journal.filter((j) => j.book !== r.id); if (journal.length !== jn) saveJournal(); // v513: 그날 읽은 시간도 같이 (한 번 더 안 지워도 되게)
    saveRecords(); render();
    toast("기록을 지웠어요");
  }
});

// ---------- 포트폴리오 (캘린더 + 날짜별 기록) ----------
const JOURNAL_KEY = "kbc:journal:v1";
// 나중에 볼 책 (아이마다 따로 · 나만 보기): { id, kid, isbn, title, authors, cover, at }
// v504: 같은 칸에 「도서관에서 빌릴 책」(t: "lib")과 우리 동네 도서관 설정(t: "libcfg")도 함께 둬요 — 계정에 같이 올라가요
const WISH_KEY = "kbc:wish:v1";
const wishAll = () => readJSON(WISH_KEY, []);
const wishKey = (isbn, title) => (isbn ? `i:${isbn}` : `t:${String(title || "").replace(/\s+/g, "").toLowerCase()}`);
const wishT = (w) => w.t || "";
const wishOf = (isbn, title, t = "") => wishAll().find((w) => wishT(w) === t && w.kid === (activeKid || null) && wishKey(w.isbn, w.title) === wishKey(isbn, title));
const wishKidsOf = (info, t = "") => new Set(wishAll().filter((w) => wishT(w) === t && wishKey(w.isbn, w.title) === wishKey(info.isbn, info.title)).map((w) => w.kid || null));
function wishSet(info, t, kidIds) { // 이 책을 이 아이들 칸에만 두기
  const k = wishKey(info.isbn, info.title), want = new Set(kidIds);
  const all = wishAll(), keep = all.filter((w) => !(wishT(w) === t && wishKey(w.isbn, w.title) === k && !want.has(w.kid || null)));
  const have = new Set(keep.filter((w) => wishT(w) === t && wishKey(w.isbn, w.title) === k).map((w) => w.kid || null));
  const add = [...want].filter((id) => !have.has(id)).map((kid) => ({ id: crypto.randomUUID?.() || String(Date.now() + Math.random()), kid, ...(t ? { t } : {}), isbn: info.isbn || "", title: info.title || "", authors: info.authors || "", cover: info.cover || "", at: Date.now() }));
  store.setItem(WISH_KEY, JSON.stringify([...add, ...keep]));
}
const WISH_WORD = { "": "나중에 볼 책", lib: "도서관에서 빌릴 책" };
const SVG_I = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC_LIB = SVG_I('<path d="M3 9l9-5 9 5"/><path d="M4 9h16"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7"/><path d="M3 20h18"/>'); // v504: 도서관 (기둥 건물)
const IC_BOOK = SVG_I('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>');
const IC_EAR = SVG_I('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>');
// v504: 아이가 둘 이상이면 「누구 책으로 담을까요?」를 물어요 (처음엔 지금 담겨 있는 아이 · 없으면 지금 고른 아이)
function kidPick(title, head, preset) {
  return new Promise((done) => {
    const d = $("kidPick"), sel = new Set(preset);
    $("kpH").textContent = head; $("kpT").textContent = title || "";
    const paint = () => { $("kpList").innerHTML = kids.map((k) => `<button type="button" class="kp-kid${sel.has(k.id) ? " on" : ""}" data-kp="${esc(k.id)}">${esc(k.nick)}${gradeOf(k) ? ` <small>${gradeOf(k)}</small>` : ""}<i aria-hidden="true">${sel.has(k.id) ? "✓" : ""}</i></button>`).join("") + `<button type="button" class="kp-kid kp-all${sel.size === kids.length ? " on" : ""}" data-kp="*">아이 모두<i aria-hidden="true">${sel.size === kids.length ? "✓" : ""}</i></button>`; };
    const end = (v) => { d.removeEventListener("click", onClick); d.removeEventListener("close", onClose); if (d.open) d.close(); done(v); };
    const onClick = (e) => {
      const b = e.target.closest("[data-kp]");
      if (b) { const id = b.dataset.kp; if (id === "*") { if (sel.size === kids.length) sel.clear(); else kids.forEach((k) => sel.add(k.id)); } else if (sel.has(id)) sel.delete(id); else sel.add(id); paint(); return; }
      if (e.target.closest("#kpOk")) end([...sel]); else if (e.target.closest("#kpNo") || e.target === d) end(null);
    };
    const onClose = () => end(null);
    d.addEventListener("click", onClick); d.addEventListener("close", onClose);
    paint(); d.showModal();
  });
}
async function wishAsk(info, t = "") {
  if (PEEK) return false;
  const now = wishKidsOf(info, t);
  if (kids.length < 2) {
    const me = activeKid || null, on = now.has(me);
    wishSet(info, t, on ? [...now].filter((x) => x !== me) : [...now, me]);
    toast(on ? `${WISH_WORD[t]}에서 뺐어요` : `${WISH_WORD[t]}에 담았어요 ${t ? "📚" : "🔖"}`);
    render(); return !on;
  }
  const pre = now.size ? [...now] : [activeKid || kids[0]?.id];
  const got = await kidPick(info.title, t ? "누구 빌릴 책으로 담을까요?" : "누구 책으로 담을까요?", pre);
  if (!got) return null;
  wishSet(info, t, got);
  toast(got.length ? `${got.map((id) => kids.find((k) => k.id === id)?.nick || "").filter(Boolean).join(" · ")} ${t ? "빌릴 책" : "책"}으로 담았어요` : `${WISH_WORD[t]}에서 뺐어요`);
  render(); return got.length > 0;
}
const wishToggle = (info) => wishAsk(info, "");
function paintWishBtn(el, info, t = "") {
  const show = !PEEK && !!(info.isbn || info.title) && !recsOf(info.isbn || "").read && !(info.isbn ? false : records.some((r) => r.title === info.title));
  el.hidden = !show; if (!show) return;
  el._info = info;
  const ks = [...wishKidsOf(info, t)], on = kids.length < 2 ? ks.includes(activeKid || null) : ks.length > 0;
  const who = kids.length < 2 ? "" : ks.map((id) => kids.find((k) => k.id === id)?.nick || "").filter(Boolean).join(" · ");
  el.classList.toggle("on", on);
  const word = t ? (on ? (who ? `${who} ✓` : "빌릴 책 ✓") : "빌릴 책") : (on ? (who ? `${who} ✓` : "담았어요 ✓") : "나중에 볼 책");
  el.innerHTML = `${t ? IC_LIB : ico("bookmark")}<span class="w-tx">${esc(word)}</span>`;
  el.title = on ? `${WISH_WORD[t]} · ${who || "담았어요"}` : WISH_WORD[t]; el.setAttribute("aria-label", el.title);
}
// ===== v504: 도서관에서 빌릴 책 — 우리 동네 도서관(여러 곳)마다 있는 책을 서가 구역(분류번호) 순서로 =====
const LIB_REGIONS = [["11", "서울"], ["21", "부산"], ["22", "대구"], ["23", "인천"], ["24", "광주"], ["25", "대전"], ["26", "울산"], ["29", "세종"], ["31", "경기"], ["32", "강원"], ["33", "충북"], ["34", "충남"], ["35", "전북"], ["36", "전남"], ["37", "경북"], ["38", "경남"], ["39", "제주"]];
const KDC1 = ["총류", "철학", "종교", "사회과학", "자연과학", "기술과학", "예술", "언어", "문학", "역사"];
const KDC3 = { 811: "한국 시", 813: "한국 소설·동화", 814: "한국 수필", 818: "한국 문학", 823: "중국 소설", 833: "일본 소설", 843: "영미 소설", 853: "독일 소설", 863: "프랑스 소설" };
const kdcArea = (k) => { const m = /^(\d)(\d)(\d)/.exec(k || ""); if (!m) return "분류 모름"; const n = +`${m[1]}${m[2]}${m[3]}`; return KDC3[n] ? `${n} ${KDC3[n]}` : `${m[1]}00 ${KDC1[+m[1]]}`; };
const libCfg = () => wishAll().find((w) => w.t === "libcfg") || { region: "", libs: [] };
function libCfgSet(c) { const all = wishAll().filter((w) => w.t !== "libcfg"); store.setItem(WISH_KEY, JSON.stringify([{ id: "libcfg", t: "libcfg", region: c.region || "", libs: (c.libs || []).slice(0, 8) }, ...all])); }
const libItems = (kid) => wishAll().filter((w) => w.t === "lib" && (!kid || w.kid === kid));
$("wishCard").addEventListener("click", () => { wishShow = !wishShow; wishOpen = wishShow; render(); if (wishShow) setTimeout(() => $("wishSec").scrollIntoView({ behavior: "smooth", block: "nearest" }), 50); });
function paintLibStrip(all) {
  const n = new Set(all.filter((w) => w.t === "lib").map((w) => wishKey(w.isbn, w.title))).size, el = $("libStrip");
  el.hidden = PEEK || !n; if (el.hidden) return;
  const seen = new Set(), uniq = all.filter((w) => w.t === "lib" && !seen.has(wishKey(w.isbn, w.title)) && seen.add(wishKey(w.isbn, w.title)));
  el.innerHTML = `${IC_LIB}<span class="wl-tx"><b>도서관에서 빌릴 책 ${n}권</b><small>우리 동네 도서관에서 찾기</small></span>${wlThumbs(uniq)}<span class="wl-go" aria-hidden="true">›</span>`;
}
const LIB_C = "kbc-libc"; let libC = null; // 같은 질문은 폰에도 기억 (있는지: 1시간 · 분류번호: 30일)
const libCache = () => libC || (libC = (() => { try { return JSON.parse(localStorage.getItem(LIB_C) || "{}"); } catch { return {}; } })());
const libSave = () => { try { localStorage.setItem(LIB_C, JSON.stringify(libC)); } catch { /* 기억만 못 함 */ } };
async function libApi(q, ttl) {
  const c = libCache(), k = new URLSearchParams(q).toString(), hit = c[k];
  if (hit && Date.now() - hit.at < ttl) return hit.v;
  const r = await fetch(`/api/lib?${k}`); const v = await r.json();
  if (!v.error) { c[k] = { v, at: Date.now() }; libSave(); }
  return v;
}
let libKid = "", libRegionLibs = null, libEdit = false, libSeq = 0;
function libOpen() { libKid = ""; libEdit = !libCfg().libs.length; $("libDialog").showModal(); $("libDialog").scrollTop = 0; paintLib(); const r = libCfg().region; if (libEdit && r && !libRegionLibs) libLoadRegion(r); } // v523: 시·도만 골라 둔 채 열면 멈추던 것
$("libStrip").addEventListener("click", libOpen);
$("libClose").addEventListener("click", () => $("libDialog").close());
function paintLibMine() {
  const c = libCfg();
  if (!libEdit) { $("libMine").innerHTML = `<div class="lm-row"><span>🏛️ ${c.libs.map((l) => esc(l.name)).join(" · ") || "아직 고른 도서관이 없어요"}</span><button type="button" class="linkish" data-lib="edit">바꾸기</button></div>`; return; }
  const q = ($("libQ")?.value || "").trim();
  $("libMine").innerHTML = `<div class="lm-edit"><p class="lm-h">우리 동네 도서관 <small>여러 곳 고를 수 있어요 (8곳까지)</small></p>
    <div class="lm-top"><select id="libRegion" aria-label="시·도"><option value="">시·도 고르기</option>${LIB_REGIONS.map(([k, t]) => `<option value="${k}"${k === c.region ? " selected" : ""}>${t}</option>`).join("")}</select><input id="libQ" placeholder="도서관 이름 (예: 마포)" value="${esc(q)}" autocomplete="off"></div>
    <div class="lm-list" id="libList">${!c.region ? `<p class="muted">시·도를 먼저 골라 주세요</p>` : !libRegionLibs ? `<p class="muted">불러오는 중…</p>` : ""}</div>
    <button type="button" class="btn dark lm-done" data-lib="done">다 골랐어요</button></div>`;
  if (c.region && libRegionLibs) paintLibList();
}
function paintLibList() {
  const c = libCfg(), on = new Set(c.libs.map((l) => l.code)), q = ($("libQ")?.value || "").replace(/\s/g, "");
  if (libRegionLibs?.error) { const prep = libRegionLibs.error === "no key" || /활성화|승인/.test(libRegionLibs.msg || ""); $("libList").innerHTML = `<p class="muted">${prep ? "도서관 연결을 준비하고 있어요. 담은 책은 그대로 남아요" : "도서관 목록을 못 불러왔어요. 잠시 뒤 다시 해 주세요"}</p>`; return; } // v523
  const list = (libRegionLibs?.libs || []).filter((l) => on.has(l.code) || !q || l.name.replace(/\s/g, "").includes(q) || l.addr.replace(/\s/g, "").includes(q)).slice(0, 60);
  $("libList").innerHTML = list.length ? list.map((l) => `<button type="button" class="lm-lib${on.has(l.code) ? " on" : ""}" data-libc="${esc(l.code)}" data-libn="${esc(l.name)}"><b>${on.has(l.code) ? "☑" : "☐"} ${esc(l.name)}</b><small>${esc(l.addr)}</small></button>`).join("") : `<p class="muted">찾는 도서관이 없어요. 이름을 줄여서 적어 보세요</p>`;
}
async function libLoadRegion(region) {
  libRegionLibs = null; paintLibMine();
  try { libRegionLibs = await libApi({ a: "libs", region }, 7 * 864e5); } catch { libRegionLibs = { error: "fail" }; }
  if (libEdit) paintLibMine();
}
$("libDialog").addEventListener("change", (e) => { if (e.target.id === "libRegion") { libCfgSet({ ...libCfg(), region: e.target.value, libs: [] }); if (e.target.value) libLoadRegion(e.target.value); else paintLibMine(); } });
$("libDialog").addEventListener("input", (e) => { if (e.target.id === "libQ") paintLibList(); });
$("libDialog").addEventListener("click", (e) => {
  const k = e.target.closest("[data-libk]"); if (k) { libKid = k.dataset.libk; paintLib(); return; }
  const b = e.target.closest("[data-lib]");
  if (b?.dataset.lib === "edit") { libEdit = true; const r = libCfg().region; if (r && !libRegionLibs) libLoadRegion(r); else paintLibMine(); return; }
  if (b?.dataset.lib === "done") { libEdit = false; paintLib(); return; }
  if (b?.dataset.lib === "got") { const w = wishAll().find((x) => x.id === b.dataset.w); if (w) { wishSet(w, "lib", []); toast(`「${w.title}」 빌렸어요 · 목록에서 뺐어요`); render(); b.closest("li")?.remove(); setTimeout(paintLib, 400); } return; }
  const l = e.target.closest("[data-libc]");
  if (l) { const c = libCfg(), has = c.libs.some((x) => x.code === l.dataset.libc); if (!has && c.libs.length >= 8) { toast("도서관은 8곳까지 고를 수 있어요"); return; } libCfgSet({ ...c, libs: has ? c.libs.filter((x) => x.code !== l.dataset.libc) : [...c.libs, { code: l.dataset.libc, name: l.dataset.libn }] }); paintLibList(); return; }
  const bk = e.target.closest("[data-libb]"); if (bk) { const w = wishAll().find((x) => x.id === bk.dataset.libb); if (w) openBookInfo(w.isbn, w.title, w.authors, w.cover); }
});
async function paintLib() {
  const seq = ++libSeq, items0 = libItems(libKid), byKey = new Map();
  for (const w of items0) { const k = wishKey(w.isbn, w.title), o = byKey.get(k); if (o) o.kids.push(w.kid); else byKey.set(k, { w, kids: [w.kid] }); }
  const books = [...byKey.values()], all = libItems("");
  $("libTotal").textContent = books.length ? `${books.length}권` : "";
  $("libKids").hidden = kids.length < 2; // v504: 담을 땐 아이마다, 도서관 화면은 「모두」로 함께 (아이 이름이 책마다 붙어요)
  $("libKids").innerHTML = [["", "모두", new Set(all.map((w) => wishKey(w.isbn, w.title))).size], ...kids.map((k) => [k.id, k.nick, libItems(k.id).length])].map(([id, t, n]) => `<button type="button" data-libk="${esc(id)}" aria-selected="${id === libKid}">${esc(t)} ${n}</button>`).join("");
  paintLibMine();
  const body = $("libBody"), c = libCfg();
  const who = (b) => kids.length < 2 ? "" : b.kids.map((id) => kids.find((k) => k.id === id)?.nick || "").filter(Boolean).join(" · ");
  // v504: 빌린 책은 「빌렸어요」를 누르면 목록에서 빠져요
  const row = (b, st, kdc) => `<li class="lb-li"><button type="button" class="lb-bk" data-libb="${esc(b.w.id)}">${imgOr(b.w.cover, b.w.title, "lb-cv", b.w.isbn, b.w.authors)}<span class="lb-tx"><b>${esc(b.w.title)}</b><small>${[kdc, who(b)].filter(Boolean).map(esc).join(" · ")}</small></span>${st ? `<em class="lb-st ${st === "대출 가능" ? "ok" : st === "대출 중" ? "no" : ""}">${st}</em>` : ""}</button><button type="button" class="lb-got" data-lib="got" data-w="${esc(b.w.id)}">빌렸어요</button></li>`;
  if (!books.length) { body.innerHTML = `<p class="muted lb-none">아직 빌릴 책이 없어요. 책 페이지에서 「📚 도서관에서 빌릴 책」을 눌러 담아 보세요</p>`; return; }
  const noIsbn = books.filter((b) => !/^\d{10,13}$/.test(b.w.isbn || "")), withIsbn = books.filter((b) => /^\d{10,13}$/.test(b.w.isbn || ""));
  const plain = () => `<section class="lb-sec"><h4 class="lb-h">담은 책</h4><ul class="lb-list">${books.map((b) => row(b, "", "")).join("")}</ul></section>`;
  if (!c.libs.length || libEdit) { body.innerHTML = (c.libs.length ? "" : `<p class="muted lb-none">우리 동네 도서관을 고르면, 도서관마다 있는 책을 서가 순서로 보여 줘요</p>`) + plain(); return; }
  body.innerHTML = `<p class="muted lb-none">도서관에 물어보는 중…</p>` + plain();
  // 분류번호 + 도서관마다 있는지 (한 번에 4개씩 물어봐요)
  const kdc = new Map(), has = new Map(); let noKey = false;
  const jobs = [...withIsbn.map((b) => async () => { const v = await libApi({ a: "info", isbn: b.w.isbn }, 30 * 864e5).catch(() => ({})); if (v.error === "no key") noKey = true; kdc.set(b.w.isbn, v.kdc || ""); }),
    ...c.libs.flatMap((l) => withIsbn.map((b) => async () => { const v = await libApi({ a: "has", lib: l.code, isbn: b.w.isbn }, 36e5).catch(() => ({ error: "fail" })); if (v.error === "no key") noKey = true; has.set(`${l.code}|${b.w.isbn}`, v); }))];
  await pool(jobs, 4, (f) => f());
  if (seq !== libSeq) return;
  if (noKey) { body.innerHTML = `<p class="muted lb-none">도서관 연결을 준비하고 있어요. 곧 도서관마다 있는 책과 빌릴 수 있는지가 보여요</p>` + plain(); return; }
  const found = new Set();
  const secs = c.libs.map((l) => {
    const hit = withIsbn.filter((b) => has.get(`${l.code}|${b.w.isbn}`)?.has);
    hit.forEach((b) => found.add(b.w.isbn));
    const ok = hit.filter((b) => has.get(`${l.code}|${b.w.isbn}`)?.loan).length;
    const area = new Map(); for (const b of hit.sort((x, y) => (kdc.get(x.w.isbn) || "999").localeCompare(kdc.get(y.w.isbn) || "999"))) { const k = kdcArea(kdc.get(b.w.isbn)); if (!area.has(k)) area.set(k, []); area.get(k).push(b); }
    return `<details class="lb-lib"${hit.length ? " open" : ""}><summary><b>${esc(l.name)}</b><small>${hit.length ? `${hit.length}권 있음 · 지금 ${ok}권 빌릴 수 있어요` : "담은 책이 없어요"}</small></summary>${[...area].map(([k, list]) => `<p class="lb-area">${esc(k)}</p><ul class="lb-list">${list.map((b) => row(b, has.get(`${l.code}|${b.w.isbn}`)?.loan ? "대출 가능" : "대출 중", kdc.get(b.w.isbn) || "")).join("")}</ul>`).join("")}</details>`;
  }).join("");
  const miss = withIsbn.filter((b) => !found.has(b.w.isbn));
  body.innerHTML = secs
    + (miss.length ? `<details class="lb-lib"><summary><b>고른 도서관에 없는 책</b><small>${miss.length}권</small></summary><ul class="lb-list">${miss.map((b) => row(b, "", kdc.get(b.w.isbn) || "")).join("")}</ul></details>` : "")
    + (noIsbn.length ? `<details class="lb-lib"><summary><b>바코드 번호가 없어 찾을 수 없는 책</b><small>${noIsbn.length}권</small></summary><ul class="lb-list">${noIsbn.map((b) => row(b, "", "")).join("")}</ul></details>` : "")
    + `<p class="muted lb-foot">도서관 정보나루 자료예요. 대출 상태는 조금 늦게 바뀔 수 있어요. 가기 전에 도서관 누리집에서 한 번 더 확인해 주세요</p>`;
}
let allJournal = readJSON(JOURNAL_KEY, []);
let journal = [];
const viewJournal = () => { journal = allJournal.filter(mineNow); };
const saveJournal = () => {
  for (const j of journal) if (!j.kid && activeKid) j.kid = activeKid;
  const ids = new Set(journal.map((j) => j.id));
  allJournal = [...allJournal.filter((j) => !ids.has(j.id) && !mineNow(j)), ...journal];
  store.setItem(JOURNAL_KEY, JSON.stringify(allJournal));
};
viewJournal();
const writeAll = () => {
  recSave();
  store.setItem(JOURNAL_KEY, JSON.stringify(allJournal));
};

// 카테고리: 사용자가 편집 가능. kind = book(책장) · focus(책장+시간) · time(한 것+시간) · note(메모만)
const CATS_KEY = "kbc:cats:v1";
const DEFAULT_CATS = [
  { key: "ko", icon: "book", name: "한글책", kind: "book" },
  { key: "en", icon: "abc", name: "영어책", kind: "book" },
  { key: "listen", icon: "headphones", name: "흘려듣기", kind: "time" },
  { key: "focus", icon: "ear", name: "집중듣기", kind: "focus" },
  { key: "memo", icon: "pencil", name: "메모", kind: "note" },
  { key: "secret", icon: "lock", name: "비공개 메모", kind: "note" },
];
const LEGACY_CATS = [
  { key: "math", icon: "math-symbols", name: "수학", kind: "time" },
  { key: "etc", icon: "star", name: "기타", kind: "time" },
];
const PH = { ko: "예: 고민해결사무소", en: "예: Magic Tree House 1권", listen: "예: Peppa Pig 3화", focus: "예: Magic Tree House 1권", math: "예: 연산 문제집 12~15쪽", etc: "예: 피아노 연습" };
// 카테고리마다 아이콘 색
const CAT_COLOR = { hanja: "#B9862E", ko: "#2F5D3A", en: "#6F9F97", listen: "#C89B3C", focus: "#D4537E", memo: "#534AB7", math: "#185FA5", etc: "#BA7517", secret: "#5F5E5A" };
function decorate(c) {
  const d = { ...c, icon: toIcon(c.icon), color: CAT_COLOR[c.key] || "#2F5D3A" };
  d.svg = ico(d.icon, "", d.color);
  // 한글책 · 영어책: 스캔한 책 기록 + 포트폴리오에서 따로 적는 읽은 시간 (흘려듣기처럼)
  if (c.kind === "book") Object.assign(d, { book: true, what: "무엇을 읽었나요?", whatPh: PH[c.key] || "예: 읽은 책", amount: "얼마나 읽었나요?", unit: "분" });
  if (c.kind === "focus") d.hybrid = true;
  if (c.kind === "time" || c.kind === "focus") {
    const listen = c.key === "listen" || c.key === "focus";
    Object.assign(d, { what: listen ? "무엇을 들었나요?" : "무엇을 했나요?", whatPh: PH[c.key] || "예: 오늘 한 것", amount: listen ? "얼마나 들었나요?" : "얼마나 했나요?", unit: "분" });
  }
  // 한글책·영어책: 그날 전체 시간은 포트폴리오 제목 줄에서 바로 적음
  // v285: 흘려듣기는 집중듣기처럼 영상마다 시간을 적어요 (제목 줄 전체 시간 칸 없앰. 예전에 적은 전체 시간은 줄로 그대로 보여요)
  // v567: 집중듣기·흘려듣기·수학 등 시간 기록도 제목 줄에서 그날 전체 시간을 적어요 (하트민트님 건의)
  if (c.kind === "book" || c.kind === "focus" || c.kind === "time") d.tot = true;
  if (c.kind === "note") Object.assign(d, { text: c.key === "memo" ? "메모 · 일기" : c.key === "secret" ? "나만 보는 비밀 메모" : "내용", textPh: c.key === "secret" ? "여기 쓴 글과 사진은 나만 볼 수 있어요. 친구들은 책장을 구경해도 못 봐요." : "오늘 있었던 일, 느낀 점, 칭찬할 점을 일기처럼 자유롭게 적어요" });
  return d;
}
let catList = readJSON(CATS_KEY, null);
if (!Array.isArray(catList)) {
  // 처음 한 번: 기본 5개 + 이미 기록이 있는 예전 카테고리(수학·기타)
  catList = [...DEFAULT_CATS];
  for (const c of LEGACY_CATS) if (allJournal.some((j) => j.cat === c.key)) catList.splice(catList.length - 1, 0, c);
  store.setItem(CATS_KEY, JSON.stringify(catList));
}
// 기록은 있는데 목록에 없는 예전 카테고리는 다시 넣어 둠 (기록이 안 보이게 되는 일 방지)
for (const c of LEGACY_CATS) {
  if (!catList.some((x) => x.key === c.key) && allJournal.some((j) => j.cat === c.key)) {
    catList.splice(Math.max(0, catList.findIndex((x) => x.key === "memo")), 0, { ...c });
    store.setItem(CATS_KEY, JSON.stringify(catList));
  }
}
// 새 기본 카테고리 '비공개 메모'가 없으면 메모 다음에 넣어 둠
if (!catList.some((c) => c.key === "secret")) {
  const at = catList.findIndex((c) => c.key === "memo");
  catList.splice(at < 0 ? catList.length : at + 1, 0, { key: "secret", icon: "lock", name: "비공개 메모", kind: "note" });
  store.setItem(CATS_KEY, JSON.stringify(catList));
}
// 예전 이름 '나만보기'는 '비공개 메모'로 (엄마가 직접 바꾼 이름은 그대로)
if (catList.some((c) => c.key === "secret" && c.name === "나만보기")) {
  catList = catList.map((c) => (c.key === "secret" && c.name === "나만보기" ? { ...c, name: "비공개 메모" } : c));
  store.setItem(CATS_KEY, JSON.stringify(catList));
}
// 예전 이모지 아이콘은 선 아이콘 이름으로 바꿔 둠
if (catList.some((c) => c.icon !== toIcon(c.icon))) {
  catList = catList.map((c) => ({ ...c, icon: toIcon(c.icon) }));
  store.setItem(CATS_KEY, JSON.stringify(catList));
}
const saveCats = () => store.setItem(CATS_KEY, JSON.stringify(catList));
// 아이마다 카테고리: only=[아이 id] 이면 그 아이만, per[아이 id]={name, icon, hidden, o(순서)} 는 그 아이만 바꾼 것
const kidOwns = (c, kid) => !Array.isArray(c.only) || c.only.includes(kid);
const catForKid = (c, kid) => { const p = c.per?.[kid]; if (!p) return c; const { o, ...rest } = p; return { ...c, ...rest }; };
function catsFor(kid, list = catList) {
  const mine = list.map((c, i) => ({ c, i })).filter(({ c }) => kidOwns(c, kid));
  const ord = ({ c, i }) => (Number.isFinite(c.per?.[kid]?.o) ? c.per[kid].o : 10000 + i);
  return mine.sort((a, b) => ord(a) - ord(b)).map(({ c }) => catForKid(c, kid));
}
let CATS = [], CAT = {};
const refreshCats = () => {
  CAT = Object.fromEntries(catList.map((c) => [c.key, decorate(catForKid(c, activeKid))]));
  CATS = catsFor(activeKid).filter((c) => !c.hidden).map((c) => CAT[c.key]);
};
refreshCats();

const booksOn = (day, shelf) => records.flatMap((r) =>
  r.sessions.filter((s) => s.day === day && shelfOf(r) === shelf).map((s) => ({ r, s })));
// 집중듣기(hybrid)는 스캔한 책 기록 + 직접 적은 기록을 모두 보여 줌
const journalOn = (day, cat) => journal.filter((j) => j.day === day && j.cat === cat);
// v299: 포트폴리오 활동 총 시간 — 그날(또는 그 달) 모든 활동 시간을 더함
// 카테고리마다: 제목 줄에 "그날 전체 시간"을 적은 날은 그 시간, 아니면 책·기록마다 적은 시간을 더함 (모아보기와 같은 규칙)
function actMins(d0, d1) {
  const inR = (d) => !!d && d >= d0 && d <= d1, per = new Map(); // "day|cat" → { etc, tot }
  const at = (d, k) => { const id = d + "|" + k; let v = per.get(id); if (!v) per.set(id, (v = { etc: 0, tot: null })); return v; };
  const keys = new Map(CATS.filter((c) => c.kind !== "note" && c.key !== "secret").map((c) => [c.key, c]));
  for (const r of records) { const k = shelfOf(r); const c = keys.get(k); if (!c || !(c.book || c.hybrid)) continue; for (const x of r.sessions) if (inR(x.day) && x.minutes) at(x.day, k).etc += x.minutes; }
  for (const j of journal) { if (!keys.has(j.cat) || !inR(j.day) || !j.minutes) continue; const v = at(j.day, j.cat); if (j.total) v.tot = (v.tot || 0) + j.minutes; else v.etc += j.minutes; }
  const byCat = new Map(), days = new Set(); let all = 0;
  for (const [id, v] of per) { const [d, k] = id.split("|"), c = keys.get(k); const m = c.tot && v.tot != null ? v.tot : v.etc + (v.tot || 0); if (!m) continue; all += m; days.add(d); byCat.set(k, (byCat.get(k) || 0) + m); }
  return { all, days: days.size, byCat: [...keys.values()].filter((c) => byCat.get(c.key)).map((c) => ({ c, m: byCat.get(c.key) })) };
}
// 책 기록이 있는 날, 그 책에 따로 적은 읽은 시간 → 책 줄에 합쳐 보여 줌
const mergedTime = (day, c, j) => !!(c.book && j.book && j.minutes && booksOn(day, c.key).some(({ r }) => r.id === j.book));
const countOn = (day, c) => (c.book || c.hybrid ? booksOn(day, c.key).length : 0) + journalOn(day, c.key).filter((j) => !mergedTime(day, c, j) && !(c.tot && j.total)).length;
const catsOn = (day) => CATS.filter((c) => countOn(day, c));

let calYM = localDay().slice(0, 7);
// 달력: 하트나 댓글을 받은 날은 칸 오른쪽 위에 작은 분홍 하트
const CHEER_SVG = `<svg class="cal-cheer" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.4 5c2.1 0 3.6 1.2 4.4 2.5h2.4C14 6.2 15.5 5 17.6 5 21 5 23.1 8.6 21.6 11.9 19.5 16.4 12 21 12 21z"/></svg>`;
let calCheer = { key: "", set: new Set() };
async function loadCalCheer(y, m) {
  const owner = rxOwner(); if (!owner) return;
  const key = `${owner}|${activeKid || "-"}|${y}-${m}`;
  if (calCheer.key === key) return;
  calCheer = { key, set: new Set() };
  const days = []; const last = new Date(y, m, 0).getDate();
  for (let d = 1; d <= last; d++) { const day = localDay(new Date(y, m - 1, d)); if (catsOn(day).length) days.push(day); }
  if (!days.length) return;
  try {
    const res = await sync.recReacts(owner, days.map((day) => `day:${activeKid || "-"}:${day}`));
    if (calCheer.key !== key) return;
    for (const day of days) { const v = res.get(`day:${activeKid || "-"}:${day}`); if (v && (v.n > 0 || v.c > 0)) calCheer.set.add(day); }
    if (calCheer.set.size) renderCalendar();
  } catch { /* 다음에 */ }
}
// ---------- v498: 개근 도장 — 한 달을 다 채우면 (다음 달 5일까지 채울 수 있어요 · 6일 0시에 서버가 판정, 바나나 +3 · 1년 개근 +50) ----------
let attMap = null, attOwner = null, attBusy = false;
const ATT_SEEN = "kbc-att-seen";
function attLoad() {
  const owner = PEEK ? PEEK_UID : sync.myId(); if (!owner || attBusy || (attMap && attOwner === owner)) return;
  attBusy = true;
  sync.attStamps(owner).then((rows) => { attMap = new Set(rows.map((r) => `${r.kid}|${r.ym}|${r.kind}`)); attOwner = owner; attBusy = false; try { renderCalendar(); } catch { /* 달력 아님 */ } if (rows.length) try { renderKids(); } catch { /* 없음 */ } }).catch(() => { attBusy = false; });
}
// v499: 다른 집 개근 도장·뱃지 (집마다 한 번 받아 두고, 오면 다시 그려요)
const attOther = new Map();
function attOtherSet(uid) {
  if (!uid) return null;
  if (uid === sync.myId() && attMap && attOwner === uid) return attMap;
  const v = attOther.get(uid); if (v) return v === "busy" ? null : v;
  attOther.set(uid, "busy");
  sync.attStamps(uid).then((rows) => { attOther.set(uid, new Set(rows.map((r) => `${r.kid}|${r.ym}|${r.kind}`))); if (rows.length && momNow?.uid === uid) { try { paintBlog($("momBlog"), momNow); } catch { /* 없음 */ } } }).catch(() => attOther.delete(uid));
  return null;
}
const attOtherHas = (uid, key) => !!attOtherSet(uid)?.has(key);
const attYearOf = (uid, kid) => { const y = new Date().getFullYear(); return attOtherHas(uid, `${kid}|${y - 1}|year`) ? String(y - 1) : attOtherHas(uid, `${kid}|${y}|year`) ? String(y) : ""; };
// v571: 아이 이름 밑 「개근 N년」(1년 개근이 있으면) 또는 「개근 N달」 — 누르면 개근한 해·달 목록
function attSum(set, kid) {
  if (!set) return null; const ys = [], ms = [];
  for (const k of set) { const [kd, ym, kind] = k.split("|"); if (kd !== kid) continue; if (kind === "year") ys.push(ym); else if (kind === "month") ms.push(ym); }
  if (!ys.length && !ms.length) return null;
  return { ys: ys.sort(), ms: ms.sort(), text: ys.length ? `${ys.length}년` : `${ms.length}달` };
}
const attSub = (set, kid) => { const a = attSum(set, kid); return a ? `<small class="att-sub" data-att="${esc(kid)}">🏅 ${a.text}</small>` : ""; };
function attPop(set, kid, nick) {
  const a = attSum(set, kid); if (!a) return;
  const yl = a.ys.length ? `1년 개근: ${a.ys.map((y) => y + "년").join(" · ")}\n` : "";
  const byY = {}; for (const ym of a.ms) { const [y, m] = ym.split("-"); (byY[y] ||= []).push(+m); }
  const ml = Object.keys(byY).sort().map((y) => `${y}년 ${byY[y].map((m) => m + "월").join(" ")}`).join("\n");
  alert(`🏅 ${nick} 개근\n\n${yl}한 달 개근 ${a.ms.length}번\n${ml}`);
}
// 1년 개근 뱃지: 지난해(또는 올해) 1년 도장이 있으면 아이 이름 옆에 🏅 (1년 동안)
const attYear = (kid) => { if (!attMap) return ""; const y = new Date().getFullYear(); return attMap.has(`${kid}|${y - 1}|year`) ? String(y - 1) : attMap.has(`${kid}|${y}|year`) ? String(y) : ""; };
function attLine(y, m, count) {
  const today = localDay(), ym = `${y}-${String(m).padStart(2, "0")}`, last = new Date(y, m, 0).getDate();
  if (attMap?.has(`${activeKid}|${ym}|month`)) return ` · <b class="att-ok">🎉 개근!</b>`;
  if (today.slice(0, 7) === ym) { // 이번 달: 지금까지 하루도 안 빠졌을 때만
    const d = Number(today.slice(8, 10)), upto = count - (catsOn(today).length ? 1 : 0);
    if (upto >= d - 1 && d < last) return `<br><small class="att-go">개근까지 ${last - d + (catsOn(today).length ? 0 : 1)}일 남았어요</small>`;
    return "";
  }
  const nx = new Date(y, m, 1), nxYm = localDay(nx).slice(0, 7);
  if (today.slice(0, 7) === nxYm && Number(today.slice(8, 10)) <= 5) { // 지난달: 다음 달 5일까지 채울 수 있어요
    const miss = last - count;
    return miss > 0 ? `<br><small class="att-go">빈 날 ${miss}일 · ${nx.getMonth() + 1}월 5일까지 채우면 개근</small>` : `<br><small class="att-go">다 채웠어요! ${nx.getMonth() + 1}월 6일에 개근 도장이 찍혀요</small>`;
  }
  return "";
}
function paintAttStamp(y, m) {
  attLoad();
  const box = $("calGrid").closest(".port-cal") || $("calGrid").parentElement, ym = `${y}-${String(m).padStart(2, "0")}`;
  box.querySelector(".att-stamp")?.remove();
  if (!attMap?.has(`${activeKid}|${ym}|month`)) return;
  const key = `${attOwner}|${activeKid}|${ym}`;
  let seen = []; try { seen = JSON.parse(localStorage.getItem(ATT_SEEN) || "[]"); } catch { /* 없음 */ }
  const fresh = !PEEK && !seen.includes(key);
  const el = document.createElement("div");
  el.className = "att-stamp" + (fresh ? " att-new" : "");
  el.innerHTML = `<span>${m}월</span><b>개근</b><small>${new Date(y, m, 0).getDate()}일 모두 기록</small>`;
  box.style.position = box.style.position || "relative"; box.appendChild(el);
  if (fresh) {
    try { localStorage.setItem(ATT_SEEN, JSON.stringify([...seen, key].slice(-200))); } catch { /* 기억만 못 함 */ }
    setTimeout(() => toast(`${m}월 개근! 바나나 +3 🍌`, 3500), 700);
  }
}
function renderCalendar() {
  const [y, m] = calYM.split("-").map(Number);
  $("calTitle").textContent = `${y}년 ${m}월`;
  $("calGrid").closest(".port-cal")?.classList.toggle("cal-mom", !!kidNow()?.adult); // v411: 엄마(어른) 달력은 다른 색 (아이 것과 헷갈리지 않게)
  { const mm = actMins(`${calYM}-01`, `${calYM}-31`);
    $("calTot").hidden = !mm.all;
    $("calTot").innerHTML = mm.all ? `${ico("clock")} 이번 달 활동 <b>총 ${fmtMin(mm.all)}</b><small>${mm.days}일 · 하루 평균 ${fmtMin(Math.round(mm.all / mm.days))}</small>` : ""; }
  const first = new Date(y, m - 1, 1);
  const start = new Date(y, m - 1, 1 - first.getDay());
  const today = localDay();
  let html = "", count = 0;
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== m - 1) break;
    const day = localDay(d);
    const out = d.getMonth() !== m - 1;
    const cats = out ? [] : catsOn(day);
    if (cats.length) count++;
    const cls = [out && "out", day === today && "today", day === selDay && "sel", cats.length && "has"].filter(Boolean).join(" ");
    // 아이콘은 3개씩 2줄(최대 6개), 넘치면 5개 + "+숫자"
    const shown = cats.length > 6 ? cats.slice(0, 5) : cats;
    const icons = shown.map((c) => c.svg).join("") + (cats.length > 6 ? `<span class="more">+${cats.length - 5}</span>` : "");
    html += `<button type="button" class="${cls}" data-day="${day}" ${day > today || out ? "disabled" : ""} aria-label="${prettyDay(day)}${cats.length ? ` · ${cats.map((c) => c.name).join(", ")}` : ""}">
      <span class="dn">${d.getDate()}</span>${cats.length ? `<span class="ig">${icons}</span>` : ""}${cats.length && calCheer.set.has(day) ? CHEER_SVG : ""}</button>`;
  }
  $("calGrid").innerHTML = html;
  loadCalCheer(y, m);
  $("calLegend").innerHTML = (count ? `이번 달 <b>${count}</b>일 기록했어요` : "이 달에는 아직 기록이 없어요") + attLine(y, m, count);
  paintAttStamp(y, m);
  renderDayInline();
  renderYearTable();
}
// ---------- 포트폴리오: 1년 기록표 (아이별, 하루 평균 = 그 기간 시간 ÷ 달력 날 수, 이번 달은 오늘까지 지난 날 수) ----------
const YT_WIDE = matchMedia("(min-width: 900px)");
let ytYear = new Date().getFullYear(), ytPick = null, ytMode = "a";
const ytFmt = (m, tight) => { m = Math.round(m); if (!m) return "–"; const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? (tight ? "" : " ") + r + "m" : ""}` : `${r}m`; };
function renderYearTable() {
  const box = $("yearTable"); if (!box?.open) return;
  const today = localDay(), now = new Date(), wide = YT_WIDE.matches, Y = ytYear;
  // v414: 컴퓨터는 1~12월을 한 표로 (분기별도 고를 수 있어요). 휴대폰은 석 달씩 + 1년(분기)
  const picks = wide ? ["1~12월", "분기별"] : ["1~3월", "4~6월", "7~9월", "10~12월", "1년"];
  if (ytPick == null || ytPick >= picks.length) ytPick = wide ? 0 : Y === now.getFullYear() ? Math.floor(now.getMonth() / 3) : picks.length - 1;
  $("ytYear").textContent = `${Y}년`;
  $("ytNext").disabled = Y >= now.getFullYear();
  $("ytQ").innerHTML = picks.map((t, i) => `<button type="button" role="radio" data-q="${i}" aria-checked="${i === ytPick}">${t}</button>`).join("");
  let ym = $("ytMode"); if (!ym) { ym = document.createElement("div"); ym.id = "ytMode"; ym.className = "yrt-m"; ym.setAttribute("role", "radiogroup"); ym.setAttribute("aria-label", "하루 평균 · 총시간"); $("ytQ").after(ym); ym.addEventListener("click", (e) => { const b = e.target.closest("[data-ym]"); if (b && b.dataset.ym !== ytMode) { ytMode = b.dataset.ym; renderYearTable(); } }); }
  ym.innerHTML = [["a", "하루 평균"], ["t", "총시간"]].map(([k, t]) => `<button type="button" role="radio" data-ym="${k}" aria-checked="${ytMode === k}">${t}</button>`).join("");
  const year = ytPick === picks.length - 1;
  const cols = year ? [0, 1, 2, 3].map((q) => ({ t: `${q + 1}분기`, ms: [q * 3, q * 3 + 1, q * 3 + 2] }))
    : Array.from({ length: wide ? 12 : 3 }, (_, i) => { const m = wide ? i : ytPick * 3 + i; return { t: `${m + 1}월`, ms: [m] }; });
  // 날마다 카테고리별 시간: 스캔한 책 기록(책장) + 포트폴리오에 적은 시간
  const md = {};
  const add = (day, k, v) => { if (v && day?.startsWith(`${Y}-`)) { const o = (md[day] ||= {}); o[k] = (o[k] || 0) + v; } };
  for (const r of records) for (const ss of r.sessions) add(ss.day, shelfOf(r), ss.minutes || 0);
  for (const j of journal) add(j.day, j.cat, j.minutes || 0);
  const cats = catsFor(activeKid).filter((c) => c.kind !== "note").map((c) => CAT[c.key] || c)
    .filter((c) => !c.hidden || Object.values(md).some((o) => o[c.key]));
  for (const c of cols) {
    c.days = []; c.rec = 0; c.sum = {};
    for (const m of c.ms) { const last = new Date(Y, m + 1, 0).getDate(); for (let d = 1; d <= last; d++) { const day = localDay(new Date(Y, m, d)); if (day <= today) c.days.push(day); } }
    for (const day of c.days) { if (catsOn(day).length || md[day]) c.rec++; for (const k in md[day] || {}) c.sum[k] = (c.sum[k] || 0) + md[day][k]; }
  }
  const tight = (!wide && cols.length >= 4) || cols.length >= 12;
  const td = (c, v) => (c.days.length ? `<td>${v}</td>` : `<td class="fut"></td>`);
  let rows = `<tr><td>기록일수</td>${cols.map((c) => td(c, `${c.rec}일`)).join("")}</tr>`;
  // v469: [하루 평균 | 총시간] — 카테고리마다 그 기간 하루 평균 또는 모두 더한 시간
  const val = (c, v) => ytFmt(ytMode === "t" ? v : v / (c.days.length || 1), tight);
  rows += cats.map((cat) => `<tr><td>${esc(cat.name)}</td>${cols.map((c) => td(c, val(c, c.sum[cat.key] || 0))).join("")}</tr>`).join("");
  rows += `<tr><td>${ytMode === "t" ? "모두" : "합계"}</td>${cols.map((c) => td(c, val(c, cats.reduce((a, cat) => a + (c.sum[cat.key] || 0), 0)))).join("")}</tr>`;
  $("ytHead").innerHTML = `<th>구분</th>${cols.map((c) => `<th>${c.t}</th>`).join("")}`;
  $("ytBody").innerHTML = cats.length ? rows : `<tr><td class="yrt-empty" colspan="${cols.length + 1}">시간을 적는 카테고리가 없어요</td></tr>`;
  box.querySelector("table").classList.toggle("y4", tight && !wide);
  box.querySelector("table").classList.toggle("y12", cols.length >= 12); // v414
}
$("yearTable").addEventListener("toggle", renderYearTable);
$("ytQ").addEventListener("click", (e) => { const b = e.target.closest("button[data-q]"); if (b) { ytPick = Number(b.dataset.q); renderYearTable(); } });
$("ytPrev").addEventListener("click", () => { ytYear--; ytPick = null; renderYearTable(); });
$("ytNext").addEventListener("click", () => { if (ytYear < new Date().getFullYear()) { ytYear++; ytPick = null; renderYearTable(); } });
YT_WIDE.addEventListener?.("change", () => { ytPick = null; renderYearTable(); });
// 고른 날짜의 기록을 달력 아래에 바로 보여 주기
let selDay = localDay();
function renderDayInline() {
  if (selDay > localDay()) selDay = localDay();
  const html = dayGroupsHtml(selDay);
  const am = actMins(selDay, selDay);
  $("diTitle").innerHTML = `${esc(prettyDay(selDay))}${am.all ? ` <span class="act-tot">${ico("clock")} 총 ${fmtMin(am.all)}</span>` : ""}`;
  $("diActBy").hidden = am.byCat.length < 2;
  $("diActBy").innerHTML = am.byCat.map(({ c, m }) => `<span><i style="background:${c.color}"></i>${esc(c.name)} ${fmtMin(m)}</span>`).join("");
  // 하트 · 댓글은 기록마다가 아니라 그날 하루 전체에 하나
  const kn = kids.find((k) => k.id === activeKid)?.nick || "";
  // 하트 · 댓글은 날짜 제목 오른쪽에 (들어오자마자 보이게)
  $("diRx").innerHTML = html ? rxSlot(`day:${activeKid || "-"}:${selDay}`, `${kn ? kn + " " : ""}${prettyDay(selDay).replace(/ \(.*\)$/, "")} 기록`, "rx-day rx-top") : "";
  $("diList").innerHTML = html || `<p class="di-empty">이 날은 아직 기록이 없어요</p>`;
  fillPhotoRows($("diList"));
  fillReacts($("diRx"));
}
$("diAdd").addEventListener("click", () => openDay(selDay));
// 한글책·영어책 제목 줄의 "그날 전체 읽은 시간": 숫자를 쓰면 바로 저장 (하루 1개, 비우면 지움)
// quiet: 쓰는 도중 저장 — 화면은 그대로 두고(입력칸 유지) 칸에서 나갈 때 한 번 다시 그림
function saveTotal(box, quiet) {
  if (PEEK) return;
  const cat = box.dataset.tot, day = box.dataset.day;
  const minutes = (parseInt(box.querySelector(".tot-h").value, 10) || 0) * 60 + (parseInt(box.querySelector(".tot-m").value, 10) || 0);
  const old = journal.find((j) => j.day === day && j.cat === cat && j.total);
  const base = +box.dataset.base || 0; // v449: 책 시간 합계를 미리 채워 둔 칸 — 그대로이거나 비우면 따로 저장하지 않음
  const changed = (old?.minutes || 0) !== minutes && !(!old && (minutes === base || !minutes));
  if (changed) {
    if (!minutes) journal = journal.filter((j) => j !== old);
    else if (old) old.minutes = minutes;
    else journal.push({ id: crypto.randomUUID?.() || String(Date.now()), day, cat, what: "", minutes, text: "", total: true });
    saveJournal();
  }
  if (quiet) { if (changed) box.dataset.dirty = "1"; return; }
  if (!changed && !box.dataset.dirty) return; // 바뀐 게 없으면 그대로
  delete box.dataset.dirty;
  toast(minutes ? `✓ ${CAT[cat].name} ${fmtMin(minutes)} 저장했어요` : `${CAT[cat].name} 전체 시간을 지웠어요`);
  render(); if (openDayKey && $("dayDialog").open) fillDay(openDayKey);
}
let totTimer = null;
document.addEventListener("input", (e) => {
  const box = e.target.closest?.("[data-tot]"); if (!box) return;
  clearTimeout(totTimer); totTimer = setTimeout(() => saveTotal(box, true), 500);
});
// 앱을 내리거나 다른 화면으로 가도 쓰던 숫자는 저장
document.addEventListener("visibilitychange", () => {
  const box = document.activeElement?.closest?.("[data-tot]");
  if (document.hidden && box) { clearTimeout(totTimer); saveTotal(box, true); }
});
// 시간 칸 → 분 칸으로 옮길 때는 다시 그리지 않고, 두 칸 밖으로 나가면 정리
document.addEventListener("focusout", (e) => {
  const box = e.target.closest?.("[data-tot]"); if (!box) return;
  if (e.relatedTarget && box.contains(e.relatedTarget)) return;
  clearTimeout(totTimer);
  setTimeout(() => saveTotal(box), 0);
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest?.("[data-tot] input")) { e.preventDefault(); e.target.blur(); } });
$("diRx").addEventListener("click", (e) => { const rxb = e.target.closest(".rx button"); if (rxb) rxClick(rxb); });
$("diList").addEventListener("click", (e) => {
  if (e.target.closest(".ph-thumb")) return;
  const rxb = e.target.closest(".rx button"); if (rxb) { rxClick(rxb); return; }
  if (e.target.closest("[data-tot]")) return;
  const t = e.target.closest("[data-view],[data-del],[data-edit]"); if (!t) return;
  if (t.dataset.view) { openView(t.dataset.view); return; }
  if (PEEK) return; // 구경 중에는 보기만
  if (t.dataset.del) {
    if (!confirm("이 기록을 지울까요?")) return;
    const gone = journal.find((j) => j.id === t.dataset.del);
    if (gone?.photos?.length) sync.deletePhotos(gone.photos);
    if (gone?.files?.length) sync.deleteFiles(gone.files.map((f) => f.path));
    journal = journal.filter((j) => j.id !== t.dataset.del); saveJournal(); render(); return;
  }
  const j = journal.find((x) => x.id === t.dataset.edit); if (!j || !CAT[j.cat]) return;
  openDayKey = selDay;
  openEntry(j.cat, j);
  returnDay = null; // 고친 뒤 날짜 창을 다시 열지 않고 달력으로
});
$("calPrev").addEventListener("click", () => { const [y, m] = calYM.split("-").map(Number); calYM = localDay(new Date(y, m - 2, 1)).slice(0, 7); renderCalendar(); });
$("calNext").addEventListener("click", () => { const [y, m] = calYM.split("-").map(Number); calYM = localDay(new Date(y, m, 1)).slice(0, 7); renderCalendar(); });
$("calGrid").addEventListener("click", (e) => { const b = e.target.closest("button[data-day]"); if (b && !b.disabled) { selDay = b.dataset.day; renderCalendar(); } });

// 그날 기록: 카테고리마다 한 블록
// v477: 다른 회원이 나중에 적은 AR(공용 book_ar)도 단계에 쓰기 — 한 번 물어 기기에 기억(있는 것만), 없던 건 다음에 다시 물어봄
const AR_SRV_KEY = "kbc:arsrv";
let arSrv = null, arQ = new Set(), arQT = 0, arQCb = [];
const arSrvAsked = new Set();
const LX_SRV_KEY = "kbc:lxsrv"; let lxSrv = null; // v478: 회원이 적은 렉사일(book_lex)
function lxSrvMap() {
  if (!lxSrv) { lxSrv = new Map(); try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(LX_SRV_KEY) || "{}"))) if (Number.isFinite(Number(v))) lxSrv.set(k, Number(v)); } catch { /* 처음 */ } }
  return lxSrv;
}
function arSrvMap() {
  if (!arSrv) { arSrv = new Map(); try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(AR_SRV_KEY) || "{}"))) if (arNum(v)) arSrv.set(k, arNum(v)); } catch { /* 처음 */ } }
  return arSrv;
}
// 모아 두었다가 한 번에 물어봄 · 새 AR을 찾으면 cb()로 다시 그림
function arPull(isbns, cb) {
  const m = arSrvMap();
  for (const i of isbns) if (/^97[89]\d{10}$/.test(i || "") && !m.has(i) && !lxSrvMap().has(i) && !arSrvAsked.has(i)) arQ.add(i);
  if (!arQ.size || !AUTH.user || AUTH.offline) return;
  if (cb) arQCb.push(cb);
  clearTimeout(arQT);
  arQT = setTimeout(async () => {
    const need = [...arQ], cbs = arQCb; arQ = new Set(); arQCb = [];
    need.forEach((i) => arSrvAsked.add(i));
    let got; try { got = await sync.bookArMany(need); } catch { return; }
    let hit = false;
    for (const [i, v] of got) if (arNum(v) && m.get(i) !== arNum(v)) { m.set(i, arNum(v)); hit = true; }
    if (hit) { try { localStorage.setItem(AR_SRV_KEY, JSON.stringify(Object.fromEntries([...m].slice(-3000)))); } catch { /* 기억만 못 함 */ } }
    const noAr = need.filter((i) => !m.has(i)); // v478: AR이 없으면 회원이 적은 렉사일
    if (noAr.length) {
      let lx = null; try { lx = await sync.bookLexMany(noAr); } catch { /* 없음 */ }
      const L = lxSrvMap(); let h2 = false;
      for (const [i, v] of lx || []) if (Number.isFinite(v) && L.get(i) !== v) { L.set(i, v); h2 = true; }
      if (h2) { hit = true; try { localStorage.setItem(LX_SRV_KEY, JSON.stringify(Object.fromEntries([...L].slice(-3000)))); } catch { /* 기억만 못 함 */ } }
    }
    if (!hit) return;
    for (const f of cbs) { try { f(); } catch { /* 화면이 바뀜 */ } }
  }, 250);
}
// v476: 포트폴리오 달력의 그날 기록에도 영어책 단계(AR2 · 잠수네 어림은 점선)
let dayLvAsked = false; const dayLvSeen = new Set(), dayLvQ = [];
// v487: 다른 집 포트폴리오(그날 기록)도 단계 답이 오면 다시 그려요 (전에는 내 달력만 다시 그려서 한글책 단계가 안 보였어요)
function lvMomRepaint() { try { const root = $("momBlog"); if (momNow?.tab === "pf" && root?.isConnected && !root.closest("[hidden]")) paintBlog(root, momNow); } catch { /* 없음 */ } }
function dayLv(r) {
  // v481: 한글책도 (잠수네 기록 → 우리 DB → 물꼬방)
  // v482: 그날 보이는 책만 바로 물어봐요 (전체를 한 번에 물으면 다른 물음과 겹쳐 빠지던 것)
  if (!dayLvSeen.has(r.id)) { dayLvSeen.add(r.id); dayLvQ.push(r); if (dayLvQ.length === 1) setTimeout(() => { const q = dayLvQ.splice(0); loadLvEst(q).then(() => { try { renderDayInline(); } catch { /* 달력 아님 */ } lvMomRepaint(); }).catch(() => {}); }, 0); }
  if (!dayLvAsked) { dayLvAsked = true;
    arPull(allRecords.filter((x) => !isFo(x) && !arNum(x.ar) && !isKoTitle(x.title)).map((x) => x.isbn), () => renderDayInline()); } // v477
  if (r.isbn && !arNum(r.ar)) arPull([r.isbn], () => { try { renderDayInline(); } catch { /* 달력 아님 */ } lvMomRepaint(); }); // v477 · v489: 다른 집 그날 기록도 AR이 오면 바로 다시 그려요
  let lv = "", e = false; try { [lv, e] = foLevel(r); } catch { /* 목록 아직 */ }
  return lv ? `<span class="fo-lv day-lv${e ? " fo-e" : ""}"${e ? ' title="자료를 찾아 어림한 단계"' : ""}>${esc(lv)}</span>` : "";
}
function dayGroupsHtml(day, sheet = false) { // sheet: "이 날 기록 더하기" 창 (기록이 없어도 시간 줄을 보여 줌)
  let html = "";
  for (const c of CATS) {
    let rows = "", n = 0;
    if (c.book || c.hybrid) {
      const byBook = new Map(); // 같은 책은 한 줄로
      for (const x of booksOn(day, c.key)) { const g = byBook.get(x.r.id); if (g) g.ss.push(x.s); else byBook.set(x.r.id, { r: x.r, ss: [x.s] }); }
      for (const { r, ss } of byBook.values()) {
        n++;
        // 한글책·영어책: 그날 따로 적은 읽은 시간은 책 줄에 같이 (집중듣기처럼 한 줄로)
        const tj = c.book ? journalOn(day, c.key).filter((j) => j.book === r.id && j.minutes) : [];
        const chips = tj.map((j) => `<button type="button" class="t-chip" data-edit="${j.id}" aria-label="읽은 시간 고치기">${fmtMin(j.minutes)}</button>`).join("");
        rows += `<div class="day-item link" data-view="${r.id}">
          ${r.cover ? `<img ${cvAttr(r.cover, r.isbn)} alt="">` : isImp(r) ? "" : `<span class="noc"></span>`}
          <div class="grow"><b>${dayLv(r)}${esc(r.title)}${kbMark(r.isbn, r.title)}</b><small>${sessionsText(ss)}${chips}</small>${rmDayHtml(ss)}</div></div>`; // v290: 잠수네에서 옮긴 기록은 표지 네모 없이 글자만
      }
    }
    {
      for (const j of journalOn(day, c.key)) {
        if (mergedTime(day, c, j)) continue; // 위 책 줄에 이미 보임
        if (c.tot && j.total) continue; // 그날 전체 시간은 제목 줄에
        n++;
        // 박스 제목에 종류 이름·아이콘이 있으니, 기록에는 내용만
        const mins = j.minutes ? fmtMin(j.minutes) : "";
        const note = c.kind === "note" && !j.what;
        const main = j.total ? `${c.key === "listen" || c.kind === "focus" ? "전체 들은 시간" : c.kind === "book" ? "전체 읽은 시간" : "전체 한 시간"} ${mins}` : j.what || mins || c.name;
        const sub = j.total ? j.text || "" : j.what ? [mins, j.text || ""].filter(Boolean).join(" · ") : mins ? j.text || "" : "";
        rows += `<div class="day-item link" data-edit="${j.id}">${j.cover ? `<img src="${esc(j.cover)}" alt="">` : ""}
          <div class="grow">${note ? richHtml(j.text, j.photos || [], "ph-row", "dn-text") + docsHtml(j.files) : `<b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}${j.photos?.length ? `<div class="ph-row" data-paths="${esc(j.photos.join("|"))}"></div>` : ""}`}</div>
          <button type="button" class="x" data-del="${j.id}" aria-label="지우기">✕</button></div>`;
      }
    }
    if (c.tot) { // 한글책·영어책·집중듣기·흘려듣기·수학(v567): 제목 줄에서 그날 전체 시간을 바로 적기 (기록이 없는 날도 칸은 보여요)
      const m = journalOn(day, c.key).find((j) => j.total)?.minutes || 0;
      // v389: 책마다 적은 시간이 있고 하루 전체 시간은 안 적은 날 → 빈칸 대신 책 시간 합계만 글자로 (또 적으라는 것처럼 보이지 않게)
      const bm = m ? 0 : journalOn(day, c.key).reduce((a, j) => a + (!j.total && (j.book || !c.book) && j.minutes > 0 ? j.minutes : 0), 0) + (c.hybrid ? booksOn(day, c.key).reduce((a, x) => a + (x.s.minutes || 0), 0) : 0); // v567: 집중듣기는 책마다 적은 시간 + 직접 적은 시간, 흘려듣기·수학은 하나씩 적은 시간 합
      // v449: 책 시간 합계가 있는 날도 칸에 미리 채워 두고 바로 고칠 수 있게 (그대로 두면 저장 안 함 · 책 시간 고치면 따라 바뀜)
      const tm = m || bm;
      const tot = PEEK ? (tm ? `<span class="dg-tot ro">${ico("clock")} ${fmtMin(tm)}</span>` : "")
        : `<span class="dg-tot" data-tot="${c.key}" data-day="${day}" data-base="${m ? 0 : bm}">${ico("clock")}<input type="number" class="tot-h" inputmode="numeric" min="0" max="23" placeholder="0" value="${tm >= 60 ? Math.floor(tm / 60) : ""}" aria-label="${esc(c.name)} 시간(시간)"><i>시간</i><input type="number" class="tot-m" inputmode="numeric" min="0" max="59" placeholder="0" value="${tm % 60 || ""}" aria-label="${esc(c.name)} 시간(분)"><i>분</i></span>`;
      if (n || m || (sheet && tot)) html += `<section class="day-group"><h4 class="dg-head" style="color:${c.color}">${c.svg}<b>${esc(c.name)}</b>${tot}${n ? `<small>${n}</small>` : ""}</h4>${rows}</section>`;
      continue;
    }
    if (n) html += `<section class="day-group"><h4 class="dg-head" style="color:${c.color}">${c.svg}<b>${esc(c.name)}</b><small>${n}</small></h4>${rows}</section>`;
  }
  return html;
}
// 날짜 시트
let openDayKey = null;  // 지금 열려 있는 날짜
let returnDay = null;   // 다른 창을 다 쓰고 나면 돌아올 날짜 (기록 날짜 기본값으로도 사용)
let dayPanel = null;    // 한글책/영어책 버튼을 눌렀을 때 펼치는 패널
function openDay(day) {
  openDayKey = day; returnDay = day;
  fillDay(day);
  if (!$("dayDialog").open) $("dayDialog").showModal();
}
function fillDay(day) {
  const [, m, d] = day.split("-").map(Number);
  $("dayTitle").innerHTML = `${m}월 ${d}일에<br>무엇을 기록할까요?`;
  $("dayCats").innerHTML = CATS.map((c) => {
    const n = countOn(day, c);
    return `<button type="button" data-cat="${c.key}" class="${dayPanel === c.key ? "on" : ""}"><span class="ic">${c.svg}</span>${c.name}${n ? `<span class="cnt">${n}</span>` : ""}</button>`;
  }).join("");

  let html = "";
  if (dayPanel) {
    const c = CAT[dayPanel];
    // 읽고 있는 책: 최근에 읽은 책부터, 5권 넘으면 나머지는 「더 보기」로 접어 둠 (그만 읽은 책은 빼기)
    const ongoing = records.filter((r) => shelfOf(r) === dayPanel && !r.done && !r.stopped)
      .sort((a, b) => (lastDay(b) || "").localeCompare(lastDay(a) || ""));
    const ONG_SHOW = 5;
    html += `<div class="day-actions">
        <button type="button" class="btn lime" data-act="scan">${ico("barcode")} 책 스캔</button>
        <button type="button" class="btn ghost ic-btn" data-act="title" style="background:var(--soft)">${ico("search")} 책 검색</button>
        ${c.hybrid ? `<button type="button" class="btn ghost" data-act="entry" style="background:var(--soft)">${ico("pencil")} 직접 적기</button>` : ""}
      </div>`;
    html += ongoing.length ? `<small>읽고 있는 ${c.name} (누르면 이 날 읽은 쪽수를 기록해요)</small>` +
      ongoing.map((r, i) => `${i === ONG_SHOW ? `<button type="button" class="ong-more" data-moreopen>더 보기 (${ongoing.length - ONG_SHOW}권)</button><div class="ong-rest" hidden>` : ""}<div class="day-item link" data-more="${r.id}">
        ${r.cover ? `<img ${cvAttr(r.cover, r.isbn)} alt="">` : `<span>${c.svg}</span>`}
        <div class="grow"><b>${esc(r.title)}${kbMark(r.isbn, r.title)}</b><small>${progressText(r) || "아직 쪽수 기록 없음"}</small></div><span class="ong-acts">${ico("plus")}<button type="button" class="x" data-stop="${r.id}" aria-label="${esc(r.title)} 그만 읽기">✕</button></span></div>`).join("") + (ongoing.length > ONG_SHOW ? "</div>" : "")
      : `<small>읽고 있는 ${c.name} 책이 없어요. 책 스캔으로 새 책을 기록해 보세요.</small>`;
  } else {
    html = dayGroupsHtml(day, true);
    if (!html) html = `<small style="text-align:center">아직 이 날의 기록이 없어요. 위 카테고리를 눌러 기록해 보세요.</small>`;
  }
  $("dayList").innerHTML = html;
  fillPhotoRows($("dayList"));
}
// 일기 사진 보여 주기 (누르면 크게)
async function fillPhotoRows(root) {
  for (const row of root.querySelectorAll(".ph-row[data-paths]")) {
    const ps = row.dataset.paths.split("|"), big = row.classList.contains("inl"); // 글 속에 크게 보이는 줄은 원본, 작은 칸은 미리보기
    const [urls, small] = await Promise.all([sync.photoUrls(ps), big ? null : sync.thumbUrls(ps)]);
    const ws = (row.dataset.w || "").split("|").map(Number); // v495: 사진 크기 (%)
    row.innerHTML = urls.map((u, i) => (u ? `<button type="button" class="ph-thumb"${ws[i] >= 20 && ws[i] < 100 ? ` style="width:${Math.round(ws[i])}%"` : ""} data-full="${esc(u)}"><img src="${esc(small?.[i] || u)}" alt="일기 사진" loading="lazy"></button>` : `<span class="ph-thumb off"></span>`)).join("");
  }
}
document.addEventListener("click", (e) => {
  const t = e.target.closest(".ph-thumb[data-full]"); if (!t) return;
  const all = [...t.parentElement.querySelectorAll("[data-full]")].map((x) => x.dataset.full);
  openPhoto(all, all.indexOf(t.dataset.full));
});
let photoList = [], photoAt = 0;
function openPhoto(list, i) {
  photoList = list; photoAt = i;
  showPhoto();
  if (!$("photoView").open) $("photoView").showModal();
}
function showPhoto() {
  pz.reset();
  $("pvImg").src = photoList[photoAt];
  $("pvCount").textContent = photoList.length > 1 ? `${photoAt + 1} / ${photoList.length}` : "";
  $("pvPrev").hidden = $("pvNext").hidden = photoList.length < 2;
}
$("pvPrev").addEventListener("click", () => { photoAt = (photoAt + photoList.length - 1) % photoList.length; showPhoto(); });
$("pvNext").addEventListener("click", () => { photoAt = (photoAt + 1) % photoList.length; showPhoto(); });
// 한 번 누르면 닫기 (두 번 눌러 확대할 수 있게 잠깐 기다렸다가)
$("pvImg").addEventListener("click", () => { if (pz.used()) return; setTimeout(() => { if (!pz.used() && $("photoView").open) $("photoView").close(); }, 320); });
// 사진 크게 보기에서만 두 손가락으로 벌려 확대 · 한 손가락으로 옮기기 · 두 번 눌러 2배
const pz = (() => {
  const img = $("pvImg");
  let s = 1, x = 0, y = 0, d0 = 0, s0 = 1, px = 0, py = 0, moved = false, lastTap = 0;
  const apply = () => { img.style.transform = s === 1 ? "" : `translate(${x}px, ${y}px) scale(${s})`; };
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  img.addEventListener("touchstart", (e) => {
    moved = false;
    if (e.touches.length === 2) { d0 = dist(e.touches); s0 = s; }
    else if (e.touches.length === 1) {
      px = e.touches[0].clientX; py = e.touches[0].clientY;
      const now = Date.now();
      if (now - lastTap < 300) { s = s > 1 ? 1 : 2; x = y = 0; apply(); moved = true; lastTap = 0; e.preventDefault(); return; }
      lastTap = now;
    }
  }, { passive: false });
  img.addEventListener("touchmove", (e) => {
    e.preventDefault(); moved = true;
    if (e.touches.length === 2 && d0) { s = Math.min(4, Math.max(1, s0 * dist(e.touches) / d0)); if (s === 1) x = y = 0; apply(); }
    else if (e.touches.length === 1 && s > 1) { x += e.touches[0].clientX - px; y += e.touches[0].clientY - py; px = e.touches[0].clientX; py = e.touches[0].clientY; apply(); }
  }, { passive: false });
  img.addEventListener("touchend", (e) => { if (e.touches.length < 2) d0 = 0; if (e.touches.length === 1) { px = e.touches[0].clientX; py = e.touches[0].clientY; } });
  return { reset() { s = 1; x = y = 0; moved = false; apply(); }, used: () => moved || s > 1 };
})();
// 앱 화면은 두 손가락 확대 · 두 번 눌러 확대를 막음 (아이폰은 viewport 설정을 무시해서 따로 막음)
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.target !== $("pvImg")) e.preventDefault(); }, { passive: false });
$("dayCats").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-cat]"); if (!b) return;
  const c = CAT[b.dataset.cat];
  if (c.book || c.hybrid) { dayPanel = dayPanel === c.key ? null : c.key; fillDay(openDayKey); return; }
  openEntry(c.key);
});
$("dayList").addEventListener("click", (e) => {
  if (e.target.closest(".ph-thumb")) return; // 사진은 크게 보기
  if (e.target.closest("[data-tot]")) return;
  const t = e.target.closest("[data-stop],[data-moreopen],[data-act],[data-more],[data-view],[data-del],[data-edit]"); if (!t) return;
  const day = openDayKey;
  if (t.dataset.moreopen != null) { t.nextElementSibling.hidden = false; t.remove(); return; }
  if (t.dataset.stop) {
    if (PEEK) return;
    const r = records.find((x) => x.id === t.dataset.stop); if (!r) return;
    if (!confirm(`「${r.title}」을 읽고 있는 책에서 뺄까요?\n지금까지 읽은 기록은 책장에 그대로 남아요.`)) return;
    r.stopped = true; saveRecords(); render(); fillDay(day); toast("읽고 있는 책에서 뺐어요"); return;
  }
  if (t.dataset.edit) {
    if (PEEK) return; // 구경 중에는 보기만
    const j = journal.find((x) => x.id === t.dataset.edit); if (!j || !CAT[j.cat]) return;
    openEntry(j.cat, j);
    return;
  }
  if (t.dataset.del) {
    if (!confirm("이 기록을 지울까요?")) return;
    const gone = journal.find((j) => j.id === t.dataset.del);
    if (gone?.photos?.length) sync.deletePhotos(gone.photos);
    if (gone?.files?.length) sync.deleteFiles(gone.files.map((f) => f.path));
    journal = journal.filter((j) => j.id !== t.dataset.del); saveJournal(); render(); return;
  }
  // 다른 창을 열기 전에 날짜 시트를 잠시 닫고, 끝나면 다시 돌아옴
  $("dayDialog").close("away"); returnDay = day;
  preferShelf = dayPanel;
  if (t.dataset.act === "scan") openScanner();
  else if (t.dataset.act === "isbn") openManual();
  else if (t.dataset.act === "title") openTitle();
  else if (t.dataset.act === "entry") { openDayKey = day; openEntry(dayPanel); }
  else if (t.dataset.act === "total") { openDayKey = day; openEntry(dayPanel, journal.find((j) => j.day === day && j.cat === dayPanel && j.total) || null, true); }
  else if (t.dataset.more) openRecord({ existing: records.find((r) => r.id === t.dataset.more) });
  else if (t.dataset.view) openView(t.dataset.view);
});
$("dayDialog").addEventListener("close", () => {
  if ($("dayDialog").returnValue !== "away") { returnDay = null; dayPanel = null; }
  openDayKey = null;
});
// 다른 창이 모두 닫히면 날짜 시트로 돌아오기
function maybeReturn() {
  setTimeout(() => {
    if (returnDay && !document.querySelector("dialog[open]") && $("scanner").hidden && $("burst").hidden) openDay(returnDay);
  }, 80);
}
["scanSheet", "recordPage", "finishSheet", "activityPage", "stampPage", "viewDialog", "manualDialog", "entryDialog"]
  .forEach((id) => $(id).addEventListener("close", maybeReturn));

// 카테고리 기록 입력
let entryCat = null;
// entry 가 있으면 그 기록 고치기
let editEntry = null;
let entryTotal = false; // 한글책·영어책: 그날 전체 읽은 시간 (책 이름 없이 시간만)
// ---------- 첨부 파일 상자 (블로그 글 · 포폴 메모): 문서만, 한 개 10MB · 3개까지 ----------
function makeFileBox(add, input, list, note) {
  let arr = [];
  const paint = () => {
    list.innerHTML = arr.map((f, i) => `<li>${ico("paperclip")}<b>${esc(f.name)}</b><small>${fmtSize(f.size)}</small><button type="button" class="file-x" data-i="${i}" aria-label="빼기">✕</button></li>`).join("");
    add.disabled = arr.length >= 3;
    if (note) note.hidden = !arr.length;
  };
  add.addEventListener("pointerdown", (e) => e.preventDefault()); // 글 쓰던 자리를 놓치지 않게
  add.addEventListener("click", () => {
    if (!sync.myId() || AUTH.offline) { toast("파일은 로그인하고 인터넷에 연결돼 있을 때 붙일 수 있어요", 3000); return; }
    input.click();
  });
  input.addEventListener("change", () => {
    for (const f of [...input.files]) {
      if (arr.length >= 3) { toast("파일은 3개까지 붙일 수 있어요"); break; }
      if (!sync.FILE_TYPES[sync.fileExt(f.name)]) { toast("PDF·엑셀·한글·워드·파워포인트 파일만 붙일 수 있어요", 3000); continue; }
      if (f.size > 10 * 1024 * 1024) { toast("파일 하나는 10MB까지 붙일 수 있어요", 3000); continue; }
      arr.push({ file: f, name: f.name.slice(0, 120), size: f.size });
    }
    input.value = ""; paint();
  });
  list.addEventListener("click", (e) => { const b = e.target.closest(".file-x"); if (!b) return; arr.splice(Number(b.dataset.i), 1); paint(); });
  return {
    set(fs) { arr = (fs || []).map((f) => ({ ...f })); paint(); },
    has: () => arr.length > 0,
    fresh: () => arr.some((f) => f.file),
    // 새 파일만 올림 → { docs: 저장할 목록, gone: 저장한 뒤 지울 예전 파일 }
    async save(folder, old = [], upload = true) {
      const docs = []; let fail = 0;
      for (const f of arr) {
        if (f.path) { docs.push({ path: f.path, name: f.name, size: f.size }); continue; }
        if (!upload) { fail++; continue; }
        try { docs.push({ path: await sync.uploadFile(f.file, folder), name: f.name, size: f.size }); } catch { fail++; }
      }
      if (fail) toast(`파일 ${fail}개는 올리지 못했어요`, 3000);
      return { docs, gone: (old || []).map((f) => f.path).filter((p) => p && !docs.some((d) => d.path === p)) };
    },
  };
}
// 붙인 파일 목록 (누르면 내려받기)
function docsHtml(fs) {
  const sz = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round((n || 0) / 1024))}KB`);
  return fs?.length ? `<ul class="file-list dl">${fs.map((f) => `<li><button type="button" class="file-dl" data-fp="${esc(f.path)}" data-fn="${esc(f.name)}">${ico("download")}<b>${esc(f.name)}</b><small>${sz(f.size)}</small></button></li>`).join("")}</ul>` : "";
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest?.(".file-dl[data-fp]"); if (!b) return;
  e.preventDefault(); e.stopPropagation(); // 기록 줄을 눌렀을 때처럼 고치기 창이 뜨지 않게
  if (!sync.myId()) { toast("로그인한 회원만 내려받을 수 있어요"); return; }
  if (b.disabled) return;
  b.disabled = true;
  try { const a = document.createElement("a"); a.href = await sync.fileUrl(b.dataset.fp, b.dataset.fn); a.download = b.dataset.fn; a.rel = "noopener"; document.body.append(a); a.click(); a.remove(); if (b.closest("#bvPhotos")) sync.fileDlAdd("blog", b.dataset.fp, `${$("bvTitle").textContent} · ${b.dataset.fn}`); }
  catch { toast("내려받지 못했어요. 인터넷 연결을 확인해 주세요", 3000); }
  b.disabled = false;
}, true);
function openEntry(cat, entry = null, total = false) {
  const c = CAT[cat]; entryCat = cat; editEntry = entry; entryTotal = !!((c.book && total) || entry?.total); // 예전 흘려듣기 전체 시간 줄도 고칠 수 있게
  $("eTitle").textContent = `${c.name}${entryTotal ? (c.book ? " 전체 읽은 시간" : " 전체 들은 시간") : c.book ? " 읽은 시간" : ""}${entry ? " 고치기" : ""} · ${prettyDay(entry?.day || openDayKey)}`;
  // 수학: 문제집을 검색해서 고르면 표지가 함께 남아요
  eCover = entry?.cover || "";
  // 흘려듣기: 영화·TV를 검색해서 고르면 포스터가 함께 남아요
  const eMode = cat === "math" || /수학/.test(c.name) ? "workbook" : cat === "listen" ? "media" : null;
  $("eBook").hidden = !eMode; $("eBook").dataset.mode = eMode || "";
  $("eFindTxt").textContent = eMode === "media" ? "영상 검색" : "문제집 검색";
  paintECover();
  paintERecent(cat, !!eMode && !entry && !entryTotal, eMode === "media" ? "최근 본 영상" : "최근 푼 문제집");
  $("eWhatWrap").hidden = !c.what; $("eWhatLabel").textContent = c.what || ""; $("eWhat").placeholder = c.whatPh || ""; $("eWhat").value = "";
  $("eAmountWrap").hidden = !c.amount; $("eAmountLabel").textContent = (c.amount || "").replace("몇 분", "얼마나"); $("eUnit").textContent = c.unit || ""; $("eAmount").value = ""; $("eHour").value = "";
  if (entryTotal) { $("eWhatWrap").hidden = true; $("eAmountWrap").hidden = false; $("eAmountLabel").textContent = `오늘 ${c.name}을 모두 얼마나 ${c.book ? "읽었나요" : "들었나요"}?`; }
  $("eTextWrap").hidden = false; $("eTextLabel").textContent = c.text || "오늘의 메모 (선택)"; $("eText").placeholder = c.textPh || ""; $("eText").value = "";
  $("eText").rows = c.kind === "note" ? 9 : c.text ? 5 : 2;
  eRich.photos().forEach((p) => p.file && URL.revokeObjectURL(p.url));
  const isNote = c.kind === "note";
  $("eTextWrap").hidden = isNote; $("eRichWrap").hidden = !isNote;
  const items = (entry?.photos || []).map((path) => ({ path, url: "" }));
  eRich.set(isNote ? entry?.text || "" : "", items);
  eBox.set(isNote ? entry?.files || [] : []);
  if (entry) {
    $("eWhat").value = entry.what || ""; $("eText").value = isNote ? "" : entry.text || "";
    if (entry.minutes) { $("eHour").value = Math.floor(entry.minutes / 60) || ""; $("eAmount").value = entry.minutes % 60 || ""; }
    const paths = entry.photos || [];
    if (paths.length) sync.photoUrls(paths).then((urls) => {
      const map = new Map(paths.map((pa, i) => [pa, urls[i]]));
      items.forEach((p) => { if (p.path) p.url = map.get(p.path) || ""; });
      eRich.refresh();
    });
  }
  ejLoad(isNote ? [] : entry?.photos || []); // v331: 메모 사진
  paintPhotos();
  $("dayDialog").close("away"); returnDay = openDayKey || returnDay;
  $("entryDialog").showModal();
  requestAnimationFrame(() => eRich.fit());
}
// 일기 사진: 최대 10장, 올리기 전에 작게 줄임(긴 쪽 1280px)
const MAX_PHOTOS = 10; // 한 글에 사진 최대 장수
const BLOG_MAX_PHOTOS = 30; // 블로그 글은 30장까지
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 한 장 최대 5MB (올리기 전에 긴 쪽 1280px로 줄여서 보통 0.5MB 아래)
// 메모: 사진이 글 사이에 들어감 (도구줄의 카메라 버튼)
const eRich = makeRich($("eRich"), { placeholder: "오늘 있었던 일을 적어 보세요", max: MAX_PHOTOS, onChange: (gone) => { if (gone?.file) URL.revokeObjectURL(gone.url); paintPhotos(); } });
function paintPhotos() {
  const n = eRich.photos().length;
  $("ePhotoCount").textContent = `${n}/${MAX_PHOTOS}`;
  $("ePhotoAdd").disabled = n >= MAX_PHOTOS;
}
const eBox = makeFileBox($("eFileAdd"), $("eFile"), $("eFiles"), $("eFileNote"));
const pickImages = (input) => [...input.files].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
$("ePhotoAdd").addEventListener("mousedown", (e) => e.preventDefault()); // 글 쓰던 자리를 놓치지 않게
$("ePhotoAdd").addEventListener("click", () => $("ePhotoFile").click());
$("ePhotoFile").addEventListener("change", () => {
  const files = pickImages($("ePhotoFile"));
  const room = MAX_PHOTOS - eRich.photos().length;
  if (files.length > room) toast(`사진은 ${MAX_PHOTOS}장까지 넣을 수 있어요`);
  eRich.insert(files.slice(0, room).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
  $("ePhotoFile").value = "";
  paintPhotos();
});
// 쓴 순서대로 사진을 올리고, 못 올린 사진 자리는 글에서 뺌 → { body, paths }
async function uploadRich({ body, items }, folder, skip = false) {
  // 사진은 3장씩 함께 올림 (글 속 순서는 그대로)
  const all = items.filter((x) => x.file).length; let n = 0;
  const got = await pool(items, 3, async (it) => {
    if (it.path) return it.path;
    if (skip || !it.file) return null;
    try { return await upPhoto(it.file, folder); } catch { return null; } finally { toast(`사진 올리는 중 ${++n}/${all}`, 60000); }
  });
  const ok = got.map(Boolean), paths = got.filter(Boolean);
  const widths = items.filter((x, i) => ok[i]).map((x) => (x.w >= 20 && x.w < 100 ? Math.round(x.w) : 0)); // v495: 사진 크기
  let k = 0;
  const out = body.split("\n").filter((l) => (l.trim() === MARK ? ok[k++] : true)).join("\n").trim();
  return { body: out, paths, widths, failed: ok.filter((x) => !x).length };
}
// 사진 줄이기: 원본은 긴 쪽 900px(v354, 전엔 1080), 미리보기는 400px (WebP가 되면 WebP, 안 되면 JPG) — 같은 사진은 한 번만 줄임
const WEBP = (() => { try { const c = document.createElement("canvas"); c.width = c.height = 1; return c.toDataURL("image/webp").startsWith("data:image/webp"); } catch { return false; } })();
const encode = (cv, q) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), WEBP ? "image/webp" : "image/jpeg", WEBP ? q : q + 0.04));
function scaled(bmp, max) {
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(bmp.width * s)); cv.height = Math.max(1, Math.round(bmp.height * s));
  const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(bmp, 0, 0, cv.width, cv.height);
  return cv;
}
const prepMemo = new WeakMap();
// keep: 이미 알맞게 만든 그림(잠수네 PDF 그림·책 모음)은 원본을 그대로 두고 미리보기만 만듦
// v440: createImageBitmap이 못 여는 사진은 <img>로 한 번 더 열어 봄 (일부 휴대폰·카카오톡 안 브라우저)
function imgDecode(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(u); if (!im.naturalWidth) return rej(new Error("decode")); im.close = () => {}; res(im); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("decode")); };
    im.src = u;
  });
}
const PHOTO_FAIL = (n) => `사진 ${n}장은 올리지 못했어요. 아이폰 사진이면 화면을 캡처해서 그 캡처를 올려 주세요`;
function prepPhoto(file, keep = false) {
  if (prepMemo.has(file)) return prepMemo.get(file);
  const job = (async () => {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file)).catch(() => imgDecode(file));
    try {
      const full = keep ? file : await encode(scaled(bmp, 900), 0.76);
      const thumb = await encode(scaled(bmp, 400), 0.72).catch(() => null);
      return { full, thumb };
    } finally { bmp.close?.(); }
  })();
  prepMemo.set(file, job); job.catch(() => prepMemo.delete(file));
  return job;
}
async function upPhoto(file, folder, keep = false) {
  let full, thumb = null;
  try { ({ full, thumb } = await prepPhoto(file, keep)); }
  catch (e) { // v440: 줄이지 못해도 JPG·WebP이고 5MB 아래면 원본 그대로
    if (/^image\/(jpeg|jpg|webp)$/i.test(file.type) && file.size <= MAX_PHOTO_BYTES) full = file; else throw e;
  }
  if (full.size > MAX_PHOTO_BYTES) throw new Error("big"); // 줄인 뒤에도 5MB 넘으면 뺌
  try { return await sync.uploadPhoto(full, folder, thumb); }
  catch (e) { if (/login|ban/i.test(String(e?.message))) throw e; await new Promise((r) => setTimeout(r, 900)); return sync.uploadPhoto(full, folder, thumb); } // v440: 잠깐 끊긴 거면 한 번 더
}
// 여러 개를 n개씩 함께 (결과는 넣은 순서대로)
async function pool(list, n, fn) {
  const out = new Array(list.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } }));
  return out;
}
// 사진을 고르자마자 뒤에서 미리 줄여 둠 → 「올리기」를 누르면 바로 올라감 (2장씩)
const prewarmQ = []; let prewarmOn = 0;
function prewarm(files) {
  prewarmQ.push(...files);
  const run = async () => { prewarmOn++; while (prewarmQ.length) { const f = prewarmQ.shift(); try { await prepPhoto(f); } catch { /* 올릴 때 다시 */ } } prewarmOn--; };
  while (prewarmOn < 2 && prewarmQ.length) run();
}
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement && t.type === "file" && t.files?.length) prewarm([...t.files].filter((f) => f.type.startsWith("image/") && f.size < 40e6).slice(0, 30));
}, true);
let eCover = "";
// 흘려듣기·수학: 이 아이가 최근에 본 영상 / 푼 문제집을 버튼으로 보여 주고, 누르면 이름·표지를 채움
let eRecentList = [];
function paintERecent(cat, show, label) {
  const seen = new Set();
  eRecentList = show ? journal.filter((j) => j.cat === cat && j.what).sort((a, b) => b.day.localeCompare(a.day))
    .filter((j) => (seen.has(j.what) ? false : seen.add(j.what))).slice(0, 6).map((j) => ({ what: j.what, cover: j.cover || "" })) : [];
  $("eRecent").hidden = !eRecentList.length;
  $("eRecent").innerHTML = eRecentList.length ? `<small>${label}</small><div class="er-list">` + eRecentList.map((x, i) => `<button type="button" data-r="${i}">${x.cover ? `<img src="${esc(x.cover)}" alt="" loading="lazy">` : ""}<span>${esc(x.what)}</span></button>`).join("") + `</div>` : "";
}
$("eRecent").addEventListener("click", (e) => {
  const b = e.target.closest("[data-r]"); if (!b) return;
  const x = eRecentList[Number(b.dataset.r)]; if (!x) return;
  $("eWhat").value = x.what; eCover = x.cover; paintECover();
  [...$("eRecent").querySelectorAll("[data-r]")].forEach((y) => y.classList.toggle("on", y === b));
});
function paintECover() { $("eBookImg").hidden = !eCover; if (eCover) $("eBookImg").src = eCover; }
$("eFind").addEventListener("click", () => openTitle($("eBook").dataset.mode || "workbook", (b) => { $("eWhat").value = b.title; eCover = b.cover || ""; paintECover(); }));
$("eWhat").addEventListener("input", () => { if (eCover) { eCover = ""; paintECover(); } }); // 이름을 고치면 표지는 뺌
$("entryDialog").addEventListener("close", () => { // 책 기록 보기에서 왔으면 그 책으로 돌아가기
  const id = entryBook; if (!id) return;
  setTimeout(() => { entryBook = null; if (!document.querySelector("dialog[open]")) openView(id); }, 120);
});
$("entryDialog").addEventListener("close", async () => {
  if ($("entryDialog").returnValue !== "save" || !entryCat) return;
  const cat = entryCat; entryCat = null;
  const old = editEntry; editEntry = null;
  const isNote = CAT[cat].kind === "note";
  const rich = isNote ? eRich.get() : { body: "", items: ejItems() }; // v331: 메모 사진
  const what = $("eWhat").value.trim(), text = isNote ? rich.body : $("eText").value.trim(), minutes = !CAT[cat].amount && !entryTotal ? (old?.minutes || null) // 시간 칸이 없는 창(흘려듣기): 예전에 적은 시간은 그대로 둠
    : ((parseInt($("eHour").value, 10) || 0) * 60 + (parseInt($("eAmount").value, 10) || 0)) || null;
  const all = rich.items;
  const kept = all.filter((p) => p.path).map((p) => p.path);
  const picked = all.filter((p) => p.file);
  const total = entryTotal; entryTotal = false;
  if (total && !minutes) { toast("읽은 시간을 적어 주세요"); return; }
  if (!what && !text && !minutes && !all.length && !(isNote && eBox.has())) { toast("내용을 적어 주세요"); return; }
  const entry = old || { id: crypto.randomUUID?.() || String(Date.now()), day: returnDay || localDay(), cat, ...(entryBook ? { book: entryBook } : {}) };
  if (old) {
    const removed = (old.photos || []).filter((p) => !kept.includes(p));
    if (removed.length) sync.deletePhotos(removed);
  }
  Object.assign(entry, { what: total ? "" : what, minutes, text });
  if (total) entry.total = true;
  if (eCover && what) entry.cover = eCover; else delete entry.cover;
  if (kept.length) entry.photos = kept; else delete entry.photos;
  if (picked.length) {
    if (!sync.canUpload()) {
      toast("사진은 인터넷에 연결돼 있을 때 올릴 수 있어요. 글만 저장했어요", 3500);
      entry.text = (await uploadRich({ body: text, items: all }, "", true)).body;
    } else {
      const up = await uploadRich({ body: text, items: all }, cat === "secret" ? "private" : "");
      entry.text = up.body;
      if (up.paths.length) entry.photos = up.paths; else delete entry.photos;
      if (up.failed) toast(PHOTO_FAIL(up.failed), 5000);
    }
    picked.forEach((p) => URL.revokeObjectURL(p.url));
  }
  if (isNote && (eBox.has() || old?.files?.length)) { // 메모에 붙인 문서 파일
    const fx = await eBox.save(cat === "secret" ? "private" : "jr", old?.files, sync.canUpload());
    if (fx.docs.length) entry.files = fx.docs; else delete entry.files;
    if (fx.gone.length) sync.deleteFiles(fx.gone);
  }
  if (!old) journal.push(entry);
  saveJournal(); render();
  if (!picked.length || (entry.photos?.length || 0) === kept.length + picked.length) toast(`${CAT[cat].name} ${old ? "고쳤어요" : "기록했어요"}${entry.photos ? ` · 사진 ${entry.photos.length}장` : ""}`);
});

// ---------- 소식: 통계 ----------
let catFilter = "all";
$("catFilter").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-f]"); if (!b) return;
  catFilter = b.dataset.f;
  [...$("catFilter").children].forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  renderStats();
});
// ---------- 이번 달 독서왕: 학년대(미취학·초저·초중·초고·중고등)별 이번 달 스탬프 3등까지 ----------
const KING_BANDS = ["미취학", "초저", "초중", "초고", "중고등"];
const eunNeun = (w) => { const c = (w || "").charCodeAt((w || "").length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? "은" : "는"; };
const bandOfGi = (i) => (i < 0 || i >= 17 ? -1 : i <= 4 ? 0 : i <= 6 ? 1 : i <= 8 ? 2 : i <= 10 ? 3 : 4);
let kingsData = null, kingsAt = 0, kingsBand = -1, kingsBusy = false, kingsKid = "";
async function paintKings() {
  const box = $("kings"); if (!box) return;
  if (!sync.myId()) { box.hidden = true; return; }
  if (!kingsBusy && (!kingsData || Date.now() - kingsAt > 120000)) {
    kingsBusy = true;
    const d = new Date(), t0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), t1 = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    try { kingsData = await sync.readingKings(schoolYear(), t0, t1); kingsAt = Date.now(); } catch { kingsData = kingsData || null; }
    kingsBusy = false;
  }
  if (!kingsData) { box.hidden = true; return; }
  box.hidden = false;
  $("kingsMon").textContent = `${new Date().getMonth() + 1}월`;
  const kidNow = kids.find((k) => k.id === activeKid);
  if (kingsKid !== activeKid) { kingsKid = activeKid; kingsBand = -1; }
  if (kingsBand < 0) kingsBand = Math.max(0, bandOfGi(kidNow ? gradeIdx(kidNow) : -1));
  const kidsSorted = [...kids].sort((a, b) => (a.id === activeKid ? -1 : b.id === activeKid ? 1 : 0));
  const mineRow = (k) => kingsData.find((r) => r.mine && r.kid === k.id);
  // 접힌 줄: 우리 아이들 순위
  const sum = kidsSorted.filter((k) => bandOfGi(gradeIdx(k)) >= 0).map((k) => {
    const r = mineRow(k), b = KING_BANDS[bandOfGi(gradeIdx(k))];
    return !r ? `<b>${esc(k.nick)}</b> 이번 달 0권` : r.rnk ? `<b>${esc(k.nick)}</b> ${b} <b>${r.rnk}위</b>` : `<b>${esc(k.nick)}</b> 이번 달 <b>${r.n}권</b>`;
  });
  $("kingsSum").innerHTML = sum.length ? `우리 ${sum.join(" · ")}` : "아이 학년을 넣으면 순위에 나와요";
  $("kingsBand").innerHTML = KING_BANDS.map((b, i) => `<button type="button" role="radio" data-b="${i}" class="${i === kingsBand ? "on" : ""}" aria-checked="${i === kingsBand}">${b}</button>`).join("");
  const top = kingsData.filter((r) => r.band === kingsBand && r.rnk && r.rnk <= 3);
  $("kingsList").innerHTML = top.length ? top.map((r) => {
    const c = fruitState(r.total, STAMPS_PER_BOARD).cur, cls = r.rnk === 1 ? "g" : r.rnk === 2 ? "s" : "b";
    return `<li class="${r.mine ? "me" : ""}"><span class="no ${cls}">${r.rnk}</span>${fruitSvg(c.kind.k, c.stage, c.lap, "fr")}${r.uid && !r.mine ? `<button type="button" class="who" data-u="${esc(r.uid)}" data-k="${esc(r.kid || "")}" aria-label="${esc(r.nick || "친구")} 책장 보기">` : `<span class="who">`}<b>${esc(r.nick || "친구")}</b><em>${GRADES[r.gi] || ""}</em>${r.uid && !r.mine ? `</button>` : `</span>`}<span class="n">${r.n}<small>권</small></span></li>`;
  }).join("") : `<li class="rk-none">이번 달 아직 아무도 없어요. 첫 스탬프를 찍어 1등 해 볼까요?</li>`;
  // 펼친 안내: 우리 아이 순위와 앞 순위까지 남은 권수
  const me = kidsSorted.filter((k) => bandOfGi(gradeIdx(k)) >= 0).map((k) => {
    const r = mineRow(k), bi = bandOfGi(gradeIdx(k)), b = KING_BANDS[bi];
    if (!r) return `우리 <b>${esc(k.nick)}</b>${eunNeun(k.nick)} 이번 달 아직 스탬프가 없어요`;
    if (!r.rnk) return `우리 <b>${esc(k.nick)}</b>${eunNeun(k.nick)} 이번 달 <b>${r.n}권</b> · 책장을 공개하면 순위에 나와요`;
    const first = kingsData.find((x) => x.band === bi && x.rnk === 1);
    return r.rnk === 1 ? `우리 <b>${esc(k.nick)}</b>${eunNeun(k.nick)} ${b} <b>1위</b>예요! 👑` : `우리 <b>${esc(k.nick)}</b>${eunNeun(k.nick)} ${b} <b>${r.rnk}위</b>${first ? ` · 1위까지 <b>${first.n - r.n}권</b> 남았어요!` : ""}`;
  });
  $("kingsMe").innerHTML = me.join("<br>");
  $("kingsMe").hidden = !me.length;
}
// ---------- 이달의 AR 도우미: 이번 달 AR을 찾아 적어 준 엄마 3명 ----------
let arhData = null, arhAt = 0, arhBusy = false;
async function paintArHelp() {
  const box = $("arHelp"); if (!box) return;
  if (!arhBusy && (!arhData || Date.now() - arhAt > 120000)) {
    arhBusy = true;
    const d = new Date(), t0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), t1 = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    try { arhData = await sync.arHelpers(t0, t1); arhAt = Date.now(); } catch { /* 조용히 */ }
    arhBusy = false;
  }
  const top = (arhData || []).filter((r) => r.rnk <= 3);
  box.hidden = !top.length;
  if (!top.length) return;
  $("arHelpMon").textContent = `${new Date().getMonth() + 1}월`;
  const me = arhData.find((r) => r.mine);
  $("arHelpSum").innerHTML = `1위 <b>${esc(top[0].nick)}</b>님 · AR <b>${top[0].n}권</b>${me && me.rnk > 1 ? ` · 나는 ${me.rnk}위` : ""}`;
  $("arHelpList").innerHTML = top.map((r) => {
    const cls = r.rnk === 1 ? "g" : r.rnk === 2 ? "s" : "b";
    return `<li class="${r.mine ? "me" : ""}"><span class="no ${cls}">${r.rnk}</span>${avatar(r.nick || "?", null, "av")}<span class="who"><b>${esc(r.nick)}</b></span><span class="n">${r.n}<small>권</small></span></li>`;
  }).join("");
}
// 독서왕 이름을 누르면 그 아이 책장으로 (v245)
$("kingsList").addEventListener("click", (e) => { const b = e.target.closest(".who[data-u]"); if (b) openMom(b.dataset.u, { tab: "sh", kid: b.dataset.k }); });
$("kingsBand").addEventListener("click", (e) => { const b = e.target.closest("button[data-b]"); if (!b) return; kingsBand = Number(b.dataset.b); paintKings(); });

// v411: 집중듣기 쪽수 — 들은 쪽(몇 쪽~몇 쪽)을 적었으면 그것, 안 적고 끝까지 들은 책은 전체 쪽수 × 들은 번 (읽은 쪽수·포인트에는 안 넣어요)
const foPages = () => tickGet("fop", () => records.filter(isFo).reduce((a, r) => { const p = pagesOf(r); return a + (p || (r.totalPages ? r.totalPages * Math.max(timesRead(r), r.done ? 1 : 0) : 0)); }, 0));
// v414: 잠수네 단계별 — 단계 × 연도 (그해 끝까지 읽은 권수 · 그해 읽은 쪽수). 내 기록으로만, 다른 집 구경 중엔 안 보여요
// v469: 우리 단계별 — 영어책은 미국 학년(AR 기준), 한글책은 유아~고등. 진짜 값 먼저, 없으면 회원 잠수네 기록으로 추정 (나만 보여요)
const EN_G = ["K", "1학년", "2학년", "3학년", "4학년", "5학년", "6학년+"];
const KO_G = ["유아", "초저", "초중", "초고", "중등", "고등"];
// v481: 책 페이지 — 내 잠수네 단계가 없을 때 우리 DB 단계표(회원 잠수네 기록·교과연계 목록으로 모은 것)를 같이 보여 줌
function lvDbTxt(r) {
  const t = String(r.title || "");
  if (isKoTitle(t)) { const k = koKeys(t, r.series).map((x) => lvEst.ko.get(x)).find(Boolean); return k && KO_G.includes(k) ? ` · 우리 DB ${k}` : ""; }
  const j = lvEst.en.get(arNorm(t)) ?? lvEst.en.get(arNormFull(t)) ?? lvEst.en.get(arNormLast(t)); return j != null ? ` · 우리 DB J${j}` : "";
}
const jk2ko = (n) => (n <= 2 ? "유아" : n <= 4 ? "초저" : n <= 6 ? "초중" : n <= 8 ? "초고" : n === 9 ? "중등" : "고등");
const arGrade = (a) => (a < 1 ? "K" : a >= 6 ? "6학년+" : `${Math.floor(a)}학년`);
const lvEst = { en: new Map(), ko: new Map() }, lvAsked = new Set(); let lvJam = null, lvBusy = false;
function recLevel(r) { // → { sh, g, est }
  const s0 = shelfOf(r), sh = s0 === "en" || (s0 !== "ko" && !isKoTitle(r.title)) ? "en" : "ko", /* v483: 집중듣기 영어책도 영어 단계로 */ src = String(r.srcLevel || jamLevel(r.title) || "").toUpperCase();
  if (sh === "en") {
    const a = arNum(r.ar) || arNum(arRef(r.title, r.authors));
    if (a) return { sh, g: arGrade(a), est: false };
    let j = /^J\d+$/.test(src) ? Number(src.slice(1)) : null;
    if (j == null) j = lvEst.en.get(arNorm(r.title)) ?? lvEst.en.get(arNormFull(r.title)) ?? lvEst.en.get(arNormLast(r.title)) ?? null;
    const rg = j != null ? lvJam?.[j] : null;
    return rg ? { sh, g: arGrade(rg[0]), est: true } : { sh, g: "", est: false }; // 잠수네 J3 → 미국 1학년, J4 → 2학년 (범위 아래쪽 값으로)
  }
  let s = ""; try { s = midLabel(r.title, r.authors, r.publisher) || ""; } catch { /* 목록을 아직 못 읽음 */ }
  const m = s.match(/(초저|초중|초고|중등|고등)\S* 수준/); if (m) return { sh, g: m[1], est: false };
  if (/^JK\d+$/.test(src)) return { sh, g: jk2ko(Number(src.slice(2))), est: true };
  const t = String(r.title || ""), k = koKeys(t, r.series).map((x) => lvEst.ko.get(x)).find(Boolean);
  return k && KO_G.includes(k) ? { sh, g: k, est: true } : { sh, g: "", est: false };
}
let estWait = Promise.resolve();
async function loadLvEst(recs) { // 진짜 값 없는 책만, 처음 한 번 서버에 물어봐요
  if (!AUTH.user || AUTH.offline) return;
  const small = (recs || []).length <= 60; // v483: 그날 기록·책 하나처럼 적은 물음은 기다리지 않고 바로
  if (!small && lvBusy) { await estWait.catch(() => {}); } // v482: 다른 물음이 끝나면 이어서 (예전엔 그냥 그만둬서 빠짐)
  if (!small && lvBusy) { await estWait.catch(() => {}); }
  const en = [], ko = [];
  for (const r of recs) {
    const x = recLevel(r);
    if (x.g && !(x.sh === "ko" && !x.est && !/^JK\d+$/i.test(String(r.srcLevel || jamLevel(r.title) || "")))) continue; // v480: 한글책은 물꼬방 수준이 있어도 우리 DB 단계를 먼저 물어봐요
    const t = String(r.title || "");
    const ks = x.sh === "en" ? [arNorm(t), arNormFull(t), arNormLast(t)] : koKeys(t, r.series);
    for (const k of ks) if (k && k.length >= 2 && !lvAsked.has(x.sh + k)) { lvAsked.add(x.sh + k); (x.sh === "en" ? en : ko).push(k); } // 물어본 표시 (못 받은 묶음은 아래에서 지워 다시 물어요)
  }
  if (!en.length && !ko.length && lvJam) return;
  let done = () => {}, estGot = false; if (!small) { lvBusy = true; estWait = new Promise((ok) => { done = ok; }); }
  try {
    const [j, a, b] = await Promise.all([lvJam ? lvJam : sync.jamArEst(), en.length ? sync.bookEstMany("en", en) : null, ko.length ? sync.bookEstMany("ko", ko) : null]);
    lvJam = j; for (const [k, v] of a || []) lvEst.en.set(k, v); for (const [k, v] of b || []) lvEst.ko.set(k, v);
    estGot = !!(a?.size || b?.size);
    for (const k of en) if (!a?.done?.has(k)) lvAsked.delete("en" + k); for (const k of ko) if (!b?.done?.has(k)) lvAsked.delete("ko" + k);
  } catch { /* 못 찾아도 진짜 값으로만 보여요 */ }
  if (!small) lvBusy = false; done(); paintJk(true);
  if (estGot) { try { if (!$("dayInline").closest("[hidden]")) renderDayInline(); } catch { /* 달력 아님 */ } } if (estGot) lvMomRepaint(); // v483: 큰 물음이 끝나도 그날 기록을 다시 그려요
}
let jkMetric = "n", jkPer = "m"; // 단계별 기록: n 권수 · p 쪽수 / m 달별 · y 연도별
$("jkTable")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-jm],[data-jp]"); if (!b) return;
  if (b.dataset.jm) jkMetric = b.dataset.jm; else jkPer = b.dataset.jp;
  paintJk(true);
});
function paintJk(again) {
  const box = $("jkBox"); if (!box) return;
  const recs = PEEK ? [] : records.filter((r) => !isFo(r));
  box.hidden = !recs.length; if (!recs.length) return;
  if (again !== true) loadLvEst(recs);
  // v470: 달마다(또는 해마다) 단계별 권수·쪽수 — 가장 많이 읽은 단계 칸만 진하게
  const now = new Date(), phone = matchMedia("(max-width: 600px)").matches, byY = jkPer === "y", byP = jkMetric === "p";
  let keys;
  if (byY) { const y0 = now.getFullYear(); keys = Array.from({ length: phone ? 4 : 6 }, (_, i) => String(y0 - (phone ? 3 : 5) + i)); }
  else { const N = phone ? 6 : 12; keys = Array.from({ length: N }, (_, i) => localDay(new Date(now.getFullYear(), now.getMonth() - N + 1 + i, 1)).slice(0, 7)); }
  const L = byY ? 4 : 7, inK = new Set(keys), C = { en: {}, ko: {} }, E = { en: {}, ko: {} }, unk = { en: 0, ko: 0 };
  const put = (sh, k, v, e) => { C[sh][k] = (C[sh][k] || 0) + v; if (e) E[sh][k] = (E[sh][k] || 0) + v; };
  for (const r of recs) {
    const x = recLevel(r);
    if (byP) {
      for (const ss of r.sessions || []) { const k = ss.day?.slice(0, L), p = sessionPages(ss); if (!inK.has(k) || !p) continue; if (!x.g) { unk[x.sh] += p; continue; } put(x.sh, k + "|" + x.g, p, x.est); }
    } else {
      const ks = new Set([...(r.sessions || []).map((q) => q.day), ...(r.finishes || []).map((f) => f.day)].filter(Boolean).map((d) => d.slice(0, L)).filter((k) => inK.has(k)));
      for (const k of ks) { if (!x.g) { unk[x.sh]++; continue; } put(x.sh, k + "|" + x.g, 1, x.est); }
    }
  }
  if (byY) { const has = (k) => [C.en, C.ko].some((o) => Object.keys(o).some((x) => x.startsWith(k + "|"))); const i0 = keys.findIndex(has); if (i0 > 0) keys = keys.slice(i0); } // 기록이 없는 앞쪽 해는 빼요
  const lab = (sh, g) => (sh === "en" ? (g === "K" ? "K" : g.replace("학년", "")) : g);
  const chart = (sh, G, name, col) => {
    const c = C[sh], e = E[sh]; if (!Object.keys(c).length) return "";
    const used = G.filter((g) => keys.some((k) => c[k + "|" + g]));
    const lo = G.indexOf(used[0]), hi = G.indexOf(used[used.length - 1]), rows = G.slice(lo, hi + 1).reverse();
    const mx = Math.max(1, ...Object.values(c)), u = byP ? "쪽" : "권";
    const fmt = (v) => (v >= 10000 ? (v / 10000).toFixed(1).replace(/\.0$/, "") + "만" : v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, "") + "천" : String(v));
    // 그 달(그해) 가장 많이 읽은 단계만 진하게
    const top = keys.map((k) => { let best = null, n = 0; for (const g of G) { const v = c[k + "|" + g] || 0; if (v > n) { best = g; n = v; } } return best; });
    const cells = rows.map((g) => `<div class="jst-row"><b>${lab(sh, g)}</b>${keys.map((k, i) => {
      const v = c[k + "|" + g] || 0, ev = e[k + "|" + g] || 0; if (!v) return `<i></i>`;
      const isTop = top[i] === g, a = isTop ? 1 : 0.2;
      return `<i class="on${isTop ? " top dk" : ""}${ev === v ? " est" : ""}" style="--a:${a}" title="${byY ? k + "년" : Number(k.slice(5)) + "월"} ${sh === "en" ? "미국 " + g : g} ${v.toLocaleString()}${u}${ev ? ` (추정 ${ev.toLocaleString()}${u})` : ""}">${fmt(v)}</i>`; }).join("")}</div>`).join("");
    return `<div class="jst" style="--c:${col}">
      <div class="jst-h"><b>${name}</b><small>${sh === "en" ? "미국 학년 (AR)" : "수준"}</small></div>
      <div class="jst-g" style="--n:${keys.length}">${cells}</div>
      <div class="jst-m" style="--n:${keys.length}"><b></b>${keys.map((k) => `<span>${byY ? k.slice(2) + "년" : Number(k.slice(5)) + "월"}</span>`).join("")}</div>
      ${unk[sh] ? `<p class="jst-u">단계 모름 ${unk[sh].toLocaleString()}${u}은 빼고 셌어요</p>` : ""}
    </div>`;
  };
  const html = chart("en", EN_G, "영어책", "var(--en, #3E7CB1)") + chart("ko", KO_G, "한글책", "var(--ko, #E8834E)");
  const seg = (nm, cur, opts) => `<div class="seg small jst-seg" role="radiogroup">${opts.map(([k, t]) => `<button type="button" role="radio" data-${nm}="${k}" aria-checked="${cur === k}">${t}</button>`).join("")}</div>`;
  $("jkTable").innerHTML = `<div class="jst-segs">${seg("jp", jkPer, [["m", "달별"], ["y", "연도별"]])}${seg("jm", jkMetric, [["n", "권수"], ["p", "쪽수"]])}</div>` + (html
    ? `<div class="jst-wrap">${html}</div><p class="jk-help">칸마다 ${byY ? "그해" : "그 달"}에 읽은 ${byP ? "쪽수" : "책 권수"}예요. 진한 칸이 ${byY ? "그해" : "그 달"} 가장 많이 읽은 단계예요. 빗금 칸은 단계 값이 없어 회원들 기록으로 어림한 책이에요.</p>`
    : `<p class="jk-help">이 기간에 단계를 아는 책 기록이 아직 없어요.</p>`);
}
function renderStats() {
  const kidNow = kids.find((k) => k.id === activeKid);
  $("statsTitle").textContent = kidNow ? `${kidNow.nick} 독서 통계` : "독서 통계";
  paintKings(); paintArHelp(); paintJk();
  // 통계 볼 아이 고르기 (아이가 둘 이상일 때)
  $("statKids").hidden = kids.length < 2;
  $("statKids").innerHTML = kids.map((k) => `<button type="button" class="kid${kidSx(k)}${k.id === activeKid ? " on" : ""}" data-kid="${k.id}">${esc(k.nick)}${gradeOf(k) ? ` <small class="grade">${gradeOf(k)}</small>` : ""}</button>`).join("");
  const pages = readRecs().reduce((a, r) => a + pagesOf(r), 0);
  const recDays = new Set([...records.flatMap((r) => r.sessions.map((s) => s.day)), ...journal.map((j) => j.day)]).size;
  // 기록이 0인 칸은 보이지 않게
  $("statTiles").innerHTML = [
    ["읽은 책", readRecs().length, "권"], ["기록한 날", recDays, "일"],
    ["읽은 쪽수", pages ? pages.toLocaleString() : (foPages() ? 0 : ""), "쪽", foPages() ? `집중듣기 ${foPages().toLocaleString()}쪽` : ""], ["독서 포인트", totalPoints().toLocaleString(), "점"],
  ].filter(([, v, , sub]) => (v && v !== "0") || sub).map(([k, v, u, sub]) => {
    // v469: 휴대폰은 네 칸 한 줄이라 만 단위로 줄여요 (863,647 → 86.4만)
    const n = Number(String(v).replace(/,/g, "")), sm = matchMedia("(max-width: 899px)").matches && n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : v;
    return `<div class="tile"><small>${k}</small><b title="${v}${u}">${sm}<em>${u}</em></b>${sub ? `<small class="tile-sub">${sub}</small>` : ""}</div>`;
  }).join("");

  // 한글책 / 영어책 / 집중듣기
  const groups = Object.keys(SHELVES).map((k) => {
    const list = records.filter((r) => shelfOf(r) === k);
    const jm = journal.filter((j) => j.cat === k && j.minutes).reduce((a, j) => a + j.minutes, 0); // 포트폴리오에 따로 적은 시간 (그래프와 같은 기준)
    return { k, n: list.length, p: k === "focus" ? foPages() : list.reduce((a, r) => a + pagesOf(r), 0), m: list.reduce((a, r) => a + minsOf(r), 0) + jm, color: `var(--${k === "focus" ? "fo" : k})` };
  });
  const sum = groups.reduce((a, g) => a + g.n, 0);
  $("statSplit").innerHTML = sum ? `
    <div class="split-bar" role="img" aria-label="${groups.map((g) => `${shelfName(g.k)} ${g.n}권`).join(", ")}">
      ${groups.filter((g) => g.n).map((g) => `<i style="width:${(g.n / sum) * 100}%;background:${g.color}" title="${shelfName(g.k)} ${g.n}권"></i>`).join("")}
    </div>
    <div class="split-legend">
      ${groups.filter((g) => g.n || g.m).map((g) => `<span><i style="background:${g.color}"></i>${shelfName(g.k)} <b>${g.n}권</b> <em>${[g.p && g.p.toLocaleString() + "쪽", g.m && fmtMin(g.m)].filter(Boolean).join(" · ")}</em></span>`).join("")}
    </div>` : `<p class="empty">아직 기록이 없어요</p>`;

  // 분야별
  const pool = catFilter === "all" ? records : records.filter((r) => shelfOf(r) === catFilter);
  const byCat = {};
  for (const r of pool) { const k = r.category || "미분류"; byCat[k] = (byCat[k] || 0) + 1; }
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((x) => x[1]));
  const color = catFilter === "ko" ? "var(--ko)" : catFilter === "en" ? "var(--en)" : catFilter === "focus" ? "var(--fo)" : "#4C6EF5";
  $("statCats").innerHTML = rows.length ? rows.map(([k, v]) => `
    <div class="hbar" title="${esc(k)} ${v}권"><span>${esc(k)}</span>
      <div class="track"><div class="fill" style="width:${(v / max) * 82}%;background:${color}"></div><span class="val">${v}권</span></div></div>`).join("") +
    (byCat["미분류"] ? `<p class="none">‘미분류’ 책은 책장에서 책을 눌러 분야를 골라 줄 수 있어요</p>` : "")
    : `<p class="none">아직 기록이 없어요</p>`;

  // 최근 6개월 쪽수
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => localDay(new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)).slice(0, 7));
  // v469: 한글책 · 영어책 나눠서 (집중듣기는 빼요)
  const mp = Object.fromEntries(months.map((m) => [m, { ko: 0, en: 0 }]));
  for (const r of readRecs()) { const k = shelfOf(r) === "en" ? "en" : "ko"; for (const s of r.sessions) { const m = s.day.slice(0, 7); if (m in mp) mp[m][k] += sessionPages(s); } }
  const mmax = Math.max(1, ...months.flatMap((m) => [mp[m].ko, mp[m].en]));
  renderTimeChart();
  renderMath();
  renderMonthTable();
  const pv = (v) => (v >= 10000 ? (v / 10000).toFixed(1).replace(/\.0$/, "") + "만" : v.toLocaleString());
  $("statMonths").innerHTML = months.map((m) => { const { ko, en } = mp[m]; return `
    <div class="vbar vb2" title="${Number(m.slice(5))}월 한글책 ${ko.toLocaleString()}쪽 · 영어책 ${en.toLocaleString()}쪽"><span class="vb2-in"><span class="vb2-c">${ko ? `<b>${pv(ko)}</b>` : ""}<i style="height:${(ko / mmax) * 78}%;background:var(--ko)"></i></span><span class="vb2-c">${en ? `<b>${pv(en)}</b>` : ""}<i style="height:${(en / mmax) * 78}%;background:var(--en)"></i></span></span><small>${Number(m.slice(5))}월</small></div>`; }).join("");
  $("statMonthsLg").innerHTML = `<span><i style="background:var(--ko)"></i>한글책</span><span><i style="background:var(--en)"></i>영어책</span>`;
}

// ---------- 소식: 수학 공부 시간 (이번 주 평균 · 이번 달 평균 · 이번 달 총 시간 · 달마다) ----------
const isMath = (j) => j.cat === "math" || /수학/.test(CAT[j.cat]?.name || "");
function renderMath() {
  const ms = journal.filter((j) => isMath(j) && j.minutes);
  const hasCat = CATS.some((c) => c.key === "math" || /수학/.test(c.name));
  $("mathWrap").hidden = !hasCat && !ms.length;
  if ($("mathWrap").hidden) return;
  const now = new Date(), thisM = localDay().slice(0, 7);
  const byDay = {}, byMonth = {};
  for (const j of ms) { byDay[j.day] = (byDay[j.day] || 0) + j.minutes; const m = j.day.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + j.minutes; }
  // 이번 주 평균: 이번 주 월요일~오늘의 하루 평균 / 이번 달 평균: 이번 달 1일~오늘의 하루 평균 / 이번 달 총 시간
  const today = localDay();
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const weekFrom = localDay(mon), weekDays = (now.getDay() + 6) % 7 + 1;
  const wkDays = Object.keys(byDay).filter((d) => d >= weekFrom && d <= today);
  const totWeek = wkDays.reduce((a, d) => a + byDay[d], 0);
  const weekAvg = totWeek ? Math.round(totWeek / weekDays) : 0;
  const totThis = byMonth[thisM] || 0, passed = now.getDate();
  const daysThis = Object.keys(byDay).filter((d) => d.startsWith(thisM));
  const dayAvg = totThis ? Math.round(totThis / passed) : 0;
  $("mathTotals").innerHTML = [
    ["이번 주 평균", weekAvg ? fmtMin(weekAvg) : "-", wkDays.length ? `하루 기준 · ${weekDays}일 중 ${wkDays.length}일` : "이번 주 기록 없음"],
    ["이번 달 평균", dayAvg ? fmtMin(dayAvg) : "-", daysThis.length ? `하루 기준 · ${passed}일 중 ${daysThis.length}일` : "이번 달 기록 없음"],
    [`${now.getMonth() + 1}월 총 시간`, totThis ? fmtMin(totThis) : "-", daysThis.length ? `${daysThis.length}일 공부` : "이번 달 기록 없음"],
  ].map(([n, v, s]) => `<div><small>${n}</small><b>${v}</b>${s ? `<em>${s}</em>` : ""}</div>`).join("");
  const months = Array.from({ length: 6 }, (_, i) => localDay(new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)).slice(0, 7));
  const mmax = Math.max(1, ...months.map((m) => byMonth[m] || 0));
  $("mathMonths").innerHTML = months.map((m) => { const v = byMonth[m] || 0; return `
    <div class="vbar" title="${Number(m.slice(5))}월 ${fmtMin(v)}">${v ? `<b>${fmtMin(v)}</b>` : ""}<i style="height:${(v / mmax) * 78}%;background:#185FA5"></i><small>${Number(m.slice(5))}월</small></div>`; }).join("");
  $("mathInfo").textContent = ms.length ? "포트폴리오에서 수학을 적은 시간으로 계산해요" : "포트폴리오 수학 칸에 공부한 시간을 적으면 여기에 모여요";
}

// ---------- 소식: 읽은 시간 그래프 (이번 주 = 요일별 / 한 달 = 주별, 세로는 시간) ----------
let timeRange = "w";
const TKIND = [["ko", "한글책", "#2F5D3A"], ["en", "영어책", "#6F9F97"], ["fo", "집중듣기", "#C89B3C"], ["li", "흘려듣기", "#E8915B"]];
const TK = TKIND.map(([k]) => k), ENG = ["en", "fo", "li"]; // 영어 = 영어책 + 집중듣기 + 흘려듣기
function minutesByDay() { // { "2026-11-25": { ko, en, fo } }
  const m = {};
  const add = (day, k, v) => { if (!v) return; (m[day] ||= { ko: 0, en: 0, fo: 0, li: 0 })[k] += v; };
  for (const r of records) { const k = isFo(r) ? "fo" : shelfOf(r) === "en" ? "en" : "ko"; for (const s of r.sessions) add(s.day, k, s.minutes || 0); }
  for (const j of journal) { const k = j.cat === "focus" ? "fo" : j.cat === "listen" ? "li" : j.cat === "ko" || j.cat === "en" ? j.cat : null; if (k) add(j.day, k, j.minutes || 0); }
  return m;
}
function renderTimeChart() {
  const md = minutesByDay(), now = new Date(), today = localDay();
  let cols = [];
  if (timeRange === "w") { // 월요일부터 일요일까지
    const mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    cols = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); const day = localDay(d); return { label: "월화수목금토일"[i], days: [day], title: prettyDay(day), future: day > today }; });
  } else { // 이번 달을 7일씩
    const y = now.getFullYear(), mo = now.getMonth(), last = new Date(y, mo + 1, 0).getDate();
    for (let s = 1, w = 1; s <= last; s += 7, w++) {
      const days = []; for (let d = s; d <= Math.min(last, s + 6); d++) days.push(localDay(new Date(y, mo, d)));
      cols.push({ label: `${w}주`, days, title: `${mo + 1}월 ${s}~${Math.min(last, s + 6)}일`, future: days[0] > today });
    }
  }
  for (const c of cols) { c.v = Object.fromEntries(TK.map((k) => [k, 0])); for (const d of c.days) if (md[d]) for (const k of TK) c.v[k] += md[d][k]; c.t = TK.reduce((a, k) => a + c.v[k], 0); }
  const tot = Object.fromEntries(TK.map((k) => [k, 0])); for (const c of cols) for (const k in tot) tot[k] += c.v[k];
  // 기록이 0인 항목은 빼고, 영어(영어책·집중듣기·흘려듣기)는 합쳐서 한 칸 더
  const eng = ENG.reduce((a, k) => a + tot[k], 0);
  $("timeTotals").innerHTML = TKIND.filter(([k]) => tot[k]).map(([k, n, col]) => `<div><small><i style="background:${col}"></i>${n}</small><b>${fmtMin(tot[k])}</b></div>`).join("") +
    (eng ? `<div class="tt-eng"><small>영어 모두</small><b>${fmtMin(eng)}</b></div>` : "");
  // 세로축: 시간 단위 (가장 긴 막대를 넉넉히 담는 정수 시간)
  const maxH = Math.max(1, Math.ceil(Math.max(0, ...cols.map((c) => c.t)) / 60));
  const step = maxH <= 4 ? 1 : maxH <= 8 ? 2 : Math.ceil(maxH / 4);
  const top = Math.ceil(maxH / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  $("timeChart").innerHTML = `<div class="tc-y">${ticks.slice().reverse().map((h) => `<span>${h ? `${h}시간` : "0"}</span>`).join("")}</div>
    <div class="tc-plot">${ticks.map((h) => `<i class="tc-g" style="bottom:${(h / top) * 100}%"></i>`).join("")}
    <div class="tc-cols" style="grid-template-columns:repeat(${cols.length},1fr)">${cols.map((c, i) => `<button type="button" class="tc-col${c.future ? " fut" : ""}" data-i="${i}" aria-label="${c.title} ${fmtMin(c.t)}">
      <span class="tc-stack" style="height:${(c.t / 60 / top) * 100}%">${TKIND.map(([k, , col]) => (c.v[k] ? `<em style="flex:${c.v[k]};background:${col}"></em>` : "")).join("")}</span><small>${c.label}</small></button>`).join("")}</div></div>`;
  const all = TK.reduce((a, k) => a + tot[k], 0);
  $("timeInfo").textContent = all ? `${timeRange === "w" ? "이번 주" : `${now.getMonth() + 1}월`} 모두 ${fmtMin(all)} · 막대를 누르면 자세히 보여요` : "아직 적은 시간이 없어요. 포트폴리오나 책 기록 보기에서 읽은 시간을 적어 보세요.";
  $("timeChart").onclick = (e) => {
    const b = e.target.closest(".tc-col"); if (!b) return;
    const c = cols[Number(b.dataset.i)];
    [...$("timeChart").querySelectorAll(".tc-col")].forEach((x) => x.classList.toggle("on", x === b));
    $("timeInfo").textContent = c.t ? `${c.title} · ${TKIND.filter(([k]) => c.v[k]).map(([k, n]) => `${n} ${fmtMin(c.v[k])}`).join(" · ")}` : `${c.title} · 기록 없음`;
  };
}
$("timeRange").addEventListener("click", (e) => {
  const b = e.target.closest("[data-r]"); if (!b) return;
  timeRange = b.dataset.r;
  [...$("timeRange").children].forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  renderTimeChart();
});

// ---------- 스캐너 ----------
const scanner = new Scanner({
  video: $("video"),
  roiEl: $("roi"),
  onStatus: (msg) => ($("scanHint").textContent = msg),
  // 화면 아래 작은 글씨: 안 찍힐 때 원인을 알 수 있게 (분석한 장 수 · 밝기 · 읽힌 값)
  onInfo: (i) => { $("engine").textContent = `${scanner.engine} · 카메라 ${i.video} · 분석 ${i.frames}장${i.light ? (i.light.dark ? " · 어두움" : i.light.glare ? " · 반사" : " · 밝기 좋음") : ""}${i.seen ? ` · 읽힘 ${i.seen}` : ""}`; },
  onDetect: (info) => {
    beep();
    $("roi").classList.add("hit");
    setTimeout(() => { closeScanner(); if (info.qr) { regMode = false; openQrBook(info.qr); return; } regMode ? openReg(info.isbn) : openSheet(info.isbn, info); }, 120);
  },
});
// v537: 스캔 화면 단추들 — 플래시 · 확대(마지막 배율 기억) · 뒤 카메라가 여럿이면 「카메라 1/3」 바꾸기(마지막 카메라 기억)
let scanHintT = 0;
function scanUi() {
  $("torchBtn").hidden = !scanner.caps?.torch;
  if (scanner.caps?.zoom) {
    const z = scanner.caps.zoom;
    Object.assign($("zoom"), { min: z.min, max: Math.min(z.max, 5), step: z.step || 0.1 });
    $("zoom").value = scanner.track.getSettings().zoom ?? 1;
    $("zoomWrap").hidden = false;
  } else $("zoomWrap").hidden = true;
  const n = scanner.cams?.length || 0, cb = $("camBtn");
  cb.hidden = n < 2; if (n > 1) cb.innerHTML = `${ico("camera")}카메라 ${scanner.camIdx + 1}/${n}`;
}
async function openScanner() {
  $("scanner").hidden = false;
  $("roi").classList.remove("hit");
  $("scanHint").textContent = "바코드를 네모 안에 맞춰 주세요";
  $("engine").textContent = "카메라 준비 중…";
  try {
    await scanner.start();
    $("engine").textContent = `인식 엔진: ${scanner.engine} · 책 바코드 · 바나나 QR`;
    scanUi();
    clearTimeout(scanHintT); scanHintT = setTimeout(() => { if (!$("scanner").hidden && (scanner.cams?.length || 0) > 1) $("scanHint").textContent = "초점이 안 맞으면 아래 「카메라」 단추로 바꿔 보세요"; }, 6000); // v537
  } catch (e) {
    closeScanner(); maybeReturn();
    toast(e.name === "NotAllowedError" ? "카메라 권한을 허용해 주세요." : "카메라를 열 수 없어요. ISBN을 직접 입력해 주세요.", 3200);
  }
}
function closeScanner() {
  clearTimeout(scanHintT);
  scanner.stop();
  $("scanner").hidden = true;
  $("torchBtn").classList.remove("on");
}
$("fab").addEventListener("click", () => { returnDay = null; preferShelf = null; openScanner(); });
$("fbGo").addEventListener("click", () => { returnDay = null; preferShelf = null; openScanner(); }); // v426
$("fbAlt").addEventListener("click", () => { returnDay = null; preferShelf = null; openTitle(); });
$("closeScan").addEventListener("click", () => { closeScanner(); if (regMode) { regMode = false; return; } maybeReturn(); });
$("scanManual").addEventListener("click", () => { closeScanner(); openManual(); });
$("scanTitle").addEventListener("click", () => { closeScanner(); openTitle(); });
// ---------- 바코드(ISBN) 없는 책: 제목으로 등록 ----------
const normTitle = (t) => (t || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "");
// 책 검색: mode "book" = 책 기록하기 / "workbook" = 수학 문제집 고르기 (onPick 으로 돌려줌)
let tMode = "book", tPick = null, tFoundList = [], tTimer = null, tSeq = 0;
function openTitle(mode = "book", onPick = null) {
  tMode = mode; tPick = onPick;
  $("tHead").textContent = mode === "workbook" ? "문제집 검색" : mode === "media" ? "영상 검색" : "책 검색";
  $("tIn").placeholder = mode === "workbook" ? "문제집 이름 (예: 디딤돌 초등수학)" : mode === "media" ? "영화·TV·유튜브 이름 또는 유튜브 주소" : "책 제목을 입력해 주세요";
  $("tNew").textContent = mode === "book" ? "제목으로 직접 기록" : "이 이름으로 적기";
  $("tTmdb").hidden = mode !== "media";
  $("tIn").value = ""; $("tMine").innerHTML = ""; $("tFound").innerHTML = ""; tFoundList = [];
  if (mode === "media") paintYtRecent();
  $("titleDialog").showModal();
  setTimeout(() => $("tIn").focus(), 50);
}
async function tSearch() {
  const q = $("tIn").value.trim(), my = ++tSeq;
  if (q.length < (tMode === "media" ? 1 : 2)) { $("tFound").innerHTML = ""; return; }
  if (tMode === "media" && isYtUrl(q)) return ytLookup(q, my);
  $("tFound").innerHTML = `<small>찾는 중…</small>`;
  try {
    const r = await fetch(`/api/${tMode === "media" ? "media" : "search"}?q=${encodeURIComponent(q)}`);
    const list = r.ok ? (await r.json()).results || [] : [];
    if (my !== tSeq) return; // 그 사이 다시 친 글자가 있으면 버림
    tFoundList = list;
    const media = tMode === "media";
    $("tFound").innerHTML = list.length ? `<small>찾은 ${media ? "영상" : "책"} · 눌러서 골라요</small>` + list.map((b, i) => `<button type="button" class="find-item${media ? " poster" : ""}" data-f="${i}">
        ${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy">` : `<span class="noimg"></span>`}
        <span><b>${esc(b.title)}</b><small>${esc(media ? [b.kind, b.year, b.original !== b.title && b.original].filter(Boolean).join(" · ") : [(b.authors || []).join(", "), b.publisher, b.pages && `${b.pages}쪽`].filter(Boolean).join(" · "))}</small></span></button>`).join("")
      : `<small>찾지 못했어요. 아래 버튼으로 ${tMode === "book" ? "제목만 적어 기록할" : "이름을 그대로 적을"} 수 있어요.</small>`;
    if (media && q.length >= 2) $("tFound").insertAdjacentHTML(list.length ? "beforeend" : "afterbegin", `<button type="button" class="yt-find" data-ytq="${esc(q)}">▶ 유튜브에서 「${esc(q)}」 찾기</button>`); // v453
  } catch { if (my === tSeq) $("tFound").innerHTML = `<small>찾지 못했어요. 인터넷 연결을 확인해 주세요.</small>`; }
}
$("tIn").addEventListener("input", () => {
  if (tMode === "media") { $("tMine").hidden = !!$("tIn").value.trim(); if (isYtUrl($("tIn").value)) { clearTimeout(tTimer); tSearch(); return; } }
  const q = normTitle($("tIn").value);
  const hits = tMode !== "book" || q.length < 2 ? [] : records.filter((r) => normTitle(r.title).includes(q)).slice(0, 5);
  $("tMine").innerHTML = hits.length ? `<small>내 책장에 있는 책이면 눌러 주세요</small>` + hits.map((r) => `<button type="button" class="find-item" data-id="${r.id}">
      ${r.cover ? `<img ${cvAttr(r.cover, r.isbn)} alt="">` : `<span class="noimg"></span>`}
      <span><b>${esc(r.title)}</b><small>${esc(progressText(r) || "")}</small></span></button>`).join("") : "";
  clearTimeout(tTimer); tTimer = setTimeout(tSearch, 500); // 치는 대로 찾기
});
$("tIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(tTimer); tSearch(); } });
$("tMine").addEventListener("click", (e) => {
  const y = e.target.closest("[data-yt]");
  if (y) { const it = ytRecent()[Number(y.dataset.yt)]; if (it) { ytRemember(it); $("titleDialog").close("pick"); tPick?.({ title: it.what, cover: it.cover }); } return; }
  const b = e.target.closest("[data-id]"); if (!b) return;
  const r = records.find((x) => x.id === b.dataset.id); if (!r) return;
  $("titleDialog").close("pick");
  r.done ? startReread(r) : openRecord({ existing: r });
});
$("tFound").addEventListener("click", (e) => {
  const yq = e.target.closest("[data-ytq]"); if (yq) { ytSearch(yq.dataset.ytq, ++tSeq); return; } // v453
  const t = e.target.closest("[data-f]"); if (!t) return;
  const b = tFoundList[Number(t.dataset.f)]; if (!b) return;
  if (tMode !== "book") { if (b.yt) ytRemember(b); $("titleDialog").close("pick"); tPick?.(b.yt ? { title: b.what, cover: b.cover } : b); return; }
  $("titleDialog").close("pick");
  // 고른 책의 바코드 번호(ISBN)도 같이: AR만 저장 · 다른 회원 AR · 표지 나눔에 써요
  openRecord({ self: true, isbn: /^97[89]\d{10}$/.test(b.isbn || "") ? b.isbn : null, book: { title: b.title, authors: b.authors || [], publisher: b.publisher || "", cover: b.cover || "", pages: b.pages || null } });
});
$("titleDialog").addEventListener("close", () => {
  const v = $("titleDialog").returnValue, t = $("tIn").value.trim();
  if (tMode !== "book") { if (v === "new" && t) tPick?.({ title: t }); return; }
  if (v === "pick") return;
  if (v !== "new") { maybeReturn(); return; }
  openRecord({ self: true, book: { title: t } });
  if (t.length >= 2) $("rFind").click();
});
$("zoom").addEventListener("input", (e) => scanner.setZoom(Number(e.target.value)));
$("camBtn").addEventListener("click", async () => { // v537: 다음 뒤 카메라로 (기억해요)
  const b = $("camBtn"); b.disabled = true; $("torchBtn").classList.remove("on");
  try { await scanner.switchCam(); scanUi(); $("scanHint").textContent = "바코드를 네모 안에 맞춰 주세요"; } catch { toast("카메라를 바꾸지 못했어요"); }
  b.disabled = false;
});
$("torchBtn").addEventListener("click", async () => {
  const on = !$("torchBtn").classList.contains("on");
  if (await scanner.setTorch(on)) $("torchBtn").classList.toggle("on", on);
});
document.addEventListener("visibilitychange", () => { if (document.hidden && !$("scanner").hidden) closeScanner(); });

// ---------- 직접 입력 ----------
function openManual() {
  $("manualIsbn").value = ""; $("manualErr").textContent = "";
  $("manualDialog").showModal();
}
$("manualDialog").addEventListener("close", () => {
  if ($("manualDialog").returnValue !== "ok") return;
  const isbn = toIsbn13($("manualIsbn").value);
  if (!isbn) { toast("올바른 ISBN이 아니에요. 숫자를 다시 확인해 주세요."); if (regMode) openScanner(); return; }
  regMode ? openReg(isbn) : openSheet(isbn, null);
});

// Enter를 누르면 '취소'가 아니라 주 버튼이 눌리도록: 취소·닫기 버튼은 제출 버튼에서 빼고 직접 닫음
document.querySelectorAll('dialog button[value="cancel"], dialog button[value="close"]').forEach((b) => {
  b.type = "button";
  b.addEventListener("click", () => b.closest("dialog").close(b.value));
});

// ---------- 학년 (3월마다 한 칸씩 자동으로 올라감) ----------
const GRADES = ["3세", "4세", "5세", "6세", "7세", "초1", "초2", "초3", "초4", "초5", "초6", "중1", "중2", "중3", "고1", "고2", "고3", "졸업"];
function schoolYear(d = new Date()) { return d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1; }
function gradeIdx(k) {
  if (k.grade == null || k.gradeYear == null) return -1;
  return Math.min(GRADES.length - 1, Math.max(0, k.grade + schoolYear() - k.gradeYear));
}
// 남아 파랑 · 여아 분홍 (안 고르면 기본 색)
function kidSx(k) { return k?.adult ? " adult" : k?.sex === "m" ? " boy" : k?.sex === "f" ? " girl" : ""; } // v244: 엄마(어른)는 테두리만
function gradeOf(k) { const i = gradeIdx(k); return i < 0 ? "" : GRADES[i]; }

// ---------- 자녀 바 ----------
function renderKids() {
  attLoad(); // v571: 아이 이름 밑 개근 표시
  if (!PEEK && sync.myNick()) { let ch = false; for (const k of kids) if (k.adult && k.nick !== sync.myNick()) { k.nick = sync.myNick(); ch = true; } if (ch) saveKids(); } // v244: 엄마 별명을 바꾸면 엄마 이름 줄도 따라가요
  $("kidBar").hidden = !kids.length;
  $("kidBar").innerHTML = kids.map((k) => `<button type="button" class="kid${kidSx(k)}${k.id === activeKid ? " on" : ""}" data-kid="${k.id}">${esc(k.nick)}${gradeOf(k) ? ` <small class="grade">${gradeOf(k)}</small>` : ""}${attSub(attMap, k.id)}</button>`).join("") +
    `<button type="button" class="kid add" data-kid="+" aria-label="자녀 추가·관리">＋</button>`;
}
function setKid(id) {
  activeKid = id; saveKids();
  viewRecords(); viewJournal(); refreshCats();
  $("monthFilter").value = "all";
  renderKids(); render();
  if (typeof mtPaint === "function" && !PEEK) mtPaint(); // v531: 참가한 팀방은 고른 아이 것만
}
$("statKids").addEventListener("click", (e) => {
  const b = e.target.closest("[data-kid]"); if (b && b.dataset.kid !== activeKid) setKid(b.dataset.kid);
});
// v571: 「🏅 개근 N달」을 누르면 개근한 해·달 목록 (내 집 · 다른 집)
document.addEventListener("click", (e) => {
  const s = e.target.closest?.(".att-sub[data-att]"); if (!s) return;
  e.preventDefault(); e.stopPropagation();
  const mine = !!s.closest("#kidBar"), nick = (s.closest("button")?.childNodes[0]?.textContent || "").trim();
  attPop(mine ? attMap : attOtherSet(momNow?.uid), s.dataset.att, nick);
}, true);
$("kidBar").addEventListener("click", (e) => {
  const b = e.target.closest("[data-kid]"); if (!b) return;
  if (b.dataset.kid === "+") openKids(false);
  else if (b.dataset.kid !== activeKid) setKid(b.dataset.kid);
});

// ---------- 자녀 등록 · 관리 ----------
let kidsFirst = false, kidDraft = [];
function openKids(first) {
  kidsFirst = first;
  kidDraft = kids.map((k) => ({ id: k.id, nick: k.nick, g: gradeIdx(k), sex: k.sex || "", ...(k.adult ? { adult: true } : {}) }));
  if (!kidDraft.length) kidDraft.push({ id: uid(), nick: "", g: -1, sex: "" });
  $("kTitle").textContent = first ? "반가워요! 자녀를 등록해 주세요" : "자녀 관리";
  $("kCancel").hidden = first;
  paintKids();
  $("kidsDialog").showModal();
  if (first) setTimeout(() => $("kList").querySelector("input")?.focus(), 50);
}
function syncKids() {
  [...$("kList").children].forEach((li, i) => { const k = kidDraft[i]; if (!k) return; const inp = li.querySelector("input"), sel = li.querySelector("select"); if (inp && !k.adult) k.nick = inp.value; if (sel) k.g = Number(sel.value); });
}
const momNick = () => String(sync.myNick() || PROFILE?.nick || "엄마").slice(0, 12);
function paintKids() {
  $("kAddMe").hidden = kidDraft.some((k) => k.adult);
  $("kList").innerHTML = kidDraft.map((k, i) => k.adult ? `<li class="k-adult"><input class="sub-input" value="${esc(k.nick)}" readonly aria-label="엄마 별명" /><span class="adult-tag">어른 · 엄마 별명 그대로</span>
    <button type="button" class="x" data-rm="${i}" aria-label="엄마 기록 빼기">✕</button></li>` : `<li><input class="sub-input" value="${esc(k.nick)}" maxlength="10" placeholder="닉네임 (예: 시운)" aria-label="${i + 1}번째 자녀 닉네임" />
    <select class="grade-pick" aria-label="${i + 1}번째 자녀 학년"><option value="-1"${k.g < 0 ? " selected" : ""}>학년</option>${GRADES.map((g, j) => `<option value="${j}"${k.g === j ? " selected" : ""}>${g}</option>`).join("")}</select>
    <span class="sx-pick" role="group" aria-label="${i + 1}번째 자녀 남아·여아"><button type="button" class="m" data-sx="m" data-i="${i}" aria-pressed="${k.sex === "m"}">남</button><button type="button" class="f" data-sx="f" data-i="${i}" aria-pressed="${k.sex === "f"}">여</button></span>
    ${kidDraft.length > 1 ? `<button type="button" class="x" data-rm="${i}" aria-label="${esc(k.nick || "이 자녀")} 지우기">✕</button>` : ""}</li>`).join("");
}
$("kList").addEventListener("click", (e) => {
  const s = e.target.closest("[data-sx]");
  if (s) { syncKids(); const k = kidDraft[Number(s.dataset.i)]; if (k) k.sex = k.sex === s.dataset.sx ? "" : s.dataset.sx; paintKids(); return; }
  const b = e.target.closest("[data-rm]"); if (!b) return;
  syncKids(); kidDraft.splice(Number(b.dataset.rm), 1); paintKids();
});
$("kList").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("kSave").click(); } });
$("kAddMe").addEventListener("click", () => { syncKids(); kidDraft.push({ id: uid(), nick: momNick(), g: -1, sex: "", adult: true }); paintKids(); });
$("kAdd").addEventListener("click", () => {
  syncKids(); kidDraft.push({ id: uid(), nick: "", g: -1, sex: "" }); paintKids();
  const ins = $("kList").querySelectorAll("input"); ins[ins.length - 1].focus();
});
$("kidsDialog").addEventListener("cancel", (e) => { if (kidsFirst) e.preventDefault(); });
$("kSave").addEventListener("click", () => {
  syncKids();
  const nicks = kidDraft.map((k) => k.nick.trim());
  if (nicks.some((n) => !n)) { toast("닉네임을 모두 적어 주세요"); return; }
  if (new Set(nicks).size !== nicks.length) { toast("같은 닉네임이 있어요"); return; }
  if (kidDraft.some((k) => !k.adult && k.g < 0)) { toast("학년을 모두 골라 주세요"); return; }
  if (!kidDraft.some((k) => !k.adult)) { toast("아이를 한 명 이상 등록해 주세요"); return; }
  saveRecords(); saveJournal();
  const keep = new Set(kidDraft.map((k) => k.id));
  const removed = kids.filter((k) => !keep.has(k.id));
  if (removed.length) {
    const gone = new Set(removed.map((k) => k.id));
    const n = allRecords.filter((r) => gone.has(r.kid)).length + allJournal.filter((j) => gone.has(j.kid)).length;
    if (n && !confirm(`${removed.map((k) => k.nick).join(", ")}의 기록 ${n}개도 함께 지워져요. 되돌릴 수 없어요.\n지울까요? (먼저 설정 → 내 기록 내려받기로 저장해 둘 수 있어요)`)) return;
    allRecords = allRecords.filter((r) => !gone.has(r.kid));
    allJournal = allJournal.filter((j) => !gone.has(j.kid));
  }
  const sy = schoolYear();
  kids = kidDraft.map((k) => (k.adult ? { id: k.id, nick: k.nick.trim(), adult: true } : { id: k.id, nick: k.nick.trim(), grade: k.g, gradeYear: sy, ...(k.sex ? { sex: k.sex } : {}) })); // 어른은 학년 없이 → 아이 순위·학년 친구 찾기에 안 들어가요
  // 자녀 등록 전에 만든 기록은 첫째 자녀에게
  const kid0 = kids.find((k) => !k.adult) || kids[0];
  for (const x of [...allRecords, ...allJournal]) if (!x.kid) x.kid = kid0.id;
  writeAll();
  if (!kids.some((k) => k.id === activeKid)) activeKid = kids[0].id;
  $("kidsDialog").close("saved");
  setKid(activeKid);
  if (kidsFirst && !PEEK && !allRecords.length) kwOpen(); // v429: 처음 등록하면 첫 책 찍기 한 장
  else toast(kidsFirst ? `${kids.map((k) => k.nick).join(", ")} 등록 완료! 🎉` : "자녀 정보를 저장했어요");
});
// ===== v429: 첫 책 — 아이 등록 직후 한 장 · 첫 기록 축하 (과수원 바나나) =====
const fbNick = () => { const k = kids.find((x) => x.id === activeKid) || kids.find((x) => !x.adult) || kids[0]; return k?.nick || ""; };
function kwOpen() {
  const n = fbNick(), names = kids.filter((k) => !k.adult).map((k) => k.nick).join(", ") || n;
  $("kwT").textContent = `${names} 등록 완료! 🎉`;
  $("kwS").innerHTML = `지금 ${esc(n)}${n ? "가" : ""} 읽고 있는 책 한 권만 찍어 보세요.<br>그게 ${esc(n)} 책장의 첫 칸이 돼요.`;
  if (!$("kwBan").firstChild) $("kwBan").innerHTML = fruitSvg("banana", 4, 0, "fb-svg");
  $("kidWelcome").showModal();
}
$("kwGo").addEventListener("click", () => { $("kidWelcome").close(); returnDay = null; preferShelf = null; openScanner(); });
$("kwLater").addEventListener("click", () => $("kidWelcome").close()); // 홈 첫 책 카드로 남아요
let fcThen = null;
function fcOpen(then) {
  fcThen = then || null;
  $("fcT").textContent = `${fbNick() ? fbNick() + " " : ""}책장 첫 칸!`;
  if (!$("fcBan").firstChild) $("fcBan").innerHTML = fruitSvg("banana", 4, 0, "fb-svg");
  $("firstCheer").showModal();
}
$("firstCheer").addEventListener("close", () => { const f = fcThen; fcThen = null; if (f) setTimeout(f, 50); });
$("fcMore").addEventListener("click", () => { fcThen = null; $("firstCheer").close(); returnDay = null; preferShelf = null; openScanner(); });
$("fcLook").addEventListener("click", () => { fcThen = null; $("firstCheer").close(); go("stats"); setTimeout(() => $("browseWrap")?.scrollIntoView({ block: "start", behavior: "smooth" }), 150); });

// ---------- 카테고리 편집 ----------
// 새 카테고리 아이콘: 책·영어·듣기는 이미 있으니 자주 쓰는 것만
const PICK_ALL = [["pencil", "메모"], ["math-symbols", "수학"], ["star", "별"], ["music", "음악"], ["ball-football", "축구"], ["heart", "좋은 일"], ["plant", "식물"]];
let catDraft = [], newKind = "time", newIcon = "star", pickFor = "new"; // pickFor: "new" 또는 목록 번호
const catColor = (c) => CAT_COLOR[c.key] || "#2F5D3A";
const LOCKED = (c) => c.kind === "book" || c.kind === "focus" || c.key === "secret";
const KIND_NAME = { book: "책장", focus: "책장+시간", time: "한 것+시간", note: "메모" };
$("cEmoji").innerHTML = PICK_ALL.map(([n, label]) => `<button type="button" data-e="${n}" aria-label="${label} 아이콘 고르기">${ico(n)}</button>`).join("");
function paintPick() {
  const cur = pickFor === "new" ? newIcon : catDraft[pickFor]?.icon;
  $("cPickFor").textContent = pickFor === "new" ? "새 카테고리 아이콘 고르기" : `‘${catDraft[pickFor]?.name || ""}’ 아이콘 고르기`;
  [...$("cEmoji").children].forEach((b) => b.classList.toggle("on", b.dataset.e === cur));
  $("cNewIcon").innerHTML = ico(newIcon);
  $("cNewIcon").classList.toggle("on", pickFor === "new");
}
$("cEmoji").addEventListener("click", (e) => {
  const b = e.target.closest("[data-e]"); if (!b) return;
  if (pickFor === "new") newIcon = b.dataset.e;
  else { syncCats(); catDraft[pickFor].icon = b.dataset.e; paintCats(); }
  paintPick();
});
$("cNewIcon").addEventListener("click", () => { pickFor = "new"; paintCats(); paintPick(); });
$("cNewKind").addEventListener("click", (e) => {
  const b = e.target.closest("[data-kind]"); if (!b) return;
  newKind = b.dataset.kind;
  [...$("cNewKind").children].forEach((x) => x.setAttribute("aria-checked", String(x === b)));
});
// 편집 중인 아이: 아이를 바꾸면 그 아이 목록을 catWork 에 적어 두고, 저장할 때 한꺼번에 반영
let catWork = [], catKid = null, catGone = [], newScope = "me";
const draftFor = (kid) => catsFor(kid, catWork).map((c) => ({ key: c.key, name: c.name, icon: toIcon(c.icon), kind: c.kind, hidden: !!c.hidden }));
function paintCatKids() {
  $("cKids").hidden = kids.length < 2;
  $("cKids").innerHTML = kids.map((k) => `<button type="button" class="kid${kidSx(k)}${k.id === catKid ? " on" : ""}" data-ck="${esc(k.id)}">${esc(k.nick)}</button>`).join("");
  const nick = kids.find((k) => k.id === catKid)?.nick || "이 아이";
  $("cWho").hidden = kids.length < 2;
  $("cWho").textContent = `${nick}의 카테고리예요. 고치거나 추가하면 ${nick}에게만 적용돼요.`;
}
function openCats() {
  catWork = catList.map((c) => ({ ...c, icon: toIcon(c.icon), ...(c.per ? { per: JSON.parse(JSON.stringify(c.per)) } : {}), ...(c.only ? { only: [...c.only] } : {}) }));
  catKid = kids.some((k) => k.id === activeKid) ? activeKid : kids[0]?.id || null; catGone = []; newScope = "me";
  catDraft = draftFor(catKid);
  newIcon = "star"; pickFor = "new"; $("cNewName").value = "";
  paintCatKids(); paintCats(); paintPick();
  $("catsDialog").showModal();
}
// 지금 보고 있는 아이의 목록(catDraft)을 catWork 에 반영
function commitCats() {
  syncCats();
  // 안 쓰는 칸 중 기록이 하나도 없는 칸은 깨끗하게 없애요 (책장 칸·비공개 메모는 그대로)
  { const own = (j) => j.kid || kids[0]?.id || null; catDraft = catDraft.filter((c) => !c.hidden || LOCKED(c) || allJournal.some((j) => j.cat === c.key && (!catKid || own(j) === catKid))); }
  const kid = catKid, keep = new Set(catDraft.map((c) => c.key)), others = kids.filter((k) => k.id !== kid).map((k) => k.id);
  for (const c of catWork.filter((x) => kidOwns(x, kid) && !keep.has(x.key))) {
    catGone.push({ kid, key: c.key, name: catForKid(c, kid).name });
    if (!kid) { c.gone = true; continue; }
    if (c.per) delete c.per[kid];
    c.only = (Array.isArray(c.only) ? c.only : others).filter((id) => id !== kid);
  }
  catWork = catWork.filter((c) => !c.gone && (!Array.isArray(c.only) || c.only.length));
  catDraft.forEach((d, i) => {
    let c = catWork.find((x) => x.key === d.key);
    if (!c) { c = { key: d.key, icon: d.icon, name: d.name.trim(), kind: d.kind, ...(d.scope === "me" && kid ? { only: [kid] } : {}) }; catWork.push(c); }
    if (!kid) { Object.assign(c, { name: d.name.trim(), icon: d.icon, hidden: !!d.hidden }); return; }
    const p = { o: i };
    if (d.name.trim() !== c.name) p.name = d.name.trim();
    if (d.icon !== toIcon(c.icon)) p.icon = d.icon;
    if (!!d.hidden !== !!c.hidden) p.hidden = !!d.hidden;
    c.per = { ...(c.per || {}), [kid]: p };
  });
}
$("cKids").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ck]"); if (!b || b.dataset.ck === catKid) return;
  if (catDraft.some((c) => !c.name.trim())) { toast("이름이 빈 카테고리가 있어요"); return; }
  commitCats();
  catKid = b.dataset.ck; catDraft = draftFor(catKid); pickFor = "new";
  paintCatKids(); paintCats(); paintPick();
});

function syncCats() {
  document.querySelectorAll("#cList li[data-i], #cOff li[data-i]").forEach((li) => { const c = catDraft[Number(li.dataset.i)]; if (c) c.name = li.querySelector(".nm-in").value; });
}
// 카테고리 편집 (v245): 버튼 없이 ≡를 잡고 끌어서 순서 바꾸기 · "안 쓰는 칸"으로 빼기 (기록은 남아요)
const catRow = (c, i) => `<li data-i="${i}" class="${c.key === "secret" ? "secret" : ""}" title="${KIND_NAME[c.kind] || ""}">
    <button type="button" class="ic-btn${pickFor === i ? " on" : ""}" data-ic aria-label="${esc(c.name)} 아이콘 바꾸기">${ico(c.icon, "", catColor(c))}</button>
    <input class="nm-in" value="${esc(c.name)}" maxlength="8" aria-label="카테고리 이름" />
    ${c.key === "secret" ? `<span class="c-only">🔒 나만 봐요</span>` : ""}
    ${c.hidden && !LOCKED(c) ? `<button type="button" class="c-rm" data-rm aria-label="${esc(c.name)} 지우기" title="지우기">✕</button>` : ""}
    <span class="dh" aria-label="${esc(c.name)} 끌어서 옮기기" role="button" tabindex="-1">≡</span>
  </li>`;
function paintCats() {
  const on = [], off = [];
  catDraft.forEach((c, i) => (c.hidden ? off : on).push(catRow(c, i)));
  $("cList").innerHTML = on.join("");
  $("cOff").innerHTML = off.join("");
  $("cOffBox").classList.toggle("empty", !off.length);
}
// 끌기: ≡를 잡았을 때만 (화면 넘기기와 헷갈리지 않게)
{
  let drag = null;
  const lists = () => [$("cList"), $("cOff")];
  const finish = () => {
    if (!drag) return;
    const { li } = drag; li.classList.remove("dragging"); li.style.transform = "";
    drag = null; document.body.classList.remove("cat-dragging");
    syncCats();
    const order = [...$("cList").children, ...$("cOff").children].map((x) => ({ c: catDraft[Number(x.dataset.i)], off: x.parentElement.id === "cOff" }));
    catDraft = order.map(({ c, off }) => ({ ...c, hidden: off }));
    pickFor = "new"; paintCats(); paintPick();
  };
  $("catsDialog").addEventListener("pointerdown", (e) => {
    const h = e.target.closest(".dh"); if (!h) return;
    e.preventDefault();
    const li = h.closest("li"); drag = { li, y: e.clientY, secret: li.classList.contains("secret") };
    li.classList.add("dragging"); document.body.classList.add("cat-dragging");
    h.setPointerCapture?.(e.pointerId);
  });
  $("catsDialog").addEventListener("pointermove", (e) => {
    if (!drag) return;
    e.preventDefault();
    const { li } = drag;
    // 끝에 가까우면 창을 스크롤
    const sc = $("catsDialog").querySelector(".sheet"), r = sc.getBoundingClientRect();
    if (e.clientY < r.top + 60) sc.scrollTop -= 12; else if (e.clientY > r.bottom - 60) sc.scrollTop += 12;
    // 손가락 아래 줄 찾기
    li.style.visibility = "hidden";
    const el = document.elementFromPoint(e.clientX, e.clientY);
    li.style.visibility = "";
    const over = el?.closest?.("#cList li, #cOff li"), box = el?.closest?.("#cOffBox, #cList");
    if (over && over !== li) {
      if (drag.secret && over.parentElement.id === "cOff") return;
      const b = over.getBoundingClientRect();
      over.parentElement.insertBefore(li, e.clientY < b.top + b.height / 2 ? over : over.nextSibling);
    } else if (!over && box) {
      const ul = box.id === "cOffBox" ? $("cOff") : $("cList");
      if (drag.secret && ul.id === "cOff") return;
      if (li.parentElement !== ul) ul.appendChild(li);
    }
    $("cOffBox").classList.toggle("empty", !$("cOff").children.length);
  }, { passive: false });
  $("catsDialog").addEventListener("pointerup", finish);
  $("catsDialog").addEventListener("pointercancel", finish);
}
const catClick = (e) => {
  const b = e.target.closest("button"); if (!b) return;
  syncCats();
  const i = Number(b.closest("li").dataset.i);
  if (b.hasAttribute("data-ic")) { pickFor = i; paintCats(); paintPick(); return; }
  if (b.dataset.mv) { const j = i + Number(b.dataset.mv); [catDraft[i], catDraft[j]] = [catDraft[j], catDraft[i]]; if (pickFor === i) pickFor = j; else if (pickFor === j) pickFor = i; }
  else if (b.hasAttribute("data-hide")) catDraft[i].hidden = !catDraft[i].hidden;
  else if (b.hasAttribute("data-rm")) { const nm = catDraft[i].name; catDraft.splice(i, 1); pickFor = "new"; toast(`‘${nm}’을(를) 뺐어요. 저장을 누르면 지워져요`); } // v399: 안 쓰는 칸에서 지우기
  paintCats(); paintPick();
};
$("cList").addEventListener("click", catClick); $("cOff").addEventListener("click", catClick);
$("cAdd").addEventListener("click", () => {
  syncCats();
  const name = $("cNewName").value.trim();
  if (!name) { toast("새 카테고리 이름을 적어 주세요"); $("cNewName").focus(); return; }
  const same = catDraft.find((c) => c.name.trim() === name);
  if (same) { toast(same.hidden && !LOCKED(same) ? "안 쓰는 칸에 같은 이름이 있어요. ✕로 지우고 다시 만들어 주세요" : "같은 이름이 있어요", 3500); return; }
  catDraft.push({ key: "c_" + uid().replace(/-/g, "").slice(0, 10), icon: newIcon, name, kind: newKind, scope: "me" });
  newIcon = "star"; pickFor = "new"; $("cNewName").value = "";
  paintCats(); paintPick();
  toast(`‘${name}’을(를) 추가했어요. 저장을 눌러 주세요`);
});
$("cSave").addEventListener("click", () => {
  syncCats();
  if (catDraft.some((c) => !c.name.trim())) { toast("이름이 빈 카테고리가 있어요"); return; }
  const snap = JSON.stringify({ catWork, catGone });
  commitCats();
  // 아이마다 지운 카테고리 → 그 아이의 그 카테고리 기록만 지움
  const ownKid = (j) => j.kid || kids[0]?.id || null;
  const hit = (j) => catGone.some((g) => g.key === j.cat && (!g.kid || g.kid === ownKid(j)));
  if (catGone.length) {
    saveJournal();
    const n = allJournal.filter(hit).length;
    const label = catGone.map((g) => `${g.name}${g.kid && kids.length > 1 ? `(${kids.find((k) => k.id === g.kid)?.nick || "자녀"})` : ""}`).join(", ");
    if (n && !confirm(`${label} 카테고리를 지우면 그 아이의 기록 ${n}개도 함께 지워져요. 되돌릴 수 없어요.\n지울까요?`)) {
      ({ catWork, catGone } = JSON.parse(snap)); return;
    }
    allJournal = allJournal.filter((j) => !hit(j));
    writeAll(); viewJournal();
  }
  catList = catWork.map((c) => ({ ...c, name: c.name.trim() }));
  saveCats(); refreshCats();
  $("catsDialog").close("saved");
  render();
  toast("카테고리를 저장했어요");
});

// ---------- 설정 ----------
// 카카오 계정 연결 (v246)
function paintKakaoLink(on = null) {
  const row = $("setKakao"); row.hidden = !AUTH.user || AUTH.offline || PEEK;
  if (row.hidden) return;
  if (on === null) { sync.linked("kakao").then((v) => paintKakaoLink(v)).catch(() => {}); return; }
  row.classList.toggle("done", on); row.disabled = on;
  $("setKakaoTxt").textContent = on ? "연결됐어요 · '카카오로 시작하기'로 이 계정에 들어와요" : "한 번 연결해 두면 '카카오로 시작하기'로 이 계정에 들어와요";
  $("setKakaoGo").textContent = on ? "✓" : "연결 ›";
}
// v398: 이메일로만 가입한 회원에게 홈에서 한 번 — 카카오 연결해 두기 (연결 없이 카카오를 누르면 빈 새 계정이 생겨서)
const KK_TIP = "kbc:kkTip";
function kakaoTip() {
  if (!AUTH.user || PEEK || AUTH.offline || !sync.myNick()) return;
  try { if (localStorage.getItem(KK_TIP)) return; } catch { return; }
  const pv = sync.myProviders(); if (!pv.includes("email") || pv.includes("kakao")) return;
  sync.linked("kakao").then((on) => { if (on) { try { localStorage.setItem(KK_TIP, "1"); } catch {} return; } $("kkTip").hidden = false; }).catch(() => {});
}
setTimeout(kakaoTip, 6000);
$("kkTipNo").addEventListener("click", () => { $("kkTip").hidden = true; try { localStorage.setItem(KK_TIP, "1"); } catch {} });
$("kkTipGo").addEventListener("click", async () => {
  if (!confirm("카카오로 잠깐 갔다가 돌아와요.\n지금 로그인한 계정에 카카오 계정을 연결할까요?")) return;
  try { localStorage.setItem(KK_TIP, "1"); } catch {}
  try { await sync.linkWith("kakao"); } catch { toast("연결하지 못했어요. 설정에서 다시 해 주세요", 3000); }
});
// v268: 카카오로만 가입한 계정에 이메일 로그인도 켜기
let mailCur = "";
function paintMailLogin() {
  const row = $("setMail"); row.hidden = true;
  if (!AUTH.user || AUTH.offline || PEEK) return;
  sync.loginInfo().then((x) => { if (x && !x.hasEmail) { row.hidden = false; mailCur = x.email; } }).catch(() => {});
}
$("setMail").addEventListener("click", () => {
  $("mlEmail").value = mailCur; $("mlPw").value = ""; $("mlPw2").value = "";
  $("mlNote").hidden = true;
  $("mailDialog").showModal();
});
$("mlEmail").addEventListener("input", () => { $("mlNote").hidden = $("mlEmail").value.trim().toLowerCase() === mailCur.toLowerCase(); });
$("mailForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("mlEmail").value.trim(), pw = $("mlPw").value;
  if (pw.length < 6) { toast("비밀번호는 6자 이상으로 정해 주세요"); return; }
  if (pw !== $("mlPw2").value) { toast("두 비밀번호가 달라요. 한 번 더 확인해 주세요"); return; }
  $("mlSave").disabled = true;
  try {
    const r = await sync.setEmailLogin(email, pw);
    $("mailDialog").close();
    if (r.confirm) alert(`${r.email} 로 확인 메일을 보냈어요.\n메일의 버튼을 누르면 그 다음부터 이메일과 비밀번호로도 로그인할 수 있어요.\n(메일이 안 보이면 스팸함도 봐 주세요)`);
    else alert(`이제 ${r.email} 과 방금 정한 비밀번호로도 로그인할 수 있어요.\n'카카오로 시작하기'도 그대로 돼요.`);
    paintMailLogin();
  } catch (err) {
    const m = String(err?.message || "");
    toast(/already|registered|exists/i.test(m) ? "그 이메일로 가입한 계정이 이미 있어요. 다른 이메일을 쓰거나 게시판으로 알려 주세요" : /weak|password/i.test(m) ? "비밀번호를 조금 더 길게 정해 주세요" : "지금은 켜지 못했어요. 잠시 뒤 다시 해 주세요", 4500);
  }
  $("mlSave").disabled = false;
});
// v255: 친구에게 알리기 — 휴대폰 공유 창(카톡·문자 등)을 열고, 안 되는 곳(컴퓨터 등)은 주소 복사
$("setShare").addEventListener("click", async () => {
  sync.pickLogAdd("share"); // v433: 친구에게 알리기 누른 수 세기
  const url = location.origin + "/";
  const data = { title: "바나나북코드", text: "함께 읽고 함께 키워요 — 바코드로 쉽게 남기는 아이 독서기록, 바나나북코드", url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch (e) { if (e?.name === "AbortError") return; }
  }
  if (copyNow(url)) { toast("주소를 복사했어요. 카톡이나 문자에 붙여 넣어 보내 주세요", 3500); return; }
  try { await navigator.clipboard.writeText(url); toast("주소를 복사했어요. 카톡이나 문자에 붙여 넣어 보내 주세요", 3500); }
  catch { toast(url, 6000); }
});
$("setKakao").addEventListener("click", async () => {
  if ($("setKakao").disabled) return;
  if (!confirm("카카오로 잠깐 갔다가 돌아와요.\n지금 로그인한 계정에 카카오 계정을 연결할까요?")) return;
  try { await sync.linkWith("kakao"); } catch { toast("연결하지 못했어요. 잠시 뒤에 다시 해 주세요", 3000); }
});
// 카카오에서 돌아왔는데 이미 다른 계정에 쓰인 카카오면 알려 줘요
{ const q = new URLSearchParams(location.hash.slice(1) + "&" + location.search.slice(1));
  if (q.get("error_code") === "identity_already_exists" || /already linked/i.test(q.get("error_description") || "")) {
    setTimeout(() => toast("이 카카오 계정은 이미 다른 바나나북코드 계정에 쓰이고 있어요. bananabookcode@gmail.com 으로 알려 주세요", 6000), 800);
    history.replaceState(null, "", location.pathname);
  } }
const EXPORT_KEY = "kbc:lastExport";
function openSettings() {
  const last = store.getItem(EXPORT_KEY);
  $("lastExport").textContent = last ? `마지막으로 내려받은 날: ${last}` : "모든 자녀의 기록을 파일 하나(ZIP)로 저장해요";
  $("acctEmail").textContent = sync.currentEmail() ? `${sync.currentEmail()} 로 로그인했어요${AUTH.offline ? " (지금은 인터넷 없음)" : ""}` : "";
  $("setPrivate").checked = !sync.getPublic();
  $("setNickTxt").textContent = sync.myNick() ? `${sync.myNick()} · 게시판에 이 이름으로 보여요` : "게시판에서 쓸 이름을 정해 주세요";
  $("setAdmin").hidden = !sync.amAdmin();
  paintKakaoLink(); paintMailLogin();
  $("settingsDialog").showModal();
}
$("setPrivate").addEventListener("change", async (e) => {
  const priv = e.target.checked;
  try { await sync.setPublic(!priv); toast(priv ? "이제 나만 볼 수 있어요 🔒" : "이제 다른 사람도 구경할 수 있어요 👀"); }
  catch { e.target.checked = !priv; toast("바꾸지 못했어요. 인터넷 연결을 확인해 주세요"); }
});
$("setLogout").addEventListener("click", async () => {
  if (!confirm("로그아웃할까요?\n기록은 계정에 남아 있어서 다시 로그인하면 그대로 보여요.")) return;
  try { await sync.signOut(); location.replace(location.pathname); }
  catch (err) { toast(err.message === "unsynced" ? "아직 계정에 올라가지 않은 기록이 있어요. 인터넷에 연결한 뒤 다시 해 주세요" : "로그아웃하지 못했어요. 인터넷 연결을 확인해 주세요", 4000); }
});

// ---------- 둘러보기 (공개한 다른 집 책장) ----------
let browseLoaded = false;
const peekCache = new Map(); // 친구 기록을 미리 받아 두기 → 누르면 바로 보임
function prefetchPeek(u) {
  if (!peekCache.has(u)) peekCache.set(u, sync.fetchUser(u).catch(() => { peekCache.delete(u); return null; }));
  return peekCache.get(u);
}
// 엄마 얼굴 (안 고른 사람은 별명 첫 글자)
const AV_RE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/avatars\/[0-9A-Za-z-]+\/[0-9A-Za-z_.-]+$/;
const facePhoto = (face) => (face && typeof face.p === "string" && AV_RE.test(face.p) ? face.p : "");
function avatar(nick, face, cls = "av") {
  const ph = facePhoto(face);
  if (ph) return `<span class="${cls} av-ph"><img src="${esc(ph)}" alt="" loading="lazy"></span>`;
  if (validFace(face)) return `<span class="${cls}">${faceSvg(face)}</span>`;
  const n = String(nick || "?");
  const i = [...n].reduce((a, ch) => a + ch.codePointAt(0), 0) % FACE_COLORS.length;
  return `<span class="${cls} av-txt" style="background:${FACE_COLORS[i]}">${esc([...n][0].toUpperCase())}</span>`;
}
const agoDay = (iso) => {
  const n = dayDiff(localDay(new Date(iso)), localDay());
  return n <= 0 ? "오늘 기록" : n === 1 ? "어제 기록" : n < 30 ? `${n}일 전 기록` : "한 달 넘게 쉬는 중";
};
const isMutual = (uid) => follows.has(uid) && followers.has(uid);
const momRow = (m, nbMark = true) => `<li><button type="button" class="nb-face${isMutual(m.user_id) ? " mu" : follows.has(m.user_id) ? " nb" : ""}" data-u="${esc(m.user_id)}" title="${esc(m.nick)}">${avatar(m.nick, m.face, "av nb-av")}<small>${esc(m.nick)}</small>${m.tag ? `<small class="nb-tag">${esc(m.tag)}</small>` : ""}</button></li>`;
let follows = new Map(), followsLoaded = false, momOffset = 0, followers = new Set();
async function renderBrowse() {
  $("browseWrap").hidden = !!(PEEK || !AUTH.user || AUTH.offline);
  if ($("browseWrap").hidden) return;
  if (browseLoaded) return;
  browseLoaded = true;
  $("nbList").innerHTML = `<li class="muted">불러오는 중…</li>`;
  try {
    const nb = await sync.myFollows();
    follows = new Map(nb.map((m) => [m.user_id, m])); followsLoaded = true;
    nb.forEach((m) => momCache.set(m.user_id, { ...momCache.get(m.user_id), ...m }));
    paintFollows();
    // v377: 이웃 6집을 미리 다 받아 두던 것 없앰 (한 집 수십~수백 KB) — 누르는 순간(pointerdown)에 받기 시작해요
  } catch {
    browseLoaded = false;
    $("nbList").innerHTML = `<li class="muted">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</li>`;
  }
}
// 내 이웃: 소식 화면에는 한 줄만 (휴대폰 5명 · 컴퓨터 10명), 나머지는 "이웃 전체 보기" 화면에서 찾기 · 쪽 넘기기
const nbSorted = () => [...follows.values()].sort((a, b) => isMutual(b.user_id) - isMutual(a.user_id));
function paintFollows() {
  const all = nbSorted(), n1 = WIDE.matches ? 14 : 6; // v311: 동그라미를 작게 해서 한 줄에 더 (컴퓨터 14 · 휴대폰 6)
  $("nbList").innerHTML = all.slice(0, n1).map((m) => momRow({ ...m, updated_at: null }, false)).join("")
    || `<li class="muted">아직 이웃이 없어요. 위의 학년이나 같은 책으로 친구를 찾아 이웃으로 추가해 보세요.</li>`;
  $("nbAll").hidden = !all.length;
  $("nbAll").innerHTML = `전체 보기 (${all.length}) ›`; // v311: 「내 이웃」 제목 오른쪽 작은 글씨
  if ($("nbPage").open) paintNbPage();
}
// 이웃 취소 (한 곳에서만): 물어보고 빼기. 뺐으면 true
async function dropFollow(uid, nick) {
  if (!confirm(`${nick || "이 회원"}님을 이웃에서 뺄까요?${isMutual(uid) ? "\n서로 이웃이 풀려서 「서로 이웃만」 글을 서로 볼 수 없게 돼요." : ""}\n상대에게 알림은 가지 않아요.`)) return false;
  try { await sync.setFollow(uid, false); } catch { toast("바꾸지 못했어요. 인터넷 연결을 확인해 주세요"); return false; }
  follows.delete(uid); browseLoaded = false; toast("이웃에서 뺐어요");
  if (!document.querySelector('.tab[data-tab="stats"]').hidden) renderBrowse();
  return true;
}
let nbpF = "all", nbpPg = 1, nbpEd = false;
function paintNbPage() {
  const all = nbSorted(), mu = all.filter((m) => isMutual(m.user_id)), q = nT($("nbpQ").value);
  $("nbpHead").textContent = `내 이웃 ${all.length}명`; $("nbpEd").textContent = nbpEd ? "완료" : "편집"; $("nbpEd").hidden = !all.length;
  [...$("nbpSeg").children].forEach((b) => { b.setAttribute("aria-checked", String(b.dataset.f === nbpF)); b.textContent = b.dataset.f === "mu" ? `♥ 서로 이웃 ${mu.length}` : `전체 ${all.length}`; });
  let l = nbpF === "mu" ? mu : all;
  if (q) l = l.filter((m) => nT(m.nick).includes(q));
  const per = WIDE.matches ? 20 : 15, pages = Math.max(1, Math.ceil(l.length / per));
  nbpPg = Math.min(Math.max(1, nbpPg), pages);
  $("nbpPg").innerHTML = pagerHtml(nbpPg, pages);
  $("nbpList").innerHTML = l.slice((nbpPg - 1) * per, nbpPg * per).map((m) => { const h = momRow({ ...m, updated_at: null }, false); return nbpEd ? h.replace(/<\/li>\s*$/, `<button type="button" class="nb-x" data-x="${esc(m.user_id)}" data-n="${esc(m.nick || "")}">이웃 취소</button></li>`) : h; }).join("")
    || `<li class="muted">${q ? "찾는 이웃이 없어요" : "아직 서로 이웃이 없어요"}</li>`;
}
$("nbpEd").addEventListener("click", () => { nbpEd = !nbpEd; paintNbPage(); });
$("nbAll").addEventListener("click", () => { nbpF = "all"; nbpPg = 1; nbpEd = false; $("nbpQ").value = ""; paintNbPage(); $("nbPage").showModal(); $("nbPage").scrollTop = 0; });
$("nbpClose").addEventListener("click", () => $("nbPage").close());
$("nbpSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { nbpF = b.dataset.f; nbpPg = 1; paintNbPage(); } });
{ let t; $("nbpQ").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { nbpPg = 1; paintNbPage(); }, 200); }); }
$("nbpPg").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (!b || b.disabled) return; nbpPg = Number(b.dataset.p); paintNbPage(); $("nbPage").scrollTop = 0; });
$("nbpList").addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-u]"); if (b) prefetchPeek(b.dataset.u); });
$("nbpList").addEventListener("click", async (e) => { const x = e.target.closest("[data-x]"); if (x) { x.disabled = true; if (await dropFollow(x.dataset.x, x.dataset.n)) paintNbPage(); else x.disabled = false; return; } const b = e.target.closest("[data-u]"); if (!b) return; $("nbPage").close(); openMom(b.dataset.u); });
WIDE.addEventListener("change", () => { if (followsLoaded) paintFollows(); });

// ---------- 친구 찾기 칩: 학년 · 같은 책 읽은 친구 ----------
let momGrade = -1, momMode = "", momOffset2 = 0;
function closeMomRes() {
  momMode = ""; momGrade = -1;
  $("momRes").hidden = true; $("gradePick").hidden = true;
  $("chipGrade").setAttribute("aria-expanded", "false"); $("chipGrade").classList.remove("on"); $("chipGradeTx").textContent = "";
  $("chipSame").setAttribute("aria-pressed", "false");
}
function showMomRes(title) {
  $("momRes").hidden = false; $("momResTitle").textContent = title;
  $("momResList").innerHTML = `<li class="muted">찾는 중…</li>`; $("momResMore").hidden = true;
}
$("chipGrade").addEventListener("click", () => {
  const open = $("gradePick").hidden;
  $("gradePick").hidden = !open; $("chipGrade").setAttribute("aria-expanded", String(open));
  if (!open) return;
  const mine = new Set(kids.map(gradeIdx).filter((i) => i >= 0));
  $("gradePick").innerHTML = GRADES.slice(0, -1).map((g, i) => `<button type="button" data-g="${i}" class="${mine.has(i) ? "mine" : ""}${i === momGrade ? " on" : ""}">${g}</button>`).join("")
    + (mine.size ? `<small>● 우리 아이 학년</small>` : "");
});
$("gradePick").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-g]"); if (!b) return;
  const g = Number(b.dataset.g);
  closeMomRes();
  momMode = "grade"; momGrade = g; momOffset2 = 0;
  $("chipGrade").classList.add("on"); $("chipGradeTx").textContent = ` · ${GRADES[g]}`;
  showMomRes(`${GRADES[g]} 아이가 있는 집`);
  try { addRes(await sync.momsByGrade(g, schoolYear(), 0), g); } catch { $("momResList").innerHTML = `<li class="muted">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</li>`; }
});
function addRes({ list, more }, g) {
  if (momMode !== "grade" || g !== momGrade) return;
  if (!momOffset2) $("momResList").innerHTML = "";
  momOffset2 += 20;
  list.forEach((m) => momCache.set(m.user_id, m));
  $("momResList").insertAdjacentHTML("beforeend", list.map((m) => momRow({ ...m, updated_at: null })).join("")); // 최근에 기록한 집이 먼저 (날짜 표시는 안 함)
  if (!$("momResList").children.length) $("momResList").innerHTML = `<li class="muted">아직 ${GRADES[g]} 아이가 있는 공개 책장이 없어요.</li>`;
  $("momResMore").hidden = !more;
}
$("momResMore").addEventListener("click", async () => {
  $("momResMore").disabled = true;
  try { addRes(await sync.momsByGrade(momGrade, schoolYear(), momOffset2), momGrade); } catch { toast("불러오지 못했어요. 인터넷 연결을 확인해 주세요"); }
  $("momResMore").disabled = false;
});
$("chipSame").addEventListener("click", async () => {
  if (momMode === "same") { closeMomRes(); return; }
  closeMomRes();
  momMode = "same"; $("chipSame").setAttribute("aria-pressed", "true");
  const k = kidNow();
  showMomRes(`${k ? k.nick + " 책장과" : "우리 책장과"} 같은 책을 읽은 친구`);
  const isbns = [...new Set(records.map((r) => r.isbn).filter((i) => i && /^\d{10,13}$/.test(i)))].slice(0, 500);
  if (!isbns.length) { $("momResList").innerHTML = `<li class="muted">책을 먼저 기록하면 같은 책을 읽은 친구를 찾아 드려요.</li>`; return; }
  try {
    const list = await sync.momsSameBooks(isbns);
    if (momMode !== "same") return;
    list.forEach((m) => momCache.set(m.user_id, m));
    $("momResList").innerHTML = list.map((m) => momRow({ ...m, tag: `같은 책 ${m.n}권` })).join("") || `<li class="muted">아직 같은 책을 읽은 공개 책장이 없어요.</li>`;
  } catch { $("momResList").innerHTML = `<li class="muted">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</li>`; }
});
$("momResClose").addEventListener("click", closeMomRes);
let momQT = 0;
$("momQ").addEventListener("input", () => {
  clearTimeout(momQT);
  const q = $("momQ").value.trim();
  $("momMain").hidden = !!q; $("momFound").hidden = !q;
  if (!q) return;
  $("momFound").innerHTML = `<li class="muted">찾는 중…</li>`;
  momQT = setTimeout(async () => {
    try {
      const list = await sync.searchMoms(q);
      if ($("momQ").value.trim() !== q) return;
      list.forEach((m) => momCache.set(m.user_id, m));
      $("momFound").innerHTML = list.length ? list.map(momRow).join("") : `<li class="muted">"${esc(q)}" 별명을 찾지 못했어요</li>`;
    } catch { $("momFound").innerHTML = `<li class="muted">찾지 못했어요. 인터넷 연결을 확인해 주세요.</li>`; }
  }, 350);
});
for (const id of ["momResList", "momFound", "nbList"]) {
  $(id).addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-u]"); if (b) prefetchPeek(b.dataset.u); });
  $(id).addEventListener("click", (e) => { const b = e.target.closest("[data-u]"); if (b) openMom(b.dataset.u); });
}
// 앱을 다시 열지 않고 화면만 친구 책장으로 바꾸기 (구경하는 동안은 휴대폰에 아무것도 저장하지 않음)
function enterPeek(data, kid, uid = null, who = null) {
  PEEK_UID = uid;
  $("peekWho").innerHTML = who?.nick ? `${avatar(who.nick, who.face, "av xs")}<span><b>${esc(who.nick)}</b>님 책장 구경 중</span>` : "👀 다른 집 책장 구경 중 · 보기만 할 수 있어요";
  fillMem(data, kid);
  PEEK = data; store = memStore;
  loadState();
  document.body.classList.add("peek"); $("peekBar").hidden = false;
  renderKids(); render(); go("shelf"); // v466: 구경은 내 책장 탭에서
}
function exitPeek() {
  if (PARAMS.get("peek")) { location.href = "/#stats"; return; } // 주소로 들어온 구경은 다시 열기
  PEEK = null; PEEK_UID = null; store = localStore; mem.clear(); memObj.clear();
  loadState();
  document.body.classList.remove("peek"); $("peekBar").hidden = true;
  popAt = 0; nbAt = 0; snAt = 0; // 구경하는 동안 숨겼던 홈의 인기글·요즘 책 읽는 집을 돌아오면 바로 다시 그림
  renderKids(); render(); go("stats");
}
$("peekBack").addEventListener("click", exitPeek);
$("gearBtn").addEventListener("click", openSettings);
$("setKids").addEventListener("click", () => { $("settingsDialog").close("away"); openKids(false); });
$("setCats").addEventListener("click", () => { if (PEEK) return; $("settingsDialog").close("away"); openCats(); });
// 포트폴리오 카테고리 편집은 포트폴리오 화면에서 (제목 옆 · 날짜 창의 카테고리 옆)
$("portCats").addEventListener("click", () => { if (!PEEK) openCats(); });
$("dayCatsEdit").addEventListener("click", () => { if (PEEK) return; $("dayDialog").close(); openCats(); });
$("setExport").addEventListener("click", () => { exportAll(); });
$("setImport").addEventListener("click", () => $("importFile").click());

// ---------- 내 기록 내려받기 / 다시 올리기 ----------
const BACKUP_FORMAT = "banana-bookcode-backup", BACKUP_VERSION = 1;
const ABOUT = {
  "이 파일은": "바나나북코드(아이 독서기록 앱)의 모든 기록을 담은 보관용 파일이에요. 앱의 '설정 → 기록 파일 다시 올리기'로 복원할 수 있어요.",
  kids: "자녀 목록. id, nick(닉네임), grade(학년 번호: 0=3세 … 4=7세, 5=초1 … 10=초6, 11=중1 … 13=중3, 14=고1 … 16=고3, 17=졸업), gradeYear(그 학년이었던 학년도, 3월 시작), sex(m=남아, f=여아, 없으면 안 고름). 지금 학년 = grade + (올해 학년도 - gradeYear)",
  categories: "포트폴리오 카테고리. kind: book=책장(한글책/영어책), focus=집중듣기(책+시간), time=한 것+시간, note=메모. hidden=숨김",
  records: "책 기록(책 한 권 = 1개). kid=자녀 id, shelf: ko 한글책 / en 영어책 / focus 집중듣기. sessions=읽은 날(day, YYYY-MM-DD)마다 읽은 쪽(from~to)과 집중듣기 시간(minutes, 분), round=몇 번째 읽기였는지(없으면 1). round=지금 몇 번째 읽는 중인지, finishes=끝까지 읽은 회차와 날짜 목록(읽은 횟수), totalPages=전체 쪽수, done=지금 회차를 끝까지 읽음, score=별점(1~5), note=독후활동 글, bonusRounds=독후활동 포인트(+50)를 받은 회차, category=분야",
  journal: "포트폴리오 하루 기록. kid=자녀 id, day=날짜, cat=카테고리 key, what=한 것, minutes=시간(분), text=메모(일기), photos=사진 보관함 경로 목록(사진 파일은 이 백업에 들어 있지 않고 계정 보관함에 있어요), files=메모에 붙인 문서 파일 목록(name 이름, size 크기, path 보관함 경로)",
  "포인트 규칙": "읽은 쪽수 1쪽 = 1점, 독후활동을 쓰면 +50점. 스탬프는 끝까지 읽은 책 1권에 1개, 한 판은 기본 50개(아이마다 kids[].stampPlan으로 칸 수를 바꿀 수 있음)",
};
const plainDay = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 (${"일월화수목금토"[new Date(y, m - 1, d).getDay()]})`;
};
function backupData() {
  saveRecords(); saveJournal();
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, app: "바나나북코드", site: location.origin, exportedAt: new Date().toISOString(),
    about: ABOUT, kids, categories: catList, records: allRecords.map(({ srcLevel, ...r }) => r), journal: allJournal };
}
function diaryHtml(d) {
  const catOf = Object.fromEntries(d.categories.map((c) => [c.key, c]));
  const shelfLabel = { ko: "📕 한글책", en: "📘 영어책", focus: "👂 집중듣기" };
  const list = d.kids.length ? d.kids : [{ id: undefined, nick: "기록" }];
  const body = list.map((k) => {
    const recs = d.records.filter((r) => r.kid === k.id || (!r.kid && k === list[0]));
    const jr = d.journal.filter((j) => j.kid === k.id || (!j.kid && k === list[0]));
    const days = {};
    const add = (day, html) => (days[day] ||= []).push(html);
    for (const r of recs) for (const s of r.sessions) add(s.day, `<li>${shelfLabel[shelfOf(r)] || BK_C} <b>${esc(r.title)}</b> · ${esc(sessionText(s))}</li>`);
    for (const j of jr) {
      const c0 = catOf[j.cat], c = c0 ? { ...c0, ...(c0.per?.[k.id] || {}) } : { icon: "", name: j.cat };
      add(j.day, `<li>${ICON_EMOJI[toIcon(c.icon)] || "•"} ${esc(c.name)}${j.what ? ` · <b>${esc(j.what)}</b>` : ""}${j.minutes ? ` · ${fmtMin(j.minutes)}` : ""}${plainText(j.text) ? `<div class="memo">${esc(plainText(j.text))}</div>` : ""}${j.photos?.length ? `<div class="memo">📷 사진 ${j.photos.length}장 (앱에서 볼 수 있어요)</div>` : ""}</li>`);
    }
    const rr = recs.filter((r) => shelfOf(r) !== "focus"), foMin = recs.reduce((a, r) => a + (shelfOf(r) === "focus" ? minsOf(r) : 0), 0) + jr.filter((j) => j.cat === "focus").reduce((a, j) => a + (j.minutes || 0), 0);
    const pages = rr.reduce((a, r) => a + pagesOf(r), 0), pts = rr.reduce((a, r) => a + pointsOf(r), 0);
    const foPg = recs.filter(isFo).reduce((a, r) => { const p = pagesOf(r); return a + (p || (r.totalPages ? r.totalPages * Math.max(timesRead(r), r.done ? 1 : 0) : 0)); }, 0); // v411: 통계 화면과 같은 규칙
    return `<section><h2>🍌 ${esc(k.nick)}${gradeOf(k) ? " " + gradeOf(k) : ""}</h2>
      <p class="sum">책 ${rr.length}권 · 끝까지 읽은 횟수 ${rr.reduce((a, r) => a + (r.finishes || []).length, 0)}번 · ${pages.toLocaleString()}쪽 · 독서 포인트 ${pts.toLocaleString()}점${foMin || foPg ? ` · 집중듣기 ${[foPg && foPg.toLocaleString() + "쪽", foMin && fmtMin(foMin)].filter(Boolean).join(" · ")}` : ""}</p>
      <h3>📅 날짜별 기록</h3>
      ${Object.keys(days).sort().reverse().map((day) => `<div class="day"><h4>${plainDay(day)}</h4><ul>${days[day].join("")}</ul></div>`).join("") || "<p>기록이 없어요</p>"}
      <h3>${BK_C} 읽은 책</h3>
      ${recs.length ? `<table><thead><tr><th>책</th><th>책장 · 분야</th><th>읽은 쪽</th><th>별점</th><th>내 생각</th></tr></thead><tbody>
      ${recs.map((r) => `<tr><td>${r.cover ? `<img ${cvAttr(r.cover, r.isbn)} alt="">` : ""}<b>${esc(r.title)}</b><br><small>${esc(r.authors || "")}</small></td>
        <td>${shelfLabel[shelfOf(r)] || ""}${r.category ? `<br><small>${esc(r.category)}</small>` : ""}</td>
        <td>${readTo(r)}${r.totalPages ? ` / ${r.totalPages}` : ""}쪽${r.done ? " ✅" : ""}${minsOf(r) ? `<br>${isFo(r) ? "🎧" : "⏱"} ${fmtMin(minsOf(r))}` : ""}</td>
        <td>${r.score ? "★".repeat(r.score) : ""}</td><td class="memo">${esc(r.note || "")}</td></tr>`).join("")}</tbody></table>` : "<p>아직 읽은 책이 없어요</p>"}
    </section>`;
  }).join("");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>바나나북코드 기록장</title><style>
body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;max-width:820px;margin:0 auto;padding:24px 18px;color:#15161A;line-height:1.6}
h1{margin:0}.sub{color:#7C7F8A;margin:4px 0 24px}section{margin-bottom:40px;page-break-after:always}
h2{border-bottom:3px solid #CFF53A;padding-bottom:4px}.sum{background:#F4F5F8;border-radius:12px;padding:10px 14px}
.day{break-inside:avoid;margin-bottom:12px}h4{margin:14px 0 4px;color:#3E7CB1}ul{margin:0;padding-left:20px}
.memo{white-space:pre-line;color:#3A3C44}table{border-collapse:collapse;width:100%;font-size:14px}
th,td{border-bottom:1px solid #E7E8EE;padding:8px 6px;text-align:left;vertical-align:top}
td img{width:42px;float:left;margin-right:8px;border-radius:4px}tr{break-inside:avoid}
</style></head><body><h1>🍌 바나나북코드 기록장</h1>
<p class="sub">${new Date(d.exportedAt).toLocaleString("ko-KR")}에 내려받음 · 브라우저에서 인쇄하면 PDF로도 저장할 수 있어요</p>${body}</body></html>`;
}

// 내려받기 문서 공통 모양 (브라우저로 열어 인쇄하면 PDF)
const DOC_CSS = `h1{font-size:26px;line-height:1.3}body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;max-width:820px;margin:0 auto;padding:24px 18px;color:#15161A;line-height:1.6}
h1{margin:0}.sub{color:#7C7F8A;margin:4px 0 24px}section.kid{margin-bottom:40px;page-break-after:always}
h2{border-bottom:3px solid #CFF53A;padding-bottom:4px}h3{margin:28px 0 6px;padding:6px 12px;background:#F4F5F8;border-radius:10px}
h3 small,h4 small{font-weight:400;color:#7C7F8A;margin-left:6px}h4{margin:16px 0 4px;color:#3E7CB1}
table.sum{border-collapse:collapse;width:100%;font-size:14px;margin:8px 0}table.sum th,table.sum td{border-bottom:1px solid #E7E8EE;padding:6px 8px;text-align:left}
ul{margin:0;padding-left:0;list-style:none}li.it{padding:6px 0;border-bottom:1px dashed #E7E8EE}
.d{display:inline-block;min-width:92px;color:#7C7F8A;font-size:13px}.memo{white-space:pre-line;color:#3A3C44;margin:4px 0 0 92px}
.att{color:#7C7F8A;font-size:13px;margin:2px 0 0 92px}.bk{color:#3A3C44;font-size:14px;margin:4px 0 0}
article{margin:14px 0 22px;padding-bottom:14px;border-bottom:1px solid #E7E8EE}article .memo{margin:6px 0 0}
.tag{color:#3E7CB1;font-size:13px;margin-right:6px}.lock{font-size:12px;color:#7C7F8A}
.ph{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0 0 92px;break-inside:avoid}article .ph{margin-left:0}
.ph img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:6px;display:block}
@page{margin:14mm}@media print{body{padding:0;max-width:none}h3{break-after:avoid}h4{break-after:avoid}}`;
// 사진 칸: ph = { 경로: 작게 줄인 사진 주소 } (한 달치 PDF에서만)
const phGrid = (paths, ph) => (ph && paths?.length ? `<div class="ph">${paths.filter((p) => ph[p]).map((p) => `<img src="${ph[p]}" alt="">`).join("")}</div>` : "");
const docPage = (title, sub, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${DOC_CSS}</style></head><body><h1>🍌 ${esc(title)}</h1><p class="sub">${sub}</p>${body}</body></html>`;
const monLabel = (ym) => `${Number(ym.slice(0, 4))}년 ${Number(ym.slice(5, 7))}월`;
// 포트폴리오: 아이 → 카테고리 → 월
// o = { kid, ym, ph } 이면 한 아이 · 한 달만 (사진 포함)
function portfolioHtml(d, o = {}) {
  const list0 = d.kids.length ? d.kids : [{ id: undefined, nick: "기록" }];
  const list = o.kid ? list0.filter((k) => k.id === o.kid) : list0;
  const inYm = (day) => !o.ym || day.startsWith(o.ym);
  const body = list.map((k) => {
    const mineK = (x) => x.kid === k.id || (!x.kid && k === list[0]);
    const jr = d.journal.filter((j) => mineK(j) && inYm(j.day) && !(o.ym && j.cat === "secret"));
    const recs = d.records.filter(mineK).map((r) => (o.ym ? { ...r, sessions: r.sessions.filter((s) => inYm(s.day)) } : r)).filter((r) => r.sessions.length);
    const rows = [], secs = [];
    for (const c0 of d.categories) {
      const c = { ...c0, ...(c0.per?.[k.id] || {}) };
      const js = jr.filter((j) => j.cat === c.key);
      const bookShelf = c.kind === "book" || c.kind === "focus" ? c.key : null;
      const bs = bookShelf ? recs.filter((r) => shelfOf(r) === bookShelf) : [];
      if (!js.length && !bs.length) continue;
      const mins = js.reduce((a, j) => a + (j.minutes || 0), 0) + (c.kind === "focus" ? bs.reduce((a, r) => a + minsOf(r), 0) : 0);
      const months = new Set(js.map((j) => j.day.slice(0, 7)));
      for (const r of bs) for (const s of r.sessions) months.add(s.day.slice(0, 7));
      const icon = ICON_EMOJI[toIcon(c.icon)] || "•";
      rows.push(`<tr><td>${icon} ${esc(c.name)}</td><td>${js.length ? `${js.length}번` : ""}${bs.length ? `${js.length ? " · " : ""}책 ${bs.length}권` : ""}</td><td>${mins ? fmtMin(mins) : ""}</td></tr>`);
      const mHtml = [...months].sort().map((ym) => {
        const mj = js.filter((j) => j.day.startsWith(ym)).sort((a, b) => a.day.localeCompare(b.day));
        const mb = bs.filter((r) => r.sessions.some((s) => s.day.startsWith(ym)));
        const mm = mj.reduce((a, j) => a + (j.minutes || 0), 0) + (c.kind === "focus" ? mb.reduce((a, r) => a + r.sessions.filter((s) => s.day.startsWith(ym)).reduce((x, s) => x + (s.minutes || 0), 0), 0) : 0);
        const items = mj.map((j) => {
          const t = plainText(j.text || "").replaceAll(MARK, "").trim();
          return `<li class="it"><span class="d">${esc(plainDay(j.day).replace(/^\d+년 /, ""))}</span>${j.what ? `<b>${esc(j.what)}</b>` : ""}${j.minutes ? `${j.what ? " · " : ""}${fmtMin(j.minutes)}` : ""}${j.total ? " (그날 전체)" : ""}${t ? `<div class="memo">${esc(t)}</div>` : ""}${j.photos?.length || j.files?.length ? `<div class="att">${j.photos?.length ? `📷 사진 ${j.photos.length}장 ` : ""}${(j.files || []).map((f) => `📎 ${esc(f.name)}`).join(" ")}</div>` : ""}${phGrid(j.photos, o.ph)}</li>`;
        }).join("");
        const books = mb.length ? `<p class="bk">📚 ${mb.length}권: ${mb.map((r) => esc(r.title)).join(", ")}</p>` : "";
        if (o.ym) return `${books}${items ? `<ul>${items}</ul>` : ""}`; // 한 달치: 달 제목은 빼고 바로
        return `<h4>${monLabel(ym)}<small>${[mj.length ? `${mj.length}번` : "", mb.length ? `책 ${mb.length}권` : "", mm ? fmtMin(mm) : ""].filter(Boolean).join(" · ")}</small></h4>${books}${items ? `<ul>${items}</ul>` : ""}`;
      }).join("");
      secs.push(`<h3>${icon} ${esc(c.name)}<small>${[js.length ? `${js.length}번` : "", bs.length ? `책 ${bs.length}권` : "", mins ? fmtMin(mins) : ""].filter(Boolean).join(" · ")}</small></h3>${mHtml}`);
    }
    const days = new Set([...jr.map((j) => j.day), ...recs.flatMap((r) => r.sessions.map((s) => s.day))]);
    return `<section class="kid">${o.ym ? "" : `<h2>${esc(k.nick)}${gradeOf(k) ? ` <small>${gradeOf(k)}</small>` : ""}</h2>`}
      ${rows.length ? `<p>기록한 날 <b>${days.size}</b>일</p><table class="sum"><thead><tr><th>카테고리</th><th>횟수</th><th>시간</th></tr></thead><tbody>${rows.join("")}</tbody></table>${secs.join("")}` : "<p>아직 기록이 없어요</p>"}</section>`;
  }).join("");
  if (o.ym) return docPage(`${list[0]?.nick || ""} ${monLabel(o.ym)} 포트폴리오`.trim(), `${list[0] && gradeOf(list[0]) ? `${gradeOf(list[0])} · ` : ""}바나나북코드 · ${new Date().toLocaleDateString("ko-KR")}에 만듦`, body);
  return docPage("바나나북코드 포트폴리오", `${new Date(d.exportedAt).toLocaleString("ko-KR")}에 내려받음 · 카테고리별로 달마다 모았어요 · 인쇄하면 PDF로 저장할 수 있어요`, body);
}
// 내 블로그 글: 카테고리별, 최근 글부터
function blogDocHtml(list, exportedAt, o = {}) {
  if (o.ym) list = list.filter((b) => localDay(new Date(b.created_at)).startsWith(o.ym)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const names = Object.fromEntries([...sync.myBlogCats(), ...jinCats()].map((c) => [c.id, c.name]));
  const groups = new Map();
  for (const b of list) { const n = names[b.cat] || "미분류"; if (!groups.has(n)) groups.set(n, []); groups.get(n).push(b); }
  const body = [...groups].map(([n, bs]) => `<section class="kid"><h2>${esc(n)} <small>${bs.length}개</small></h2>${bs.map((b) => {
    const t = plainText(b.body || "").replaceAll(MARK, "").trim();
    return `<article><h3>${esc(b.title || "(제목 없음)")}</h3><div class="d">${esc(plainDay(localDay(new Date(b.created_at))))}${b.is_public ? "" : ` <span class="lock">${b.nb ? "♥ 서로 이웃만" : "🔒 나만 보기"}</span>`}</div>
      ${b.topic?.title ? `<p class="bk">📖 글감: ${[b.topic, ...topicMore(b.topic)].map((x) => `${esc(x.title)}${x.by ? ` (${esc(x.by)})` : ""}`).join(", ")}</p>` : ""}
      ${t ? `<div class="memo">${esc(t)}</div>` : ""}
      ${b.photos?.length || b.topic?.files?.length ? `<div class="att" style="margin-left:0">${b.photos?.length ? `📷 사진 ${b.photos.length}장 ` : ""}${(b.topic?.files || []).map((f) => `📎 ${esc(f.name)}`).join(" ")}</div>` : ""}${phGrid(b.photos, o.ph)}
      ${b.tags?.length ? `<p>${b.tags.map((x) => `<span class="tag">#${esc(x)}</span>`).join("")}</p>` : ""}</article>`;
  }).join("")}</section>`).join("");
  if (o.ym) return docPage(`${sync.myNick()} ${monLabel(o.ym)} 블로그`.trim(), `바나나북코드 · 글 ${list.length}개 · ${new Date().toLocaleDateString("ko-KR")}에 만듦`, body);
  return docPage("바나나북코드 블로그", `${new Date(exportedAt).toLocaleString("ko-KR")}에 내려받음 · 내 블로그 글 ${list.length}개`, body);
}

// ---------- 한 달치 PDF (포트폴리오 · 블로그): 사진은 작게 줄여서, 인쇄 창에서 PDF로 저장 ----------
let pdfK = "port", pdfBlogs = null;
async function pdfBlogList() {
  if (pdfBlogs) return pdfBlogs;
  pdfBlogs = await sync.blogList(sync.myId(), true); // v363: 목록은 앞부분만이라 본문 전체를 따로
  return pdfBlogs;
}
function pdfMonths() {
  const ms = new Set();
  if (pdfK === "port") {
    const kid = $("pdfKid").value;
    for (const j of allJournal) if ((j.kid || kids[0]?.id) === kid && j.cat !== "secret") ms.add(j.day.slice(0, 7));
    for (const r of allRecords) if ((r.kid || kids[0]?.id) === kid) for (const s of r.sessions) ms.add(s.day.slice(0, 7));
  } else for (const b of pdfBlogs || []) ms.add(localDay(new Date(b.created_at)).slice(0, 7));
  return [...ms].sort().reverse();
}
function paintPdfMonths(pref) {
  const ms = pdfMonths(), cur = pref && ms.includes(pref) ? pref : ms[0];
  $("pdfMon").innerHTML = ms.length ? ms.map((m) => `<option value="${m}"${m === cur ? " selected" : ""}>${monLabel(m)}</option>`).join("") : `<option value="">기록한 달이 없어요</option>`;
  $("pdfMake").disabled = !ms.length;
}
async function openPdf(kind, ym) {
  pdfK = kind;
  [...$("pdfKind").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.k === kind)));
  $("pdfKid").innerHTML = kids.map((k) => `<option value="${esc(k.id)}"${k.id === activeKid ? " selected" : ""}>${esc(k.nick)}</option>`).join("");
  $("pdfKidRow").hidden = kind !== "port" || kids.length < 2;
  if (kind === "blog") { try { await pdfBlogList(); } catch { toast("블로그 글을 불러오지 못했어요. 인터넷 연결을 확인해 주세요", 3000); return; } }
  paintPdfMonths(ym);
  $("pdfDialog").showModal();
}
$("pdfKind").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-k]"); if (!b) return;
  if (b.dataset.k === "blog" && (!sync.myId() || AUTH.offline)) { toast("블로그는 인터넷에 연결돼 있을 때 받을 수 있어요"); return; }
  pdfK = b.dataset.k;
  [...$("pdfKind").children].forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  $("pdfKidRow").hidden = pdfK !== "port" || kids.length < 2;
  if (pdfK === "blog") { try { await pdfBlogList(); } catch { toast("블로그 글을 불러오지 못했어요", 3000); } }
  paintPdfMonths($("pdfMon").value);
});
$("pdfKid").addEventListener("change", () => paintPdfMonths($("pdfMon").value));
$("setPdf").addEventListener("click", () => { $("settingsDialog").close(); openPdf("port", calYM); });
// 사진을 긴 쪽 600px로 줄여 문서 안에 넣음 (인쇄할 때 링크가 끊겨도 보이게)
async function smallPhotos(paths) {
  const out = {}; if (!paths.length) return out;
  let urls = []; try { urls = await sync.photoUrls(paths); } catch { return out; }
  let n = 0;
  await Promise.all(paths.map(async (p, i) => {
    const u = urls[i]; if (!u) return;
    try {
      const blob = await (await fetch(u)).blob();
      const bmp = await createImageBitmap(blob);
      const s = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
      cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
      out[p] = cv.toDataURL("image/jpeg", 0.72);
    } catch { out[p] = u; }
    toast(`사진 줄이는 중 ${++n}/${paths.length}`, 20000);
  }));
  return out;
}
$("pdfMake").addEventListener("click", async () => {
  const ym = $("pdfMon").value; if (!ym) return;
  $("pdfMake").disabled = true;
  try {
    let html;
    if (pdfK === "port") {
      const d = backupData(), kid = $("pdfKid").value || kids[0]?.id;
      const paths = d.journal.filter((j) => (j.kid || kids[0]?.id) === kid && j.day.startsWith(ym) && j.cat !== "secret").flatMap((j) => j.photos || []);
      html = portfolioHtml(d, { kid, ym, ph: sync.canUpload() ? await smallPhotos(paths) : {} });
    } else {
      const list = (await pdfBlogList()).filter((b) => localDay(new Date(b.created_at)).startsWith(ym));
      html = blogDocHtml(list, new Date().toISOString(), { ym, ph: await smallPhotos(list.flatMap((b) => b.photos || [])) });
    }
    toast("PDF 미리보기를 열었어요", 1500);
    $("pdfDialog").close();
    $("pdfFrame").srcdoc = html;
    $("pdfView").dataset.name = `${pdfK === "port" ? "포트폴리오" : "블로그"}-${ym}`;
    $("pdfView").showModal();
  } catch { toast("만들지 못했어요. 다시 해 주세요", 3000); }
  $("pdfMake").disabled = false;
});
$("pdfClose").addEventListener("click", () => $("pdfView").close());
$("pdfView").addEventListener("close", () => { $("pdfFrame").srcdoc = ""; pdfBlogs = null; });
$("pdfPrint").addEventListener("click", () => {
  const w = $("pdfFrame").contentWindow; if (!w) return;
  try { w.focus(); w.print(); } catch { toast("이 기기에서는 인쇄 창을 열 수 없어요", 3000); }
});

// ZIP 만들기/읽기 (외부 라이브러리 없이)
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  const t = new Date(), dosT = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1);
  const dosD = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint16(10, dosT, true); h.setUint16(12, dosD, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, name);
    off += 30 + name.length + data.length;
  }
  const size = central.reduce((a, p) => a + p.byteLength, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e.buffer], { type: "application/zip" });
}
async function readZipJson(buf) {
  const v = new DataView(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not zip");
  const n = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nl));
    p += 46 + nl + xl + cl;
    if (!/\.json$/i.test(name) || name.includes("__MACOSX")) continue;
    const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
    let bytes = new Uint8Array(buf, start, size);
    if (method === 8) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    else if (method !== 0) throw new Error("zip method");
    return JSON.parse(dec.decode(bytes));
  }
  throw new Error("no json");
}
async function saveFile(blob, name) {
  // 홈 화면 앱(PWA)으로 열었을 때는 공유 창으로 저장 (아이폰에서 다운로드가 막히는 경우 대비)
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const file = new File([blob], name, { type: blob.type });
  if (standalone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
}
// 책 기록 → 엑셀 (잠수네 책벌레처럼)
async function bookXlsx() {
  saveRecords();
  const { buildBookXlsx } = await import("./xlsx.js");
  return buildBookXlsx(kids, allRecords, { shelfName: (r) => SHELVES[shelfOf(r)] || "", shelfKey: (r) => shelfOf(r), plain: (t) => plainText(t || "") });
}
$("setXlsx").addEventListener("click", async () => {
  if (!allRecords.length) { toast("아직 기록한 책이 없어요"); return; }
  try {
    const bytes = await bookXlsx();
    await saveFile(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `바나나북코드-책기록-${localDay()}.xlsx`);
    toast(`📗 책 기록 ${allRecords.length}권을 엑셀로 저장했어요`);
  } catch { toast("엑셀 파일을 만들지 못했어요. 앱을 껐다 켜고 다시 해 주세요"); }
});
async function exportAll() {
  toast("기록 파일을 만드는 중이에요…", 20000);
  const d = backupData();
  let xl = null; try { if (allRecords.length) xl = await bookXlsx(); } catch { /* 엑셀 없이 */ }
  let blogs = null; // 블로그 글은 서버에 있어서 인터넷이 될 때만
  if (sync.myId() && !AUTH.offline) { try { blogs = await sync.blogList(sync.myId(), true); } catch { blogs = null; } }
  const json = JSON.stringify(d, null, 2);
  const readme = `바나나북코드 기록 파일 (${localDay()})\r\n\r\n` +
    (xl ? `1_책장_도서목록.xlsx : 책장에 있는 책을 엑셀로 정리했어요. 아이마다 시트 한 장, 마지막 시트에 합계가 있어요.\r\n` : "") +
    `2_포트폴리오.html : 포트폴리오를 아이 → 카테고리 → 달 순서로 정리한 문서예요. 브라우저로 열어 인쇄하면 PDF로 저장돼요.\r\n` +
    (blogs?.length ? `3_블로그.html : 내 블로그 글을 카테고리별로 모았어요.\r\n` : "") +
    `4_날짜별_기록장.html : 책과 포트폴리오 기록을 날짜순으로 일기처럼 볼 수 있어요.\r\n\r\n` +
    `바나나북코드-백업.json : 다시 올리기용 원본이에요. 지우지 말고 이 ZIP 그대로 두세요.\r\n` +
    `   앱의 설정 → '기록 파일 다시 올리기'에 이 ZIP 파일을 올리면 책 기록과 포트폴리오가 복원돼요.\r\n` +
    `   (사진과 붙인 파일은 계정 보관함에 그대로 있어요. 블로그 글도 서버에 남아 있어요.)\r\n`;
  const blob = makeZip([
    ...(xl ? [{ name: "1_책장_도서목록.xlsx", data: xl }] : []),
    { name: "2_포트폴리오.html", data: portfolioHtml(d) },
    ...(blogs?.length ? [{ name: "3_블로그.html", data: blogDocHtml(blogs, d.exportedAt) }] : []),
    { name: "4_날짜별_기록장.html", data: diaryHtml(d) },
    { name: "바나나북코드-백업.json", data: json },
    { name: "읽어주세요.txt", data: readme },
  ]);
  await saveFile(blob, `바나나북코드-기록-${localDay()}.zip`);
  store.setItem(EXPORT_KEY, localDay());
  $("lastExport").textContent = `마지막으로 내려받은 날: ${localDay()}`;
  toast("💾 기록 파일을 내려받았어요");
}
function mergeBackup(d) {
  saveRecords(); saveJournal();
  const kidMap = {}, n = { k: 0, c: 0, r: 0, s: 0, j: 0 };
  for (const k of d.kids || []) {
    const same = kids.find((x) => x.id === k.id) || kids.find((x) => x.nick === k.nick);
    if (same) kidMap[k.id] = same.id;
    else { kids.push({ id: k.id || uid(), nick: k.nick || "자녀", ...(k.grade != null && k.gradeYear != null ? { grade: k.grade, gradeYear: k.gradeYear } : {}), ...(k.sex === "m" || k.sex === "f" ? { sex: k.sex } : {}) }); kidMap[k.id] = kids.at(-1).id; n.k++; }
    if (same && same.grade == null && k.grade != null && k.gradeYear != null) { same.grade = k.grade; same.gradeYear = k.gradeYear; }
  }
  if (!kids.length) kids.push({ id: uid(), nick: "자녀" });
  const fallback = activeKid && kids.some((k) => k.id === activeKid) ? activeKid : kids[0].id;
  const kidOf = (id) => { const m = kidMap[id] || id; return kids.some((k) => k.id === m) ? m : fallback; };
  for (const c of d.categories || []) {
    if (c?.key && !catList.some((x) => x.key === c.key)) { catList.push({ key: c.key, icon: toIcon(c.icon), name: c.name || "카테고리", kind: c.kind || "time", hidden: !!c.hidden }); n.c++; }
  }
  for (const r0 of d.records || []) {
    if (!r0?.title) continue;
    const r = migrate({ ...r0, sessions: (r0.sessions || []).map((s) => ({ ...s })) });
    r.kid = kidOf(r0.kid); r.id = r.id || uid();
    const same = allRecords.find((x) => x.id === r.id) || (r.isbn && allRecords.find((x) => x.kid === r.kid && x.isbn === r.isbn && isFo(x) === isFo(r)));
    if (!same) { allRecords.push(r); n.r++; n.s += r.sessions.length; continue; }
    const key = (s) => `${s.day}|${s.from}|${s.to}|${s.round || 1}`;
    const have = new Set(same.sessions.map(key));
    for (const s of r.sessions) if (!have.has(key(s))) { same.sessions.push(s); n.s++; }
    for (const f of ["score", "note", "category", "totalPages", "cover", "description", "authors", "publisher"]) if (!same[f] && r[f]) same[f] = r[f];
    if (r.bonus) same.bonus = true;
    same.bonusRounds = [...new Set([...(same.bonusRounds || []), ...(r.bonusRounds || [])])];
    for (const f of r.finishes || []) if (!(same.finishes || []).some((x) => x.round === f.round)) same.finishes = [...(same.finishes || []), f];
    same.round = Math.max(roundOf(same), roundOf(r));
    if (r.done && !same.done && roundOf(r) === roundOf(same)) { same.done = true; same.doneAt = r.doneAt || Date.now(); }
  }
  for (const j of d.journal || []) {
    if (!j?.day || allJournal.some((x) => x.id === j.id)) continue;
    allJournal.push({ ...j, id: j.id || uid(), kid: kidOf(j.kid) }); n.j++;
  }
  writeAll(); saveCats(); refreshCats();
  activeKid = fallback; saveKids();
  setKid(activeKid);
  return n;
}
$("importFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  let d;
  try {
    const buf = await f.arrayBuffer();
    const head = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(8, buf.byteLength))).replace(/^\s+/, "").trim();
    d = head.startsWith("{") ? JSON.parse(new TextDecoder().decode(buf).replace(/^\s+/, "")) : await readZipJson(buf);
    if (d?.format !== BACKUP_FORMAT) throw new Error("format");
  } catch {
    toast("바나나북코드 기록 파일이 아니거나 읽을 수 없어요", 3500); return;
  }
  if ((d.version || 1) > BACKUP_VERSION && !confirm("더 새로운 앱에서 만든 파일이에요. 일부 내용이 빠질 수 있어요. 그래도 올릴까요?")) return;
  if (!confirm(`이 파일에는 자녀 ${d.kids?.length || 0}명, 책 ${d.records?.length || 0}권, 하루 기록 ${d.journal?.length || 0}개가 있어요.\n지금 기록에 합칠까요? (이미 있는 기록은 한 번만 들어가요)`)) return;
  $("settingsDialog").close();
  const n = mergeBackup(d);
  toast(`가져왔어요! 자녀 ${n.k}명 · 책 ${n.r}권 · 읽은 기록 ${n.s}개 · 하루 기록 ${n.j}개`, 4500);
});

// ---------- 내 책장: 골라서 지우기 (지금 고른 자녀의 책만) ----------
let bulkF = "all";
const bulkSel = new Set();
const bulkShown = () => sortByLastDay(records.filter((r) => bulkF === "all" || shelfOf(r) === bulkF));
function paintBulkMeta() {
  const list = bulkShown(), n = bulkSel.size;
  $("bulkCount").textContent = n ? `${n}권 골랐어요` : `${list.length}권`;
  $("bulkAll").checked = list.length > 0 && list.every((r) => bulkSel.has(r.id));
  $("bulkDel").disabled = !n; $("bulkDel").textContent = n ? `${n}권 지우기` : "지우기";
}
function paintBulk() {
  const list = bulkShown();
  [...$("bulkFilter").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.f === bulkF)));
  $("bulkList").innerHTML = list.length ? list.map((r) => `<li><label class="bulk-row"><input type="checkbox" data-id="${esc(r.id)}"${bulkSel.has(r.id) ? " checked" : ""} /><span><b>${esc(r.title)}</b><small>${esc([r.authors, (lastDay(r) || "").replaceAll("-", "."), SHELVES[shelfOf(r)]].filter(Boolean).join(" · "))}</small></span></label></li>`).join("")
    : `<li class="muted">여기에 해당하는 책이 없어요.</li>`;
  paintBulkMeta();
}
$("bulkOpen").hidden = !!PEEK;
$("bulkOpen").addEventListener("click", () => {
  if (PEEK) return;
  if (!records.length) { toast("아직 책장에 책이 없어요"); return; }
  bulkF = "all"; bulkSel.clear(); paintBulk();
  $("bulkDialog").showModal(); $("bulkDialog").scrollTop = 0;
});
$("bulkClose").addEventListener("click", () => $("bulkDialog").close());
$("bulkFilter").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; bulkF = b.dataset.f; paintBulk(); });
$("bulkList").addEventListener("change", (e) => {
  const id = e.target.dataset?.id; if (!id) return;
  if (e.target.checked) bulkSel.add(id); else bulkSel.delete(id);
  paintBulkMeta();
});
$("bulkAll").addEventListener("change", () => {
  for (const r of bulkShown()) { if ($("bulkAll").checked) bulkSel.add(r.id); else bulkSel.delete(r.id); }
  paintBulk();
});
$("bulkDel").addEventListener("click", () => {
  const n = records.filter((r) => bulkSel.has(r.id)).length;
  if (!n) return;
  if (!confirm(`${n}권의 기록을 지울까요?\n읽은 날짜 · 별점 · 독후활동 글 · 포트폴리오에 적힌 읽은 시간이 함께 지워지고 되돌릴 수 없어요.`)) return;
  records = records.filter((r) => !bulkSel.has(r.id));
  { const jn = journal.length; journal = journal.filter((j) => !(j.book && bulkSel.has(j.book))); if (journal.length !== jn) saveJournal(); } // v513
  saveRecords(); render();
  bulkSel.clear();
  $("bulkDialog").close();
  toast(`${n}권의 기록을 지웠어요`, 3000);
});

// ---------- 잠수네 엑셀 가져오기 ----------
let sujuPlan = null;
// v414: 엑셀 줄 수와 가져오는 권수가 다른 까닭을 나눠서 보여 줘요
function sujuWhy(p) {
  const n = (w) => p.skipped.filter((x) => x.why === w).length, have = n("이미 있는 기록"), noDay = n("읽은 날짜 없음");
  const parts = [have && `이미 가져온 기록 ${have.toLocaleString()}줄은 건너뛰어요`, noDay && `읽은 날짜가 없는 ${noDay.toLocaleString()}줄은 빼요`, p.merged && `같은 날 같은 책 ${p.merged.toLocaleString()}줄은 읽은 횟수로 더해요`].filter(Boolean);
  return parts.length ? `<br><small>${parts.join(" · ")}</small>` : "";
}
let sujuSpan = 0; // v443: 0 = 전체, 12 = 최근 1년, 6 = 최근 6개월
const SUJU_MAX = 20000; // v370: 잠수네 기록 상한 (한 계정 모든 아이 합쳐서), v431: 1만 → 2만
async function sujuRefresh() {
  sujuPlan = null; $("sujuSave").disabled = true;
  const file = $("sujuFile").files[0], kidId = $("sujuKid").value;
  $("sujuFileName").textContent = file ? file.name : "파일 고르기"; $("sujuFileName").closest(".sj-file")?.classList.toggle("on", !!file);
  if (!file || !kidId) { $("sujuPreview").textContent = ""; return; }
  let rows, pdfInfo = null;
  const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
  if (isPdf) {
    $("sujuPreview").textContent = "PDF를 읽는 중이에요…";
    try {
      const { readSujuNetPdf } = await import("./sujupdf.js");
      const got = await readSujuNetPdf(new Uint8Array(await file.arrayBuffer()));
      rows = got.rows; pdfInfo = got.info;
    } catch (e) {
      if ($("sujuFile").files[0] !== file) return;
      const why = String(e?.message || e);
      $("sujuPreview").textContent = why === "no-text" ? "글자를 읽을 수 없는 PDF예요. 화면을 찍은 사진이 아니라, 잠수네에서 PDF로 저장한 파일을 골라 주세요."
        : why === "not-bookworm" ? "책벌레 읽은책 목록을 찾지 못했어요. 잠수네 책벌레 화면을 PDF로 저장한 파일인지 확인해 주세요."
        : "PDF를 읽지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.";
      return;
    }
    if ($("sujuFile").files[0] !== file || $("sujuKid").value !== kidId) return;
  } else {
    const buf = await file.arrayBuffer(), sig = new Uint8Array(buf.slice(0, 4));
    const oldXls = sig[0] === 0xD0 && sig[1] === 0xCF && sig[2] === 0x11 && sig[3] === 0xE0; // 아주 옛날 엑셀 형식
    try { if (oldXls) throw new Error("old-xls"); rows = await readSujuNetRows(buf); if (!rows.length || !("책제목" in rows[0])) throw new Error("not-bookworm"); }
    catch (e) {
      $("sujuPreview").textContent = oldXls ? "이 엑셀 파일은 옛날 형식이라 읽지 못해요. 잠수네에서 PDF로 받아서 올려 주세요."
        : String(e?.message) === "not-bookworm" ? "책벌레 읽은책 목록이 아닌 것 같아요. 잠수네 책벌레에서 내려받은 파일인지 확인해 주세요."
        : "엑셀 파일을 읽지 못했어요. 잠수네에서 내려받은 엑셀(.xlsx·.xls) 파일이나 PDF 파일인지 확인해 주세요.";
      return;
    }
  }
  const plan = buildSujuNetRecords(rows, kidId, allRecords.filter((r) => r.kid === kidId));
  // v443: 가져올 기간 — 엑셀의 읽은 날짜로 최근 N개월 것만 (잠수네 쪽은 그대로)
  plan.old = 0;
  if (sujuSpan) {
    const n0 = new Date(), cut = localDay(new Date(n0.getFullYear(), n0.getMonth() - sujuSpan, n0.getDate()));
    const keep = plan.toAdd.filter((r) => (lastDay0(r) || "") >= cut);
    plan.old = plan.toAdd.length - keep.length; plan.toAdd = keep; plan.cutDay = cut;
  }
  // v370: 잠수네 기록은 한 계정에 2만 권까지(v431) — 넘으면 새로 가져올 것 중 아주 옛날 기록부터 빼요 (이미 있는 기록·최근 책은 그대로)
  const jamHave = allRecords.filter(isImp).length, jamRoom = Math.max(0, SUJU_MAX - jamHave);
  plan.cut = 0;
  if (plan.toAdd.length > jamRoom) {
    plan.cut = plan.toAdd.length - jamRoom;
    plan.toAdd = sortByLastDay(plan.toAdd).slice(0, jamRoom);
  }
  sujuPlan = plan;
  const kidName = kids.find((k) => k.id === kidId)?.nick || "자녀";
  const ex = plan.toAdd.slice(0, 3).map((r) => `· ${r.title}`).join("\n");
  $("sujuPreview").innerHTML = plan.toAdd.length
    ? `<b>${esc(kidName)}의 기록으로 ${plan.toAdd.length}권을 가져올까요?</b>` +
      sujuWhy(plan) +
      `<br><small>${esc(ex)}${plan.toAdd.length > 3 ? "\n· …" : ""}</small>`.replace(/\n/g, "<br>")
    : (plan.fills.length ? `<b>새로 가져올 책은 없어요.</b>` : `가져올 새 기록이 없어요.`) + sujuWhy(plan);
  if (plan.old) $("sujuPreview").innerHTML += `<br><small>${plan.cutDay.replace(/-/g, ".")} 전에 읽은 ${plan.old.toLocaleString()}권은 빼요 (가져올 기간: ${sujuSpan === 12 ? "최근 1년" : `최근 ${sujuSpan}개월`})</small>`;
  if (plan.fills.length) $("sujuPreview").innerHTML += `<br>이미 있는 책 ${plan.fills.length}권에 잠수네 단계를 채워 넣어요 (나만 보여요)`;
  if (plan.cut) $("sujuPreview").innerHTML += `<br><small>잠수네 기록은 한 계정에 ${SUJU_MAX.toLocaleString()}권까지라, 가장 옛날 기록 ${plan.cut.toLocaleString()}권은 빼고 가져와요${jamHave ? ` (지금 ${jamHave.toLocaleString()}권 있어요)` : ""}</small>`;
  if (pdfInfo && plan.toAdd.length) {
    const st = plan.toAdd.filter((r) => r.score).length, hm = plan.toAdd.filter((r) => r.home).length;
    $("sujuPreview").innerHTML += `<br><small>별점 ${st}권 · 우리 집 책장 ${hm}권${plan.toAdd.length - st ? ` · 별점 없이 ${plan.toAdd.length - st}권` : ""}</small>`;
  }
  $("sujuSave").disabled = !plan.toAdd.length && !plan.fills.length;
}
$("setSuju").addEventListener("click", () => {
  if (!kids.length) { toast("먼저 자녀를 추가해 주세요"); return; }
  $("settingsDialog").close("away");
  $("sujuFile").value = "";
  $("sujuKid").innerHTML = kids.map((k) => `<option value="${k.id}">${esc(k.nick)}</option>`).join("");
  $("sujuKid").value = activeKid && kids.some((k) => k.id === activeKid) ? activeKid : kids[0].id;
  sujuKidsPaint(); // v496: 아이를 맨 위에 단추로
  $("sujuPreview").textContent = ""; $("sujuFileName").textContent = "파일 고르기"; $("sujuFileName").closest(".sj-file")?.classList.remove("on"); $("sujuSave").disabled = true;
  sujuPlan = null;
  sujuSpan = 0; for (const b of $("sujuSpan").querySelectorAll("[data-span]")) b.setAttribute("aria-pressed", String(b.dataset.span === "0"));
  $("sujuDialog").showModal();
});
$("sujuFile").addEventListener("change", sujuRefresh);
$("sujuSpan").addEventListener("click", (e) => {
  const b = e.target.closest("[data-span]"); if (!b) return;
  sujuSpan = +b.dataset.span;
  for (const x of $("sujuSpan").querySelectorAll("[data-span]")) x.setAttribute("aria-pressed", String(x === b));
  sujuRefresh();
});
// v443: 가져온 잠수네 기록 지우기 — 잠수네 서랍 모양 그대로인 기록(+ 가져온 그대로의 모양)만, 아이마다
const isJamRec = (r) => isImp(r) && (!!jamItem(r) || (r.done === true && typeof r.doneDay === "string" && r.date === `${r.doneDay}T12:00:00+09:00` && !r.shelf && r.description === ""));
let jamDelArm = null;
function paintJamDel() {
  jamDelArm = null;
  $("jamDelList").innerHTML = kids.map((k) => {
    const n = allRecords.filter((r) => r.kid === k.id && isJamRec(r)).length, other = allRecords.filter((r) => r.kid === k.id && !isJamRec(r)).length;
    return `<div class="jd-row"><b>${esc(k.nick)}</b><small>잠수네 기록 ${n.toLocaleString()}권${other ? ` · 그 밖의 기록 ${other.toLocaleString()}권은 남아요` : ""}</small>${n ? `<button type="button" class="jd-del" data-jd="${esc(k.id)}" data-n="${n}">지우기</button>` : ""}</div>`;
  }).join("") || `<p class="muted">아이를 먼저 등록해 주세요</p>`;
}
$("setJamDel").addEventListener("click", () => {
  if (PEEK) return;
  $("settingsDialog").close("away");
  paintJamDel(); $("jamDelDialog").showModal();
});
$("jamDelList").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-jd]"); if (!b || b.disabled) return;
  const kid = b.dataset.jd, n = +b.dataset.n, name = kids.find((k) => k.id === kid)?.nick || "아이";
  if (jamDelArm !== kid) { // 한 번 더 눌러야 지워요
    paintJamDel(); jamDelArm = kid;
    const nb = $("jamDelList").querySelector(`[data-jd="${CSS.escape(kid)}"]`);
    if (nb) { nb.textContent = `정말 ${n.toLocaleString()}권 지우기`; nb.classList.add("arm"); }
    toast(`${name}의 잠수네 기록 ${n.toLocaleString()}권을 지우려면 한 번 더 눌러 주세요`, 3500);
    return;
  }
  b.disabled = true; b.textContent = "지우는 중…";
  try { if (AUTH.user && !AUTH.offline) await sync.jamWipePrep(kid, n); } // 서버 백업·분석 (실패하면 지우지 않음)
  catch { toast("지금은 지울 수 없어요. 인터넷 연결을 확인하고 다시 해 주세요"); paintJamDel(); return; }
  allRecords = allRecords.filter((r) => !(r.kid === kid && isJamRec(r)));
  recSave(); viewRecords(); render();
  paintJamDel();
  toast(`${name}의 잠수네 기록 ${n.toLocaleString()}권을 지웠어요`, 3500);
});
// 잠수네 진행글 PDF → 내 블로그 글 (기기 안에서 처리, 나만 보기로 저장)
const JIN_MAX = 40, JIN_NEW = "__jin_new";
let jinItems = [], jinBusy = false;
const jinHead = (it) => `${it.date ? `원래 쓴 날: ${it.date.join(".")}\n` : ""}원래 제목: ${it.orig}\n\n`;
const jinDay = (it) => (it.date ? it.date[0] * 10000 + it.date[1] * 100 + it.date[2] : 99999999);
function jinPaint(msg) {
  const n = jinItems.filter((x) => !x.dup).length;
  $("jinList").innerHTML = jinItems.map((it, i) => `<li${it.dup ? ' class="dup"' : ""}><input type="text" data-i="${i}" maxlength="100" value="${esc(it.title)}"${it.dup ? " disabled" : ""} aria-label="제목" /><small>${it.dup ? "이미 올린 글" : `${it.date ? it.date.join(".") : "날짜 없음"}${it.pics.length ? ` · 그림 ${it.pics.length}` : ""}${it.dropped ? ` · 사진 ${it.dropped}장 빠짐` : ""}`}</small></li>`).join("");
  $("jinStatus").textContent = msg ?? (jinItems.length ? (n ? `${n}편을 올릴 수 있어요. 제목은 여기서 고칠 수 있어요.${jinItems.some((x) => !x.dup && x.dropped) ? ` 그림은 한 글에 ${BLOG_MAX_PHOTOS}장까지라, 넘는 글은 뒤쪽 사진이 빠져요.` : ""}` : "모두 이미 올린 글이에요.") : "");
  $("jinCatRow").hidden = !n; $("jinPubRow").hidden = !n; $("jinPubNote").hidden = !n || $("jinPub").value !== "1"; $("jinSave").disabled = jinBusy || !n;
}
$("setJin").addEventListener("click", () => {
  if (!AUTH.user || AUTH.offline) { toast("로그인하고 인터넷에 연결돼 있을 때 쓸 수 있어요"); return; }
  $("settingsDialog").close("away");
  ensureJinCats().catch(() => {});
  // 분류는 비워 두고 직접 고르게 (아이가 둘 이상이면 다른 아이 쪽에 잘못 담기 쉬워서)
  $("jinCat").innerHTML = `<option value="" disabled selected>분류를 골라 주세요</option>` + jinCats().map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("") + `<option value="${NOCAT}">미분류</option>`;
  $("jinCat").value = "";
  $("jinFile").value = ""; $("jinPub").value = "0"; jinItems = []; jinPaint();
  $("jinDialog").showModal();
});
$("jinPub").addEventListener("change", () => jinPaint($("jinStatus").textContent));
$("jinList").addEventListener("input", (e) => { const i = e.target.dataset?.i; if (i != null && jinItems[i]) jinItems[i].title = e.target.value; });
$("jinFile").addEventListener("change", async () => {
  const all = [...$("jinFile").files].filter((f) => /\.pdf$/i.test(f.name)); const files = all.slice(0, JIN_MAX);
  if (all.length > JIN_MAX) toast(`한 번에 ${JIN_MAX}개까지 가져올 수 있어요`);
  $("jinFile").value = ""; if (!files.length || jinBusy) return;
  jinBusy = true; jinItems = []; jinPaint("PDF 읽을 준비를 하는 중…");
  let bad = 0;
  try {
    const J = await import("./jinpdf.js"); await J.loadLib();
    let mine = []; try { mine = await sync.blogList(sync.myId(), true); } catch { /* 겹침 확인만 못 함 */ }
    const have = new Set(mine.map((b) => String(b.body || "").split("\n\n")[0]));
    for (let i = 0; i < files.length; i++) {
      jinPaint(`읽는 중… ${i + 1} / ${files.length}`);
      try {
        const p = await J.parsePdf(new Uint8Array(await files[i].arrayBuffer()), { maxPics: BLOG_MAX_PHOTOS });
        const pics = [];
        for (const x of p.pics) { let b = null; try { b = x.kind === "col" ? await J.collageBlob(x.label, x.imgs) : await J.photoBlob(x.img); } catch { /* 이 그림만 뺌 */ } pics.push(b); }
        let c = -1; const body = p.body.split("\n").filter((l) => (l === J.MARK ? !!pics[++c] : true)).join("\n");
        const it = { title: p.title, orig: p.title, date: p.date, body, pics: pics.filter(Boolean), dropped: p.dropped || 0 };
        it.dup = have.has(jinHead(it).trim());
        jinItems.push(it);
      } catch { bad++; }
    }
    jinItems.sort((a, b) => jinDay(a) - jinDay(b));
  } catch { toast("PDF를 읽지 못했어요. 인터넷 연결을 확인해 주세요", 3500); }
  jinBusy = false; jinPaint();
  if (bad) toast(`${bad}개는 읽지 못했어요. 잠수네 글을 저장한 PDF인지 확인해 주세요`, 4000);
});
$("jinSave").addEventListener("click", async () => {
  const todo = jinItems.filter((x) => !x.dup); if (!todo.length || jinBusy) return;
  if (todo.some((x) => !x.title.trim())) { toast("제목이 빈 글이 있어요"); return; }
  if (!$("jinCat").value) { toast("어느 분류에 담을지 골라 주세요"); $("jinCat").focus(); return; }
  jinBusy = true; $("jinSave").disabled = true; let done = 0;
  const pub = $("jinPub").value === "1";
  try {
    let cat = $("jinCat").value === NOCAT ? null : $("jinCat").value || null;
    if (cat === JIN_NEW) { const list = [...sync.myBlogCats(), { id: uid(), name: "진행글" }]; await sync.setBlogCats(list); cat = list[list.length - 1].id; $("jinCat").innerHTML = `<option value="${esc(cat)}">진행글</option>`; $("jinCat").value = cat; }
    for (const it of todo) {
      $("jinStatus").textContent = `올리는 중… ${done + 1} / ${todo.length}`;
      const paths = await pool(it.pics, 3, (b) => upPhoto(b, "blog", true));
      await sync.saveBlog({ title: it.title.trim().slice(0, 100), body: (jinHead(it) + it.body).slice(0, 20000), photos: paths, topic: null, tags: [], cat, is_public: pub });
      it.dup = true; done++;
    }
    jinItems = []; myBlog = null;
    $("jinDialog").close(); toast(pub ? `${done}편을 블로그에 공개로 올렸어요` : `${done}편을 블로그에 올렸어요. 지금은 나만 볼 수 있어요`, 4000);
  } catch (e) { toast(sync.isBanErr(e) ? BAN_MSG : `${done}편까지 올렸어요. 인터넷 연결을 확인하고 다시 눌러 주세요`, 4000); }
  jinBusy = false; if (jinItems.length) jinPaint();
});
$("sujuKid").addEventListener("change", sujuRefresh);
function sujuKidsPaint() { const v = $("sujuKid").value; $("sujuKids").innerHTML = kids.map((k) => `<button type="button" role="radio" data-k="${esc(k.id)}" aria-checked="${k.id === v}">${esc(k.nick)}${gradeOf(k) ? ` <small>${gradeOf(k)}</small>` : ""}</button>`).join(""); }
$("sujuKids").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; $("sujuKid").value = b.dataset.k; sujuKidsPaint(); $("sujuKid").dispatchEvent(new Event("change")); });
$("sujuSave").addEventListener("click", () => {
  const p = sujuPlan; if (!p || (!p.toAdd.length && !p.fills.length)) return;
  for (const f of p.fills) { const r = allRecords.find((x) => x.id === f.id); if (r && !r.srcLevel) r.srcLevel = f.jk; } // 이미 있는 책에 단계만 채움
  allRecords = [...p.toAdd, ...allRecords];
  recSave(); // 기록은 동기화 대상
  viewRecords(); render();
  sujuPlan = null;
  $("sujuDialog").close("saved");
  toast(p.toAdd.length ? `${BK_C} ${p.toAdd.length}권을 가져왔어요!` : `잠수네 단계 ${p.fills.length}권을 채웠어요`, 3200, true);
});

// ---------- v414: 다른 앱·개인 엑셀 기록 가져오기 ----------
let anyPlan = null;
const ANY_NAME = { title: "책제목", authors: "지은이", day: "날짜", shelf: "책장", score: "별점", note: "메모", pages: "쪽수", isbn: "ISBN", reads: "횟수", series: "시리즈", publisher: "출판사" };
async function anyRefresh() {
  anyPlan = null; $("anySave").disabled = true;
  const file = $("anyFile").files[0], kidId = $("anyKid").value;
  $("anyFileName").textContent = file ? file.name : "";
  if (!file || !kidId) { $("anyPreview").textContent = ""; return; }
  $("anyPreview").textContent = "파일을 읽는 중이에요…";
  let rows;
  try { const M = await import("./anyimp.js"); rows = await M.readAnyRows(file); if ($("anyFile").files[0] !== file) return;
    anyPlan = M.buildAnyRecords(rows, kidId, allRecords.filter((r) => r.kid === kidId), localDay()); }
  catch (e) { $("anyPreview").textContent = String(e?.message) === "old-xls" ? "옛날 엑셀(.xls) 형식은 읽지 못해요. 엑셀에서 '다른 이름으로 저장 → Excel 통합 문서(.xlsx)'로 바꿔 올려 주세요." : "파일을 읽지 못했어요. 엑셀(.xlsx)이나 CSV 파일인지 확인해 주세요."; return; }
  const p = anyPlan;
  if (p.error === "no-title") { $("anyPreview").innerHTML = `책 제목 칸을 찾지 못했어요.<br><small>첫 줄에 '책제목'(또는 제목·도서명) 칸이 있어야 해요. 빈 양식을 받아 참고해 주세요.</small>`; return; }
  const got = Object.keys(p.map).map((k) => ANY_NAME[k]).filter(Boolean).join(" · ");
  const kidName = kids.find((k) => k.id === kidId)?.nick || "자녀";
  const sh = { ko: 0, en: 0, focus: 0 }; for (const r of p.toAdd) sh[shelfOf(r)]++;
  $("anyPreview").innerHTML = p.toAdd.length
    ? `<b>${esc(kidName)}의 기록으로 ${p.toAdd.length.toLocaleString()}권을 가져올까요?</b><br><small>한글책 ${sh.ko} · 영어책 ${sh.en}${sh.focus ? ` · 집중듣기 ${sh.focus}` : ""}${p.skipped.length ? ` · 이미 있어서 건너뜀 ${p.skipped.length}` : ""}</small>`
      + `<br><small>읽은 칸: ${esc(got)}</small>${p.noDay ? `<br><small>날짜가 없는 ${p.noDay}권은 오늘 날짜로 들어가요</small>` : ""}`
      + `<br><small>${p.toAdd.slice(0, 3).map((r) => `· ${esc(r.title)}`).join("<br>")}${p.toAdd.length > 3 ? "<br>· …" : ""}</small>`
    : `가져올 새 기록이 없어요.${p.skipped.length ? ` (이미 있는 ${p.skipped.length}권)` : ""}`;
  $("anySave").disabled = !p.toAdd.length;
}
$("setAny").addEventListener("click", () => {
  if (!kids.length) { toast("먼저 자녀를 추가해 주세요"); return; }
  $("settingsDialog").close("away");
  $("anyFile").value = ""; anyPlan = null;
  $("anyKid").innerHTML = kids.map((k) => `<option value="${k.id}">${esc(k.nick)}</option>`).join("");
  $("anyKid").value = activeKid && kids.some((k) => k.id === activeKid) ? activeKid : kids[0].id;
  $("anyPreview").textContent = ""; $("anyFileName").textContent = ""; $("anySave").disabled = true;
  $("anyDialog").showModal();
});
$("anyFile").addEventListener("change", anyRefresh);
$("anyKid").addEventListener("change", anyRefresh);
$("anyTpl").addEventListener("click", async () => { const M = await import("./anyimp.js"); await saveFile(new Blob([M.templateCsv()], { type: "text/csv;charset=utf-8" }), "바나나북코드-책기록-양식.csv"); });
$("anySave").addEventListener("click", () => {
  const p = anyPlan; if (!p?.toAdd.length) return;
  allRecords = [...p.toAdd, ...allRecords];
  recSave(); viewRecords(); render();
  anyPlan = null; $("anyDialog").close("saved");
  toast(`${BK_C} ${p.toAdd.length.toLocaleString()}권을 가져왔어요!`, 3200, true);
});

// 다른 기기(휴대폰·컴퓨터)에서 저장한 기록이 들어오면 화면을 다시 그림
sync.onRemote(() => { if (PEEK) return; loadState(); renderKids(); render(); });

// ---------- 시작 ----------
renderKids();
render();
go(["port", "stats", "board", "blog", "shelf"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "home");
warmUpDetector();
// v364: 서비스워커가 "우리 보관함에 없는 표지"를 알려 주면, 로그인한 폰이 작게 줄여(200px webp) 한 번만 올려 둠 → 다음부터 모두 빨리
const coverQ = [], coverSeen = new Set(); let coverBusy = 0, coverDone = 0;
function coverFill() {
  while (coverBusy < 2 && coverQ.length && coverDone < 30) {
    const { key, src } = coverQ.shift(); coverBusy++; coverDone++;
    new Promise((ok, no) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => ok(im); im.onerror = no; im.src = src; setTimeout(no, 20000); })
      .then((im) => {
        if (im.naturalWidth < 20) return null; // 표지 없음(1px 그림)
        const w = Math.min(200, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth), cv = document.createElement("canvas");
        cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, h);
        return new Promise((r) => cv.toBlob(r, "image/webp", 0.8))
          .then((b) => (b && b.type !== "image/webp" ? new Promise((r) => cv.toBlob(r, "image/jpeg", 0.82)) : b)); // v447: 아이폰은 webp를 못 만들어서 jpg (이름은 그대로 .webp)
      })
      .then((b) => (b && b.size < 150000 ? sync.coverPut(key, b) : null))
      .catch(() => {}).finally(() => { coverBusy--; coverFill(); });
  }
}
navigator.serviceWorker?.addEventListener?.("message", (e) => {
  const d = e.data; if (d?.type !== "cover-miss" || !d.key || coverSeen.has(d.key)) return;
  coverSeen.add(d.key); coverQ.push({ key: d.key, src: d.src }); setTimeout(coverFill, 3000);
});
// 새 버전 알림 (v237): 앱이 다시 화면에 나올 때 서버 버전(sw.js의 kbc-v○○○)을 확인
// 적는 중(열린 창·입력 중)이 아니고 10분 넘게 안 봤으면 조용히 새로고침, 아니면 아래 띠만 띄움
let appVer = null, hiddenAt = 0, verBusy = false, verAt = Date.now();
const serverVer = () => fetch(`/sw.js?v=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.text() : "")).then((t) => (t.match(/kbc-v\d+/) || [])[0] || null).catch(() => null);
// v580: 화면 파일을 기기 것부터 쓰므로, 지금 버전은 서비스워커에게 물어봄 (예전 서비스워커면 답이 없어 서버 것으로)
const swVer = () => new Promise((ok) => {
  const w = navigator.serviceWorker?.controller; if (!w) { ok(null); return; }
  const ch = new MessageChannel(); ch.port1.onmessage = (e) => ok(e.data || null); w.postMessage({ type: "ver" }, [ch.port2]); setTimeout(() => ok(null), 1500);
});
const hadSw = !!navigator.serviceWorker?.controller; let touched = false;
for (const t of ["pointerdown", "keydown"]) addEventListener(t, () => { touched = true; }, { once: true, capture: true });
const swReady = (w) => new Promise((ok) => { if (!w || w.state === "activated") { ok(true); return; } w.addEventListener("statechange", () => { if (w.state === "activated") ok(true); else if (w.state === "redundant") ok(false); }); setTimeout(() => ok(false), 20000); });
// 새 버전 파일이 다 준비된 뒤 새로 열기. 준비가 안 되면 기기에 둔 앱 파일을 비워 서버에서 받게 함 (기록은 건드리지 않음)
async function toNewVer(quiet) {
  try {
    const r = await navigator.serviceWorker?.getRegistration?.();
    if (r) { await r.update(); await swReady(r.installing || r.waiting); if (appVer && (await swVer()) === appVer) for (const k of await caches.keys()) if (/^kbc-v\d+$/.test(k)) await caches.delete(k); }
  } catch { /* 그냥 새로 열기 */ }
  if (quiet && writingNow()) { showUpdBar(); return; }
  location.reload();
}
swVer().then((v) => v || serverVer()).then((v) => { appVer = v; });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").then((r) => {
  if (!hadSw) return;
  const onNew = async () => {
    if (!(await swReady(r.installing || r.waiting))) return;
    let last = 0; try { last = +sessionStorage.getItem("kbc:autoRe") || 0; } catch { /* 없음 */ }
    // 막 열어서 아직 아무것도 안 눌렀으면 조용히 새 버전으로, 아니면 아래 띠만
    if (!touched && !writingNow() && performance.now() < 20000 && Date.now() - last > 60000) { try { sessionStorage.setItem("kbc:autoRe", Date.now()); } catch { /* 없음 */ } location.reload(); } else showUpdBar();
  };
  if (r.installing || r.waiting) onNew(); else { r.addEventListener("updatefound", onNew, { once: true }); r.update().catch(() => {}); } // v584: 열 때 바로 새 버전을 물어봄 (아이폰은 늦게 물어봄)
}).catch(() => {});
const writingNow = () => !!document.querySelector("dialog[open]") || !$("scanner").hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || !!document.activeElement?.isContentEditable;
function showUpdBar() {
  let el = $("updBar");
  if (!el) {
    el = document.createElement("button"); el.type = "button"; el.id = "updBar"; el.className = "upd-bar";
    el.innerHTML = `<b>새 버전이 나왔어요</b><span>눌러서 업데이트 ›</span>`;
    el.addEventListener("click", () => { el.disabled = true; el.innerHTML = "<b>새 버전을 받는 중…</b>"; toNewVer(); });
    document.body.append(el); setInterval(updPlace, 1000);
  }
  el.hidden = false; updPlace();
}
// v584: 팀방·블로그처럼 보는 창이 열려 있으면 띠가 창 뒤에 숨어 안 보였음 — 그 창 안에 띄움 (글을 적는 창이거나 적던 글이 있으면 빼고)
const UPD_IN = new Set(["cornerPage", "blogView", "momPage", "postView", "alertPage", "bookPage", "gbPage", "pastPage"]);
function updPlace() {
  const el = $("updBar"); if (!el || el.disabled) return;
  const d = [...document.querySelectorAll("dialog[open]")].pop();
  const host = d && UPD_IN.has(d.id) && ![...d.querySelectorAll("textarea")].some((x) => x.value.trim()) ? d : document.body;
  if (el.parentNode !== host) host.append(el);
}
async function checkVer(away) {
  if (verBusy || !appVer || !navigator.onLine || Date.now() - verAt < 2 * 60 * 1000) return; // v584: 2분에 한 번만 물어봄 (v580은 5분)
  verBusy = true;
  const v = await serverVer(); verBusy = false; verAt = Date.now();
  if (!v || v === appVer) return;
  if (away > 10 * 60 * 1000 && !writingNow()) toNewVer(true); else showUpdBar();
}
// 앱으로 돌아올 때도 새 공지 팝업 확인 (v237): 적는 중이면 다 적고 나서
let newsPending = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  const away = hiddenAt ? Date.now() - hiddenAt : 0;
  checkVer(away);
  if (away > 60 * 1000) newsPending = true;
});
setInterval(() => { if (newsPending && !document.hidden && !writingNow()) { newsPending = false; maybeNews(); } }, 3000);
setInterval(() => { if (!document.hidden) checkVer(0); }, 30 * 60 * 1000); // 켜 둔 채로 쓰는 중이면 30분마다 띠만
// 지금 store(내 기록 또는 구경 중인 친구 기록)에서 화면 상태를 다시 읽기
function loadState() {
  kids = readJSON(KIDS_KEY, []);
  activeKid = store.getItem(ACTIVE_KEY);
  if (!kids.some((k) => k.id === activeKid)) activeKid = kids[0]?.id || null;
  allRecords = recLoad().map(migrate); viewRecords();
  allJournal = readJSON(JOURNAL_KEY, []); viewJournal();
  const cl = readJSON(CATS_KEY, null);
  catList = (Array.isArray(cl) ? cl : [...DEFAULT_CATS]).map((c) => ({ ...c, icon: toIcon(c.icon), ...(c.key === "secret" && c.name === "나만보기" ? { name: "비공개 메모" } : {}) }));
  refreshCats();
  $("monthFilter").value = "all";
}

// 화면에 고정된 아이콘 채우기 (탭, 설정, 책 스캔, 책장 제목)
document.querySelectorAll("[data-ico]").forEach((el) => { el.innerHTML = ico(el.dataset.ico); });

// ---------- 엄마 별명 ----------
let nickFirst = false, nFace = { f: 0, c: 0 };
function paintFacePick() {
  $("nFaceNow").innerHTML = nFace.p ? `<img src="${esc(nFace.p)}" alt="내 사진">` : faceSvg(nFace);
  $("nFaceNow").classList.toggle("ph", !!nFace.p);
  $("nPhotoDel").hidden = !nFace.p; $("nPhotoBtn").setAttribute("aria-label", nFace.p ? "사진 바꾸기" : "사진 올리기");
  $("nFaces").innerHTML = Array.from({ length: FACE_COUNT }, (_, i) => `<button type="button" class="${i === nFace.f && !nFace.p ? "on" : ""}" data-f="${i}" aria-label="표정 ${i + 1}">${faceSvg({ f: i, c: nFace.c })}</button>`).join("");
  $("nCols").innerHTML = FACE_COLORS.map((x, i) => `<button type="button" class="${i === nFace.c && !nFace.p ? "on" : ""}" data-c="${i}" style="background:${x}" aria-label="색 ${i + 1}"></button>`).join("");
}
$("nFaces").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { nFace.f = Number(b.dataset.f); delete nFace.p; paintFacePick(); } });
// 사진: 가운데를 정사각형으로 잘라 작게 줄여서 올림
async function squareJpeg(file, size = 240) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas");
    cv.width = cv.height = size;
    cv.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.85));
  } finally { URL.revokeObjectURL(url); }
}
$("nPhotoBtn").addEventListener("click", () => { if (!AUTH.user || AUTH.offline) { toast("사진은 인터넷에 연결돼 있을 때 올릴 수 있어요"); return; } $("nPhotoFile").click(); });
$("nPhotoFile").addEventListener("change", async () => {
  const f = $("nPhotoFile").files[0]; $("nPhotoFile").value = ""; if (!f) return;
  $("nPhotoBtn").disabled = true; $("nPhotoBtn").classList.add("busy");
  try { const blob = await squareJpeg(f); nFace.p = await sync.uploadAvatar(blob); }
  catch { toast("사진을 올리지 못했어요. 다른 사진으로 해 보세요"); }
  $("nPhotoBtn").disabled = false; $("nPhotoBtn").classList.remove("busy"); paintFacePick();
});
$("nPhotoDel").addEventListener("click", () => { delete nFace.p; paintFacePick(); });
$("nCols").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) { nFace.c = Number(b.dataset.c); delete nFace.p; paintFacePick(); } });
function openNick(first = false) {
  nickFirst = first;
  $("nTitle").textContent = first ? "엄마 별명을 정해 주세요" : "엄마 별명 바꾸기";
  $("nIn").value = sync.myNick(); $("nErr").textContent = "";
  nFace = validFace(sync.myFace()) ? { ...sync.myFace() } : { f: 0, c: 0 };
  paintFacePick();
  $("nCancel").hidden = first;
  const pv = sync.myProviders(); $("nMerge").hidden = !(first && pv.includes("kakao") && !pv.includes("email")); // v359: 카카오로 처음 들어온 사람만
  $("nickDialog").showModal();
  setTimeout(() => $("nIn").focus(), 50);
}
$("nickDialog").addEventListener("cancel", (e) => { if (nickFirst) e.preventDefault(); });
// v359: 예전 계정과 합치기 — 빈 새 계정을 지우고, 예전 이메일로 로그인하면 카카오를 그 계정에 연결
const MERGE_KEY = "kbc:mergeKakao";
$("nMerge").addEventListener("click", async () => {
  if (!confirm("예전 이메일 계정과 합칠까요?\n\n1. 카카오로 방금 만들어진 빈 계정은 지워져요\n2. 예전 이메일과 비밀번호로 로그인해 주세요\n3. 로그인하면 카카오를 예전 계정에 연결해 드려요\n\n다음부터는 카카오로 눌러도 예전 기록 그대로 들어와요.")) return;
  $("nMerge").disabled = true;
  try { await sync.deleteMeIfEmpty(); }
  catch (e) {
    $("nMerge").disabled = false;
    toast(/not empty|old/.test(String(e?.message)) ? "이미 기록이 있는 계정이라 합칠 수 없어요. bananabookcode@gmail.com 으로 알려 주세요" : "지금은 합칠 수 없어요. 인터넷 연결을 확인해 주세요", 5000);
    return;
  }
  try { localStorage.setItem(MERGE_KEY, String(Date.now())); } catch {}
  location.reload();
});
$("nIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("nSave").click(); } });
$("nSave").addEventListener("click", async () => {
  const v = $("nIn").value.trim();
  if (!/^[0-9A-Za-z가-힣_]{2,12}$/.test(v)) { $("nErr").textContent = "한글·영어·숫자로 2~12자, 띄어쓰기 없이 적어 주세요"; return; }
  $("nSave").disabled = true; $("nErr").textContent = "";
  try {
    const hadPhoto = !!facePhoto(sync.myFace());
    await sync.setNick(v, { f: nFace.f, c: nFace.c, ...(nFace.p ? { p: nFace.p } : {}) });
    if (hadPhoto && !nFace.p) sync.removeAvatar();
    $("nickDialog").close("saved");
    if (kids.some((k) => k.adult)) renderKids();
    toast(`반가워요, ${v}님!`);
    if (nickFirst && !kids.length) openKids(true);
    boardLoaded = "";
    if (!$("postView").open && document.querySelector('.tab[data-tab="board"]:not([hidden])')) renderBoard();
  } catch (err) {
    $("nErr").textContent = err.message === "taken" ? "다른 분이 쓰고 있는 별명이에요. 다른 별명을 골라 주세요" : "저장하지 못했어요. 인터넷 연결을 확인해 주세요";
  }
  $("nSave").disabled = false;
});
$("setNick").addEventListener("click", () => { $("settingsDialog").close("away"); openNick(false); });

// ---------- 게시판 ----------
const BOARDS = { free: "자유", books: "책 추천", qna: "질문" };
// v323: 바나나 사랑방 코너장 배지 · 코너 글
// v356: 코너 이름·색은 서버 corners 표에서 (gb·news는 예전 짧은 이름 그대로)
// v434: 팀방 기호 = 하트 (corners.icon "heart" → 선 하트 그림, 글자 자리엔 ♡). 팀방 팀장은 다른 게시판 이름 뒤 기호 안 붙임
const HEART_SVG = `<svg class="ic-heart" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/></svg>`;
const TETRIS_SVG = `<svg class="ic-tetris" viewBox="0 0 48 48" width="1.15em" height="1.15em" stroke="#5A4300" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path fill="#7FC8E8" d="M17.5 13.2l12.6-.4.3 12.4-12.7.3z"/><path fill="#F4A9C0" d="M5.3 26.4l12.4-.5.2 12.3-12.3.4z"/><path fill="#FAC775" d="M17.9 25.9l12.5.2-.3 12.5-12.3-.3z"/><path fill="#97C459" d="M30.4 26.1l12.3-.4.4 12.6-12.6.2z"/></svg>`; // v436: 테트리스 몰데
const icHtml = (ic) => (ic === "heart" ? HEART_SVG : ic === "tetris" ? TETRIS_SVG : esc(ic || "📌"));
const icTxt = (ic) => (ic === "heart" ? "♡" : ic === "tetris" ? "🧱" : ic || "📌");
// v558: 홈 게시판 「팀방·코너」 꼬리표는 짧게 한 줄 — 신문 · 글방 · 몰데 · 팀방
const cnTag = (p) => { const k = p.topic?.corner || "", nm = sync.cornerInfo(k)?.name || ""; return p.topic?.team ? "👥 팀방" : k === "news" ? "📰 신문" : k === "gb" ? "✏️ 글방" : sync.cornerInfo(k)?.icon === "🎉" ? "🎉 몰데" : /몰데|몰입데이/.test(nm) ? `${icTxt(sync.cornerInfo(k)?.icon || "🧱")} 몰데` : `${icTxt(sync.cornerInfo(k)?.icon || "📌")} ${nm.replace(/^\[[^\]]*\]\s*/, "").slice(0, 3)}`; };
const cnKo = (c) => (c === "gb" ? "✏️ 글방쪽지" : c === "news" ? "📰 신문" : (({ icon, name }) => `${icTxt(icon)} ${name}`)(sync.cornerInfo(c) || { icon: "📌", name: c }));
const cnLong = (c) => (c === "gb" ? "📮 글방쪽지" : c === "news" ? "📰 신문 읽어주는 엄마" : cnKo(c));
const cnColor = (c) => (/^#[0-9a-f]{6}$/i.test(sync.cornerInfo(c)?.color || "") ? sync.cornerInfo(c).color : "#7A5A2F");
const CN_OP = { news: "01ed4f19-726d-42d3-8da8-e77c4e2aecfd", gb: "058f5676-2f24-4eb4-9f31-c3686d3688d8" }; // 코너 의견 글
const cnIc = (c) => (c === "gb" ? "✏️" : c === "news" ? "📰" : icHtml(sync.cornerInfo(c)?.icon));
const cBadge = (uid, only = "") => !only ? "" : sync.cornerOf(uid).filter((c) => c === only && sync.cornerInfo(c)?.icon !== "heart").map((c) => `<i class="cn-badge" style="font-style:normal;font-size:11px;font-weight:700;color:#fff;background:${cnColor(c)};border-radius:6px;padding:0 5px;margin-left:4px;white-space:nowrap;vertical-align:1px" title="${esc(cnLong(c))} 코너장" aria-label="${esc(cnLong(c))} 코너장">${cnIc(c)}</i>`).join(""); // v397: 별명이 안 잘리게 기호만
const cnMine = (p) => { const c = p?.topic?.corner || p?.topic?.corner_op; return !!c && sync.myCorners().includes(c); };
let wCornerPre = "";
let board = "free", boardLoaded = "", postNow = null;
const viewed = new Set(); // 이번에 앱을 켜고 조회수를 올린 글
const ago = (iso) => {
  const d = new Date(iso), now = new Date();
  if (localDay(d) === localDay(now)) return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.getFullYear() === now.getFullYear() ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};
// 게시판: 카드 · 목록 · 사진 보기 + 쪽 넘기기 (보기 방식과 목록 줄 수는 이 기기에 기억)
const BV_KEY = "kbc-board-view", BR_KEY = "kbc-board-rows";
let bView = (() => { try { const v = localStorage.getItem(BV_KEY); return ["card", "list", "photo"].includes(v) ? v : "card"; } catch { return "card"; } })();
let bRows = (() => { try { return [10, 20, 30].includes(Number(localStorage.getItem(BR_KEY))) ? Number(localStorage.getItem(BR_KEY)) : 10; } catch { return 10; } })();
let bList = [], bPg = 1, bQ = "";
const bNorm = (t) => String(t || "").toLowerCase().replace(/\s+/g, "");
const bShown = () => { const q = bNorm(bQ); return q ? bList.filter((p) => bNorm(p.title + " " + plainText(p.body || "") + " " + p.nick).includes(q)) : bList; };
async function renderBoard(force = false) {
  paintCnNote();
  [...$("boardPick").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.b === board)));
  if (!AUTH.user || AUTH.offline) { $("postList").innerHTML = `<li class="muted">게시판은 인터넷에 연결돼 있을 때 볼 수 있어요.</li>`; $("bPg").innerHTML = ""; return; }
  if (!force && boardLoaded === board) return;
  boardLoaded = board;
  $("postList").className = "post-list"; $("postList").innerHTML = `<li class="muted">불러오는 중…</li>`; $("bPg").innerHTML = "";
  try {
    const list = await sync.listPosts(board);
    if (boardLoaded !== board) return;
    bList = list; bPg = 1; paintBoard();
    if (document.querySelector('.tab[data-tab="board"]:not([hidden])')) markBoardSeen(board); // 목록을 봤으니 새 글 표시 지움
  } catch {
    boardLoaded = "";
    $("postList").innerHTML = `<li class="muted">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</li>`;
  }
}
const bThumb = (p, cls, none = false) => p.photos?.[0] ? `<span class="${cls}" data-ph="${esc(p.photos[0])}"></span>` : p.topic?.title ? `<span class="${cls}">${topicCover(p.topic, "pop-img")}</span>` : none ? `<span class="${cls} none">${esc(p.title)}</span>` : "";
const bPin = (p) => (p.pinned ? `<span class="pin">공지</span>` : "") + nwSchTag(p); // v370: 내 예약 글이면 「⏰ 예약」
function paintBoard() {
  document.querySelectorAll("#bvBar [data-v]").forEach((b) => { const on = b.dataset.v === bView; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  $("bRows").hidden = bView !== "list"; $("bRows").value = String(bRows);
  const el = $("postList");
  el.className = "post-list pv-" + bView;
  const shown = bShown();
  const per = bView === "list" ? bRows : bView === "photo" ? 16 : 12, pages = Math.max(1, Math.ceil(shown.length / per));
  bPg = Math.min(Math.max(1, bPg), pages);
  $("bPg").innerHTML = pagerHtml(bPg, pages);
  if (!shown.length) { el.innerHTML = bQ.trim() ? `<li class="muted">'${esc(bQ.trim())}' 들어간 글이 없어요. 다른 게시판도 골라 보세요.</li>` : `<li class="muted">아직 글이 없어요. 첫 글을 써 보세요!</li>`; return; }
  const l = shown.slice((bPg - 1) * per, bPg * per);
  if (bView === "list") {
    el.innerHTML = l.map((p) => `<li><button type="button" class="pl-row${p.pinned ? " pinned" : ""}" data-id="${p.id}"><span class="plr-t">${bPin(p)}${esc(p.title)}${p.nComments ? ` <em>(${p.nComments})</em>` : ""}</span><span class="plr-w">${esc(p.nick)}</span><span class="plr-d">${ago(p.created_at)}</span></button></li>`).join("");
  } else if (bView === "photo") {
    el.innerHTML = l.map((p) => `<li><button type="button" class="ph-card" data-id="${p.id}">${bThumb(p, "ph-im", true)}<b>${bPin(p)}${esc(p.title)}</b><small>${esc(p.nick)} · ${ago(p.created_at)}${p.nComments ? ` · ${ico("message")}${p.nComments}` : ""}</small></button></li>`).join("");
  } else {
    el.innerHTML = l.map((p) => `<li><button type="button" class="post-row${p.pinned ? " pinned" : ""}" data-id="${p.id}">
        ${bThumb(p, "pr-th")}<span class="pr-tx">
        <b>${bPin(p)}${esc(p.title)}</b>
        <span class="pr-pv">${esc(plainText(p.body || "").replace(/\s+/g, " ").slice(0, 90))}</span>
        <small><span class="who">${avatar(p.nick, p.face, "av xs")}${esc(p.nick)}${cBadge(p.user_id, p.topic?.corner || p.topic?.corner_op || "")}</span><span>${ago(p.created_at)}</span>${p.views ? `<span>${ico("eye")} ${p.views}</span>` : ""}${p.nComments ? `<span>${ico("message")} ${p.nComments}</span>` : ""}${p.nLikes ? `<span>${ico("heart")} ${p.nLikes}</span>` : ""}</small></span>
      </button></li>`).join("");
  }
  if (bView === "photo" || (bView === "card" && WIDE.matches)) { // 사진: 글의 첫 번째 사진 (없으면 책 표지)
    const ths = [...el.querySelectorAll("[data-ph]")];
    if (ths.length) sync.thumbUrls(ths.map((x) => x.dataset.ph)).then((u) => ths.forEach((x, i) => { if (u[i]) x.innerHTML = `<img src="${esc(u[i])}" alt="" loading="lazy">`; })).catch(() => {});
    fillTopicImgs(el);
  }
}
$("bvBar").addEventListener("click", (e) => {
  const b = e.target.closest("[data-v]"); if (!b || b.dataset.v === bView) return;
  bView = b.dataset.v; try { localStorage.setItem(BV_KEY, bView); } catch {}
  bPg = 1; paintBoard();
});
$("bRows").addEventListener("change", () => { bRows = Number($("bRows").value) || 10; try { localStorage.setItem(BR_KEY, String(bRows)); } catch {} bPg = 1; paintBoard(); });
$("bPg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-p]"); if (!b || b.disabled) return;
  bPg = Number(b.dataset.p); paintBoard();
  $("boardPick").scrollIntoView({ block: "start", behavior: "smooth" });
});
$("boardPick").addEventListener("click", (e) => { const b = e.target.closest("[data-b]"); if (b) { board = b.dataset.b; renderBoard(b.classList.contains("has-new")); } });

// ---------- 게시판 새 글 표시 (N) ----------
// 게시판마다 마지막으로 목록을 본 시각을 이 기기에 적어 두고, 그 뒤에 남이 올린 글이 있으면 버튼에 N, 아래 메뉴에 점
const BOARD_SEEN = "kbc:boardSeen";
let boardNews = {}, boardNewsAt = 0;
const boardSeen = () => { try { return JSON.parse(localStorage.getItem(BOARD_SEEN)) || {}; } catch { return {}; } };
function paintBoardNew() {
  const seen = boardSeen(); let any = false;
  for (const b of $("boardPick").children) {
    const at = Date.parse(boardNews[b.dataset.b] || "") || 0, isNew = at > (Date.parse(seen[b.dataset.b] || "") || 0);
    b.classList.toggle("has-new", isNew); any = any || isNew;
  }
  document.querySelector('.tabbar button[data-go="home"]')?.classList.toggle("has-new", any);
}
function markBoardSeen(b) {
  const s = boardSeen(); s[b] = new Date().toISOString();
  try { localStorage.setItem(BOARD_SEEN, JSON.stringify(s)); } catch { /* 저장 못 해도 넘어감 */ }
  paintBoardNew();
}
async function loadBoardNews() {
  if (PEEK || !AUTH.user || AUTH.offline) return;
  if (Date.now() - boardNewsAt < 60000) { paintBoardNew(); return; }
  boardNewsAt = Date.now();
  try { boardNews = await sync.boardNews(); } catch { boardNewsAt = 0; return; }
  paintBoardNew();
  // 게시판을 보고 있는데 지금 게시판에 새 글이 왔으면 목록을 새로 불러옴
  if (document.querySelector('.tab[data-tab="board"]:not([hidden])') && !$("postView").open && [...$("boardPick").children].some((x) => x.dataset.b === board && x.classList.contains("has-new"))) renderBoard(true);
}
setTimeout(() => loadBoardNews(), 1500);
$("postList").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) openPost(b.dataset.id); });

async function openPost(id) {
  if (!$("postView").open) $("postView").showModal();
  $("pTitle").textContent = "불러오는 중…"; $("pMeta").textContent = ""; $("pBody").textContent = "";
  $("pComments").innerHTML = ""; $("pActions").innerHTML = ""; $("pRx").hidden = true; $("pBoard").textContent = "";
  try {
    const p = await sync.getPost(id);
    if (!p) { $("postView").close(); toast("지워진 글이에요"); renderBoard(true); dropCornerPost(id); return; }
    postNow = p;
    paintPost();
    if (!viewed.has(id)) {
      viewed.add(id);
      sync.bumpView(id).then((n) => { if (n != null && postNow?.id === id && n !== postNow.views) { postNow.views = n; paintMeta(); boardLoaded = ""; } }).catch(() => viewed.delete(id));
    }
  } catch { $("pTitle").textContent = "불러오지 못했어요. 인터넷 연결을 확인해 주세요."; }
}
function paintMeta() {
  const p = postNow;
  $("pMeta").innerHTML = `<button type="button" class="nick-link" data-u="${esc(p.user_id)}">${avatar(p.nick, p.face, "av xs")}${esc(p.nick)}</button>${cBadge(p.user_id, p.topic?.corner || p.topic?.corner_op || "")} · ${Date.parse(p.created_at) > Date.now() ? nwSchTag(p).replace(/<[^>]+>/g, "") : ago(p.created_at)}${p.updated_at && Date.parse(p.updated_at) - Date.parse(p.created_at) > 60000 ? " · 고침" : ""} · 조회 ${p.views || 0}`;
}
function paintPost() {
  const p = postNow, mine = p.user_id === sync.myId(), adm = sync.amAdmin();
  $("pBoard").textContent = p.topic?.corner ? `${cnKo(p.topic.corner)} 코너 글` : `${BOARDS[p.board] || ""}${p.pinned ? " · 공지" : ""}`;
  if (p.topic?.corner) $("pBoard").innerHTML = `<button type="button" class="pb-team" data-cn="${esc(p.topic.corner)}">${esc(cnKo(p.topic.corner))} ${p.topic.team ? "팀방" : "코너"} 구경 가기 ›</button>`; /* v557: 코너 글도 그 코너로 */ // v551: 팀방 글이면 그 팀방으로 // v343: 코너 글은 '자유 ·' 없이
  $("pTitle").textContent = p.title;
  pastCmtGate(p); // v559: 지난 팀방 댓글은 팀원만 3일
  paintMeta();
  $("pTopic").innerHTML = p.topic?.title ? topicCardHtml(p.topic) : "";
  fillTopicImgs($("pTopic"));
  { const paint = () => { $("pBody").innerHTML = richHtml(p.body, p.photos || [], "ph-row inl", "rt-p", p.topic?.books || [], foFix(p.topic?.folio, () => { if (postNow?.id === p.id && $("postView").open) paint(); }), p.topic?.pw); }; paint(); } // 사진·책 카드는 글 사이에 (예전 글 사진은 맨 아래)
  fillPhotoRows($("pBody"));
  $("pFiles").innerHTML = (p.topic?.files || []).map((f, i) => `<li><button type="button" class="file-dl" data-i="${i}">${ico("download")}<b>${esc(f.name)}</b><small>${fmtSize(f.size)}</small></button></li>`).join("");
  $("pRx").hidden = false;
  gbwShow(p); // v389: 글방쪽지 글 — 아이 글 써 보기
  paintRx($("pLike"), $("pCmtGo"), p.nLikes, p.liked, p.comments.length, mine);
  if ($("pWho").dataset.id !== p.id || !mine) { $("pWho").hidden = true; $("pWho").dataset.id = p.id; }
  paintScrap($("pScrap"), $("pSWho"), "post", p);
  $("pActions").innerHTML = [
    adm ? actBtn("pin", "pin", p.pinned ? "공지 풀기" : "공지로 고정", p.pinned) : "",
    adm ? actBtn("pop", "bell", p.popup ? "팝업 끄기" : "앱 켤 때 팝업으로 알리기", p.popup) : "",
    mine ? actBtn("edit", "pencil", "고치기") : "",
    mine || adm ? actBtn("del", "trash", "지우기") : "",
    !mine && !adm && sync.myId() ? actBtn("report", "flag", "신고") : "",
  ].join("");
  $("pCnt").textContent = p.comments.length || "";
  $("pComments").innerHTML = cmtTree(p.comments, (c) => c.user_id === sync.myId() || adm || cnMine(p), !adm && !cnMine(p), "comments");
  fillCh($("pComments"));
  { const ims = [...$("pComments").querySelectorAll("img[data-gph]")]; if (ims.length) sync.thumbUrls(ims.map((x) => x.dataset.gph)).then((u) => ims.forEach((x, i) => { if (u[i]) x.src = u[i]; })).catch(() => {}); } // v568: 댓글 사진
  setReTo("p", null);
}
// 댓글 + 답글 (한 단계) — 답글의 답글도 같은 댓글 아래에 붙어요
// 내 글이면 "수정" 단추 · 고친 글이면 "수정됨"
const edBtn = (c, tb, max) => (c.user_id && c.user_id === sync.myId() ? `<button type="button" class="ed-btn" data-ed="${esc(c.id)}" data-tb="${tb}" data-max="${max}">수정</button>` : "");
const edMark = (c) => (c.edited_at ? `<small class="ed-mark" data-em="${esc(c.id)}"> · 수정됨</small>` : `<small class="ed-mark" data-em="${esc(c.id)}"></small>`);
// v497: 블로그 댓글에는 코너장 기호를 안 붙여요 (게시판에서만)
function cmtTree(list, canDel, canReport = true, tb = "comments") {
  const ids = new Set(list.map((c) => c.id));
  const top = list.filter((c) => !c.parent_id || !ids.has(c.parent_id));
  const row = (c, root) => `<li${root !== c.id ? ` class="re"` : ""}><div>${root !== c.id ? `<span class="re-mark">↳</span>` : ""}<button type="button" class="who" data-u="${esc(c.user_id)}">${avatar(c.nick, c.face, "av xs")}<b>${esc(c.nick)}</b></button>${(tb === "blog_comments" ? "" : cBadge(c.user_id, postNow?.topic?.corner || postNow?.topic?.corner_op || ""))}<small>${ago(c.created_at)}</small>${edMark(c)}${c.is_secret ? `<i class="sec-tag" title="비밀 댓글">🔒</i>` : ""}
      ${sync.myId() && !AUTH.offline ? `<button type="button" class="nh ch" data-ch="${esc(c.id)}" data-tb="${tb}" data-n="0" data-m="0"${c.user_id && c.user_id === sync.myId() ? ` data-own="1"` : ""} aria-label="댓글 좋아요">${HEART_()}</button>` : ""}${sync.myId() ? `<button type="button" class="re-btn" data-r="${root}" data-n="${esc(c.nick)}">답글</button>` : ""}${edBtn(c, tb, 1000)}${canDel(c) ? `<button type="button" class="x" data-c="${c.id}" aria-label="댓글 지우기">✕</button>` : canReport && sync.myId() ? `<button type="button" class="rp-btn" data-rp="${c.id}">신고</button>` : ""}</div>${c.is_secret && c.body == null ? `<p class="sec-hid">🔒 비밀 댓글이에요</p>` : `<p data-bd="${esc(c.id)}">${linkHtml(esc(c.body))}</p>${c.photo ? `<button type="button" class="gb-ph cm-ph" data-cph="${esc(c.photo)}" aria-label="사진 크게 보기"><img data-gph="${esc(c.photo)}" alt=""></button>` : ""}`}</li>`;
  return top.map((c) => row(c, c.id) + list.filter((r) => r.parent_id === c.id).map((r) => row(r, c.id)).join("")).join("")
    || `<li class="muted">첫 댓글을 남겨 보세요</li>`;
}
const reTo = {}; // { p: { id, nick }, bv: … }
function setReTo(k, x) {
  reTo[k] = x;
  const el = $(k + "ReTo");
  el.hidden = !x;
  el.innerHTML = x ? `<span>↳ <b>${esc(x.nick)}</b> 님에게 답글</span><button type="button" data-cancel>취소</button>` : "";
  $(k + "CIn").placeholder = x ? "답글을 적어 주세요" : "댓글을 적어 주세요";
  if (x) $(k + "CIn").focus();
}
for (const k of ["p", "bv"]) $(k + "ReTo").addEventListener("click", (e) => { if (e.target.closest("[data-cancel]")) setReTo(k, null); });
$("pClose").addEventListener("click", () => $("postView").close());
$("postView").addEventListener("close", () => { if (!boardLoaded) renderBoard(); }); // 댓글·좋아요 수 새로 고침
$("pCmtGo").addEventListener("click", () => { $("pCIn").scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => $("pCIn").focus(), 250); });
$("pLike").addEventListener("click", async () => {
  const p = postNow; if (!p) return;
  if (p.user_id === sync.myId()) { if (p.nLikes) toggleWho($("pWho"), "post", p.id); return; } // 내 글: 누가 눌렀는지 펼치기
  const on = !p.liked;
  p.liked = on; p.nLikes = Math.max(0, (p.nLikes || 0) + (on ? 1 : -1)); paintPost();
  try { await sync.toggleLike(p.id, on); boardLoaded = ""; }
  catch { p.liked = !on; p.nLikes += on ? -1 : 1; paintPost(); toast("인터넷 연결을 확인해 주세요"); }
});
$("cnKidNick").addEventListener("click", async (e) => { const b = e.target.closest("[data-kn]"); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.kn); toast(`「${b.dataset.kn}」 복사했어요 · 신청 칸에 붙여 넣으세요`); } catch { toast(`별명: ${b.dataset.kn}`); } }); // v559
$("pActions").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]"); const p = postNow; if (!b || !p) return;
  if (b.dataset.a === "report") { reportIt("post", p.id); return; }
  if (b.dataset.a === "edit") { $("postView").close(); openWrite(p); return; }
  if (b.dataset.a === "del") {
    if (!confirm("이 글을 지울까요? 댓글도 함께 지워져요. 되돌릴 수 없어요.")) return;
    try { await sync.deletePost(p); $("postView").close(); toast("글을 지웠어요"); renderBoard(true); if (p.topic?.corner) dropCornerPost(p.id); }
    catch { toast("지우지 못했어요. 인터넷 연결을 확인해 주세요"); }
    return;
  }
  if (b.dataset.a === "pop") {
    const on = !p.popup;
    try { await sync.setPopup(p.id, on); p.popup = on; if (on) p.pinned = true; paintPost(); boardLoaded = ""; toast(on ? "앱을 켤 때 이 글을 팝업으로 알려요 (공지로도 고정했어요)" : "팝업을 껐어요", 3000); }
    catch { toast("바꾸지 못했어요"); }
    return;
  }
  if (b.dataset.a === "pin") {
    try { await sync.setPinned(p.id, !p.pinned); p.pinned = !p.pinned; paintPost(); boardLoaded = ""; toast(p.pinned ? "공지로 고정했어요" : "공지를 풀었어요"); }
    catch { toast("바꾸지 못했어요"); }
  }
});
$("pComments").addEventListener("click", async (e) => {
  { const w = e.target.closest(".who[data-u]"); if (w) { openMom(w.dataset.u); return; } }
  const rp = e.target.closest("[data-rp]"); if (rp) { reportIt("comment", rp.dataset.rp); return; }
  { const ph = e.target.closest("[data-cph]"); if (ph) { try { const [u] = await sync.photoUrls([ph.dataset.cph]); if (u) avPop(u); } catch { /* 없음 */ } return; } } // v568
  const r = e.target.closest("[data-r]"); if (r) { setReTo("p", { id: r.dataset.r, nick: r.dataset.n }); return; }
  const b = e.target.closest("[data-c]"); if (!b || !postNow) return;
  if (!confirm("이 댓글을 지울까요?")) return;
  try { await sync.deleteComment(b.dataset.c, postNow.comments.find((x) => x.id === b.dataset.c)?.photo || null); boardLoaded = ""; openPost(postNow.id); }
  catch { toast("지우지 못했어요"); }
});
// v568: 게시판 댓글에도 사진 한 장 (방명록과 같은 모양)
let pcPic = null;
function pcPicSet(p) { if (pcPic?.url) URL.revokeObjectURL(pcPic.url); pcPic = p; const v = $("pCPv"); v.hidden = !p; v.innerHTML = p ? `<img src="${p.url}" alt=""><button type="button" data-pv="ed" aria-label="사진 꾸미기">🎨</button><button type="button" data-pv="x" aria-label="사진 빼기">✕</button>` : ""; $("pCCam").hidden = !!p; }
$("pCCam").addEventListener("click", () => { if (!sync.myId()) return; $("pCFile").click(); });
$("pCFile").addEventListener("change", () => { const f = pickImages($("pCFile"))[0]; $("pCFile").value = ""; if (f) pcPicSet({ file: f, url: URL.createObjectURL(f) }); });
$("pCPv").addEventListener("click", async (e) => { const b = e.target.closest("[data-pv]"); if (!b || !pcPic) return; if (b.dataset.pv === "x") { pcPicSet(null); return; } const nf = await peEdit(pcPic); if (nf) pcPicSet({ file: nf, url: URL.createObjectURL(nf) }); });
$("postView").addEventListener("close", () => pcPicSet(null));
$("pCSend").addEventListener("click", async () => {
  let v = $("pCIn").value.trim(); if ((!v && !pcPic) || !postNow) return;
  if (!sync.myNick()) { openNick(false); return; }
  if (!v) v = "📷"; // 사진만 올릴 때
  $("pCSend").disabled = true;
  let photo = null;
  if (pcPic) { toast("사진 올리는 중…", 30000); try { photo = await upPhoto(pcPic.file, "board"); } catch { toast("사진을 올리지 못했어요. 다시 눌러 주세요"); $("pCSend").disabled = false; return; } }
  try { await sync.addComment(postNow.id, v, reTo.p?.id || null, photo); $("pCIn").value = ""; pcPicSet(null); boardLoaded = ""; await openPost(postNow.id); toast("댓글을 올렸어요"); }
  catch (e) { toast(sync.isBanErr(e) ? BAN_MSG : "댓글을 올리지 못했어요. 인터넷 연결을 확인해 주세요", 3500); }
  $("pCSend").disabled = false;
});

// 글 위 아이콘 버튼 (공지·고치기·지우기·신고): 마우스를 올리면 설명이 떠요
function actBtn(a, icon, label, on = false) { return `<button type="button" class="act-ic${on ? " on" : ""}" data-a="${a}" title="${label}" aria-label="${label}">${ico(icon)}</button>`; }
// 글쓰기 · 고치기 — 사진은 글 쓰던 자리에 들어가요 (블로그처럼)
let writing = null;
let wTeam = null, wTeamPre = null, foTeam = false; // v423: 팀방 글쓰기
const MAX_POST_BOOKS = 20; // 글 하나에 넣는 책 카드 수
const pRich = makeRichCE($("peRich"), { placeholder: "내용을 적어 주세요", max: MAX_PHOTOS, onEdit: peEdit, onChange: (gone) => { if (gone?.file) URL.revokeObjectURL(gone.url); paintWPhotos(); } });
function paintWPhotos() {
  const n = pRich.photos().length;
  $("pePhotoCount").textContent = `${n}/${MAX_PHOTOS}`;
  $("pePhotoAdd").disabled = n >= MAX_PHOTOS;
}
// 첨부 파일: 문서만, 한 개 10MB · 글 하나에 3개까지
const MAX_FILES = 3, MAX_FILE_BYTES = 10 * 1024 * 1024;
let wFiles = [];
const gbTxt = (n) => (n >= 1073741824 ? `${Math.round(n / 1073741824)}GB` : `${Math.round(n / 1048576)}MB`); // v410: 서버 한도 (Pro: 사진 100GB · 기록 8GB)
const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round((n || 0) / 1024))}KB`);
function paintWFiles() {
  $("peFiles").innerHTML = wFiles.map((f, i) => `<li>${ico("upload")}<b>${esc(f.name)}</b><small>${fmtSize(f.size)}</small><button type="button" class="file-x" data-i="${i}" aria-label="빼기">✕</button></li>`).join("");
  $("peFileAdd").disabled = wFiles.length >= MAX_FILES;
  $("peFileNote").hidden = !wFiles.length;
}
$("peFileAdd").addEventListener("click", () => $("peFile").click());
$("peFile").addEventListener("change", () => {
  for (const f of [...$("peFile").files]) {
    if (wFiles.length >= MAX_FILES) { toast(`파일은 ${MAX_FILES}개까지 붙일 수 있어요`); break; }
    if (!sync.FILE_TYPES[sync.fileExt(f.name)]) { toast("PDF·엑셀·한글·워드·파워포인트 파일만 붙일 수 있어요", 3000); continue; }
    if (f.size > MAX_FILE_BYTES) { toast("파일 하나는 10MB까지 붙일 수 있어요", 3000); continue; }
    wFiles.push({ file: f, name: f.name.slice(0, 120), size: f.size });
  }
  $("peFile").value = "";
  paintWFiles();
});
$("peFiles").addEventListener("click", (e) => { const b = e.target.closest(".file-x"); if (!b) return; wFiles.splice(Number(b.dataset.i), 1); paintWFiles(); });
function openWrite(p = null) {
  if (!AUTH.user || AUTH.offline) { toast("게시판은 인터넷에 연결돼 있을 때 쓸 수 있어요"); return; }
  if (!sync.myNick()) { openNick(false); return; }
  if (!p) sync.pickLogAdd("m_wpost"); // v334: 메뉴 세기
  writing = p;
  pRich.photos().forEach((x) => x.file && URL.revokeObjectURL(x.url));
  const items = (p?.photos || []).map((path, i) => ({ path, url: "", w: p?.topic?.pw?.[i] || 0 }));
  // 예전 글(사진이 맨 아래에 따로 있던 글)은 고칠 때 사진 자리를 글 끝에 붙여 줌
  let body = p?.body || "";
  const marks = body.split("\n").filter((l) => l.trim() === MARK).length;
  if (items.length > marks) body = [body.trim(), ...Array(items.length - marks).fill(MARK)].filter(Boolean).join("\n");
  pRich.set(body, items, (p?.topic?.folio || []).map((f) => ({ ...f })), (p?.topic?.books || []).map((b) => ({ ...b }))); // v423: 포트폴리오 묶음도
  $("pePopRow").hidden = !sync.amAdmin(); $("pePop").checked = !!p?.popup;
  { // v323: 코너장(관리자)은 코너 글로 올릴 수 있어요
    const cur = p ? p.topic?.corner || "" : wCornerPre;
    const cs = [...new Set([...(sync.amAdmin() ? sync.cornersAll().map((x) => x.key) : sync.myCorners()), ...(cur ? [cur] : [])])];
    $("peCornerRow").hidden = !cs.length;
    $("peCorner").innerHTML = `<option value="">일반 글</option>` + cs.map((c) => `<option value="${c}">${esc(cnKo(c))} 코너 글</option>`).join("");
    $("peCorner").value = cur; wCornerPre = "";
    const N = p?.topic?.news; // v352: 신문 코너 — 칼럼 / 어린이판 / 중고등판
    $("peNwEd").value = N ? N.ed || "kid" : "";
    $("peNwNo").value = N?.no || ""; $("peNwDay").value = N?.day || localDay();
    $("peNwItems").value = (N?.items || []).map((x) => [x.k, x.t, x.q].filter(Boolean).join(" | ")).join("\n");
    $("peNwLine").value = p?.topic?.line || "";
    peNewsPaint();
    // v360: 예약 올리기 — 새 코너 글, 또는 아직 공개 전인 예약 글만
    const sch = p && Date.parse(p.created_at) > Date.now();
    wSchOk = !p || sch;
    $("peSch").checked = !!sch;
    const t = sch ? new Date(p.created_at) : (() => { const d = new Date(Date.now() + 864e5); d.setHours(7, 0, 0, 0); return d; })();
    $("peSchAt").value = new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    $("peSchAt").min = ""; $("peSchAt").max = "";
    peSchPaint();
  }
  if (p?.photos?.length) sync.photoUrls(p.photos).then((urls) => { const m = new Map(p.photos.map((pa, i) => [pa, urls[i]])); items.forEach((x) => { if (x.path) x.url = m.get(x.path) || ""; }); pRich.refresh(); });
  const bd = p?.board || board;
  [...$("peBoard").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.b === bd)));
  $("peTitle").value = p?.title || "";
  $("peSave").textContent = p ? "고치기" : "올리기"; peSchPaint(); // v360: 예약 글이면 「예약 고치기」
  paintWPhotos();
  wFiles = (p?.topic?.files || []).map((f) => ({ ...f })); paintWFiles();
  if (wTopic?.url) URL.revokeObjectURL(wTopic.url);
  topicTo = "peTopic"; wTopic = p?.topic?.title ? { ...p.topic } : null;
  paintWTopic();
  $("peDraft").textContent = "임시저장"; $("peDraft").hidden = !!p; // v370: 새 글만
  { // v423: 팀방 대문글·진행글 — 게시판·코너 고르기·예약은 숨기고 머리말을 저절로
    wTeam = p?.topic?.team ? { k: p.topic.corner, kind: p.topic.team, day: p.topic.day, pin: p.topic.pin, pinAt: p.topic.pinAt } : wTeamPre; wTeamPre = null;
    $("peBoard").hidden = !!wTeam; $("peTeamFo").hidden = !wTeam || !["prog", "gate"].includes(wTeam.kind); // v452: 대문글에도 포트폴리오
    if (wTeam) {
      $("peCornerRow").hidden = true; $("peDraft").hidden = !!p || !["prog", "gate"].includes(wTeam.kind); // v581: 팀방 글도 임시저장
      // v581: 대문글(전날 16시~22시) · 출석글(그날 안) 모두 예약 가능
      const win = tmWin(wTeam), gSch = !!win && (!p || Date.parse(p.created_at) > Date.now());
      wSchOk = gSch; const isoL = (z) => new Date(z.getTime() - z.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
      $("peSchAt").min = win ? isoL(win.from) : ""; $("peSchAt").max = win ? isoL(win.to) : "";
      if (gSch && !p) { const d0 = new Date(wTeam.day + "T00:00:00"), n5 = new Date(Date.now() + 36e5), t0 = wTeam.kind === "gate" && win.from > new Date() ? win.from : wTeam.kind !== "gate" && d0 > new Date() ? d0 : n5 < win.to ? n5 : new Date(Date.now() + 3e5);
        $("peSch").checked = win.from.getTime() > Date.now(); $("peSchAt").value = isoL(t0); }
      peSchPaint();
      if (!p) { const nm = sync.cornerInfo(wTeam.k)?.name || "팀방", x = `${nm} ${wTeam.kind === "notice" ? "공지" : `${tmMd(wTeam.day)} ${wTeam.kind === "gate" ? "대문글" : "진행글"}`}`;
        $("peTitle").value = /^\s*\[/.test(nm) ? `${x} · ` : `[${x}] `; } // v473: 이름에 이미 [ ]가 있으면 괄호를 또 씌우지 않음 // v455: 팀방 공지
    }
  }
  if (!wTeam) { $("peSchAt").min = ""; $("peSchAt").max = ""; }
  $("postEdit").showModal();
  if (!p && wTeam?.kind !== "notice") pdOffer();
  requestAnimationFrame(() => pRich.fit()); setTimeout(() => pRich.fit(), 300);
}
$("bWrite").addEventListener("click", () => openWrite());
// v272: 게시판 글 찾기 (지금 고른 게시판의 최근 글 300개에서 제목·내용·별명으로)
function bFindOpen(on) {
  $("bFindBox").hidden = !on; $("bFind").setAttribute("aria-expanded", String(on));
  if (on) $("bQ").focus(); else if (bQ) { bQ = ""; $("bQ").value = ""; bPg = 1; paintBoard(); }
}
$("bFind").addEventListener("click", () => bFindOpen($("bFindBox").hidden));
$("bQx").addEventListener("click", () => bFindOpen(false));
{ let t; $("bQ").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { bQ = $("bQ").value; bPg = 1; paintBoard(); }, 200); }); }
$("bQ").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("bQ").blur(); } });
$("peBoard").addEventListener("click", (e) => { const b = e.target.closest("[data-b]"); if (b) [...$("peBoard").children].forEach((x) => x.setAttribute("aria-checked", String(x === b))); });
$("peTeamFo").addEventListener("mousedown", (e) => e.preventDefault()); // 글 쓰던 자리를 놓치지 않게
$("peTeamFo").addEventListener("click", () => { // v423: 팀방 진행글 — 아이와 기간만 고르면 그 기간 기록이 모두
  if (!kids.length) { toast("먼저 아이를 등록해 주세요"); return; }
  foTeam = true; $("foAdd").textContent = "붙이기";
  if (!kids.some((k) => k.id === fo.kid)) fo.kid = activeKid || kids[0].id;
  fo.range = wTeam?.day && wTeam.day < localDay() ? "custom" : "today";
  if (fo.range === "custom") { $("foFrom").value = wTeam.day; $("foTo").value = wTeam.day; }
  foPaint(); $("folioDialog").showModal(); foEst();
});
$("peClose").addEventListener("click", () => {
  if (!writing && wTeam?.kind !== "notice" && pdSave()) toast("쓰던 글은 임시저장했어요. 다음에 글쓰기를 열면 이어 쓸 수 있어요", 3000); // v370: 버리지 않고 임시저장
  $("postEdit").close();
});
// v370: 게시판 임시저장 — 새 글만, 이 휴대폰에 (사진·파일은 빼고). 2초 멈추면 저절로, 「임시저장」 단추로 바로
const PD_KEY = (w = wTeam) => "kbc-pdraft-" + (sync.myId() || "") + (w ? `-${w.k}-${w.kind}-${w.day}` : ""); // v581: 팀방 글은 팀방·날마다 따로
function pdCollect() {
  if (writing) return null;
  const r = pRich.get(), title = $("peTitle").value.trim();
  const body = r.body.split("\n").filter((l) => l !== MARK).join("\n");
  if (wTeam && (wTeam.kind === "notice" || (!plainText(body).trim() && !(r.folios || []).length))) return null;
  if (!title && !plainText(body).trim() && !(r.books || []).length) return null;
  const board = [...$("peBoard").children].find((x) => x.getAttribute("aria-checked") === "true")?.dataset.b || "free";
  return { t: title, b: body, bk: r.books || [], fo: r.folios || [], board, cn: $("peCornerRow").hidden ? "" : $("peCorner").value, ph: r.items.length, fl: wFiles.length, at: Date.now() };
}
function pdSave(manual = false) {
  const d = pdCollect();
  if (!d) { if (manual) toast("아직 저장할 내용이 없어요"); return false; }
  try { localStorage.setItem(PD_KEY(), JSON.stringify(d)); } catch { if (manual) toast("임시저장하지 못했어요"); return false; }
  $("peDraft").textContent = `임시저장 ${hm(d.at)}`;
  if (manual) toast(d.ph || d.fl ? "임시저장했어요 (사진·파일은 빼고 저장돼요)" : "임시저장했어요");
  return true;
}
const pdGet = () => { try { return JSON.parse(localStorage.getItem(PD_KEY()) || "null"); } catch { return null; } };
const pdDrop = () => { try { localStorage.removeItem(PD_KEY()); } catch { /* 괜찮음 */ } };
{ let t; const later = () => { clearTimeout(t); t = setTimeout(() => { if ($("postEdit").open) pdSave(); }, 2000); };
  $("peRich").addEventListener("input", later); $("peTitle").addEventListener("input", later); }
for (const ev of ["mousedown", "pointerdown"]) $("peDraft").addEventListener(ev, (e) => e.preventDefault());
$("peDraft").addEventListener("click", () => { if (writing) { toast("고치는 글은 '고치기'를 눌러 저장해 주세요"); return; } pdSave(true); });
function pdOffer() { // 새 글을 열 때 쓰던 글이 있으면 이어 쓸지 물어봄
  const d = pdGet(); if (!d) return;
  // v425: v379~v413 「고칠 곳 알려주세요」가 미리 채운 제목만 남은 임시저장은 묻지 않고 지움
  if (/^\[논술학원 선정도서\] 고칠 곳$/.test(d.t || "") && !plainText(d.b || "").trim() && !(d.bk || []).length) { pdDrop(); return; }
  const day = new Date(d.at), today = new Date();
  const when = day.toDateString() === today.toDateString() ? `오늘 ${hm(d.at)}` : `${day.getMonth() + 1}월 ${day.getDate()}일 ${hm(d.at)}`;
  if (!confirm(`${when}에 임시저장한 글이 있어요.\n「${d.t || "(제목 없음)"}」\n\n이어 쓸까요? (취소를 누르면 지우고 새로 써요)${d.ph || d.fl ? "\n사진·파일은 다시 넣어 주세요." : ""}`)) { pdDrop(); return; }
  $("peTitle").value = d.t || "";
  pRich.set(d.b || "", [], (d.fo || []).map((f) => ({ ...f })), (d.bk || []).map((b) => ({ ...b })));
  [...$("peBoard").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.b === (d.board || "free"))));
  if (d.cn && !$("peCornerRow").hidden && [...$("peCorner").options].some((o) => o.value === d.cn)) { $("peCorner").value = d.cn; peNewsPaint(); peSchPaint(); }
  paintWPhotos(); $("peDraft").textContent = `임시저장 ${hm(d.at)}`;
}
for (const ev of ["mousedown", "pointerdown"]) $("pePhotoAdd").addEventListener(ev, (e) => e.preventDefault()); // 글 쓰던 자리를 놓치지 않게
$("pePhotoAdd").addEventListener("click", () => $("pePhotoFile").click());
for (const ev of ["mousedown", "pointerdown"]) { $("peBookAdd").addEventListener(ev, (e) => e.preventDefault()); $("peFmt").addEventListener(ev, (e) => e.preventDefault()); }
// 게시판도 글씨 크기·색 (블로그와 같은 방식)
$("peFmt").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.u) pRich.style("u", fmtUnder($("peRich")) ? "0" : "1"); else if (b.dataset.s) pRich.style("s", b.dataset.s); else pRich.style("c", b.dataset.c);
});
// v515: 글에 유튜브 영상 넣기 — 주소를 붙여 넣으면 글을 올렸을 때 영상 카드로 보여요 (한 글에 3개까지)
const YT_ID_RE = /(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
function ytAddTo(rich) {
  const u = prompt("유튜브 영상 주소를 붙여 넣어 주세요\n(유튜브 앱 → 공유 → 링크 복사)", ""); if (u === null) return;
  const m = YT_ID_RE.exec(String(u).trim()); if (!m) { toast("유튜브 영상 주소가 아니에요"); return; }
  rich.insertText(`\nhttps://youtu.be/${m[1]}\n`); toast("넣었어요 · 글을 올리면 영상 카드로 보여요");
}
for (const id of ["peYtAdd", "beYtAdd"]) for (const ev of ["mousedown", "pointerdown"]) $(id).addEventListener(ev, (e) => e.preventDefault());
$("peYtAdd").addEventListener("click", () => ytAddTo(pRich));
$("beYtAdd").addEventListener("click", () => ytAddTo(bRich));
$("peBookAdd").addEventListener("click", () => {
  if (pRich.books().length >= MAX_POST_BOOKS) { toast(`책은 ${MAX_POST_BOOKS}권까지 넣을 수 있어요`); return; }
  openTopicPick("book");
});
// 첨부 파일 내려받기 (회원만)
$("pFiles").addEventListener("click", async (e) => {
  const b = e.target.closest(".file-dl"); if (!b || !postNow) return;
  const f = postNow.topic?.files?.[Number(b.dataset.i)]; if (!f) return;
  if (!sync.myId()) { toast("로그인한 회원만 내려받을 수 있어요"); return; }
  b.disabled = true;
  try { const a = document.createElement("a"); a.href = await sync.fileUrl(f.path, f.name); a.download = f.name; a.rel = "noopener"; document.body.append(a); a.click(); a.remove(); sync.fileDlAdd("post", f.path, `${postNow.title || ""} · ${f.name}`); }
  catch { toast("내려받지 못했어요. 인터넷 연결을 확인해 주세요", 3000); }
  b.disabled = false;
});
// 글 속 책 카드를 누르면 책 소개 + 읽은 친구들 별점
$("pBody").addEventListener("click", (e) => {
  const c = e.target.closest(".bk-card"); if (!c || !postNow) return;
  const b = postNow.topic?.books?.[Number(c.dataset.bk)]; if (!b) return;
  if (b.isbn) { openSheet(b.isbn, null, { info: true, title: b.title, author: b.by || "", cover: b.cover || "" }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "추천 도서"; paintMid("sMid", b.title, b.by); $("sTitle").textContent = b.title; $("sAuthor").textContent = b.by ? `${b.by}` : "";
  $("sPages").textContent = ""; $("sDesc").textContent = ""; $("sMine").hidden = true;
  setImg($("sCover"), b.cover || ""); $("scanSheet").showModal();
  paintRates("", b.title);
});
$("pePhotoFile").addEventListener("change", () => {
  const files = pickImages($("pePhotoFile"));
  const room = MAX_PHOTOS - pRich.photos().length;
  if (files.length > room) toast(`사진은 ${MAX_PHOTOS}장까지 넣을 수 있어요`);
  pRich.insert(files.slice(0, room).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
  $("pePhotoFile").value = "";
  paintWPhotos();
});
$("peSave").addEventListener("click", async () => {
  const title = $("peTitle").value.trim(), rich = pRich.get();
  const bd = [...$("peBoard").children].find((x) => x.getAttribute("aria-checked") === "true")?.dataset.b || "free";
  if (!title) { toast("제목을 적어 주세요"); $("peTitle").focus(); return; }
  if (rich.text.length > 5000) { toast("내용은 5,000자까지 쓸 수 있어요"); return; }
  $("peSave").disabled = true;
  try {
    const kept = rich.items.filter((x) => x.path).map((x) => x.path);
    const fresh = rich.items.filter((x) => x.file);
    const up = await uploadRich(rich, "board");
    const body = up.body, paths = up.paths;
    if (up.failed) toast(PHOTO_FAIL(up.failed), 5000);
    const removed = (writing?.photos || []).filter((x) => !kept.includes(x));
    let topic = null;
    if (wTopic) {
      topic = { type: tType(wTopic), title: wTopic.title };
      for (const k of ["cover", "by", "photo"]) if (wTopic[k]) topic[k] = wTopic[k];
      if (wTopic.file) { try { topic.photo = await upPhoto(wTopic.file, "board"); } catch { /* 사진 없이 */ } }
    }
    const oldTp = writing?.topic?.photo;
    if (oldTp && oldTp !== topic?.photo) removed.push(oldTp);
    // 글 사이에 넣은 책 카드: topic.books 에 쓴 순서대로
    const bks = (rich.books || []).slice(0, MAX_POST_BOOKS).map((b) => { const o = { title: String(b.title || "").slice(0, 200) }; for (const k of ["by", "pub", "cover", "isbn"]) if (b[k]) o[k] = String(b[k]).slice(0, 300); return o; });
    if (bks.length) topic = { ...(topic || {}), books: bks };
    if (up.widths.some(Boolean)) topic = { ...(topic || {}), pw: up.widths }; // v495: 사진 크기
    // 첨부 파일: 새 파일만 올리고, 뺀 파일은 글을 고친 뒤에 지움
    const docs = []; let docFail = 0;
    for (const f of wFiles.slice(0, MAX_FILES)) {
      if (f.path) { docs.push({ path: f.path, name: f.name, size: f.size }); continue; }
      try { docs.push({ path: await sync.uploadFile(f.file), name: f.name, size: f.size }); } catch { docFail++; }
    }
    if (docFail) toast(`파일 ${docFail}개는 올리지 못했어요`, 3000);
    if (docs.length) topic = { ...(topic || {}), files: docs };
    const goneDocs = (writing?.topic?.files || []).map((f) => f.path).filter((x) => x && !docs.some((d) => d.path === x));
    { const cn = $("peCornerRow").hidden ? writing?.topic?.corner || "" : $("peCorner").value; // v323: 코너 글 표시 · 의견 글 표시는 그대로
      if (cn) topic = { ...(topic || {}), corner: cn };
      if (cn === "news" && !$("peNewsRow").hidden) { // v352: 신문 정보 · 칼럼 대표 한 줄
        const ed = $("peNwEd").value;
        if (ed) {
          const items = $("peNwItems").value.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((a) => a[0] || a[1]).slice(0, 8)
            .map(([k, t, q]) => ({ k: String(k || "").slice(0, 10), t: String(t || "").slice(0, 120), ...(q ? { q: q.slice(0, 120) } : {}) }));
          topic = { ...(topic || {}), news: { ed, no: Math.max(0, parseInt($("peNwNo").value, 10) || 0), day: $("peNwDay").value || localDay(), items } };
        } else { const ln = $("peNwLine").value.trim().slice(0, 80); if (ln) topic = { ...(topic || {}), line: ln }; }
      } else if (cn === "news") { if (writing?.topic?.news) topic = { ...(topic || {}), news: writing.topic.news }; if (writing?.topic?.line) topic = { ...(topic || {}), line: writing.topic.line }; }
      if (writing?.topic?.corner_op) topic = { ...(topic || {}), corner_op: writing.topic.corner_op }; }
    { const fos = (rich.folios || []).slice(0, FOLIO_MAX); if (fos.length) topic = { ...(topic || {}), folio: fos }; } // v423: 글 속 포트폴리오 묶음
    if (wTeam) topic = { ...(topic || {}), corner: wTeam.k, team: wTeam.kind, day: wTeam.day, ...(wTeam.kind === "notice" ? { pin: wTeam.pin ?? true, pinAt: wTeam.pinAt ?? Date.now() } : {}) }; // v423: 팀방 대문글·진행글 · v455: 공지(고정)
    let publish; // v360: 예약 — 켜면 그 시각, 예약 글에서 끄면 지금 올리기
    if (!$("peSchRow").hidden) {
      if ($("peSch").checked) { const t = new Date($("peSchAt").value); if (isNaN(t) || t.getTime() < Date.now() + 120000) { throw Object.assign(new Error("예약 시간은 지금보다 2분 뒤 이후로 골라 주세요"), { sch: 1 }); }
        publish = t.toISOString(); }
      else if (writing) publish = null;
    }
    { const win = wTeam && tmWin(wTeam); // v581: 팀방 글이 올라가는 시각 확인
      if (win && (!writing || Date.parse(writing.created_at) > Date.now())) { const at = publish ? new Date(publish) : new Date();
        if (at < win.from || at > win.to) throw Object.assign(new Error(wTeam.kind === "gate" ? `${tmMd(wTeam.day)} 대문글은 전날 오후 4시 ~ 밤 10시 사이에 올라가야 해요${at < win.from ? " · 예약 올리기를 켜 주세요" : ""}` : `${tmMd(wTeam.day)} 출석글은 그날 밤 12시 전까지만 돼요`), { sch: 1 }); } }
    const id = await sync.savePost({ id: writing?.id, board: bd, title, body, photos: paths, topic, publish });
    if (publish) toast(`⏰ ${new Date(publish).getMonth() + 1}/${new Date(publish).getDate()} ${String(new Date(publish).getHours()).padStart(2, "0")}:${String(new Date(publish).getMinutes()).padStart(2, "0")}에 올라가요`, 3500);
    // 관리자: 앱 켤 때 팝업으로 알리기 (체크를 바꿨을 때만)
    if (sync.amAdmin() && $("pePop").checked !== !!writing?.popup) { try { await sync.setPopup(id, $("pePop").checked); } catch { toast("팝업은 켜지 못했어요. 글을 열어 종 단추를 눌러 주세요", 3500); } }
    if (goneDocs.length) sync.deleteFiles(goneDocs);
    wFiles = [];
    if (wTopic?.url) URL.revokeObjectURL(wTopic.url);
    wTopic = null;
    if (removed.length) sync.deletePhotos(removed);
    fresh.forEach((x) => URL.revokeObjectURL(x.url)); pRich.clear();
    if (!writing) pdDrop(); // v370: 올렸으면 임시저장 지움
    $("postEdit").close();
    toast(writing ? "글을 고쳤어요" : "글을 올렸어요");
    if ($("cornerPage").open) openCorner(cnNow);
    board = bd; boardLoaded = ""; renderBoard(true);
    openPost(id);
  } catch (e) { toast(sync.isBanErr(e) ? BAN_MSG : e?.sch ? e.message : /not corner head|team gate/.test(String(e?.message || "")) && wTeam ? (wTeam.kind === "gate" ? "대문글은 그날 주자만, 하루에 하나만 쓸 수 있어요" : "대문글이 올라온 뒤, 그날 안에만 쓸 수 있어요") : "올리지 못했어요. 인터넷 연결을 확인해 주세요", 3500); }
  $("peSave").disabled = false;
});

// ---------- 글감 ----------
const TOPIC = { book: ["책", "book"], movie: ["영화", "movie"], show: ["공연·전시", "ticket"], tv: ["방송", "device-tv"] };
const tType = (t) => (TOPIC[t?.type] ? t.type : "book");
function topicCover(t, cls) {
  if (t.url) return `<img class="${cls}" src="${esc(t.url)}" alt="">`;
  if (t.cover) return `<img class="${cls}" ${cvAttr(t.cover, t.isbn)} alt="" loading="lazy">`;
  if (t.photo) return `<img class="${cls}" data-tp="${esc(t.photo)}" alt="">`;
  return `<span class="${cls} tp-ph t-${tType(t)}">${ico(TOPIC[tType(t)][1])}</span>`;
}
// v333: 블로그 글감에 책 여러 권 — 첫 책은 topic 그대로, 더 붙인 책은 topic.more [{ title, cover, by, isbn }]
const TOPIC_MORE_MAX = 9;
const topicMore = (t) => (tType(t) === "book" && Array.isArray(t?.more) ? t.more.filter((x) => x?.title) : []);
const topicCardsHtml = (t) => [t, ...topicMore(t).map((x) => ({ type: "book", ...x }))].map((x) => topicCardHtml(x)).join("");
const topicCardHtml = (t) => `<div class="topic-card">${topicCover(t, "tc-cover")}<div><small>${TOPIC[tType(t)][0]}</small><b>${esc(t.title)}</b>${t.by ? `<small>${esc(t.by)}</small>` : ""}</div></div>`;
async function fillTopicImgs(root) {
  const els = [...root.querySelectorAll("img[data-tp]")]; if (!els.length) return;
  const urls = await sync.thumbUrls(els.map((e) => e.dataset.tp));
  els.forEach((e, i) => { if (urls[i]) e.src = urls[i]; });
}
// 글쓰기 화면의 글감
let wTopic = null, topicTo = "peTopic"; // 글감을 그릴 곳 (게시판 글쓰기 / 블로그 글쓰기) // { type, title, cover?, by?, photo?(저장된 사진), file?, url?(새 사진 미리보기) }
function paintWTopic() {
  const more = topicTo === "beTopic" && wTopic ? topicMore(wTopic) : [];
  $(topicTo).innerHTML = wTopic
    ? `<div class="topic-pick">${topicCardHtml(wTopic)}<button type="button" class="x" id="peTopicRm" aria-label="글감 빼기">✕</button></div>`
      + more.map((x, i) => `<div class="topic-pick more" data-mi="${i}">${topicCardHtml({ type: "book", ...x })}<button type="button" class="x" data-mrm="${i}" aria-label="이 책 빼기">✕</button></div>`).join("")
      + (topicTo === "beTopic" && tType(wTopic) === "book" && more.length < TOPIC_MORE_MAX ? `<button type="button" class="btn ghost topic-add tp-more-add" id="tpMoreAdd">＋ 책 더 붙이기</button>` : "")
    : topicTo === "beTopic" || wTeam || wTeamPre ? "" : `<button type="button" class="btn ghost topic-add" id="peTopicAdd">＋ 글감 붙이기</button>`; // v472: 팀방 대문글·진행글은 포트폴리오로만 (책이 두 번 나오지 않게)
  fillTopicImgs($(topicTo));
  if (topicTo === "peTopic") $("peTopic").parentElement.hidden = !!(wTeam || wTeamPre) && !wTopic; // v473: 팀방 글쓰기는 글감 칸 통째로 숨김
}
$("peTopic").addEventListener("click", (e) => {
  if (e.target.closest("#peTopicRm")) { if (wTopic?.url) URL.revokeObjectURL(wTopic.url); wTopic = null; paintWTopic(); return; }
  if (e.target.closest("#peTopicAdd") || e.target.closest(".topic-card")) openTopicPick();
});
let tdType = "book", tdFile = null, tdItems = [], tdFor = "topic"; // tdFor: "topic" 글감 / "book" 글 사이 책 카드
function openTopicPick(forWhat = "topic") {
  tdFor = forWhat;
  $("tdType").hidden = tdFor !== "topic"; $("tdHead").textContent = tdFor === "book" ? "책 넣기" : tdFor === "more" ? "책 더 붙이기" : "글감 붙이기";
  tdType = tdFor !== "topic" ? "book" : wTopic ? tType(wTopic) : "book"; tdFile = null;
  $("tdTitle").value = wTopic && tdType !== "book" ? wTopic.title : "";
  $("tdQ").value = "";
  paintTd();
  $("topicDialog").showModal();
}
function paintTd() {
  [...$("tdType").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.t === tdType)));
  $("tdBook").hidden = tdType !== "book"; $("tdOther").hidden = tdType === "book";
  if (tdType === "book") myBooks(); else paintTdCover();
}
function myBooks() {
  const q = $("tdQ").value.trim().toLowerCase();
  const seen = new Set();
  tdItems = allRecords.filter((r) => r.title && (!q || r.title.toLowerCase().includes(q)) && !seen.has(r.title) && seen.add(r.title))
    .slice(0, 40).map((r) => ({ title: r.title, cover: r.cover || "", by: r.authors || "", pub: r.publisher || "", isbn: r.isbn || "" }));
  $("tdHelp").textContent = "내 책장에 있는 책이에요. 없으면 제목을 적고 찾기를 눌러요.";
  paintTdList();
}
function paintTdList() {
  $("tdList").innerHTML = tdItems.length ? tdItems.map((b, i) => `<button type="button" class="find-item" data-i="${i}">
      ${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy">` : `<span class="noimg"></span>`}
      <span><b>${esc(b.title)}</b><small>${esc(b.by)}</small></span></button>`).join("")
    : `<small class="muted">${$("tdQ").value.trim() ? "내 책장에 없는 책이에요. 찾기를 눌러 보세요." : "아직 책장에 책이 없어요. 제목을 적고 찾기를 눌러요."}</small>`;
}
$("tdType").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { tdType = b.dataset.t; paintTd(); } });
$("tdQ").addEventListener("input", myBooks);
$("tdQ").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("tdFind").click(); } });
$("tdFind").addEventListener("click", async () => {
  const q = $("tdQ").value.trim();
  if (q.length < 2) { toast("책 제목을 2글자 이상 적어 주세요"); return; }
  $("tdList").innerHTML = `<small class="muted">찾는 중…</small>`;
  try {
    const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const found = r.ok ? (await r.json()).results || [] : [];
    tdItems = found.map((b) => ({ title: b.title, cover: b.cover || "", by: (b.authors || []).join(", "), pub: b.publisher || "", isbn: b.isbn || "" }));
    $("tdHelp").textContent = "찾은 책이에요. 맞는 책을 골라 주세요.";
    if (!tdItems.length) tdItems = [{ title: q, cover: "", by: "" }];
    paintTdList();
  } catch { $("tdList").innerHTML = `<small class="muted">찾지 못했어요. 인터넷 연결을 확인해 주세요.</small>`; }
});
$("tdList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-i]"); if (!b) return;
  const it = tdItems[Number(b.dataset.i)];
  if (tdFor === "book") { pRich.insertBook({ title: it.title, ...(it.by ? { by: it.by } : {}), ...(it.pub ? { pub: it.pub } : {}), ...(it.cover ? { cover: it.cover } : {}), ...(it.isbn ? { isbn: it.isbn } : {}) }); $("topicDialog").close(); return; }
  const pick = { title: it.title, ...(it.cover ? { cover: it.cover } : {}), ...(it.by ? { by: it.by } : {}), ...(it.isbn ? { isbn: it.isbn } : {}) };
  if (tdFor === "more") { // v333: 글감 책 더 붙이기 (같은 책은 한 번만)
    const all = [wTopic, ...topicMore(wTopic)].map((x) => x.title.trim().toLowerCase());
    if (all.includes(pick.title.trim().toLowerCase())) toast("이미 붙인 책이에요");
    else wTopic = { ...wTopic, more: [...topicMore(wTopic), pick].slice(0, TOPIC_MORE_MAX) };
    $("topicDialog").close(); paintWTopic(); return;
  }
  const keepMore = wTopic && tType(wTopic) === "book" ? topicMore(wTopic) : [];
  if (wTopic?.url) URL.revokeObjectURL(wTopic.url);
  wTopic = { type: "book", ...pick, ...(keepMore.length ? { more: keepMore } : {}) };
  $("topicDialog").close(); paintWTopic();
});
function paintTdCover() {
  const keep = !tdFile && wTopic && tType(wTopic) === tdType && (wTopic.url || wTopic.photo);
  const t = tdFile ? { type: tdType, url: $("tdCover").dataset.url } : keep ? wTopic : { type: tdType };
  $("tdCover").innerHTML = topicCover(t, "tc-cover big");
  fillTopicImgs($("tdCover"));
}
$("tdPhotoBtn").addEventListener("click", () => $("tdPhoto").click());
$("tdPhoto").addEventListener("change", () => {
  const f = $("tdPhoto").files[0]; $("tdPhoto").value = "";
  if (!f) return;
  if ($("tdCover").dataset.url) URL.revokeObjectURL($("tdCover").dataset.url);
  tdFile = f; $("tdCover").dataset.url = URL.createObjectURL(f);
  paintTdCover();
});
$("tdUse").addEventListener("click", () => {
  const title = $("tdTitle").value.trim();
  if (!title) { toast("제목을 적어 주세요"); $("tdTitle").focus(); return; }
  const same = wTopic && tType(wTopic) === tdType;
  const next = { type: tdType, title };
  if (tdFile) { next.file = tdFile; next.url = $("tdCover").dataset.url; delete $("tdCover").dataset.url; }
  else if (same && wTopic.url) { next.file = wTopic.file; next.url = wTopic.url; }
  else if (same && wTopic.photo) next.photo = wTopic.photo;
  if (wTopic?.url && wTopic.url !== next.url) URL.revokeObjectURL(wTopic.url);
  wTopic = next; tdFile = null;
  $("topicDialog").close(); paintWTopic();
});
$("tdClose").addEventListener("click", () => { $("topicDialog").close(); if (tdFile && $("tdCover").dataset.url) { URL.revokeObjectURL($("tdCover").dataset.url); delete $("tdCover").dataset.url; } tdFile = null; });

// ---------- 홈: 인기글 ----------
let popAt = 0;
const ntTab = { pop: "new", hb: "new" }, ntCache = { pop: {}, hb: {} }; // v298
// v411: 첫 문구 옆 '함께 N집' — 한 번 받으면 30분 동안 폰에 기억 (v412)
function paintHeroN() {
  const el = $("heroN"); if (!el) return;
  let c = null; try { c = JSON.parse(localStorage.getItem("kbc-mc") || "null"); } catch {}
  if (c?.n) { el.textContent = `함께 ${Number(c.n).toLocaleString()}집`; el.hidden = !!PEEK; }
  if (PEEK || !AUTH.user || AUTH.offline || (c && Date.now() - c.at < 30 * 60e3)) return; // v412: 6시간 → 30분
  sync.memberCount().then((n) => { if (!(n > 0)) return; try { localStorage.setItem("kbc-mc", JSON.stringify({ n, at: Date.now() })); } catch {} el.textContent = `함께 ${n.toLocaleString()}집`; el.hidden = !!PEEK; }).catch(() => {});
}
async function renderPopular(force = false) {
  paintHeroN();
  if (PEEK || !AUTH.user || AUTH.offline) { for (const id of ["popWrap", "hbWrap", "hrWrap", "h5Wrap"]) $(id).hidden = true; return; }
  if (!force && Date.now() - popAt < 120000) return;
  popAt = Date.now();
  renderHomeFeed();
  ntCache.pop = {}; ntCache.hb = {}; // 다시 그릴 때는 새로 받아요
  paintNt("pop"); paintNt("hb");
}
// v551: 글 보기에서 「팀방 구경 가기」 — 글 창을 닫고 그 팀방을 열어요
$("pBoard").addEventListener("click", (e) => { const b = e.target.closest(".pb-team"); if (!b) return; $("postView").close(); openCorner(b.dataset.cn); });
// v298: 홈 게시판·블로그 칸 — [새글 | 인기글] 탭, 처음엔 새글 (각 5개)
const NT_LOAD = {
  pop: { new: () => sync.listNewPosts(5), pop: () => sync.listPopular(5), cn: () => sync.listPopularCorner(5) }, // v557: 팀방·코너 탭
  hb: { new: () => sync.listNewBlogs(5), pop: () => sync.listPopularBlogs(5) },
};
const ntRow = {
  pop: (p, i, isNew) => `<li><button type="button" data-id="${p.id}"><span class="pl-n">${i + 1}</span>${p.topic?.corner ? `<i class="pl-tg team">${esc(cnTag(p))}</i>` : `<i class="pl-tg ${esc(p.board || "")}">${esc(BOARDS[p.board] || "글")}</i>`}<span class="pl-t">${esc(p.title)}</span><small>${isNew ? `${ago(p.created_at)} · ` : ""}${ico("message")}${p.nComments || 0}</small></button></li>`,
  hb: (b, i, isNew) => `<li><button type="button" data-id="${b.id}"><span class="pl-n">${i + 1}</span><span class="hb-tx"><span class="pl-t">${esc(b.title)}</span><small>${esc(b.nick)}${isNew ? ` · ${ago(b.created_at)}` : ""}${b.nLikes ? ` · ♥${b.nLikes}` : ""}${isNew ? "" : ` · 조회 ${b.views || 0}`}</small></span>${b.photos?.length || b.topic?.title ? blogThumb(b, "hb-th") : ""}</button></li>`,
};
async function paintNt(k) {
  const t = ntTab[k], wrap = $(k === "pop" ? "popWrap" : "hbWrap"), row = $(k === "pop" ? "popRow" : "hbRow");
  [...$(k + "Tabs").children].forEach((b) => { const on = b.dataset.t === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  let list = ntCache[k][t];
  if (!list) { try { list = ntCache[k][t] = await NT_LOAD[k][t](); } catch { if (k === "pop") popAt = 0; list = null; } }
  if (ntTab[k] !== t) return;
  if (list == null) { wrap.hidden = true; return; }
  wrap.hidden = false;
  row.innerHTML = list.length ? list.map((x, i) => ntRow[k](x, i, t === "new")).join("") : `<li class="nt-none muted">${t === "new" ? "아직 새 글이 없어요" : t === "cn" ? "요즘 팀방·코너 글이 아직 없어요" : "요즘 인기글이 아직 없어요"}</li>`;
  if (k === "hb") fillTopicImgs(row);
}
for (const k of ["pop", "hb"]) $(k + "Tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (!b || b.dataset.t === ntTab[k]) return; ntTab[k] = b.dataset.t; paintNt(k); });
$("hbRow").addEventListener("click", (e) => { const m = e.target.closest("[data-mu]"); if (m) { e.stopPropagation(); openMom(m.dataset.mu, { tab: "bl" }); return; } /* v571: 「+N개」는 그 사람 블로그로 */ const b = e.target.closest("[data-id]"); if (b) openBlogPost(b.dataset.id); });
// 홈: 방금 올라온 한줄평 (공개 책장의 한 줄 생각, 한 집에 하나씩) · 요즘 별 다섯 개 인기책
let hrAll = [], hrOpen = false, h5Top = [];
const auStr = (a) => (Array.isArray(a) ? a.join(", ") : String(a || ""));
const hrAgo = (iso) => { const n = dayDiff(localDay(new Date(iso)), localDay()); return n <= 0 ? "오늘" : n === 1 ? "어제" : `${n}일 전`; };
const olNoDefault = (u) => (/covers\.openlibrary\.org/.test(u || "") && !/default=/.test(u) ? u + (u.includes("?") ? "&" : "?") + "default=false" : u || "");
const imgOk = (u) => new Promise((res) => {
  if (!u) { res(false); return; }
  const im = new Image(), t = setTimeout(() => res(false), 5000);
  im.onload = () => { clearTimeout(t); res(im.naturalWidth > 10); };
  im.onerror = () => { clearTimeout(t); res(false); };
  im.src = u;
});
// v350: 지난번 홈을 먼저 보여 준 뒤 새 것이 오면 다시 그려요 (sync.homeBundle이 알려 줘요)
window.addEventListener("kbc:home", () => {
  for (const k of Object.keys(h5Cache)) delete h5Cache[k];
  renderHomeFeed(); renderNn(true); renderShort(true);
});
async function renderHomeFeed() {
  try {
    const f = await sync.homeFeed(10, 60, 1);
    hrAll = f?.notes || []; paintHr();
  } catch { $("hrWrap").hidden = true; }
  paintH5(); paintVids(); paintMoms();
}
// v295: 엄마책장 — 엄마들이 읽은 책을 순위 없이 다 (최근 읽은 순서, 옆으로 밀어 보기)
let momList = [];
async function paintMoms() {
  try { momList = (await sync.homeMoms(60)).map((b) => ({ ...b, cover: olNoDefault(b.cover) })); } catch { momList = []; }
  $("momWrap").hidden = !momList.length;
  $("momRow").innerHTML = momList.map((b, i) => `<li><button type="button" data-k="${i}" title="${esc(b.title)}"><span class="h5-cv">${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy">` : `<em>${esc(b.title)}</em>`}</span><b>${esc(b.title)}</b>${b.n > 1 ? `<small>엄마 ${b.n}명</small>` : ""}</button></li>`).join("");
}
$("momRow").addEventListener("click", (e) => {
  const k = e.target.closest("[data-k]"); if (!k) return;
  const b = momList[Number(k.dataset.k)]; if (b) openBookInfo(b.isbn, b.title, auStr(b.authors), b.cover);
});
// v483: 친구들이 보는 영상 — 누르면 그 영상이 채워진 흘려듣기 기록 창
let vidTop = [], vidAt = 0;
function paintVidRow() {
  const list = vidTop;
  $("vidRow").innerHTML = list.map((v, i) => `<li><button type="button" data-v="${i}" title="${esc(v.title)}"><span class="h5-cv">${v.cover ? `<img src="${esc(v.cover)}" alt="" loading="lazy">` : `<em>${esc(v.title)}</em>`}<i class="h5-rk">${i + 1}</i></span><b>${esc(v.title)}</b><small>${v.n}집이 봤어요</small></button></li>`).join("");
}
async function paintVids() {
  if (Date.now() - vidAt < 10 * 60e3 && vidTop.length) return;
  vHidePull();
  let list; try { list = await sync.homeVideos(30, 10); } catch { list = null; }
  if (!list) return; vidAt = Date.now(); vidTop = list;
  for (const v of list) if (!v.cover) { const c = chCover(v.title); if (c) v.cover = c; } // v494: 그림 없는 영상은 유튜브 채널 대표 사진
  $("vidWrap").hidden = !list.length;
  paintVidRow();
}
// v494: 이름만 적힌 영상(예: CNN 10)은 유튜브에서 같은 이름 채널을 찾아 대표 사진을 붙여요 (폰에 30일 기억 · 못 찾은 것도 하루 기억)
const CH_KEY = "kbc-chcv";
let chMap = null;
function chCover(title) {
  if (!chMap) { try { chMap = JSON.parse(localStorage.getItem(CH_KEY) || "{}"); } catch { chMap = {}; } }
  const k = String(title || "").toLowerCase().replace(/\s+/g, ""); if (k.length < 2) return "";
  const hit = chMap[k];
  if (hit && Date.now() - hit.at < (hit.c ? 30 : 1) * 864e5) return hit.c || "";
  if (!chCover.q) chCover.q = new Set();
  if (!chCover.q.has(k)) {
    chCover.q.add(k);
    fetch(`/api/ytsearch?ch=1&q=${encodeURIComponent(title)}`).then((r) => r.json()).then((j) => {
      if (j.error) return;
      const c = j.channel?.cover || ""; chMap[k] = { c, at: Date.now() };
      try { localStorage.setItem(CH_KEY, JSON.stringify(chMap)); } catch { /* 기억만 못 함 */ }
      if (c) { for (const v of vidTop) if (!v.cover && String(v.title).toLowerCase().replace(/\s+/g, "") === k) v.cover = c; vidAt = 0; paintVidRow(); }
    }).catch(() => {});
  }
  return "";
}
$("vidRow").addEventListener("click", (e) => {
  const v = vidTop[Number(e.target.closest("[data-v]")?.dataset.v)]; if (!v) return;
  openVidPage(v);
});
// v506: 영상 페이지 — 그림·이름·소개(영상 DB)·국내 볼 곳·학년별 본 집, [기록하기]·[유튜브에서 보기]
let vpCur = null, vpSeq = 0;
const VB_NAME = { pre: "유아", e12: "초1~2", e34: "초3~4", e56: "초5~6", mid: "중등" };
function vpRecord(v) {
  if (PEEK) return;
  if (!CAT.listen) { toast("흘려듣기 칸이 꺼져 있어요. 포트폴리오 카테고리 편집에서 켜 주세요"); return; }
  openDayKey = returnDay = localDay(); openEntry("listen");
  $("eWhat").value = v.title; eCover = v.cover || ""; paintECover();
}
function vpPaint(v, d, info, loading) {
  const cv = v.cover || info?.cover || "";
  $("vpCv").innerHTML = cv ? `<img src="${esc(cv)}" alt="">` : `<em>${esc(v.title)}</em>`;
  $("vpT").textContent = v.title;
  $("vpSub").textContent = info?.src === "tmdb" ? "만화·영화" : "유튜브 채널";
  const n = d?.n ?? v.n; $("vpN").textContent = n ? `${n}집이 봤어요` : "";
  const ab = info?.about || "";
  $("vpAbout").className = "vp-about" + (ab ? "" : " muted");
  $("vpAbout").innerHTML = ab ? `${esc(ab)}${info.src === "yt" ? "<small>유튜브 채널 소개를 옮겼어요</small>" : ""}` : (loading ? "소개를 찾고 있어요…" : "아직 소개가 없어요");
  const ott = (Array.isArray(info?.ott) ? info.ott : []).filter((o) => !/with\s+ads$/i.test(o.n || "")); // v507: 광고 요금제는 같은 곳이라 빼기
  $("vpOtt").hidden = !ott.length;
  $("vpOtt").innerHTML = ott.length ? `볼 수 있는 곳 ${ott.map((o) => `<b>${o.logo ? `<img src="${esc(o.logo)}" alt="">` : ""}${esc(o.n)}</b>`).join("")}` : "";
  const bs = d?.bands || {}, mx = Math.max(1, ...Object.values(bs));
  const rows = Object.keys(VB_NAME).filter((k) => bs[k]);
  $("vpBands").innerHTML = rows.length ? `<p class="vp-bt">어느 학년 친구들이 보나요</p><div class="vp-bars">${rows.map((k) => `<span>${VB_NAME[k]}</span><i style="width:${Math.round(bs[k] / mx * 100)}%"></i><span>${bs[k]}</span>`).join("")}</div>` : "";
  $("vpYt").href = info?.url || `https://www.youtube.com/results?search_query=${encodeURIComponent(v.title)}`;
}
async function openVidPage(v) {
  vpCur = v; const seq = ++vpSeq;
  vpPaint(v, null, null, true);
  if (!$("vidPage").open) $("vidPage").showModal();
  let d = null; try { d = await sync.videoPage(v.title); } catch { d = null; }
  if (seq !== vpSeq) return;
  let info = d?.info || null;
  vpPaint(v, d, info, !info?.about);
  if (!info?.about) {
    const j = await sync.videoInfoFind(v.title);
    if (seq !== vpSeq) return;
    if (j) info = { ...(info || {}), ...j, about: j.about || info?.about || "" };
    vpPaint(v, d, info, false);
  }
}
$("vpClose").addEventListener("click", () => $("vidPage").close());
$("tbAttClose").addEventListener("click", () => $("tbAttDlg").close());
$("vpRec").addEventListener("click", () => { const v = vpCur; if (!v) return; $("vidPage").close(); for (const id of ["vidsDialog", "topicsPage", "postView", "blogView", "momPage"]) if ($(id)?.open) $(id).close(); vpRecord(v); });
// v502: 친구들이 보는 영상 더 보기 — 학년마다 한 줄씩 옆으로 넘기기 (우리 아이 학년이 맨 위)
const VBANDS = [["pre", "유아"], ["e12", "초1~2"], ["e34", "초3~4"], ["e56", "초5~6"], ["mid", "중등"], ["", "전체"]];
const vBandOf = (k) => { const i = gradeIdx(k); return i < 0 ? "" : i <= 4 ? "pre" : i <= 6 ? "e12" : i <= 8 ? "e34" : i <= 10 ? "e56" : "mid"; };
const vidsLists = new Map(); let vidsSeq = 0;
async function paintVids2() {
  const my = vBandOf(kidOfNow()), order = [...VBANDS].sort((a, b) => (b[0] === my && my) - (a[0] === my && my)), seq = ++vidsSeq;
  $("vidsGrid").innerHTML = order.map(([k, t]) => `<section class="vids-sec" data-vs="${k}"><h3 class="sec-title">${t}${k && k === my ? ` <small class="h5-sub">우리 아이 학년</small>` : ""}</h3><div class="sec-card h5-card"><ul class="h5-row vid-row"><li class="muted">불러오는 중…</li></ul></div></section>`).join("");
  await Promise.all(order.map(async ([k]) => {
    let list = null; try { list = await sync.homeVideosBand(k, 30, 20); } catch { list = null; }
    if (seq !== vidsSeq) return;
    const ul = $("vidsGrid").querySelector(`[data-vs="${k}"] ul`); if (!ul) return;
    if (!list) { ul.innerHTML = `<li class="muted">못 불러왔어요</li>`; return; }
    for (const v of list) if (!v.cover) { const c = chCover(v.title); if (c) v.cover = c; }
    vidsLists.set(k, list);
    ul.innerHTML = list.length ? list.map((v, i) => `<li><button type="button" data-vb="${k}" data-vi="${i}" title="${esc(v.title)}"><span class="h5-cv">${v.cover ? `<img src="${esc(v.cover)}" alt="" loading="lazy">` : `<em>${esc(v.title)}</em>`}<i class="h5-rk">${i + 1}</i></span><b>${esc(v.title)}</b><small>${v.n}집이 봤어요</small></button></li>`).join("")
      : `<li class="muted">아직 이 학년 친구들 영상 기록이 없어요</li>`;
  }));
}
$("vidMore").addEventListener("click", () => { $("vidsDialog").showModal(); $("vidsDialog").scrollTop = 0; paintVids2(); });
$("vidsClose").addEventListener("click", () => $("vidsDialog").close());
$("vidsGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-vi]"); const v = b && vidsLists.get(b.dataset.vb)?.[Number(b.dataset.vi)]; if (!v) return;
  openVidPage(v);
});
// v495: 엄마책장 더 보기 — 표지 격자(휴대폰 4권 · 컴퓨터 8권), 표지 옆 세로 별, 쪽 넘기기(24권)
const MOMS_PS = innerWidth >= 1300 ? 36 : innerWidth >= 1000 ? 30 : 24; /* v535: 컴퓨터는 넓어진 칸만큼 한 쪽에 더 (3줄) */ let momsPgNo = 1, momsList = [], momsStarN = 0;
const MOMS_STAR = "M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7L2 9.2l7.1-.6z";
function momsStar(k) {
  if (k === 1) return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MOMS_STAR}" fill="#F2B705"/></svg>`;
  const line = `<path d="${MOMS_STAR}" fill="none" stroke="#F2B705" stroke-width="1.8"/>`;
  if (k === 0) return `<svg viewBox="0 0 24 24" aria-hidden="true">${line}</svg>`;
  const id = "mst" + (momsStarN++);
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${id}"><rect width="12" height="24"/></clipPath></defs>${line}<path d="${MOMS_STAR}" fill="#F2B705" clip-path="url(#${id})"/></svg>`;
}
const momsStars = (s) => [1, 2, 3, 4, 5].map((i) => momsStar(s >= i ? 1 : s >= i - 0.5 ? 0.5 : 0)).join("");
async function paintMomsPage(p) {
  momsPgNo = p; const grid = $("momsGrid");
  grid.innerHTML = `<li class="muted">불러오는 중…</li>`; $("momsPg").innerHTML = "";
  let r = null; try { r = await sync.homeMomsPage(p, MOMS_PS); } catch { r = null; }
  if (momsPgNo !== p) return;
  if (!r) { grid.innerHTML = `<li class="muted">못 불러왔어요. 잠시 뒤 다시 열어 주세요</li>`; return; }
  momsList = (r.items || []).map((b) => ({ ...b, cover: olNoDefault(b.cover) }));
  const total = Number(r.total) || 0, pages = Math.max(1, Math.ceil(total / MOMS_PS));
  $("momsTotal").textContent = total ? `${total.toLocaleString()}권` : "";
  momsStarN = 0;
  grid.innerHTML = momsList.map((b, i) => `<li><button type="button" data-k="${i}" title="${esc(b.title)}"><span class="mg-cv">${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy">` : `<em>${esc(b.title)}</em>`}${Number(b.score) > 0 ? `<span class="mg-st" aria-label="별점 ${Number(b.score)}">${momsStars(Number(b.score))}</span>` : ""}</span><b>${esc(b.title)}</b><small>엄마 ${Number(b.n) || 1}명</small></button></li>`).join("") || `<li class="muted">아직 엄마들이 읽은 책이 없어요</li>`;
  $("momsPg").innerHTML = pagerHtml(p, pages);
  $("momsDialog").scrollTop = 0;
}
$("momMore").addEventListener("click", () => { $("momsDialog").showModal(); paintMomsPage(1); });
$("momsClose").addEventListener("click", () => $("momsDialog").close());
$("momsGrid").addEventListener("click", (e) => {
  const k = e.target.closest("[data-k]"); if (!k) return;
  const b = momsList[Number(k.dataset.k)]; if (b) openBookInfo(b.isbn, b.title, auStr(b.authors), b.cover);
});
$("momsPg").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-p]"); if (!b || b.disabled) return;
  const p = Number(b.dataset.p); if (p >= 1 && p !== momsPgNo) paintMomsPage(p);
});
// v285: 요즘 별 다섯 개 인기책 — 한글책 / 영어책 탭 (고른 탭은 기억)
const H5_KEY = "kbc-h5-lang", h5Cache = {};
let h5Lang = (() => { try { return localStorage.getItem(H5_KEY) === "en" ? "en" : "ko"; } catch { return "ko"; } })();
async function h5Load(l) {
  if (h5Cache[l]) return h5Cache[l];
  // 표지가 실제로 있는 책만 (Open Library는 표지가 없으면 빈 그림을 주므로 default=false로 확인)
  const cand = (await sync.homeTop5(l === "ko", 60, 16)).map((b) => ({ ...b, cover: olNoDefault(b.cover) })); // v532: 수준별 1위를 번갈아 (DB home_top_mix)
  const oks = await Promise.all(cand.map((b) => imgOk(b.cover)));
  return (h5Cache[l] = cand.filter((_, i) => oks[i]).slice(0, 15)); // v532: 15권 · 옆으로 밀어 보기
}
const H5_LV = { yu: "유아", lo: "초저", mid: "초중", hi: "초고", ms: "중등", a0: "AR 0", a1: "AR 1", a2: "AR 2", a3: "AR 3", a4: "AR 4", a5: "AR 5", a6: "AR 6+" }; // v532: 홈 인기책 수준 꼬리표
async function paintH5() {
  const l = h5Lang;
  [...$("h5Tabs").children].forEach((b) => { const on = b.dataset.l === l; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  let list; try { list = await h5Load(l); } catch { list = null; }
  if (l !== h5Lang) return;
  if (list == null) { if (!h5Top.length) $("h5Wrap").hidden = true; return; }
  h5Top = list; $("h5Wrap").hidden = false;
  $("h5Row").innerHTML = h5Top.length ? h5Top.map((b, i) => `<li><button type="button" data-k="${i}" title="${esc(b.title)}"><span class="h5-cv">${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy">` : `<em>${esc(b.title)}</em>`}<i class="h5-rk">${i + 1}</i></span><b>${esc(b.title)}</b><small>${H5_LV[b.band] ? `${H5_LV[b.band]} · ` : ""}${b.n}명이 ★5</small></button></li>`).join("")
    : `<li class="h5-none">아직 ${l === "ko" ? "한글책" : "영어책"} 별 다섯 개가 없어요</li>`;
}
// v414: 순위 더 보기 — 50위까지, 한글/영어 · 두 달/1년 (한 번 받은 건 이 화면 동안 기억)
const h5dCache = {}; let h5dDays = 60, h5dLang = "ko", h5dBand = "all";
// 지금 고른 아이 학년으로 처음 띠를 골라 줘요 (학년을 모르면 전체)
const bandOf = (g) => (/^\d세$/.test(g) ? "yu" : /^초[12]$/.test(g) ? "lo" : /^초[34]$/.test(g) ? "mid" : /^초[56]$/.test(g) ? "hi" : /^(중|고|졸업)/.test(g) ? "ms" : "all");
// v525: 영어책은 AR 띠 (AR → 렉사일 어림 → 잠수네 J → 시리즈 평균), 한글책은 학년 띠
const H5_KO = [["yu", "유아"], ["lo", "초저"], ["mid", "초중"], ["hi", "초고"], ["ms", "중등 이상"], ["none", "수준 모름"]]; // v528: 한글책도 책 수준으로
const H5_EN = [["a0", "AR 0"], ["a1", "AR 1"], ["a2", "AR 2"], ["a3", "AR 3"], ["a4", "AR 4"], ["a5", "AR 5"], ["a6", "AR 6+"], ["none", "수준 모름"]];
const H5_HELP = { ko: "공개 책장 아이들이 별 다섯 개를 준 책이에요. 많은 집이 준 순서예요. 읽은 아이 학년이 아니라 책 수준으로 나눠요 (잠수네 단계·교과연계·시리즈 목록). 유아는 7세까지, 초저는 초1~2, 초중은 초3~4, 초고는 초5~6 책이에요.", en: "공개 책장 아이들이 별 다섯 개를 준 책이에요. 많은 집이 준 순서예요. AR 2는 2.0~2.9예요. AR이 없으면 렉사일·잠수네 단계(J1=AR 0 · J2=1 · J3=2 · J4=3 · J5=4 · J6=5 · J7 이상=6+)·시리즈로 어림해요." };
async function paintH5d() {
  { const L = h5dLang === "en" ? H5_EN : H5_KO; if (!L.some(([b]) => b === h5dBand)) h5dBand = h5dLang === "en" ? h5EnBand() : h5KoBand();
    const bar = $("h5dBand"); if (bar.dataset.l !== h5dLang) { bar.dataset.l = h5dLang; bar.classList.add("h5d-ar"); bar.innerHTML = L.map(([b, n]) => `<button type="button" data-b="${b}">${n}</button>`).join(""); $("h5dHelp").textContent = H5_HELP[h5dLang]; } }
  for (const [id, k, v] of [["h5dLang", "l", h5dLang], ["h5dDays", "d", String(h5dDays)], ["h5dBand", "b", h5dBand]]) [...$(id).children].forEach((b) => b.classList.toggle("on", b.dataset[k] === v));
  const key = h5dLang + h5dDays + h5dBand, box = $("h5dList");
  if (!h5dCache[key]) {
    box.innerHTML = `<li class="muted">불러오는 중…</li>`;
    try { h5dCache[key] = (await (h5dLang === "en" ? sync.homeTopAr(h5dDays, h5dBand) : sync.homeTopKo(h5dDays, h5dBand))).map((b) => ({ ...b, cover: olNoDefault(b.cover) })); }
    catch { box.innerHTML = `<li class="muted">불러오지 못했어요. 인터넷 연결을 확인해 주세요</li>`; return; }
    if (key !== h5dLang + h5dDays + h5dBand) return;
  }
  const list = h5dCache[key];
  // v503: 엄마책장 더 보기처럼 표지 격자 (휴대폰 4권 · 컴퓨터 8권), 표지 위 순위
  box.innerHTML = list.length ? list.map((b, i) => `<li><button type="button" data-k="${i}" title="${esc(b.title)}"><span class="mg-cv">${b.cover ? `<img ${cvAttr(b.cover, b.isbn)} alt="" loading="lazy">` : `<em>${esc(b.title)}</em>`}<i class="mg-rk${i < 3 ? " top" : ""}">${i + 1}</i><span class="mg-st" aria-label="별점 5">${momsStars(5)}</span></span><b>${esc(b.title)}</b><small>${b.n}집</small></button></li>`).join("")
    : `<li class="muted">아직 이 수준 별 다섯 개 책이 없어요. 기록이 쌓이면 채워져요</li>`;
}
const h5EnBand = () => ({ yu: "a0", lo: "a1", mid: "a2", hi: "a4", ms: "a5" })[bandOf(gradeOf(kidNow() || {}))] || "a1"; // v525: 처음 띠는 아이 학년으로 어림
const h5KoBand = () => { const b = bandOf(gradeOf(kidNow() || {})); return b === "all" ? "lo" : b; }; // v528
$("h5More").addEventListener("click", () => { h5dLang = h5Lang; h5dBand = h5Lang === "en" ? h5EnBand() : h5KoBand(); $("h5Dialog").showModal(); paintH5d(); });
$("h5dBand").addEventListener("click", (e) => { const b = e.target.closest("[data-b]"); if (!b || b.dataset.b === h5dBand) return; h5dBand = b.dataset.b; paintH5d(); });
$("h5Close").addEventListener("click", () => $("h5Dialog").close());
$("h5dLang").addEventListener("click", (e) => { const b = e.target.closest("[data-l]"); if (!b || b.dataset.l === h5dLang) return; h5dLang = b.dataset.l; paintH5d(); });
$("h5dDays").addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (!b || +b.dataset.d === h5dDays) return; h5dDays = +b.dataset.d; paintH5d(); });
$("h5dList").addEventListener("click", (e) => {
  const k = e.target.closest("[data-k]"); if (!k) return;
  const b = h5dCache[h5dLang + h5dDays + h5dBand]?.[Number(k.dataset.k)]; if (b) openBookInfo(b.isbn, b.title, auStr(b.authors), b.cover);
});
$("h5Tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-l]"); if (!b || b.dataset.l === h5Lang) return;
  h5Lang = b.dataset.l; try { localStorage.setItem(H5_KEY, h5Lang); } catch { /* 기억 못 해도 괜찮아요 */ }
  paintH5();
});
const hrLi = (n, i) => { const tt = jamOff(n.title) || n.title; return `<li><button type="button" class="hr-bk" data-k="${i}" aria-label="${esc(tt)} 책 정보">${imgOr(n.cover, tt, "hr-cv", n.isbn, n.authors)}</button>
    <div class="hr-tx"><button type="button" class="hr-q" data-k="${i}">“${esc(String(n.note || "").replace(/\s+/g, " "))}”</button>
    <small><span class="hr-bt">${esc(tt)}</span>${Number(n.score) > 0 ? starsHtml(Number(n.score)) : ""}</small>
    <small><button type="button" class="hr-who" data-u="${esc(n.uid)}" data-kid="${esc(n.kid || "")}">${avatar(n.nick, n.face, "av xs")}${esc(n.nick || "")}</button>${n.grade ? ` · <span class="hr-gr">${esc(n.grade)}</span>` : ""} · ${hrAgo(n.at)}${nhBtn(n)}</small></div></li>`; }; // v544: 한줄평 제목에서 잠수네 단계 [J1] 떼기
function paintHr() {
  const show = hrAll.slice(0, hrOpen ? 10 : 3);
  $("hrWrap").hidden = !show.length;
  $("hrMore").hidden = hrAll.length <= 3;
  $("hrMore").innerHTML = hrOpen ? `접기 <span aria-hidden="true">↑</span>` : `한줄평 더 보기 <span aria-hidden="true">→</span>`;
  $("hrAllBtn").hidden = !hrOpen; // v455: 펼친 뒤에는 '모두 보기' 페이지로
  $("hrList").innerHTML = show.map(hrLi).join("");
}
// v455: 한줄평 모두 보기 — 새 글 순으로 20개씩, 아래로 내리면 계속
const HRP_MAX = 100; // 대장님: 모두 말고 최근 100개까지
let hrPg = [], hrPgEnd = false, hrPgBusy = false, hrPgIo = null;
async function hrPgLoad(more = false) {
  if (hrPgBusy || (more && hrPgEnd)) return;
  hrPgBusy = true;
  try {
    const got = await sync.notesPage(more && hrPg.length ? hrPg[hrPg.length - 1].at : null, 20);
    hrPg = (more ? [...hrPg, ...got] : got).slice(0, HRP_MAX); hrPgEnd = got.length < 20 || hrPg.length >= HRP_MAX;
  } catch { if (!more) hrPg = []; hrPgEnd = true; toast("불러오지 못했어요. 인터넷 연결을 확인해 주세요"); }
  hrPgBusy = false;
  $("hrpList").innerHTML = hrPg.length ? hrPg.map(hrLi).join("") : `<li class="muted" style="padding:14px">아직 한줄평이 없어요</li>`;
  $("hrpEnd").textContent = hrPgEnd ? (hrPg.length >= HRP_MAX ? `최근 한줄평 ${HRP_MAX}개까지 볼 수 있어요` : hrPg.length ? `한줄평 ${hrPg.length}개를 다 봤어요` : "") : "불러오는 중…";
  hrPgIo?.disconnect();
  if (!hrPgEnd && "IntersectionObserver" in window) { hrPgIo = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { hrPgIo.disconnect(); hrPgLoad(true); } }, { rootMargin: "300px" }); hrPgIo.observe($("hrpEnd")); }
}
$("hrAllBtn").addEventListener("click", () => { hrPg = []; hrPgEnd = false; $("hrpList").innerHTML = ""; $("hrpEnd").textContent = "불러오는 중…"; $("hrPage").showModal(); hrPgLoad(); });
$("hrpClose").addEventListener("click", () => $("hrPage").close());
$("hrpList").addEventListener("click", (e) => {
  if (e.target.closest(".nh")) return;
  const u = e.target.closest(".hr-who[data-u]"); if (u) { $("hrPage").close(); openMom(u.dataset.u, { tab: "sh", kid: u.dataset.kid }); return; }
  const k = e.target.closest("[data-k]"); if (!k) return;
  const n = hrPg[Number(k.dataset.k)]; if (n) openBookInfo(n.isbn, n.title, "", n.cover);
});
function openBookInfo(isbn, t, a, cover) {
  if (/^\d{10,13}$/.test(isbn || "")) { openBookPage(isbn, { title: t, author: a, cover }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "책 정보"; paintMid("sMid", t, a); $("sTitle").textContent = t; $("sAuthor").textContent = a ? `${a}` : "";
  $("sPages").textContent = ""; $("sDesc").textContent = ""; $("sMine").hidden = true;
  sheetAr("", t, a); // ISBN 없는 책도 영어 제목이면 AR 찾아보기 (제목으로)
  setImg($("sCover"), cover); $("scanSheet").showModal();
  paintRates("", t);
}
$("hrList").addEventListener("click", (e) => {
  const u = e.target.closest(".hr-who[data-u]"); if (u) { openMom(u.dataset.u, { tab: "sh", kid: u.dataset.kid }); return; } // v246: 한줄평 쓴 아이 책장으로
  const k = e.target.closest("[data-k]"); if (!k) return;
  const n = hrAll[Number(k.dataset.k)]; if (n) openBookInfo(n.isbn, n.title, "", n.cover);
});
$("hrMore").addEventListener("click", () => { hrOpen = !hrOpen; paintHr(); });
// v300: 소식 — 이번 주의 한줄평 (월요일부터 쓴 공개 한줄평, 하트 많은 순 · 같으면 긴 글 순, 3개)
var wnAll = [], wnAt = 0; // var: 첫 화면에서 먼저 불려도 괜찮게
async function renderWeekNotes() {
  if (PEEK || !AUTH.user || AUTH.offline) { $("wnWrap").hidden = true; return; }
  if (Date.now() - wnAt < 120000) return;
  wnAt = Date.now();
  try { wnAll = await sync.weekNotes(3); } catch { wnAt = 0; wnAll = []; }
  const now = new Date(), last = new Date(now.getFullYear(), now.getMonth() + 1, 0); // v408: 이번 달 1일 ~ 말일
  $("wnWk").textContent = `${now.getMonth() + 1}/1 ~ ${now.getMonth() + 1}/${last.getDate()}`;
  $("wnWrap").hidden = !wnAll.length;
  $("wnList").innerHTML = wnAll.map((n, i) => `<li class="wn-it"><i class="wn-rk">${i + 1}</i><button type="button" class="hr-bk" data-k="${i}" aria-label="${esc(n.title)} 책 정보">${n.cover ? `<img class="wn-cv" ${cvAttr(n.cover, n.isbn)} alt="" loading="lazy">` : `<span class="wn-cv"></span>`}</button>
    <div class="wn-tx"><button type="button" class="wn-q" data-k="${i}">“${esc(String(n.note || "").replace(/\s+/g, " "))}”</button>
    <small class="wn-m"><button type="button" class="hr-who" data-u="${esc(n.uid)}" data-kid="${esc(n.kid || "")}">${esc(n.nick || "")}</button> · ${esc(n.title)}</small></div>${nhBtn(n)}</li>`).join("");
}
$("wnList").addEventListener("click", (e) => {
  const u = e.target.closest(".hr-who[data-u]"); if (u) { openMom(u.dataset.u, { tab: "sh", kid: u.dataset.kid }); return; }
  const k = e.target.closest("[data-k]"); if (!k) return;
  const n = wnAll[Number(k.dataset.k)]; if (n) openBookInfo(n.isbn, n.title, "", n.cover);
});
$("h5Row").addEventListener("click", (e) => {
  const k = e.target.closest("[data-k]"); if (!k) return;
  const b = h5Top[Number(k.dataset.k)]; if (b) openBookInfo(b.isbn, b.title, auStr(b.authors), b.cover);
});
$("popRow").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) openPost(b.dataset.id); });
$("popMore").addEventListener("click", () => go("board"));
// 홈: 요즘 책 읽는 집 (인스타 스토리처럼 얼굴 한 줄, 공개 책장만) → 누르면 그 집 블로그·책장
let nbAt = 0;
async function renderNbRow(force = false) {
  if (PEEK || !AUTH.user || AUTH.offline) { $("hnWrap").hidden = true; return; }
  if (!force && Date.now() - nbAt < 120000) return;
  nbAt = Date.now();
  try {
    const { list } = await sync.listMoms(0, 40); // v409: 30집까지 보이게 (아이 없는 집을 빼도 모자라지 않게 40)
    nbShow = list.filter((m) => m.kids?.length);
    paintNb();
  } catch { nbAt = 0; $("hnWrap").hidden = true; }
}
// v306: 새 글 올린 이웃(이웃 소식)은 맨 앞으로 + 얼굴에 빨간 점(안 본 소식만). 누르면 새 글 올린 칸(블로그/포트폴리오)으로
let nbShow = null;
function paintNb() {
  if (!nbShow) return;
  const seen = nnSeen(), news = nnList.map((x) => ({ user_id: x.user_id, nick: x.nick, face: x.face, nn: x }));
  const ids = new Set(news.map((x) => x.user_id));
  const show = [...news, ...nbShow.filter((m) => !ids.has(m.user_id))].slice(0, 30); // v409: 15 → 30
  $("hnWrap").hidden = !show.length;
  $("hnRow").innerHTML = show.map((m) => `<button type="button" class="nb-face${follows.has(m.user_id) ? " nb" : ""}" data-u="${esc(m.user_id)}"${m.nn ? ` data-t="${nnTab(m.nn)}"` : ""} title="${esc(m.nick)}">
      <span class="nb-wrap">${avatar(m.nick, m.face, "av nb-av")}${m.nn && nnNew(m.nn, seen) ? `<i class="nb-dot" aria-label="새 글"></i>` : ""}</span><small>${esc(m.nick)}</small></button>`).join("");
  requestAnimationFrame(hnArr);
}
// v410: 컴퓨터는 마우스로 옆으로 밀 수 없어서 ‹ › 화살표 (휴대폰은 손가락으로 밀어요)
function hnArr() {
  const r = $("hnRow"), wide = matchMedia("(min-width: 900px) and (hover: hover)").matches, max = r.scrollWidth - r.clientWidth - 2;
  $("hnPrev").hidden = !wide || r.scrollLeft <= 2; $("hnNext").hidden = !wide || r.scrollLeft >= max;
}
$("hnRow").addEventListener("scroll", () => requestAnimationFrame(hnArr), { passive: true });
addEventListener("resize", () => requestAnimationFrame(hnArr));
for (const [id, d] of [["hnPrev", -1], ["hnNext", 1]]) $(id).addEventListener("click", () => { const r = $("hnRow"); r.scrollBy({ left: d * Math.max(200, r.clientWidth * 0.8), behavior: "smooth" }); });
$("hnRow").addEventListener("click", (e) => {
  const b = e.target.closest("[data-u]"); if (!b) return;
  if (b.dataset.t) { nnMarkSeen(b.dataset.u); openMom(b.dataset.u, { tab: b.dataset.t }); }
  else openMom(b.dataset.u);
});
$("hnMore").addEventListener("click", () => { go("stats"); setTimeout(() => $("browseWrap")?.scrollIntoView({ block: "start", behavior: "smooth" }), 150); });

// ---------- v302: 홈 이웃 소식 — 내 이웃이 블로그·포트폴리오를 업데이트하면 한 줄씩 (나만 보임, 최근 7일) ----------
// 한 사람당 한 줄(둘 다면 합침), 홈에는 3줄 · 더 보기로 전부. 안 본 소식엔 빨간 점 (누르면 사라짐, 이 기기에 기억)
const NN_SEEN = "kbc:nnseen:v1", NN_HOME = 3;
let nnAt = 0, nnList = [], nnAll = false;
const NN_WIDE = matchMedia("not all"); // v309: 이웃 소식 목록 칸은 컴퓨터에서도 빼요 — 어디서나 '요즘 책 읽는 집' 얼굴 빨간 점으로
const nnTab = (x) => (x.blog_at && x.pf_at ? (x.blog_at > x.pf_at ? "bl" : "pf") : x.blog_at ? "bl" : "pf");
function nnMarkSeen(uid) {
  const x = nnList.find((y) => y.user_id === uid); if (!x) return;
  const seen = nnSeen(); seen[x.user_id] = nnTime(x);
  try { store.setItem(NN_SEEN, JSON.stringify(seen)); } catch { /* 저장 못 해도 괜찮아요 */ }
  paintNn(); paintNb();
}
const nnSeen = () => readJSON(NN_SEEN, {});
const nnTime = (x) => (x.blog_at > (x.pf_at || "") ? x.blog_at : x.pf_at) || "";
const nnNew = (x, seen) => !seen[x.user_id] || nnTime(x) > seen[x.user_id];
function nnPlace() { // 컴퓨터(넓은 화면): 오른쪽 칸 맨 위, 휴대폰: 바나나그램 바로 아래
  const w = $("nnWrap"), wide = NN_WIDE.matches;
  if (!wide) w.hidden = true; else if (nnList.length) paintNn();
  if (wide) { if (w.parentNode !== $("homeRight")) $("homeRight").prepend(w); }
  else if (w.previousElementSibling !== $("snWrap")) $("snWrap").after(w);
}
NN_WIDE.addEventListener?.("change", nnPlace);
function paintNn() {
  const seen = nnSeen(), fresh = nnList.filter((x) => nnNew(x, seen)); // 읽은 소식은 이 기기에서 다시 안 보여요
  const list = nnAll ? fresh : fresh.slice(0, NN_HOME);
  $("nnWrap").hidden = !fresh.length || !NN_WIDE.matches; // 휴대폰은 칸 대신 '요즘 책 읽는 집' 얼굴 점
  $("nnList").innerHTML = list.map((x) => {
    const both = x.blog_at && x.pf_at, what = both ? "블로그 · 포트폴리오" : x.blog_at ? "블로그" : "포트폴리오";
    const tab = nnTab(x);
    return `<li><button type="button" class="nn-row" data-u="${esc(x.user_id)}" data-t="${tab}"><span class="nn-ic" aria-hidden="true">${x.blog_at && !(x.pf_at > x.blog_at) ? "✍️" : "📅"}</span>
      <span class="nn-tx"><b>${esc(x.nick || "")}</b>님 · ${what} 새 글</span>${nnNew(x, seen) ? `<i class="nn-dot" aria-label="새 소식"></i>` : ""}<small class="nn-t">${nnAgo(nnTime(x))}</small></button></li>`;
  }).join("");
  $("nnMore").hidden = fresh.length <= NN_HOME;
  $("nnMore").textContent = nnAll ? "접기 ‹" : "더 보기 ›";
}
function nnAgo(iso) {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "방금"; if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24); return d === 1 ? "어제" : `${d}일 전`;
}
async function renderNn(force = false) {
  nnPlace();
  if (PEEK || !AUTH.user || AUTH.offline) { $("nnWrap").hidden = true; return; }
  if (!force && Date.now() - nnAt < 120000) { if (nnList.length) paintNn(); return; }
  nnAt = Date.now();
  try {
    nnList = await sync.neighborNews(7);
    nnPlace(); // 소식이 없으면 칸을 숨기고, 휴대폰에서는 늘 숨겨요(얼굴 점으로 보여 줌)
    if (nnList.length) paintNn();
    paintNb();
  } catch { nnAt = 0; $("nnWrap").hidden = true; }
}
$("nnList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-u]"); if (!b) return;
  nnMarkSeen(b.dataset.u);
  openMom(b.dataset.u, { tab: b.dataset.t });
});
$("nnMore").addEventListener("click", () => { nnAll = !nnAll; paintNn(); });

// ---------- 이웃 소식: 사진 + 짧은 글 (블로그 "일상"에 저장) ----------
const SHORT_MAX = 300, SHORT_PICS = 5;
let snAt = 0, snList = [], snFeedList = [], snEnd = false;
const snSort = (l) => [...l].sort((x, y) => (y.created_at > x.created_at ? 1 : -1)); // v325: 이웃 여부 없이 새 글이 맨 앞
const snBodyTx = (p) => plainText(p.body).replace(/[\uFFFC\uFFFD]/g, "").replace(/\s+/g, " ").trim();
// v332: 사진 없는 바나나그램은 아이콘 대신 글을 카드에 바로 (4줄까지)
const snThumb = (p, cls) => (p.photos?.length ? `<img class="${cls}" data-sp="${esc(p.photos[0])}" alt="">` : `<span class="${cls} sn-txcard"><span>${esc(snBodyTx(p)) || "글"}</span></span>`);
async function fillSnImgs(root, big = false) { // big: 크게 보는 곳(바나나그램 펼쳐 보기)은 원본, 나머지는 미리보기
  const els = [...root.querySelectorAll("img[data-sp]")]; if (!els.length) return;
  const paths = els.map((e) => e.dataset.sp);
  if (!big) { const urls = await sync.thumbUrls(paths); els.forEach((e, i) => { if (urls[i]) e.src = urls[i]; e.removeAttribute("data-sp"); }); return; }
  // v463: 크게 볼 때 원본이 받아지는 동안 사진 위쪽만 반쯤 보이던 것 → 작은 그림을 먼저 보여 주고, 원본이 다 받아지면 바꿔요
  els.forEach((e) => { e.classList.add("sg-wait"); e.removeAttribute("data-sp"); });
  const [th, urls] = await Promise.all([sync.thumbUrls(paths).catch(() => []), sync.photoUrls(paths)]);
  els.forEach((e, i) => {
    if (th[i]) { e.src = th[i]; e.classList.remove("sg-wait"); }
    if (!urls[i]) { e.classList.remove("sg-wait"); return; }
    const im = new Image(); im.src = urls[i];
    (im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no; }))
      .then(() => { e.src = urls[i]; }).catch(() => { if (!th[i]) e.src = urls[i]; })
      .finally(() => e.classList.remove("sg-wait"));
  });
}
const SHORT_ON_HOME = true; // 홈: "요즘 책 읽는 집" 바로 아래에 붙여서 사진 줄 (한 줄에 3장 보이고 옆으로 넘김)
async function renderShort(force = false, quiet = false) {
  if (!SHORT_ON_HOME || PEEK || !AUTH.user || AUTH.offline) { $("snWrap").hidden = true; return; }
  if (!force && Date.now() - snAt < 120000) return;
  snAt = Date.now();
  try {
    const got = snSort(await sync.shortFeed(null, 20)).slice(0, 12);
    // v497: 조용히 확인할 때는 새 글이 있고, 줄을 옆으로 넘겨 보는 중이 아닐 때만 다시 그려요
    if (quiet && (got.map((p) => p.id).join() === snList.map((p) => p.id).join() || $("snRow").scrollLeft > 8)) return;
    snList = got;
    $("snWrap").hidden = false;
    snRowEnd = false; snRowBusy = false;
    $("snRow").innerHTML = snList.length ? snList.map(snCardH).join("")
      : `<p class="muted sn-empty">아직 바나나그램이 없어요. 사진 한 장과 짧은 글로 첫 소식을 남겨 보세요!</p>`;
    snArrows();
    $("snMore").hidden = !snList.length; // 글이 없으면 "더 보기" 줄은 숨김
    fillSnImgs($("snRow"));
  } catch { snAt = 0; $("snWrap").hidden = true; }
}
$("snRow").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) openBlogPost(b.dataset.id); });
// v497: 홈을 보고 있으면 3분마다 · 앱을 다시 열었을 때(2분 지났으면) 바나나그램 새 글을 조용히 확인
const homeShown = () => document.visibilityState === "visible" && !document.querySelector('section.tab[data-tab="home"]')?.hidden;
setInterval(() => { if (homeShown()) renderShort(false, true); }, 180000);
document.addEventListener("visibilitychange", () => { if (homeShown()) renderShort(false, true); });
// v455: 홈 바나나그램 줄 — 끝까지 넘기면 다음 것을 더 불러와 계속 · 컴퓨터는 ‹ › 화살표
let snRowEnd = false, snRowBusy = false;
function snCardH(p) {
  return `<button type="button" class="sn-card" data-id="${esc(p.id)}" title="${esc(p.nick || "")}"><span class="sn-imw">${snThumb(p, "sn-im")}${avatar(p.nick, p.face, "av xs sn-av")}</span>
      <span class="sn-tx">${p.photos?.length ? esc(snBodyTx(p)) || "사진" : esc(p.nick || "")}</span></button>`;
}
async function snRowMore() {
  if (snRowEnd || snRowBusy || !snList.length) return;
  snRowBusy = true;
  try {
    const last = snList.reduce((m, p) => (p.created_at < m ? p.created_at : m), snList[0].created_at);
    const got = (await sync.shortFeed(last, 12)).filter((p) => !snList.some((q) => q.id === p.id));
    if (!got.length) { snRowEnd = true; return; }
    snList = [...snList, ...got];
    const tmp = document.createElement("div"); tmp.innerHTML = got.map(snCardH).join("");
    fillSnImgs(tmp); $("snRow").append(...tmp.children);
  } catch { /* 다음에 다시 */ } finally { snRowBusy = false; snArrows(); }
}
function snArrows() {
  const r = $("snRow"), w = $("snWrap"); if (!r || !w) return;
  w.classList.toggle("sn-at-start", r.scrollLeft < 8);
  w.classList.toggle("sn-at-end", r.scrollWidth <= r.clientWidth + 8 || (snRowEnd && r.scrollLeft + r.clientWidth >= r.scrollWidth - 8)); // v466: 넘길 게 없으면 화살표 숨김
}
$("snRow").addEventListener("scroll", () => { const r = $("snRow"); if (r.scrollLeft + r.clientWidth > r.scrollWidth - 240) snRowMore(); snArrows(); }, { passive: true });
$("snWrap").addEventListener("click", (e) => { const a = e.target.closest("[data-snav]"); if (!a) return; const r = $("snRow"); r.scrollBy({ left: (a.dataset.snav === "r" ? 1 : -1) * r.clientWidth * 0.85, behavior: "smooth" }); });
function paintSnFeed() { // v455: 인스타처럼 바둑판 — 누르면 그 글이 크게 열려요
  $("snFeed").classList.add("sn-grid");
  $("snFeed").innerHTML = snFeedList.length ? snFeedList.map((p) => `<button type="button" class="sn-gc" data-id="${esc(p.id)}" title="${esc(p.nick || "")}">${p.photos?.length ? `<img data-sp="${esc(p.photos[0])}" alt="" loading="lazy">${p.photos.length > 1 ? `<span class="sn-gm" aria-label="사진 ${p.photos.length}장">${ico("copy")}</span>` : ""}` : `<span class="sn-gt"><span>${esc(snBodyTx(p)) || "글"}</span></span>`}<span class="sn-gw">${avatar(p.nick, p.face, "av xs")}</span></button>`).join("")
    : `<p class="muted sn-empty">아직 바나나그램이 없어요.</p>`;
  $("snNext").hidden = snEnd;
  fillSnImgs($("snFeed"));
  snGridIo();
}
let snGIo = null;
function snGridIo() { // 맨 아래 '더 보기'가 보이면 저절로 더 불러와요
  snGIo?.disconnect(); if (snEnd || !("IntersectionObserver" in window)) return;
  snGIo = new IntersectionObserver((ents) => { if (ents.some((x) => x.isIntersecting) && !snEnd) { snGIo.disconnect(); loadSnFeed(true); } }, { rootMargin: "300px" });
  snGIo.observe($("snNext"));
}
function paintSnFeedOld() {
  $("snFeed").innerHTML = snFeedList.length ? snFeedList.map((p) => `<article class="sn-post">
    <button type="button" class="sn-who big" data-u="${esc(p.user_id)}">${avatar(p.nick, p.face, "av sm")}<b>${esc(p.nick || "")}</b><small>${ago(p.created_at)}</small></button>
    ${p.photos?.length ? `<div class="sn-pics" data-id="${esc(p.id)}">${p.photos.map((x) => `<img data-sp="${esc(x)}" alt="">`).join("")}</div>${p.photos.length > 1 ? `<small class="sn-n">${p.photos.length}장 · 옆으로 넘겨 보기</small>` : ""}` : ""}
    <button type="button" class="sn-body" data-id="${esc(p.id)}">${esc(plainText(p.body))}</button>
    <button type="button" class="sn-mt" data-id="${esc(p.id)}">${ico("heart")}${p.n_likes || 0}${ico("message")}${p.n_comments || 0}</button></article>`).join("")
    : `<p class="muted sn-empty">아직 바나나그램이 없어요.</p>`;
  $("snNext").hidden = snEnd;
  fillSnFeedImgs($("snFeed"));
}
// v354: 바나나그램 펼쳐 보기 — 미리보기(400px)로 먼저 다 띄우고, 화면에 보이는 사진만 원본으로 바꿈 (옆으로 넘긴 사진·아래 글은 그때)
let snIo = null;
async function fillSnFeedImgs(root) {
  snIo?.disconnect(); snIo = null;
  const els = [...root.querySelectorAll("img[data-sp]")]; if (!els.length) return;
  const paths = els.map((e) => e.dataset.sp);
  let th = []; try { th = await sync.thumbUrls(paths); } catch { /* 인터넷 없음 */ }
  els.forEach((e, i) => { e.decoding = "async"; e.dataset.full = paths[i]; if (th[i]) e.src = th[i]; e.removeAttribute("data-sp"); });
  if (!("IntersectionObserver" in window)) return;
  const io = snIo = new IntersectionObserver(async (ents) => {
    const vis = ents.filter((x) => x.isIntersecting).map((x) => x.target); if (!vis.length) return;
    vis.forEach((v) => io.unobserve(v));
    let u = []; try { u = await sync.photoUrls(vis.map((v) => v.dataset.full)); } catch { return; }
    vis.forEach((v, i) => { v.removeAttribute("data-full"); if (!u[i] || v.src === u[i]) return; const im = new Image(); im.onload = () => { if (v.isConnected) v.src = u[i]; }; im.src = u[i]; });
  }, { rootMargin: "150px" });
  els.forEach((e) => io.observe(e));
}
async function loadSnFeed(more = false) {
  try {
    const before = more && snFeedList.length ? snFeedList[snFeedList.length - 1].created_at : null;
    const got = await sync.shortFeed(before, 24);
    snFeedList = more ? [...snFeedList, ...got.filter((p) => !snFeedList.some((q) => q.id === p.id))] : got; snEnd = got.length < 24;
  } catch { if (!more) snFeedList = []; snEnd = true; toast("불러오지 못했어요. 인터넷 연결을 확인해 주세요"); }
  paintSnFeed();
}
$("snMore").addEventListener("click", () => { snFeedList = []; snEnd = false; $("snFeed").innerHTML = `<p class="muted sn-empty">불러오는 중…</p>`; $("snPage").showModal(); loadSnFeed(); });
$("snpClose").addEventListener("click", () => $("snPage").close());
$("snNext").addEventListener("click", () => loadSnFeed(true));
$("snFeed").addEventListener("click", (e) => {
  const u = e.target.closest("[data-u]"); if (u) { $("snPage").close(); openMom(u.dataset.u); return; }
  const b = e.target.closest("[data-id]"); if (b) openBlogPost(b.dataset.id);
});
// 짧은 글 쓰기
let sePics = [], sePub = "all";
// v370: 바나나그램 임시저장 — 이 휴대폰 안(IndexedDB)에 글·사진·공개 범위를 둠. 닫거나 2초 멈추면 저절로, 올리면 지움
const SD_KEY = () => "sn-" + (sync.myId() || "");
let sdbP = null;
const sdb = () => (sdbP ||= new Promise((ok, no) => { const r = indexedDB.open("kbc-drafts", 1); r.onupgradeneeded = () => r.result.createObjectStore("d"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const sdDo = (mode, fn) => sdb().then((db) => new Promise((ok, no) => { const tx = db.transaction("d", mode), q = fn(tx.objectStore("d")); tx.oncomplete = () => ok(q?.result); tx.onerror = () => no(tx.error); }));
const sdGet = () => sdDo("readonly", (st) => st.get(SD_KEY())).catch(() => null);
const sdDrop = () => sdDo("readwrite", (st) => st.delete(SD_KEY())).catch(() => {});
let seLoaded = false; // 임시저장을 불러오는 중엔 저장하지 않음
function seSave(manual = false) {
  if (!seLoaded || !$("shortEdit").open) return;
  const t = $("seText").value;
  if (!t.trim() && !sePics.length) { sdDrop(); if (manual) toast("아직 저장할 내용이 없어요"); return; }
  sdDo("readwrite", (st) => st.put({ t, pub: sePub, files: sePics.map((p) => p.file), at: Date.now() }, SD_KEY()))
    .then(() => { if (manual) toast("임시저장했어요. 다음에 열면 이어 쓸 수 있어요"); })
    .catch(() => { if (manual) toast("임시저장하지 못했어요"); });
}
let seT; const seLater = () => { clearTimeout(seT); seT = setTimeout(() => seSave(), 2000); };
function paintSePics() {
  $("sePics").innerHTML = sePics.map((p, i) => `<span class="se-pic"><img src="${p.url}" alt=""><button type="button" data-rm="${i}" aria-label="사진 빼기">✕</button><button type="button" class="se-ed" data-ped="${i}" aria-label="사진 꾸미기">🎨</button></span>`).join("")
    + (sePics.length < SHORT_PICS ? `<button type="button" class="se-add" id="seAddPic" aria-label="사진 고르기">${ico("camera")}<small>${sePics.length}/${SHORT_PICS}</small></button>` : "");
}
function openShortEdit() {
  if (!AUTH.user || AUTH.offline) { toast("바나나그램은 로그인하고 인터넷에 연결돼 있을 때 쓸 수 있어요"); return; }
  if (!sync.myNick()) { toast("글을 쓰려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  sync.pickLogAdd("m_short"); // v334: 메뉴 세기
  for (const p of sePics) URL.revokeObjectURL(p.url);
  sePics = []; sePub = "all"; sePubPaint(); $("seText").value = ""; $("seCnt").textContent = `0/${SHORT_MAX}`;
  seeSet("sePub", "all");
  paintSePics(); $("seSend").disabled = false; seLoaded = false; $("shortEdit").showModal();
  sdGet().then((d) => {
    if (d && $("shortEdit").open && (String(d.t || "").trim() || d.files?.length)) {
      const day = new Date(d.at), today = new Date(), hhmm = day.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
      const when = day.toDateString() === today.toDateString() ? `오늘 ${hhmm}` : `${day.getMonth() + 1}월 ${day.getDate()}일 ${hhmm}`;
      if (confirm(`${when}에 임시저장한 바나나그램이 있어요.\n이어 쓸까요? (취소를 누르면 지우고 새로 써요)`)) {
        $("seText").value = String(d.t || "").slice(0, SHORT_MAX); $("seCnt").textContent = `${$("seText").value.length}/${SHORT_MAX}`;
        sePub = d.pub === false ? "me" : typeof d.pub === "string" ? d.pub : "all"; seeSet("sePub", sePub); if (sePub === "nb") seeLoad(sePubPaint); else sePubPaint();
        sePics = (d.files || []).slice(0, SHORT_PICS).map((f) => ({ file: f, url: URL.createObjectURL(f) })); paintSePics();
      } else sdDrop();
    }
  }).finally(() => { seLoaded = true; });
}
$("shortEdit").addEventListener("close", () => { clearTimeout(seT); seSave(); });
$("snAdd").addEventListener("click", openShortEdit);
$("snpAdd").addEventListener("click", openShortEdit);
$("seClose").addEventListener("click", () => { clearTimeout(seT); seSave(); if ($("seText").value.trim() || sePics.length) toast("쓰던 글은 임시저장했어요"); seLoaded = false; $("shortEdit").close(); });
$("seDraft").addEventListener("click", () => { clearTimeout(seT); seSave(true); });
$("sePics").addEventListener("click", async (e) => {
  const ed = e.target.closest("[data-ped]"); if (ed) { const p = sePics[Number(ed.dataset.ped)]; if (!p) return; const nf = await peEdit(p); if (!nf) return; URL.revokeObjectURL(p.url); p.file = nf; p.url = URL.createObjectURL(nf); paintSePics(); seLater(); return; } // v564
  const rm = e.target.closest("[data-rm]"); if (rm) { const [p] = sePics.splice(Number(rm.dataset.rm), 1); URL.revokeObjectURL(p.url); paintSePics(); seLater(); return; }
  if (e.target.closest("#seAddPic")) $("seFile").click();
});
$("seFile").addEventListener("change", () => {
  const files = [...$("seFile").files].filter((f) => f.type.startsWith("image/"));
  const room = SHORT_PICS - sePics.length;
  if (files.length > room) toast(`사진은 ${SHORT_PICS}장까지 올릴 수 있어요`);
  for (const f of files.slice(0, room)) sePics.push({ file: f, url: URL.createObjectURL(f) });
  $("seFile").value = ""; paintSePics(); seLater();
});
$("seText").addEventListener("input", () => { $("seCnt").textContent = `${$("seText").value.length}/${SHORT_MAX}`; seLater(); });
$("sePub").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; sePub = b.dataset.v; seeSet("sePub", sePub); if (sePub === "nb") seeLoad(sePubPaint); else sePubPaint(); seLater(); });
function sePubPaint() { $("sePubP").textContent = seeNote(sePub); }
$("seForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = $("seText").value.trim().slice(0, SHORT_MAX);
  if (!body && !sePics.length) { toast("사진이나 글을 넣어 주세요"); return; }
  $("seSend").disabled = true; $("seSend").textContent = "올리는 중…";
  try {
    const paths = (await pool(sePics, 3, async (p) => { try { return await upPhoto(p.file, "blog"); } catch { return null; } })).filter(Boolean); // 3장씩 함께, 못 올린 사진만 빼고
    if (sePics.length && !paths.length) throw new Error("photo");
    const seFail = sePics.length - paths.length; // v440: 못 올린 사진이 있으면 알려 줌
    await ensureJinCats().catch(() => {});
    let daily = jinCats().find((c) => !c.kid && c.name === "바나나그램"); // 바나나그램 카테고리 (없으면 만듦)
    if (!daily) { daily = { id: `bgram-${Date.now().toString(36)}`, name: "바나나그램" }; try { await sync.setBlogCats([...jinCats(), daily]); } catch { daily = null; } }
    const title = (body.split("\n")[0] || "사진").slice(0, 40);
    await sync.saveBlog({ title, body, photos: paths, topic: { short: true }, tags: [], cat: daily?.id || null, ...seeCols(sePub) });
    clearTimeout(seT); seLoaded = false; await sdDrop(); // v370: 올렸으면 임시저장 지움 (닫을 때 다시 저장하지 않게)
    $("shortEdit").close(); myBlog = null;
    toast(seFail ? PHOTO_FAIL(seFail) : sePub === "all" ? "바나나그램에 올렸어요" : sePub === "nb" ? "서로 이웃만 보게 올렸어요 · 내 블로그에 있어요" : "나만 보기로 블로그 바나나그램에 저장했어요", seFail ? 5000 : undefined);
    renderShort(true); if ($("snPage").open) loadSnFeed();
  } catch (err) { toast(/ban/i.test(String(err?.message)) ? BAN_MSG : String(err?.message) === "photo" ? PHOTO_FAIL(sePics.length) : "올리지 못했어요. 인터넷 연결을 확인해 주세요", 5000); }
  $("seSend").disabled = false; $("seSend").textContent = "올리기";
});
$("postView").addEventListener("close", () => {
  if (!document.querySelector('.tab[data-tab="home"]').hidden) renderPopular(true); else popAt = 0;
});

// ---------- 엄마 블로그 (내 블로그 탭 + 남의 블로그) ----------
let momNow = null, myBlog = null;
const momCache = new Map();
const blogThumb = (b, cls) => b.photos?.length ? `<img class="${cls}" data-tp="${esc(b.photos[0])}" alt="">` : b.topic?.title ? topicCover(b.topic, cls) : `<span class="${cls} tp-ph t-none">${ico("notebook")}</span>`;
function blogTopics(st) {
  const g = new Map();
  for (const p of st?.list || []) {
    if (!p.topic?.title) continue;
    for (const t of [p.topic, ...topicMore(p.topic).map((x) => ({ type: "book", ...x }))]) { // v333: 여러 권이면 책마다
      const key = `${tType(t)}|${t.title.trim().toLowerCase()}`;
      if (!g.has(key)) g.set(key, { key, topic: t, posts: [] });
      if (!g.get(key).posts.includes(p)) g.get(key).posts.push(p);
    }
  }
  return [...g.values()];
}
function blogTags(st) {
  const m = new Map();
  for (const p of st?.list || []) for (const t of p.tags || []) m.set(t, (m.get(t) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([t, n]) => ({ t, n }));
}
// 글 수: 나만 보기 글까지 센 숫자 + 공개 글 수 (남의 블로그는 전체 숫자만 서버에서 받아 옴)
// v467: 글 수는 카테고리 「전체」와 같게(바나나그램 따로)
// 볼 수 있는 사람: all 모두 · nb 서로 이웃만 · me 나만 (서버가 막고, 여기는 표시만)
const seeOf = (b) => (b?.is_public ? "all" : b?.nb ? "nb" : "me");
const seeCols = (v) => ({ is_public: v === "all", nb: v === "nb" });
const seeGet = (id) => $(id).querySelector('[aria-checked="true"]')?.dataset.v || "all";
const seeSet = (id, v) => { for (const b of $(id).children) b.setAttribute("aria-checked", String(b.dataset.v === v)); };
const seeTag = (b) => (b.is_public ? "" : b.nb ? `<i class="see-tag nb">${HEART_SVG}서로 이웃만</i>` : `<i class="see-tag">${ico("lock")}나만 보기</i>`);
const seeMeta = (b) => (b.is_public ? `조회 ${b.views || 0}` : `${seeTag(b)}${b.nb ? ` 조회 ${b.views || 0}` : ""}`);
const seeNote = (v) => {
  if (v === "me") return "나만 볼 수 있어요.";
  if (v !== "nb") return "";
  const n = [...follows.keys()].filter(isMutual).length, adm = " 운영자도 신고 확인을 위해 볼 수 있어요.";
  return (!(followsLoaded && followers.size) ? "서로 이웃으로 추가한 회원이 볼 수 있어요." : n ? `♥ 서로 이웃 ${n}명이 볼 수 있어요.` : "아직 서로 이웃이 없어요. 서로 이웃이 생기면 그때부터 볼 수 있어요.") + adm;
};
const seeLoad = (paint) => { paint(); if (followsLoaded && followers.size) return; Promise.all([followsLoaded ? null : sync.myFollows(), sync.myFollowers()]).then(([nb, fl]) => { if (nb) { follows = new Map(nb.map((m) => [m.user_id, m])); followsLoaded = true; } followers = new Set(fl); paint(); }).catch(() => {}); };
const blogCountText = (st) => { const sh = st.list.filter(isShort).length; return st.me ? `글 ${st.list.length - sh}${sh ? ` · 바나나그램 ${sh}` : ""} · 공개 ${st.list.filter((b) => b.is_public).length}` : `글 ${Math.max(st.total || 0, st.list.length)} · 공개 ${st.list.filter((b) => b.is_public).length}`; };
async function loadBlog(uid) {
  const me = uid === sync.myId(), known = momCache.get(uid);
  if (me) ensureJinCats().catch(() => {});
  const [prof, data, list, total] = await Promise.all([
    me ? { nick: sync.myNick(), face: sync.myFace(), blog_cats: jinCats() } : sync.profileOf(uid).catch(() => known?.nick ? known : null),
    me ? null : prefetchPeek(uid),
    sync.blogList(uid),
    me ? null : sync.blogCount(uid).catch(() => null),
  ]);
  return { uid, me, nick: prof?.nick || "(알 수 없음)", face: prof?.face || null, cats: Array.isArray(prof?.blog_cats) ? prof.blog_cats : [], data, list, total, view: "list", cat: "" };
}
// 블로그 카테고리: 글의 cat 이 목록에 없으면(지운 카테고리) 미분류
const NOCAT = "_none";
// 블로그 카테고리: 아이마다 "○○ 진행글"이 저절로 생김 (지우거나 이름을 바꿀 수 없고, 별명이 바뀌면 따라 바뀜). 새 블로그에는 "일상"도 기본으로
// 아이 진행글에는 kid(아이 id)가 붙어 있고, 글쓰기에서 이 카테고리를 고르면 옆에 그 아이 포트폴리오가 보임
const jinName = (k) => `${k.nick} 진행글`;
function jinCats() {
  // v562: 아이마다 「아이 이름」 칸(처음 한 번만 만들어 줌 · 그 뒤로는 자유롭게) 밑에 「○○ 진행글」(고정) · 엄마 별명 칸도 처음 한 번
  // 진행글에 sd:1 = 아이 이름 칸을 이미 만들어 줬음, ms:1 = 엄마 칸을 이미 만들어 줬음 (지우거나 바꿔도 다시 안 생겨요) · 하위(parent)는 그대로 지켜요
  const stored = sync.myBlogCats(), used = new Set(), out = [], firstBlog = !stored.length;
  const keep = (c) => ({ id: c.id, name: c.name, ...(c.kid ? { kid: c.kid } : {}), ...(c.parent ? { parent: c.parent } : {}), ...(c.sd ? { sd: 1 } : {}), ...(c.ms ? { ms: 1 } : {}) });
  const momDone = stored.some((c) => c.ms), mom = sync.myNick();
  const mine = kids.filter((k) => !k.adult).map((k) => { // v284: 엄마(어른)는 진행글 칸을 저절로 만들지 않아요
    const old = stored.find((c) => c.kid === k.id) || stored.find((c) => !c.kid && c.name === jinName(k)); // 전에 직접 만든 같은 이름이 있으면 그걸 씀
    if (old) used.add(old.id);
    const j = { id: old?.id || `jin-${k.id}`, name: jinName(k), kid: k.id, sd: 1, ...(old?.parent ? { parent: old.parent } : {}) };
    let top = null;
    if (!old?.sd) { // 처음: 같은 이름 칸이 있으면 그걸, 없으면 새로
      top = stored.find((c) => !c.kid && !used.has(c.id) && c.name.trim() === k.nick.trim()) || { id: `kn-${k.id}`, name: k.nick };
      used.add(top.id); j.parent = top.id;
    }
    return { j, top };
  });
  let momCat = null;
  if (!momDone && mom) { momCat = stored.find((c) => !c.kid && !used.has(c.id) && c.name.trim() === mom.trim()) || { id: "mom-cat", name: mom }; used.add(momCat.id); }
  const ms = momDone || !!momCat;
  // 이미 생긴 엄마 진행글처럼 지금 아이와 안 맞는 칸은 보통 카테고리로 남겨서(글이 있으면 그대로) 직접 지우거나 이름을 바꿀 수 있게
  // v291: 예전에 저절로 생긴 엄마(어른) 진행글 칸("jin-어른id")은 이제 지워요 (지금까지 그 칸에 쓴 글은 없었어요)
  const adultJin = new Set(kids.filter((k) => k.adult).flatMap((k) => [`jin-${k.id}`, jinName(k)]));
  const rest = stored.filter((c) => !used.has(c.id) && !(c.kid && mine.some((m) => m.j.kid === c.kid)) && !(String(c.id).startsWith("jin-") && (adultJin.has(c.id) || adultJin.has(c.name) || (c.kid && kids.some((k) => k.adult && k.id === c.kid))))).map(keep);
  const jins = mine.map((m) => (ms ? { ...m.j, ms: 1 } : m.j));
  if (mine.some((m) => m.top) || momCat) { // 처음 만들어 줄 때: 아이 이름 칸 → 그 밑 진행글 → 엄마 칸 → 나머지
    mine.forEach((m, i) => { if (m.top) out.push(keep(m.top)); out.push(jins[i]); });
    if (momCat) out.push({ ...keep(momCat), ms: 1 });
    return [...out, ...rest, ...(firstBlog ? [{ id: "daily", name: "일상" }] : [])];
  }
  // 이미 만들어 줬으면 저장된 순서 그대로 (진행글 이름·아이만 맞춰요)
  const byId = new Map(jins.map((x) => [x.id, x])), seen = new Set();
  for (const c of stored) { if (byId.has(c.id)) { out.push(byId.get(c.id)); seen.add(c.id); } else { const r = rest.find((x) => x.id === c.id); if (r) out.push(r); } }
  for (const x of jins) if (!seen.has(x.id)) out.unshift(x);
  return out.length ? out : [{ id: "daily", name: "일상" }];
}
// 바뀐 게 있으면 저장해 둠 (다른 회원도 카테고리 이름을 볼 수 있게)
async function ensureJinCats() {
  if (!AUTH.user || AUTH.offline || !sync.myNick()) return;
  const list = jinCats();
  if (JSON.stringify(list) !== JSON.stringify(sync.myBlogCats())) await sync.setBlogCats(list);
}
const catOf = (st, b) => (b.cat && st.cats.some((c) => c.id === b.cat) ? b.cat : NOCAT);
// v535: 하위 카테고리 — 카테고리에 parent(위 카테고리 id). 위 카테고리 다음에 하위가 오게 줄 세우기 (한 단계만)
const catTop = (cats, c) => !c.parent || !cats.some((t) => t.id === c.parent && !t.parent);
const catOrder = (cats) => cats.filter((c) => catTop(cats, c)).flatMap((t) => [t, ...cats.filter((c) => c.parent === t.id && !catTop(cats, c))]);
const catSubs = (st, id) => st.cats.filter((c) => c.parent === id && !catTop(st.cats, c)).map((c) => c.id);
const inCat = (st, b, id) => { const k = catOf(st, b); return k === id || (id !== NOCAT && id !== SCRAP && catSubs(st, id).includes(k)); };
function catCounts(st) {
  const cnt = new Map(), nw = new Map(), t3 = Date.now() - 3 * 864e5;
  for (const b of st.list) { const k = catOf(st, b); cnt.set(k, (cnt.get(k) || 0) + 1); if (Date.parse(b.created_at) > t3) nw.set(k, true); }
  for (const c of st.cats) for (const s of catSubs(st, c.id)) { cnt.set(c.id, (cnt.get(c.id) || 0) + (cnt.get(s) || 0)); if (nw.get(s)) nw.set(c.id, true); }
  return { cnt, nw };
}
const catShow = (st, cnt) => catOrder(st.cats).filter((c) => !isBgCat(c) && (st.me || !c.kid || cnt.get(c.id)));
function catChips(st) {
  const { cnt } = catCounts(st);
  const chip = (id, name, n, sub) => `<button type="button" data-act="cat" data-c="${esc(id)}" class="${st.cat === id ? "on" : ""}${sub ? " sub" : ""}">${sub ? `<span class="cs-nm"><i class="cs-sub" aria-hidden="true">ㄴ</i>${esc(name)}</span>` : esc(name)} <small>${n}</small></button>`;
  const rows = [chip("", "전체", st.list.filter((b) => !isShort(b)).length), ...catShow(st, cnt).map((c) => chip(c.id, c.name, cnt.get(c.id) || 0, !catTop(st.cats, c)))];
  if (cnt.get(NOCAT) && st.cats.length) rows.push(chip(NOCAT, "미분류", cnt.get(NOCAT)));
  if (st.me && scr.list?.length) rows.push(chip(SCRAP, "🔖 스크랩", scr.list.length)); // v310: 내 스크랩 (나만 보기)
  return rows.join("");
}
// v535: 휴대폰 — 카테고리는 한 줄 단추(지금 고른 카테고리) → 누르면 전체 화면 목록 (네이버 블로그처럼)
function catBarHtml(st) {
  const nm = !st.cat ? "전체글" : st.cat === NOCAT ? "미분류" : st.cat === SCRAP ? "🔖 스크랩" : st.cats.find((c) => c.id === st.cat)?.name || "전체글";
  const n = !st.cat ? st.list.filter((b) => !isShort(b)).length : st.cat === SCRAP ? (scr.list?.length || 0) : st.list.filter((b) => inCat(st, b, st.cat)).length;
  return `<button type="button" class="bl-catbar" data-act="catlist" aria-label="카테고리 고르기">${ico("list")}<b>${esc(nm)}</b><small>${n}</small><i aria-hidden="true">${ico("chevron-down")}</i></button>`; // v539: 글 목록 제목 자리 (휴대폰)
}
function openCatList(root, st) {
  let d = $("catListDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "catListDlg"; d.className = "page cl-dlg"; document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); }
  const { cnt, nw } = catCounts(st);
  const row = (id, name, n, sub, isNew) => `<li><button type="button" data-c="${esc(id)}" class="${st.cat === id ? "on" : ""}${sub ? " sub" : ""}"><span>${sub ? '<i aria-hidden="true">ㄴ</i>' : ""}${esc(name)}${isNew ? '<em class="cl-n">N</em>' : ""}</span><small>${n}</small></button></li>`;
  const rows = [row("", "전체글", st.list.filter((b) => !isShort(b)).length), ...catShow(st, cnt).map((c) => row(c.id, c.name, cnt.get(c.id) || 0, !catTop(st.cats, c), nw.get(c.id)))];
  if (cnt.get(NOCAT) && st.cats.length) rows.push(row(NOCAT, "미분류", cnt.get(NOCAT)));
  if (st.me && scr.list?.length) rows.push(row(SCRAP, "🔖 스크랩", scr.list.length));
  d.innerHTML = `<div class="page-in"><div class="cl-head"><b>카테고리</b>${st.me ? `<button type="button" class="ed-pill sm" data-ed>${ico("pencil")}편집</button>` : ""}<button type="button" class="dlg-x cl-x" data-x aria-label="닫기">✕</button></div><ul class="cl-list">${rows.join("")}</ul></div>`;
  d.onclick = (e) => {
    if (e.target === d || e.target.closest("[data-x]")) { d.close(); return; }
    if (e.target.closest("[data-ed]")) { d.close(); openBcEdit(); return; }
    const b = e.target.closest("[data-c]"); if (!b) return;
    st.cat = b.dataset.c; st.catOpen = false; d.close(); paintBlog(root, st);
    if (bgOn(st)) root.querySelector(".bg-gridv")?.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" });
    else root.querySelector(".bl-list, .tp-grid")?.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  d.showModal();
}
// 다른 집 블로그: 고른 아이의 책을 바로 보여 줌 (한글책·영어책 한 줄씩, 최근 읽은 순) → 「책장 전체 보기」는 구경 화면
const KID_ROW = 12;
function kidRecs(st, kl, kid) { return (st.data?.records || []).filter((r) => r.kid === kid || (!r.kid && kid === kl[0]?.id)); }
const KID_ROW_WIDE = 18; // 컴퓨터 넓은 칸: 두 줄쯤
function kidShelfHtml(st, kl, kid, n = KID_ROW) {
  if (!kid) return "";
  const recs = kidRecs(st, kl, kid);
  const row = (key) => {
    const all = recs.filter((r) => shelfOf(r) === key), items = sortByLastDay(all.filter((r) => !isImp(r))); // v289: 표지 줄에는 바코드로 찍은 책만
    return all.length ? `<p class="kb-lab">${SHELVES[key]} <small>${all.length.toLocaleString()}</small></p><div class="kb-row">${items.slice(0, n).map((r) =>
      `<button type="button" class="kb-tile" data-act="kbook" data-r="${esc(r.id)}" title="${esc(r.title)}">${imgOr(r.cover, r.title, "kb-cv", r.isbn, r.authors)}</button>`).join("")}</div>` : "";
  };
  const body = row("ko") + row("en");
  return (body || `<p class="muted bl-msg sm">아직 기록한 책이 없어요.</p>`) + `<button type="button" class="kb-all" data-act="kid" data-k="${esc(kid)}">${BK_B} 책장 전체 보기 <span aria-hidden="true">›</span></button>`;
}
// 책장 탭 아이콘 (v247): 책 세 권이 선반에 세워진 모양, 선 굵기·색은 다른 탭 아이콘과 같게
const BOOKS_IC = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="4" height="15" rx="1"/><rect x="8.5" y="3" width="4" height="17" rx="1"/><rect x="14.3" y="6.2" width="4" height="14" rx="1" transform="rotate(-14 16.3 20.2)"/><path d="M2.5 20.5h19"/></svg>`;
// v247: 남의 집 책장 칸 — 요즘 모습(부드러운 한 줄) · 요즘 읽은 책(한줄평은 접어서) · 한글책/영어책 책장
function nbShelfPane(st, kl, kid) {
  if (!kid) return "";
  const recs = sortByLastDay(kidRecs(st, kl, kid).filter((r) => r.sessions?.length));
  const jn = (st.data?.journal || []).filter((j) => (j.kid || kl[0]?.id) === kid && j.cat !== "secret");
  const since = localDay(new Date(Date.now() - 13 * 86400000)), days = new Set();
  for (const r of recs) for (const x of r.sessions) if (x.day >= since) days.add(x.day);
  for (const j of jn) if (j.day >= since) days.add(j.day);
  const mood = days.size >= 7 ? "요즘 꾸준히 읽는 중이에요 🌱" : days.size ? "요즘 천천히 읽는 중이에요 📖" : recs.length ? "잠시 쉬어 가는 중이에요 ☕" : "이제 막 책장을 채우기 시작했어요 🌱";
  const last = recs[0];
  const tile = (r) => `<button type="button" class="nb-bk" data-act="kview" data-k="${esc(kid)}" data-r="${esc(r.id)}" title="${esc(r.title)}"><span class="nb-cvw">${imgOr(r.cover, r.title, "nb-cv", r.isbn, r.authors)}${timesRead(r) ? `<i class="sib-n rd-n ${rdKind(r)}">${timesRead(r)}</i>` : ""}</span><b>${esc(r.title)}</b>${Number(r.score) > 0 ? `<span class="nb-st">${starsHtml(Number(r.score))}</span>` : ""}</button>`;
  const mode = "none"; // v247: 요즘 읽은 책 줄은 빼고 한줄평만 (2개 보이고 나머지는 접기)
  const recent = [];
  const notes = recs.filter((r) => String(r.note || "").trim()).slice(0, 8);
  const all = !!st.kall;
  // v289: 책이 수천 권인 집에서 「책장 전체 보기」를 누르면 표지를 한꺼번에 다 그려 멈췄어요
  // → 표지는 바코드로 찍은 책만 48권씩 「표지 더 보기」, 잠수네에서 옮긴 기록은 글자 목록으로 50줄부터 100줄씩 「더 보기」
  const lim = st.klim || (st.klim = {});
  const shelf = (key) => {
    const items = recs.filter((r) => (key === "fo" ? isFo(r) : !isFo(r) && shelfOf(r) === key));
    if (!items.length) return "";
    const cards = items.filter((r) => !isImp(r)), imp = items.filter(isImp);
    const cn = all ? lim["c" + key] || 48 : 8;
    // v290: 잠수네 목록은 「더 보기」로 늘리지 않고 쪽 번호로 (한 쪽 50줄)
    const pg = st.kpg || (st.kpg = {}), IP = 50, ipages = Math.max(1, Math.ceil(imp.length / IP)), ip = Math.min(Math.max(1, pg[key] || 1), ipages);
    const impRow = (r) => { const d = lastDay(r) || ""; return `<li><button type="button" data-act="kview" data-k="${esc(kid)}" data-r="${esc(r.id)}"><b>${esc(r.title)}</b><small>${d ? `${d.slice(0, 4)}.${Number(d.slice(5, 7))}` : ""}${timesRead(r) > 1 ? ` · ${timesRead(r)}번` : ""}</small></button></li>`; };
    return `<section class="nb-sec"><h4 class="shelf-title ${key}">${key === "ko" ? "한글책" : key === "en" ? "영어책" : "집중듣기"} <small>${items.length.toLocaleString()}</small></h4>`
      + (cards.length ? `<div class="nb-grid">${cards.slice(0, cn).map(tile).join("")}</div>` : "")
      + (all && cards.length > cn ? `<button type="button" class="link-btn nb-cmore" data-act="kmore" data-m="c${key}">표지 더 보기 (${(cards.length - cn).toLocaleString()}권) ›</button>` : "")
      + (all && imp.length ? `<div class="nb-imp"><p class="nb-imp-h">☰ 잠수네에서 옮긴 기록 <small>${imp.length.toLocaleString()}권</small></p><ol start="${(ip - 1) * IP + 1}">${imp.slice((ip - 1) * IP, ip * IP).map(impRow).join("")}</ol>${ipages > 1 ? `<nav class="sp-pg nb-ipg" data-act="kpg" data-key="${key}" aria-label="쪽 넘기기">${pagerHtml(ip, ipages)}</nav>` : ""}</div>` : "")
      + (!all && !cards.length && imp.length ? `<p class="muted nb-imp-n">잠수네에서 옮긴 기록 ${imp.length.toLocaleString()}권 · 아래 「책장 전체 보기」에서 목록으로 볼 수 있어요</p>` : "")
      + `</section>`;
  };
  // v255: 그 집 아이 스탬프 (한글책·영어책 지금 판 + 다 자란 과수원 친구 수)
  const stc = (sh) => {
    const n = kidRecs(st, kl, kid).filter((r) => !isFo(r) && shelfOf(r) === sh && !stampJam(r)).flatMap((r) => r.finishes || []).length; // v502: 잠수네 기록 빼고
    const F = fruitOf(n, stampPlanOf(kl.find((x) => x.id === kid), sh)), c = F.cur, g = F.grown.length;
    return `<button type="button" class="nb-stp" data-act="kidorch" data-k="${esc(kid)}" data-sh="${sh}" aria-label="${shWord(sh)} 과수원 보기">${fruitSvg(c.kind.k, c.stage, c.lap, "nb-fr")}<span><small>${shWord(sh)} 스탬프</small><b>${c.on}<i>/${c.per}</i></b>${g ? `<small>과수원 친구 ${g}명</small>` : ""}</span></button>`;
  };
  return `<div class="nb-mood"><b>${mood}</b>${last ? `<small>최근 · ${esc(last.title)}</small>` : ""}</div>`
    + `<div class="nb-stamps">${stc("ko")}${stc("en")}</div>`
    + (notes.length ? (() => { const li = (r) => `<li><button type="button" class="nb-nt" data-act="kview" data-k="${esc(kid)}" data-r="${esc(r.id)}"><b>${esc(r.title)}</b>${Number(r.score) > 0 ? `<span class="nb-st">${starsHtml(Number(r.score))}</span>` : ""}<span>“${esc(plainText(r.note))}”</span></button>${nhBtn({ uid: st.uid, rid: r.id })}</li>`;
        return `<section class="nb-sec nb-say"><h4 class="nb-h">💬 요즘 한줄평</h4><ul>${notes.slice(0, 2).map(li).join("")}</ul>${notes.length > 2 ? `<details class="nb-more"><summary>한줄평 더 보기 <small>${notes.length - 2}</small></summary><ul>${notes.slice(2).map(li).join("")}</ul></details>` : ""}</section>`; })() : "")
    + (recent.length ? `<section class="nb-sec"><h4 class="nb-h">요즘 읽은 책</h4><div class="nb-grid">${recent.map(tile).join("")}</div>`
      + (notes.length ? `<details class="nb-notes"><summary>한줄평 ${notes.length}개 보기</summary><ul>${notes.map((r) => `<li><b>${esc(r.title)}</b><span>“${esc(plainText(r.note))}”</span></li>`).join("")}</ul></details>` : "") + `</section>` : "")
    + shelf("ko") + shelf("en") + nbListen(jn, all) + (all ? shelf("fo") : "")
    + `<button type="button" class="kb-all" data-act="kid" data-k="${esc(kid)}">${all ? "접기 <span aria-hidden=\"true\">⌃</span>" : `${BK_B} 책장 전체 보기 <span aria-hidden="true">›</span>`}</button>`;
}
// v502: 남의 집 책장 — 그 집 아이 흘려듣기 (같은 영상은 한 칸, 최근 본 순서로 옆으로 넘기기 · 누르면 내 흘려듣기 기록 창)
// v503: 뺄 영상(서버 video_hide) — 폰에 기억해 두고, 홈 영상 줄을 그릴 때 새로 받아요
let vHide = (() => { try { return JSON.parse(localStorage.getItem("kbc-vhide") || "[]"); } catch { return []; } })();
const vHid = (k) => vHide.some((h) => h && k.includes(h));
function vHidePull() { sync.videoHide().then((l) => { vHide = l; try { localStorage.setItem("kbc-vhide", JSON.stringify(l)); } catch { /* 기억만 못 함 */ } }).catch(() => {}); }
function nbListen(jn, all) {
  const m = new Map();
  for (const j of jn) {
    if (j.cat !== "listen" || !String(j.what || "").trim()) continue;
    const k = String(j.what).toLowerCase().replace(/[^0-9a-z가-힣]/g, ""); if (k.length < 2 || vHid(k)) continue;
    const o = m.get(k) || { t: String(j.what).trim(), c: "", n: 0, d: "" };
    o.n++; if ((j.day || "") > o.d) { o.d = j.day || ""; o.t = String(j.what).trim(); } if (!o.c && j.cover) o.c = j.cover;
    m.set(k, o);
  }
  const list = [...m.values()].sort((x, y) => y.d.localeCompare(x.d)).slice(0, all ? 60 : 20);
  if (!list.length) return "";
  for (const v of list) if (!v.c) v.c = chCover(v.t);
  const md = (d) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");
  return `<section class="nb-sec nb-ls"><h4 class="shelf-title fo">흘려듣기 <small>${m.size.toLocaleString()}</small></h4><div class="sec-card h5-card"><ul class="h5-row vid-row">${list.map((v) => `<li><button type="button" data-act="nblisten" data-t="${esc(v.t)}" data-c="${esc(v.c || "")}" title="${esc(v.t)}"><span class="h5-cv">${v.c ? `<img src="${esc(v.c)}" alt="" loading="lazy">` : `<em>${esc(v.t)}</em>`}</span><b>${esc(v.t)}</b><small>${md(v.d)}${v.n > 1 ? ` · ${v.n}번` : ""}</small></button></li>`).join("")}</ul></div></section>`;
}
// v488: 블로그 새 글 알림 받기 (이웃 목록에 알림 켬 표시 · 켜면 이웃으로도 추가)
const subOn = (uid) => !!follows.get(uid)?.notify;
const subBtn = (uid, nick) => !uid || uid === sync.myId() ? "" : `<button type="button" class="sub-btn${subOn(uid) ? " on" : ""}" data-act="sub" data-u="${esc(uid)}" data-n="${esc(nick || "")}">${ico("bell")}${subOn(uid) ? "알림 받는 중" : "새 글 알림 받기"}</button>`;
async function toggleSub(uid, nick, face) {
  const on = !subOn(uid);
  await sync.setNotify(uid, on);
  const f = follows.get(uid);
  if (f) f.notify = on; else follows = new Map([[uid, { user_id: uid, nick, face: face || null, notify: on }], ...follows]);
  let first = false; try { first = on && localStorage.getItem("kbc-sub-hint") !== "1"; if (first) localStorage.setItem("kbc-sub-hint", "1"); } catch { /* 없음 */ }
  if (!first) toast(on ? `${nick}님 새 글 알림을 켰어요` : `${nick}님 새 글 알림을 껐어요`, 2500);
  browseLoaded = false;
  return first;
}
function paintBlog(root, st) {
  if (!st) { root.innerHTML = `<p class="muted bl-msg">불러오는 중…</p>`; return; }
  const tops = blogTops(st), tags = blogTags(st);
  const n = (t) => tops.filter((x) => tType(x.topic) === t).length;
  const pop = [...st.list].filter((b) => b.views > 0 && !isShort(b)).sort((a, b) => b.views - a.views).slice(0, 6);
  const kl = st.me ? [] : st.data?.kids || [];
  const kidSel = kl.some((k) => k.id === st.kid) ? st.kid : kl[0]?.id; // 먼저 보여 줄 아이 (이름을 누르면 바뀜)
  const nb = follows.has(st.uid);
  if (st.cat && st.cat !== NOCAT && st.cat !== SCRAP && !st.cats.some((c) => c.id === st.cat)) st.cat = "";
  if (st.cat === SCRAP && !st.me) st.cat = "";
  const shown = st.cat ? st.list.filter((b) => inCat(st, b, st.cat)) : st.list.filter((b) => !isShort(b)); // 전체글에서는 바나나그램을 빼고 (위 사진 줄에 따로)
  // 아이 책장: 휴대폰은 옆 칸(프로필 아래), 컴퓨터는 넓은 칸 맨 위에 크게
  const shelfSec = (cls, n) => (st.me || st.full ? "" : `<section class="${cls}"><h3 class="sec-title">아이 책장</h3><div class="browse">${kl.length
      ? kl.map((k) => `<button type="button" class="kid${kidSx(k)}${k.id === kidSel ? " on" : ""}" data-act="kidpick" data-k="${esc(k.id)}">${esc(k.nick)}${gradeOf(k) ? ` <small class="grade">${gradeOf(k)}</small>` : ""}</button>`).join("")
      : `<small class="muted">${st.data ? "아직 등록한 아이가 없어요." : "책장을 나만 보기로 해 둔 집이에요."}</small>`}</div>${kidShelfHtml(st, kl, kidSel, n)}</section>`);
  if (!st.me && !st.full) { paintBlogTabs(root, st, kl, kidSel, nb, shown, pop, tops, tags, n); return; } // v547: 남의 집 블로그 탭은 짧게, 「자세히 보기」면 아래 우리 블로그와 같은 화면
  root.innerHTML = `${st.full && !st.me ? `<button type="button" class="link-btn bl-back" data-act="unfull">‹ ${esc(st.nick)}님의 집으로</button>` : ""}<div class="bl-wrap"><aside class="bl-side">
    <div class="bl-head">${avatar(st.nick, st.face, "av big")}<div class="grow"><h2>${esc(st.nick)}님의 블로그</h2><p>${blogCountText(st)}</p></div>
      ${st.me ? "" : `<button type="button" class="follow-btn${nb ? " on" : ""}" data-act="follow">${nb ? (followers.has(st.uid) ? "♥ 서로 이웃" : "이웃 ✓") : followers.has(st.uid) ? "＋ 서로 이웃 추가" : "＋ 이웃 추가"}</button>`}</div>
    ${st.me ? `<div class="bl-pills"><button type="button" class="bl-pill w" data-act="write">${ico("pencil")}글쓰기</button><button type="button" class="bl-pill g" data-act="short">${ico("camera")}바나나그램</button></div>` : ""}
    <section class="gb-sec gb-m">${gbPreview(st)}</section>
    <div class="bg-m">${bgSecHtml(st)}</div>
    ${shelfSec("ks-side", KID_ROW)}
    ${st.me || st.cats.some((c) => !c.kid) || st.list.some((b) => catOf(st, b) !== NOCAT) ? `<section class="bl-catsec"><div class="pop-head"><h3 class="sec-title"><span class="cs-pc">카테고리</span><span class="cs-m">블로그 <small class="muted">${st.list.filter((b) => !isShort(b)).length}</small></span></h3>${st.me ? `<button type="button" class="ed-pill sm" data-act="cats">${ico("pencil")}편집</button>` : ""}</div>
      ${st.cats.length || (st.me && scr.list?.length) ? `<div class="bl-cats-w${st.catOpen ? " open" : ""}" data-n="${(catChips(st).match(/data-act="cat"/g) || []).length}"><div class="bl-cats">${catChips(st)}</div><button type="button" class="cat-more" data-act="catmore" aria-label="${st.catOpen ? "카테고리 접기" : "카테고리 모두 보기"}">${ico("chevron-down")}<span class="cm-pc">${st.catOpen ? "접기" : `더 보기 +${Math.max(0, (catChips(st).match(/data-act="cat"/g) || []).length - 6)}`}</span></button></div>` : `<p class="muted bl-msg sm">카테고리를 만들어 글을 나눠 보세요. 예: 그림책 · 영어 원서 · 도서관 나들이</p>`}</section>` : ""}
    ${tops.length && !st.cat ? `<section><div class="pop-head"><h3 class="sec-title">글감</h3><button type="button" class="link-btn" data-act="topics" data-t="all">전체보기 ›</button></div>
      <div class="tchips">${Object.keys(TOPIC).filter(n).map((t) => `<button type="button" class="tchip" data-act="topics" data-t="${t}">${ico(TOPIC[t][1])}${TOPIC[t][0]} <span>${n(t)}</span></button>`).join("")}</div></section>` : ""}
    ${tags.length && !st.cat ? `<section><h3 class="sec-title">태그</h3><div class="bl-tags sm">${tags.slice(0, st.tagAll ? 40 : 12).map((x) => `<button type="button" data-act="tag" data-tag="${esc(x.t)}">#${esc(x.t)}${x.n > 1 ? ` <small>${x.n}</small>` : ""}</button>`).join("")}${!st.tagAll && tags.length > 12 ? `<button type="button" class="tag-more" data-act="tagall">＋${Math.min(tags.length, 40) - 12}</button>` : ""}</div></section>` : ""}
    </aside><div class="bl-main">
    ${shelfSec("ks-main", KID_ROW_WIDE)}
    ${st.cat ? "" : `<section class="gb-sec gb-pc">${gbPreview(st, 3)}</section>`}
    <div class="bg-pc">${st.cat ? "" : bgSecHtml(st)}</div>
    ${pop.length && !st.cat ? `<section><h3 class="sec-title">인기글</h3><div class="pop-row">${pop.map((b) => `<button type="button" class="pop-card" data-act="post" data-id="${b.id}">
        <span class="pop-im">${blogThumb(b, "pop-img")}</span><b>${esc(b.title)}</b><small>조회 ${b.views}</small></button>`).join("")}</div></section>` : ""}
    <section><div class="pop-head"><h3 class="sec-title${st.cats.length || (st.me && scr.list?.length) ? " has-cb" : ""}"><span class="cs-pc">${st.cat ? esc(st.cat === NOCAT ? "미분류" : st.cats.find((c) => c.id === st.cat)?.name || "전체글") : "전체글"}${st.cat ? ` <small class="muted">${shown.length}</small>` : ""}</span>${st.cats.length || (st.me && scr.list?.length) ? catBarHtml(st) : ""}</h3>${bgOn(st) ? `<button type="button" class="link-btn bg-back" data-act="cat" data-c="${esc(st.cat)}">‹ 블로그 전체글로</button>` : st.list.length ? `<span class="bl-view"><button type="button" data-act="view" data-v="list" class="${st.view === "list" ? "on" : ""}">목록</button><button type="button" data-act="view" data-v="grid" class="${st.view === "grid" ? "on" : ""}">사진</button></span>` : ""}</div>
      ${!shown.length ? `<p class="muted bl-msg">${st.me ? (st.cat ? "이 카테고리에는 아직 글이 없어요." : "아직 쓴 글이 없어요. 위의 글쓰기를 눌러 첫 글을 남겨 보세요!") : "아직 공개한 글이 없어요."}</p>`
      : bgOn(st) ? `<div class="bg-gridv">${shown.map(bgSqH).join("")}</div>`
      : st.view === "grid" ? `<div class="tp-grid">${shown.map((b) => `<button type="button" class="tp-item" data-act="post" data-id="${b.id}">${blogThumb(b, "tp-cover")}<span>${b.is_public ? "" : `<i class="lk${b.nb ? " nb" : ""}">${b.nb ? HEART_SVG : ico("lock")}</i>`}${esc(b.title)}</span></button>`).join("")}</div>`
      : `<ul class="bl-list">${shown.map((b) => `<li><button type="button" class="bl-row" data-act="post" data-id="${b.id}">${blogThumb(b, "bl-th")}<span class="grow"><b>${esc(b.title)}</b><em class="bl-pv">${esc(plainText(b.body || "").replace(/\s+/g, " ").slice(0, 140))}</em>
          <small>${!st.cat && catOf(st, b) !== NOCAT ? `${esc(st.cats.find((c) => c.id === b.cat).name)} · ` : ""}${ago(b.created_at)}${b.tags?.length ? ` · #${esc(b.tags[0])}` : ""} · ${seeMeta(b)}${blCnt(b)}</small></span></button></li>`).join("")}</ul>`}
    </section></div></div>`;
  if (st.me && st.cat === SCRAP) { const secs = root.querySelectorAll(".bl-main > section"); if (secs.length) secs[secs.length - 1].outerHTML = scrapPaneHtml(); }
  fillTopicImgs(root); fillSnImgs(root);
  if (!st.gb) loadGuest(st).then(() => { for (const s of root.querySelectorAll(".gb-sec")) s.innerHTML = gbPreview(st, s.classList.contains("gb-pc") ? 3 : undefined); });
}
const blogTops = blogTopics;
// 블로그 바나나그램: 인기글처럼 사진만 한 줄 (전체글에서는 빠짐)
const isShort = (b) => !!b?.topic?.short;
const isBgCat = (c) => !c.kid && c.name === "바나나그램"; // 바나나그램은 블로그 카테고리 목록에서 빼고 따로
const bgSqH = (b) => `<button type="button" class="bg-sq" data-act="post" data-id="${b.id}" aria-label="${esc(b.title)}">${b.photos?.length ? `<img data-sp="${esc(b.photos[0])}" alt="">${b.photos.length > 1 ? MULTI_SVG : ""}` : `<span class="bg-tx">${esc(plainText(b.body).slice(0, 40))}</span>`}</button>`;
const bgOn = (st) => !!st?.cat && isBgCat(st.cats.find((c) => c.id === st.cat) || {}); // v467: 바나나그램 더 보기 화면 — 늘 사진(바둑판) · 돌아가기 단추
const MULTI_SVG = `<svg class="bg-multi" viewBox="0 0 16 16" aria-hidden="true"><rect x="4.5" y="1.5" width="10" height="10" rx="2" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="1.5" y="4.5" width="10" height="10" rx="2" fill="#fff" fill-opacity=".9"/></svg>`;
function bgSecHtml(st) {
  const list = st.list.filter(isShort);
  if (!list.length && !st.me) return "";
  const cat = st.cats.find((c) => !c.kid && c.name === "바나나그램");
  return `<section class="bg-box bg-blog"><div class="pop-head sn-head"><h3 class="sec-title">바나나그램</h3>${st.me ? `<button type="button" class="sn-plus" data-act="short" aria-label="바나나그램 쓰기" title="바나나그램 쓰기">${ico("camera")}</button>` : ""}<span class="grow"></span>${cat && list.length ? `<button type="button" class="link-btn hn-more" data-act="cat" data-c="${esc(cat.id)}">더 보기 ›</button>` : ""}</div>
    ${list.length ? `<div class="bg-row">${list.slice(0, 15).map(bgSqH).join("")}</div>`
      : `<p class="muted sn-empty">사진 한 장과 짧은 글로 첫 바나나그램을 남겨 보세요</p>`}</section>`;
}

// ---------- 다른 집 블로그: 방명록 · 포트폴리오 · 책장 · 블로그 네 칸 ----------
// 처음엔 포트폴리오. 포트폴리오에 기록이 없거나 나만 보기면 책장(→ 블로그) 순서로
function blTabDefault(st, kl) { return st.data && kl.length ? "sh" : "bl"; } // v247: 남의 집은 책장부터
const ymOf = (d) => d.slice(0, 7);
// 이웃 블로그 포트폴리오: 내 포트폴리오 화면과 같은 모양 (보기만)
function pfCats(st, kid) {
  const list = Array.isArray(st.data?.cats) && st.data.cats.length ? st.data.cats : [...DEFAULT_CATS, ...LEGACY_CATS];
  return catsFor(kid, list).filter((c) => !c.hidden && c.key !== "secret").map(decorate);
}
function pfDayData(st, kl, kid, cats) {
  const recs = kidRecs(st, kl, kid);
  const jr = (st.data?.journal || []).filter((j) => j.cat !== "secret" && (j.kid === kid || (!j.kid && kid === kl[0]?.id)));
  const byDay = new Map(), at = (d) => { if (!byDay.has(d)) byDay.set(d, { books: [], js: [] }); return byDay.get(d); };
  for (const r of recs) for (const s of r.sessions || []) if (s.day) at(s.day).books.push({ r, s });
  for (const j of jr) if (j.day) at(j.day).js.push(j);
  const groups = (day) => {
    const x = byDay.get(day); if (!x) return [];
    const out = [];
    for (const c of cats) {
      const rows = [], byBook = new Map();
      if (c.book || c.hybrid) for (const { r, s } of x.books) { if (shelfOf(r) !== c.key) continue; const g = byBook.get(r.id); if (g) g.ss.push(s); else byBook.set(r.id, { r, ss: [s] }); }
      for (const { r, ss } of byBook.values()) rows.push({ r, ss });
      let tot = 0;
      for (const j of x.js) {
        if (j.cat !== c.key) continue;
        if (j.total) { tot = j.minutes || 0; continue; }
        if (c.book && j.book && j.minutes && byBook.has(j.book)) { byBook.get(j.book).mins = (byBook.get(j.book).mins || 0) + j.minutes; continue; }
        rows.push({ j });
      }
      if (rows.length || tot) out.push({ c, rows, tot });
    }
    return out;
  };
  return { byDay, groups };
}
function pfPane(st, kl, kid) {
  const cats = pfCats(st, kid), { byDay, groups } = pfDayData(st, kl, kid, cats);
  const has = [...byDay.keys()].filter((d) => groups(d).length).sort();
  if (!has.length) return `<p class="muted bl-msg sm">아직 포트폴리오 기록이 없어요.</p>`;
  const now = localDay(), firstM = ymOf(has[0]);
  if (!st.pm) st.pm = has.some((d) => ymOf(d) === now.slice(0, 7)) ? now.slice(0, 7) : ymOf(has[has.length - 1]);
  const inM = has.filter((d) => ymOf(d) === st.pm);
  if (!st.pday || ymOf(st.pday) !== st.pm) st.pday = inM[inM.length - 1] || null;
  const [y, m] = st.pm.split("-").map(Number);
  const prevM = localDay(new Date(y, m - 2, 1)).slice(0, 7), nextM = localDay(new Date(y, m, 1)).slice(0, 7);
  const start = new Date(y, m - 1, 1 - new Date(y, m - 1, 1).getDay());
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== m - 1) break;
    const day = localDay(d), out = d.getMonth() !== m - 1;
    const cs = out ? [] : groups(day).map((g) => g.c);
    const shown = cs.length > 6 ? cs.slice(0, 5) : cs;
    const icons = shown.map((c) => c.svg).join("") + (cs.length > 6 ? `<span class="more">+${cs.length - 5}</span>` : "");
    const cls = [out && "out", day === st.pday && "sel", cs.length && "has"].filter(Boolean).join(" ");
    cells += `<button type="button" class="${cls}" ${cs.length && !out ? `data-act="pday" data-d="${day}"` : "disabled"} aria-label="${prettyDay(day)}${cs.length ? ` · ${cs.map((c) => c.name).join(", ")}` : ""}"><span class="dn">${d.getDate()}</span>${cs.length ? `<span class="ig">${icons}</span>` : ""}${cs.length && st.cheer?.get(`${kid}|${st.pm}`)?.has(day) ? CHEER_SVG : ""}</button>`;
  }
  const pdm = st.pday ? pfDayMins(groups(st.pday)) : { all: 0, by: [] };
  const dayHtml = st.pday ? groups(st.pday).map(({ c, rows, tot }) => `<section class="day-group"><h4 class="dg-head" style="color:${c.color}">${c.svg}<b>${esc(c.name)}</b>${tot ? `<span class="dg-tot ro">${ico("clock")} ${fmtMin(tot)}</span>` : ""}${rows.length ? `<small>${rows.length}</small>` : ""}</h4>${rows.map((x) => {
      if (x.r) return `<div class="day-item link" data-act="kbook" data-r="${esc(x.r.id)}">${x.r.cover ? `<img ${cvAttr(x.r.cover, x.r.isbn)} alt="">` : isImp(x.r) ? "" : `<span class="noc"></span>`}<div class="grow"><b>${dayLv(x.r)}${esc(x.r.title)}</b><small>${sessionsText(x.ss)}${byBookMins(x)}</small></div></div>`;
      const j = x.j, mins = j.minutes ? fmtMin(j.minutes) : "", note = c.kind === "note" && !j.what;
      const main = j.what || mins || c.name, sub = j.what ? [mins, j.text || ""].filter(Boolean).join(" · ") : mins ? j.text || "" : "";
      return `<div class="day-item">${j.cover ? `<img src="${esc(j.cover)}" alt="">` : ""}<div class="grow">${note ? `<small class="pf-note">${esc(j.text || "")}</small>` : `<b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}`}${j.photos?.length ? `<div class="ph-row" data-paths="${esc(j.photos.join("|"))}"></div>` : ""}${docsHtml(j.files)}</div></div>`;
    }).join("")}</section>`).join("") : "";
  const attHtml = attOtherHas(st.uid, `${kid}|${st.pm}|month`) ? `<div class="att-stamp"><span>${m}월</span><b>개근</b><small>${new Date(y, m, 0).getDate()}일 모두 기록</small></div>` : ""; // v570: 다른 집 달력에도 개근 도장
  const momCal = !!kl.find((k) => k.id === kid)?.adult; // v577: 다른 집도 엄마(어른) 달력은 분홍 (내 포트폴리오와 같게)
  return `<div class="port-wrap pf-nb"><div class="port-cal${momCal ? " cal-mom" : ""}" style="position:relative">${attHtml}
    <div class="cal-head"><button type="button" class="cal-nav" data-act="pmon" data-m="${prevM}" ${prevM < firstM ? "disabled" : ""} aria-label="이전 달">‹</button><b>${y}년 ${m}월</b><button type="button" class="cal-nav" data-act="pmon" data-m="${nextM}" ${nextM > now.slice(0, 7) ? "disabled" : ""} aria-label="다음 달">›</button></div>
    <div class="cal-week"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div>
    <div class="cal-grid">${cells}</div>
    <p class="cal-legend">${inM.length ? `이번 달 <b>${inM.length}</b>일 기록했어요` : "이 달에는 기록이 없어요"}</p></div>
    <section class="day-inline">${st.pday ? `<div class="di-head"><h3 class="di-title">${prettyDay(st.pday)}${pdm.all ? ` <span class="act-tot">${ico("clock")} 총 ${fmtMin(pdm.all)}</span>` : ""}</h3>${st.me ? "" : rxSlot(`day:${kid || "-"}:${st.pday}`, `${kl.find((k) => k.id === kid)?.nick || ""} ${prettyDay(st.pday).replace(/ \(.*\)$/, "")} 기록`.trim(), "rx-day rx-top", st.uid)}</div>${pdm.by.length > 1 ? `<p class="act-by">${pdm.by.map(({ c, m }) => `<span><i style="background:${c.color}"></i>${esc(c.name)} ${fmtMin(m)}</span>`).join("")}</p>` : ""}<div class="day-list">${dayHtml}</div>` : `<p class="di-empty">날짜를 눌러 그날 기록을 봐요</p>`}</section></div>`;
}
// v334: 친구네 포트폴리오에서도 그날 총 시간 + 분야별 시간 (내 포트폴리오 actMins 와 같은 셈)
function pfDayMins(gs) {
  const by = [];
  for (const { c, rows, tot } of gs) {
    if (c.kind === "note" || c.key === "secret") continue;
    let etc = 0;
    for (const x of rows) etc += x.r ? (c.book || c.hybrid ? x.ss.reduce((a, s) => a + (s.minutes || 0), 0) : 0) + (x.mins || 0) : x.j.minutes || 0;
    const m = c.tot && tot ? tot : etc + (tot || 0);
    if (m) by.push({ c, m });
  }
  return { all: by.reduce((a, x) => a + x.m, 0), by };
}
// 친구네 포트폴리오 달력: 하트·댓글 받은 날에 작은 하트 (달마다 한 번 불러옴)
async function pfCheer(root, st, kid) {
  if (st.me || !st.pm || !sync.myId() || AUTH.offline) return;
  st.cheer = st.cheer || new Map();
  const key = `${kid}|${st.pm}`; if (st.cheer.has(key)) return;
  st.cheer.set(key, new Set());
  const days = [...root.querySelectorAll('.cal-grid [data-act="pday"]')].map((b) => b.dataset.d);
  if (!days.length) return;
  try {
    const res = await sync.recReacts(st.uid, days.map((d) => `day:${kid || "-"}:${d}`));
    const set = st.cheer.get(key);
    for (const d of days) { const v = res.get(`day:${kid || "-"}:${d}`); if (v && (v.n > 0 || v.c > 0)) set.add(d); }
    if (set.size && momNow === st && st.tab === "pf" && root.isConnected) paintBlog(root, st);
  } catch { st.cheer.delete(key); }
}
const byBookMins = (x) => (x.mins ? ` · ${fmtMin(x.mins)}` : "");
function paintBlogTabs(root, st, kl, kidSel, nb, shown, pop, tops, tags, n) {
  if (!st.tab) st.tab = blTabDefault(st, kl);
  const t = st.tab, gbN = st.gb ? st.gb.filter((g) => !g.parent_id).length : "";
  const tab = (k, icon, label, c = "") => `<button type="button" role="tab" data-act="btab" data-t="${k}" aria-selected="${t === k}" class="${t === k ? "on" : ""}">${k === "sh" ? BOOKS_IC : ico(icon)}<span>${label}${c !== "" ? ` <small>${c}</small>` : ""}</span></button>`;
  const kids = kl.length ? `<div class="browse">${kl.map((k) => `<button type="button" class="kid${kidSx(k)}${k.id === kidSel ? " on" : ""}" data-act="kidpick" data-k="${esc(k.id)}">${esc(k.nick)}${gradeOf(k) ? ` <small class="grade">${gradeOf(k)}</small>` : ""}${attSub(attOtherSet(st.uid), k.id)}</button>`).join("")}</div>` : "";
  const locked = `<p class="muted bl-msg">${st.data ? "아직 등록한 아이가 없어요." : "책장을 나만 보기로 해 둔 집이에요."}</p>`;
  let pane = "";
  if (t === "gb") pane = `<section class="gb-sec">${gbPreview(st)}</section>${st.gb && st.gb.filter((g) => !g.parent_id).length > 10 ? `<button type="button" class="link-btn kb-all" data-act="guest">방명록 전체 보기 ›</button>` : ""}`;
  else if (t === "pf") pane = kl.length ? kids + pfPane(st, kl, kidSel) + `<button type="button" class="yt-fold" data-act="kidyt" data-k="${esc(kidSel)}"><span>📊 1년 기록표</span><i aria-hidden="true">›</i></button>` : locked;
  else if (t === "sh") { pane = kl.length ? kids + nbShelfPane(st, kl, kidSel) : locked; setTimeout(() => fillNh(root, st.uid), 0); }
  else { // v547: 블로그 탭은 짧게 — 인기글 한 줄 + 최근 글 5개 + 「자세히 보기」 (누르면 우리 블로그와 같은 화면)
    const all = st.list.filter((b) => !isShort(b)), rec = all.slice(0, 5);
    pane = `<div class="pop-head bl-sum-h"><h3 class="sec-title">블로그 <small class="muted">${all.length}</small></h3>${st.list.length ? `<button type="button" class="bl-full-pill" data-act="full">${ico("notebook")}블로그 자세히 보기 ›</button>` : ""}</div>
    ${pop.length ? `<section><h3 class="sec-title">인기글</h3><div class="pop-row">${pop.map((b) => `<button type="button" class="pop-card" data-act="post" data-id="${b.id}">
        <span class="pop-im">${blogThumb(b, "pop-img")}</span><b>${esc(b.title)}</b><small>조회 ${b.views}</small></button>`).join("")}</div></section>` : ""}
    <section><h3 class="sec-title">최근 글</h3>
      ${!rec.length ? `<p class="muted bl-msg">아직 공개한 글이 없어요.</p>`
      : `<ul class="bl-list">${rec.map((b) => `<li><button type="button" class="bl-row" data-act="post" data-id="${b.id}">${blogThumb(b, "bl-th")}<span class="grow"><b>${esc(b.title)}</b><em class="bl-pv">${esc(plainText(b.body || "").replace(/\s+/g, " ").slice(0, 140))}</em>
          <small>${catOf(st, b) !== NOCAT ? `${esc(st.cats.find((c) => c.id === b.cat)?.name || "")} · ` : ""}${ago(b.created_at)} · 조회 ${b.views || 0}${blCnt(b)}</small></span></button></li>`).join("")}</ul>`}
      ${st.list.length ? `<button type="button" class="bl-full-btn" data-act="full">📖 ${esc(st.nick)}님 블로그 자세히 보기 <small>글 ${all.length}개${st.list.some(isShort) ? " · 바나나그램" : ""}</small> ›</button>` : ""}
    </section>`;
  }
  root.innerHTML = `<div class="bl-one">
    <div class="bl-head">${avatar(st.nick, st.face, "av big")}<div class="grow"><h2>${esc(st.nick)}님의 집</h2><p>${blogCountText(st)}</p></div>
      <span class="bl-acts"><button type="button" class="follow-btn${nb ? " on" : ""}" data-act="follow">${nb ? (followers.has(st.uid) ? "♥ 서로 이웃" : "이웃 ✓") : followers.has(st.uid) ? "＋ 서로 이웃 추가" : "＋ 이웃 추가"}</button>${subBtn(st.uid, st.nick)}</span></div>
    ${st.subHint ? `<p class="sub-hint">${esc(st.nick)}님이 블로그에 새 글을 올리면 알림으로 알려 드려요. 다시 누르면 꺼져요.</p>` : ""}
    <div class="bl-tabs" role="tablist">${tab("sh", "bookshelf", "책장")}${tab("pf", "calendar", "포트폴리오")}${tab("bl", "notebook", "블로그", st.list.length)}${tab("gb", "message-circle", "방명록", gbN)}</div>
    <div class="bl-pane">${pane}</div></div>`;
  fillTopicImgs(root); fillPhotoRows(root).catch(() => {}); fillSnImgs(root);
  if (t === "pf") { const rx = root.querySelector(".day-inline [data-rx]"); if (rx) fillReacts(rx.parentElement); pfCheer(root, st, kidSel); }
  if (!st.gb) loadGuest(st).then(() => { const s = root.querySelector(".gb-sec"); if (s) s.innerHTML = gbPreview(st); const c = root.querySelector('.bl-tabs [data-t="gb"] span'); if (c) c.innerHTML = `방명록 <small>${st.gb ? st.gb.filter((g) => !g.parent_id).length : ""}</small>`; });
}

// ---------- 방명록: 블로그 옆에 최근 글 2개 + 전체보기 ----------
async function loadGuest(st) {
  try { st.gb = await sync.guestbook(st.uid); } catch { st.gb = st.gb || null; }
  try { st.gbLikes = await sync.guestLikes(st.uid); } catch { st.gbLikes = st.gbLikes || {}; } // v296: 방명록 하트
  return st.gb;
}
function gbPreview(st, n = st.me || st.full ? 2 : 10) { // v556: 남의 집 「블로그 자세히 보기」도 우리 블로그처럼 2개 + 전체보기
  const top = (st.gb || []).filter((g) => !g.parent_id), mine = st.me || st.full;
  const head = `<div class="pop-head"><h3 class="sec-title">방명록 ${st.gb ? `<small class="muted">${top.length}</small>` : ""}</h3><button type="button" class="link-btn" data-act="guest">${mine ? (st.me || top.length ? "전체보기 ›" : `${ico("pencil")} 남기기`) : `${ico("pencil")} 남기기`}</button></div>`;
  if (!st.gb) return head + `<p class="muted bl-msg sm">불러오는 중…</p>`;
  if (!top.length) return head + (st.me ? `<p class="muted bl-msg sm">아직 방명록이 없어요. 이웃이 인사를 남기면 여기에 보여요.</p>` : `<button type="button" class="gb-first" data-act="guest">${ico("pencil")} 첫 인사를 남겨 보세요 😊</button>`); // v557: 빈 방명록은 큰 단추로 (작은 「남기기」가 잘 안 눌려서)
  return head + `<ul class="gb-mini">${top.slice(0, n).map((g) => `<li><button type="button" data-act="guest">${avatar(g.nick, g.face, "av sm")}<span><b>${esc(g.nick)}</b>${g.secret ? `<i class="lk">${ico("lock")}</i>` : ""}<em>${g.photo ? "📷 " : ""}${esc(g.body.length > 50 ? g.body.slice(0, 50) + "…" : g.body)}</em></span></button></li>`).join("")}</ul>`;
}
let gbNow = null, gbReply = null;
async function openGuest(st) {
  gbNow = st; gbReply = null;
  $("gbHead").textContent = st.me ? "내 방명록" : `${st.nick}님의 방명록`;
  $("gbForm").hidden = !!st.me; $("gbIn").value = ""; $("gbSecret").checked = false; gbPicSet(null);
  paintGuest(); if ($("gbPage").open) $("gbPage").close(); $("gbPage").showModal(); /* v557: 뒤에 열려 있던 방명록 창이면 닫고 다시 열어 맨 위로 (남기기를 눌러도 안 보이던 것) */
  await loadGuest(st); if (gbNow === st) paintGuest();
}
function paintGuest() {
  const st = gbNow; if (!st) return;
  if (!st.gb) { $("gbList").innerHTML = `<li class="muted">불러오는 중…</li>`; return; }
  const me = sync.myId(), all = st.gb, top = all.filter((g) => !g.parent_id), lk = st.gbLikes || {};
  // v296: 답글에도 답글 (주인과 첫 글 쓴 사람이 이어서 이야기) · 답글은 엔터로 줄 바꿈 · 글마다 하트
  const topOf = (g) => (g.parent_id ? all.find((x) => x.id === g.parent_id) : g);
  const canReply = (g) => { const t = topOf(g); return !!me && !!t && (st.me || t.user_id === me); };
  const heart = (g) => { const h = lk[g.id] || {}; return `<button type="button" class="gb-heart${h.mine ? " on" : ""}" data-g="like" data-id="${g.id}" aria-label="하트" aria-pressed="${h.mine ? "true" : "false"}">${h.mine ? "♥" : "♡"}${h.n ? `<span>${h.n}</span>${g.user_id === me ? `<i class="rx-chev" data-g="who" data-id="${g.id}">▾</i>` : ""}` : ""}</button>`; };
  const row = (g, sub) => `<li class="gb-item${sub ? " sub" : ""}">
      <div class="gb-top"><button type="button" class="who" data-u="${esc(g.user_id)}">${avatar(g.nick, g.face, "av sm")}<b>${esc(g.nick)}</b></button>${g.secret ? `<span class="gb-lock" title="비밀글" aria-label="비밀글">${ico("lock")}</span>` : ""}<small>${ago(g.created_at)}</small>${edMark(g)}
        <span class="gb-acts">${me ? heart(g) : ""}${edBtn(g, "guestbook", 300)}${canReply(g) ? `<button type="button" class="link-btn" data-g="reply" data-id="${g.id}">답글</button>` : ""}${g.user_id === me || st.me ? `<button type="button" class="icon-btn" data-g="del" data-id="${g.id}" aria-label="지우기" title="지우기">${ico("trash")}</button>` : `<button type="button" class="icon-btn" data-g="flag" data-id="${g.id}" aria-label="신고" title="신고">${ico("flag")}</button>`}</span></div>
      <p data-bd="${esc(g.id)}">${linkHtml(esc(g.body))}</p>${g.photo ? `<button type="button" class="gb-ph" data-g="ph" data-p="${esc(g.photo)}" aria-label="사진 크게 보기"><img data-gph="${esc(g.photo)}" alt=""></button>` : ""}
      ${gbReply === g.id ? `<div class="gb-rbox"><textarea id="gbRIn" maxlength="300" rows="2" placeholder="답글을 남겨요 (엔터는 줄 바꿈)"></textarea><button type="button" class="pill-btn" data-g="send" data-id="${g.id}">남기기</button></div>` : ""}</li>`;
  $("gbList").innerHTML = top.length ? top.map((g) => row(g) + [...all].filter((x) => x.parent_id === g.id).reverse().map((x) => row(x, true)).join("")).join("")
    : `<li class="muted">${st.me ? "아직 방명록이 없어요" : "첫 인사를 남겨 보세요 😊"}</li>`;
  if (gbReply) setTimeout(() => $("gbRIn")?.focus(), 30);
  { const ims = [...$("gbList").querySelectorAll("img[data-gph]")]; if (ims.length) sync.thumbUrls(ims.map((x) => x.dataset.gph)).then((u) => ims.forEach((x, i) => { if (u[i]) x.src = u[i]; })).catch(() => {}); } // v566
}
// v566: 방명록 사진 한 장 (작게) — 고른 사진은 🎨로 꾸밀 수도 있어요
let gbPic = null;
function gbPicSet(p) { if (gbPic?.url) URL.revokeObjectURL(gbPic.url); gbPic = p; const v = $("gbPv"); v.hidden = !p; v.innerHTML = p ? `<img src="${p.url}" alt=""><button type="button" data-pv="ed" aria-label="사진 꾸미기">🎨</button><button type="button" data-pv="x" aria-label="사진 빼기">✕</button>` : ""; $("gbCam").hidden = !!p; }
$("gbCam").addEventListener("click", () => $("gbFile").click());
$("gbFile").addEventListener("change", () => { const f = pickImages($("gbFile"))[0]; $("gbFile").value = ""; if (f) gbPicSet({ file: f, url: URL.createObjectURL(f) }); });
$("gbPv").addEventListener("click", async (e) => { const b = e.target.closest("[data-pv]"); if (!b || !gbPic) return; if (b.dataset.pv === "x") { gbPicSet(null); return; } const nf = await peEdit(gbPic); if (nf) gbPicSet({ file: nf, url: URL.createObjectURL(nf) }); });
$("gbClose").addEventListener("click", () => $("gbPage").close());
$("gbPage").addEventListener("close", () => { if (gbNow) for (const r of [$("myBlog"), $("momBlog")]) { for (const s of r.querySelectorAll(".gb-sec")) if (gbNow === myBlog || gbNow === momNow) s.innerHTML = gbPreview(gbNow, s.classList.contains("gb-pc") ? 3 : undefined); } });
$("gbForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = $("gbIn").value.trim(); if (!body || !gbNow) return;
  if (!sync.myNick()) { toast("방명록을 남기려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  $("gbSend").disabled = true;
  try {
    let photo = null; if (gbPic) { toast("사진 올리는 중…", 30000); try { photo = await upPhoto(gbPic.file, "gb"); } catch { toast("사진을 올리지 못했어요. 글만 남길까요? 다시 눌러 주세요"); gbPicSet(null); $("gbSend").disabled = false; return; } }
    await sync.addGuest(gbNow.uid, body, $("gbSecret").checked, null, photo); $("gbIn").value = ""; $("gbSecret").checked = false; gbPicSet(null); await loadGuest(gbNow); paintGuest(); toast("방명록을 남겼어요"); }
  catch (err) { toast(/ban/i.test(String(err?.message)) ? BAN_MSG : "남기지 못했어요. 인터넷 연결을 확인해 주세요"); }
  $("gbSend").disabled = false;
});
$("gbList").addEventListener("click", async (e) => {
  { const w = e.target.closest(".who[data-u]"); if (w) { openMom(w.dataset.u); return; } }
  const b = e.target.closest("[data-g]"); if (!b || !gbNow) return;
  const { g, id } = b.dataset;
  if (g === "reply") { gbReply = gbReply === id ? null : id; paintGuest(); }
  else if (g === "send") {
    const body = $("gbRIn").value.trim(); if (!body) return;
    const g0 = gbNow.gb.find((x) => x.id === id), topId = g0?.parent_id || id; // 답글에 단 답글도 첫 글 아래로
    const t0 = gbNow.gb.find((x) => x.id === topId);
    b.disabled = true;
    try { await sync.addGuest(gbNow.uid, body, !!t0?.secret, topId); gbReply = null; await loadGuest(gbNow); paintGuest(); }
    catch { toast("남기지 못했어요. 인터넷 연결을 확인해 주세요"); b.disabled = false; }
  } else if (g === "del") {
    if (!confirm("이 방명록 글을 지울까요?")) return;
    try { await sync.deleteGuest(id, gbNow.gb.find((x) => x.id === id)?.photo || null); await loadGuest(gbNow); paintGuest(); } catch { toast("지우지 못했어요"); }
  } else if (g === "ph") { try { const [u] = await sync.photoUrls([b.dataset.p]); if (u) avPop(u); } catch { /* 없음 */ } } // v566
  else if (g === "flag") reportIt("guest", id);
  else if (g === "who") { // v519: 내 방명록 글 하트 ▾ → 누른 사람
    e.stopPropagation(); const li = b.closest("li"); let box = li?.querySelector(":scope > .who-bub.gb-who");
    if (li && !box) { box = Object.assign(document.createElement("div"), { className: "who-bub gb-who", hidden: true }); li.appendChild(box); }
    if (box) toggleWho(box, "gb", id);
  }
  else if (g === "like") {
    if (b.disabled) return;
    b.disabled = true;
    try { const r = await sync.toggleGuestLike(id); if (r) { (gbNow.gbLikes ||= {})[id] = r; paintGuest(); } else toast("하트를 누르지 못했어요"); }
    catch { toast("하트를 누르지 못했어요. 인터넷 연결을 확인해 주세요"); }
    b.disabled = false;
  }
});

// ---------- 👏 책 응원: 다른 집 아이 책 기록에 응원 보내기 / 내 책에 받은 응원 보기 ----------
async function paintCheer(r) {
  const box = $("vCheer"), me = sync.myId();
  const owner = PEEK ? PEEK_UID : me;
  box.hidden = true; return; // v250: 책 응원은 뺐어요 (대장님 결정) — 예전 응원 기록은 그대로 두고 화면에서만 숨김
  box.hidden = !me || AUTH.offline || !owner; if (box.hidden) return;
  box.innerHTML = `<small class="muted">응원을 불러오는 중…</small>`;
  let list;
  try { list = await sync.cheers(owner, r.id); } catch { box.innerHTML = `<small class="muted">응원은 인터넷에 연결돼 있을 때 볼 수 있어요</small>`; return; }
  if (viewing !== r) return;
  const msgs = list.filter((c) => c.body).slice(0, 5).map((c) => `<li><b>${esc(c.nick)}</b><span>${esc(c.body)}</span><small>${ago(c.created_at)}</small></li>`).join("");
  if (PEEK) {
    const mine = list.find((c) => c.user_id === me);
    box.innerHTML = `<div class="ch-head"><b>${ico("thumb-up")} 응원 ${list.length}</b></div>` + (mine
      ? `<p class="ch-done">응원했어요 ✓${mine.body ? ` 「${esc(mine.body)}」` : ""} <button type="button" class="link-btn" data-c="undo" data-id="${mine.id}">취소</button></p>`
      : `<div class="ch-form"><input id="chIn" maxlength="100" placeholder="한 줄 응원 (안 써도 돼요) 예: 멋지다! 나도 읽어 볼래" /><button type="button" class="btn lime" data-c="send">${ico("thumb-up")} 응원하기</button></div>`) +
      (msgs ? `<ul class="ch-list">${msgs}</ul>` : "");
  } else {
    box.innerHTML = `<div class="ch-head"><b>${ico("thumb-up")} 받은 응원 ${list.length}</b></div>` + (list.length
      ? (msgs ? `<ul class="ch-list">${msgs}</ul>` : `<p class="muted ch-none">${list.map((c) => esc(c.nick)).slice(0, 5).join(", ")}님이 응원했어요</p>`)
      : `<p class="muted ch-none">아직 받은 응원이 없어요. 이웃이 책장을 구경하다 응원을 보낼 수 있어요.</p>`);
  }
}
$("vCheer").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-c]"); if (!b || !viewing || !PEEK || !PEEK_UID) return;
  const r = viewing;
  if (b.dataset.c === "send" && !sync.myNick()) { toast("응원하려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  b.disabled = true;
  try {
    if (b.dataset.c === "send") { await sync.addCheer(PEEK_UID, r.kid, r.id, r.title, $("chIn").value.trim()); toast("👏 응원을 보냈어요!"); }
    else await sync.deleteCheer(b.dataset.id);
    paintCheer(r);
  } catch { toast("보내지 못했어요. 인터넷 연결을 확인해 주세요"); b.disabled = false; }
});
async function renderMyBlog(force = false) {
  const root = $("myBlog");
  if (!AUTH.user || AUTH.offline) { root.innerHTML = `<p class="muted bl-msg">블로그는 인터넷에 연결돼 있을 때 볼 수 있어요.</p>`; return; }
  if (!sync.myNick()) { root.innerHTML = `<p class="muted bl-msg">블로그를 쓰려면 엄마 별명을 먼저 정해 주세요.</p><button type="button" class="btn dark" data-act="nick">엄마 별명 정하기</button>`; return; }
  const n0 = scr.list?.length ?? -1; // v310: 내 스크랩 수가 바뀌면 다시 그려요
  loadScraps().then(() => { if (myBlog && root.isConnected && (scr.list?.length ?? -1) !== n0) paintBlog(root, myBlog); });
  if (Date.now() - scNAt > 60000) { scNAt = Date.now(); sync.myScrapCounts().then((m) => { const ch = m.size !== scN.size || [...m].some(([k, v]) => scN.get(k) !== v); scN = m; if (ch && myBlog && root.isConnected) paintBlog(root, myBlog); }).catch(() => { scNAt = 0; }); } // v488
  if (myBlog && !force) { paintBlog(root, myBlog); return; }
  if (!myBlog) paintBlog(root, null);
  try { const view = myBlog?.view; myBlog = await loadBlog(sync.myId()); if (view) myBlog.view = view; paintBlog(root, myBlog); }
  catch { root.innerHTML = `<p class="muted bl-msg">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`; }
}
async function openMom(uid, go = null) {
  if (!AUTH.user || AUTH.offline || !uid) return;
  if (uid === sync.myId()) { for (const id of ["topicsPage", "postView", "blogView", "momPage"]) if ($(id).open) $(id).close(); go("blog"); return; }
  sync.pickLogAdd("m_mom"); // v334: 메뉴 세기
  momNow = { uid };
  paintBlog($("momBlog"), null);
  if (!$("momPage").open) $("momPage").showModal();
  if (!followsLoaded) sync.myFollows().then((nb) => { follows = new Map(nb.map((m) => [m.user_id, m])); followsLoaded = true; if (momNow?.list) paintBlog($("momBlog"), momNow); }).catch(() => {});
  try {
    const st = await loadBlog(uid);
    if (momNow?.uid !== uid) return;
    if (go?.tab) st.tab = go.tab;
    if (go?.kid) st.kid = go.kid;
    momNow = st; paintBlog($("momBlog"), st);
  } catch { if (momNow?.uid === uid) $("momBlog").innerHTML = `<p class="muted bl-msg">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`; }
}
$("mClose").addEventListener("click", () => { $("momPage").close(); momNow = null; });
// v348: 프로필 사진 — 저장된 크기(240px) 그대로 가운데에 살짝 띄워 보기 (바깥을 누르면 닫혀요)
function avPop(src, nick) {
  let d = $("avPop");
  if (!d) { d = document.createElement("dialog"); d.id = "avPop"; d.className = "av-pop"; d.addEventListener("click", () => d.close()); document.body.append(d); }
  d.innerHTML = `<img src="${esc(src)}" alt="">${nick ? `<b>${esc(nick)}</b>` : ""}`;
  d.showModal();
}
async function blogAct(e, st, root) {
  const avi = e.target.closest(".bl-head .av-ph img"); if (avi) { avPop(avi.src, st?.nick); return; } // v348: 프로필 사진 누르면 조금 크게
  const rxb = e.target.closest(".rx button"); if (rxb) { rxClick(rxb); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const a = b.dataset.act;
  if (a === "nick") { openNick(false); return; }
  if (!st) return;
  if (a === "write") openBlogEdit(null);
  else if (a === "short") openShortEdit();
  else if (a === "post") openBlogPost(b.dataset.id, st);
  else if (a === "scf") { scF = b.dataset.f || ""; paintBlog(root, st); }
  else if (a === "scfnew") { const f = await scNewFolder(); if (f) { scF = f.id; paintBlog(root, st); } }
  else if (a === "scfmv") openScSheet(b.dataset.k, b.dataset.id);
  else if (a === "scrapopen") { if (b.dataset.k === "post") openPost(b.dataset.id); else openBlogPost(b.dataset.id); }
  else if (a === "scrapx") { try { await sync.setScrap(b.dataset.k, b.dataset.id, false); scr.set.delete(scrKey(b.dataset.k, b.dataset.id)); await loadScraps(true); if (!scr.list.length) st.cat = ""; paintBlog(root, st); } catch { toast("인터넷 연결을 확인해 주세요"); } }
  else if (a === "view") { st.view = b.dataset.v; paintBlog(root, st); }
  else if (a === "cat") { st.cat = st.cat === b.dataset.c ? "" : b.dataset.c; st.catOpen = false; paintBlog(root, st); if (bgOn(st)) { root.querySelector(".bg-gridv")?.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" }); } root.querySelector(".bl-cats button.on")?.scrollIntoView({ inline: "center", block: "nearest" }); }
  else if (a === "catmore") { st.catOpen = !st.catOpen; paintBlog(root, st); }
  else if (a === "full" || a === "unfull") { st.full = a === "full"; st.cat = ""; st.catOpen = false; paintBlog(root, st); const sc = root.closest("dialog"); if (sc) sc.scrollTop = 0; else window.scrollTo(0, 0); } // v547
  else if (a === "catlist") openCatList(root, st);
  else if (a === "cats") openBcEdit();
  else if (a === "guest") openGuest(st);
  else if (a === "topics") openGrid(st, { mode: "topic", type: b.dataset.t });
  else if (a === "tag") openGrid(st, { mode: "tag", tag: b.dataset.tag });
  else if (a === "kidpick") { st.kid = b.dataset.k; st.pm = st.pday = null; st.kall = false; paintBlog(root, st); }
  else if (a === "btab") { st.tab = b.dataset.t; paintBlog(root, st); }
  else if (a === "pday") { st.pday = b.dataset.d; paintBlog(root, st); }
  else if (a === "pmon") { if (b.dataset.m && !b.disabled) { st.pm = b.dataset.m; st.pday = null; paintBlog(root, st); } }
  else if (a === "kidyt") { // v247: 그 집 포트폴리오의 1년 기록표를 펼쳐서 보여 줘요
    const { data } = st;
    for (const id of ["topicsPage", "postView", "blogView", "momPage"]) if ($(id).open) $(id).close();
    momNow = null;
    if (!data) { toast("지금은 볼 수 없는 기록이에요 (나만 보기로 바뀌었을 수 있어요)", 3500); return; }
    enterPeek(data, b.dataset.k, st.uid, st); go("port");
    setTimeout(() => { const yt = $("yearTable"); if (yt) { yt.open = true; renderYearTable(); yt.scrollIntoView({ behavior: "smooth", block: "start" }); } }, 300);
  }
  else if (a === "kview") { // v250: 남의 집 책장에서 책을 누르면 그 집 아이 기록 보기
    const { data } = st;
    const r = (data?.records || []).find((x) => x.id === b.dataset.r); if (!r) return;
    const k = (data?.kids || []).find((x) => x.id === r.kid) || (data?.kids || [])[0];
    // v255: 그 집 화면은 그대로 두고 위에 책 정보 창 (이 집 아이 기록 + 친구들 한줄평)
    openBookPage(r.isbn || "", { title: r.title, author: r.authors || "", cover: r.cover || "", peekRec: r, peekGrade: k ? gradeOf(k) : "" });
  }
  else if (a === "nblisten") { // v506: 남의 집 흘려듣기 → 영상 페이지
    if (b.dataset.t) openVidPage({ title: b.dataset.t, cover: b.dataset.c || "" });
  }
  else if (a === "kidorch") { // 이웃 책장 스탬프 카드: 그 집 아이의 과수원을 구경 모드로 열기
    const { data } = st;
    for (const id of ["topicsPage", "postView", "blogView", "momPage"]) if ($(id).open) $(id).close();
    momNow = null;
    if (!data) { toast("지금은 볼 수 없는 과수원이에요 (나만 보기로 바뀌었을 수 있어요)", 3500); return; }
    enterPeek(data, b.dataset.k, st.uid, st);
    stampSh = b.dataset.sh === "en" ? "en" : "ko";
    openOrchard();
  }
  else if (a === "kidport") {
    const { data } = st;
    for (const id of ["topicsPage", "postView", "blogView", "momPage"]) if ($(id).open) $(id).close();
    momNow = null;
    if (!data) { toast("지금은 볼 수 없는 포트폴리오예요 (나만 보기로 바뀌었을 수 있어요)", 3500); return; }
    enterPeek(data, b.dataset.k, st.uid, st); go("port");
  }
  else if (a === "kbook") {
    const r = (st.data?.records || []).find((x) => x.id === b.dataset.r); if (!r) return;
    if (r.isbn) { openSheet(r.isbn, null, { info: true, title: r.title, author: r.authors || "", cover: r.cover || "" }); return; }
    sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
    $("sCat").textContent = "책 정보"; paintMid("sMid", r.title, r.authors); $("sTitle").textContent = r.title; $("sAuthor").textContent = r.authors ? `${r.authors}` : "";
    $("sPages").textContent = ""; $("sDesc").textContent = ""; $("sMine").hidden = true;
    sheetAr("", r.title, r.authors || "", r.ar);
    setImg($("sCover"), r.cover || ""); $("scanSheet").showModal();
    paintRates("", r.title);
  }
  else if (a === "kpg") { // v290: 그 집 잠수네 목록 쪽 넘기기 → 목록 맨 위로
    const p = e.target.closest("button[data-p]"); if (!p || p.disabled) return;
    const key = b.dataset.key, pg = st.kpg || (st.kpg = {}); pg[key] = Number(p.dataset.p);
    paintBlog(root, st);
    root.querySelector(`.nb-ipg[data-key="${key}"]`)?.closest(".nb-imp")?.scrollIntoView({ block: "start" });
  }
  else if (a === "kmore") { // v289: 그 집 책장 표지·잠수네 목록 조금씩 더
    const m = b.dataset.m, lim = st.klim || (st.klim = {}); lim[m] = (lim[m] || (m[0] === "c" ? 48 : 50)) + (m[0] === "c" ? 48 : 100);
    const y = (root.closest("dialog") || document.scrollingElement).scrollTop; paintBlog(root, st); (root.closest("dialog") || document.scrollingElement).scrollTop = y;
  }
  else if (a === "kid") { // v255: 책장 전체 보기도 그 집 화면 안에서 펼쳐요 (노란 띠 구경 화면으로 안 넘어감)
    if (!st.data) { toast("지금은 볼 수 없는 책장이에요 (나만 보기로 바뀌었을 수 있어요)", 3500); return; }
    st.tab = "sh"; st.kid = b.dataset.k; st.kall = !st.kall; st.kpg = {}; paintBlog(root, st);
    if (!st.kall) root.querySelector(".nb-sec")?.scrollIntoView({ block: "start" });
  } else if (a === "tagall") { st.tagAll = true; paintBlog(root, st);
  } else if (a === "sub") { // v488
    b.disabled = true;
    try { st.subHint = await toggleSub(st.uid, st.nick, st.face); } catch { toast("바꾸지 못했어요. 인터넷 연결을 확인해 주세요"); }
    paintBlog(root, st);
  } else if (a === "follow") {
    const { uid, nick, face } = st, on = !follows.has(uid);
    b.disabled = true;
    if (!on) { await dropFollow(uid, nick); paintBlog(root, st); return; }
    try {
      await sync.setFollow(uid, true);
      follows = new Map([[uid, { user_id: uid, nick, face }], ...follows]);
      toast((followers.has(uid) ? `${nick}님과 서로 이웃이 됐어요 ♥` : `${nick}님을 이웃으로 추가했어요 (${nick}님에게 알림이 가요)`), 3000);
      browseLoaded = false; if (!document.querySelector('.tab[data-tab="stats"]').hidden) renderBrowse();
    } catch { toast("바꾸지 못했어요. 인터넷 연결을 확인해 주세요"); }
    paintBlog(root, st);
  }
}
$("myBlog").addEventListener("click", (e) => blogAct(e, myBlog, $("myBlog")));
$("bvSub").addEventListener("click", async (e) => { // v488
  const b = e.target.closest('[data-act="sub"]'); if (!b || !blogNow) return;
  b.disabled = true; let first = false;
  try { first = await toggleSub(blogNow.user_id, blogNow.nick, blogNow.face); } catch { toast("바꾸지 못했어요. 인터넷 연결을 확인해 주세요"); }
  paintBvSub(first);
  if (momNow?.uid === blogNow.user_id) { try { paintBlog($("momBlog"), momNow); } catch { /* 없음 */ } }
});

// ---------- 블로그 카테고리 편집 (추가 · 이름 바꾸기 · 순서 · 지우기) ----------
const MAX_BCATS = 20;
let bcDraft = [];
// v535: 하위 카테고리 — 「↳」로 바로 위 카테고리 밑에 넣고, 「↰」로 다시 빼요 (한 단계만). 위 카테고리를 옮기면 하위도 같이 가요
const bcTop = (c) => catTop(bcDraft, c);
const bcSort = () => { bcDraft = catOrder(bcDraft); };
let bcSig0 = "";
const bcSig = () => JSON.stringify(bcDraft.map((c) => [c.id, c.name, c.parent || ""])) + "|" + JSON.stringify([...bcMoves]);
function paintBcEdit() {
  bcSort();
  $("bcSave").classList.toggle("dirty", !!bcSig0 && bcSig() !== bcSig0); // v563: 바꾼 게 있으면 「저장」에 빨간 별표
  const n = new Map(); for (const b of myBlog?.list || []) { const k = bcCatOf(b); if (k) n.set(k, (n.get(k) || 0) + 1); }
  $("bcList").innerHTML = bcDraft.map((c, i) => { const sub = !bcTop(c); // v561: 네이버 모바일처럼 「이름 (글 수) ⋮」 한 줄 · 나머지는 ⋮ 메뉴로
    return `<li data-i="${i}" class="bc-row${sub ? " bc-sub" : ""}${c.fixed ? " bc-fix" : ""}"><span class="bc-nm">${sub ? '<i class="bc-l" aria-hidden="true">ㄴ</i>' : ""}${esc(c.name)} <small>(${n.get(c.id) || 0})</small></span>${c.fixed ? `<span class="bc-lock" title="아이 진행글은 바꿀 수 없어요" aria-label="바꿀 수 없음">🔒</span>` : `<button type="button" class="bc-dots" data-menu aria-label="${esc(c.name)} 메뉴">⋮</button>`}</li>`;
  }).join("") || `<li class="muted bc-empty">아직 카테고리가 없어요 · 오른쪽 위 ＋로 만들어 보세요</li>`;
  $("bcCnt").textContent = `${bcDraft.length}/${MAX_BCATS}`;
  $("bcPlus").hidden = bcDraft.length >= MAX_BCATS;
}
let bcMoves = new Map(); // v561: 글 옮기기 (저장할 때 한꺼번에) — 글 id → 옮겨 갈 카테고리 id ("" = 미분류)
const bcCatOf = (b) => (bcMoves.has(b.id) ? bcMoves.get(b.id) : b.cat || "");
const bcPosts = (id) => (myBlog?.list || []).filter((b) => bcCatOf(b) === id);
function openBcEdit() {
  bcDraft = jinCats().map((c) => ({ ...c, fixed: !!c.kid })); // 아이 진행글은 고정
  bcMoves = new Map(); bcMvC = null; $("bcMv").hidden = true;
  bcSig0 = ""; bcSort(); bcSig0 = bcSig();
  paintBcEdit();
  $("bcEdit").showModal();
}
const bcId = () => Math.random().toString(36).slice(2, 10);
function bcCan(i) { // 이 줄에서 할 수 있는 일
  const c = bcDraft[i], sub = !bcTop(c), prevTop = bcDraft.slice(0, i).reverse().find((x) => bcTop(x)), hasKids = bcDraft.some((x) => x.parent === c.id);
  const sib = (dir) => { if (sub) { const k = i + dir; return !!(bcDraft[k] && bcDraft[k].parent === c.parent && !bcTop(bcDraft[k])); } const tops = bcDraft.filter(bcTop), t = tops.indexOf(c) + dir; return !c.fixed && !!tops[t] && !tops[t].fixed; };
  return { c, sub, up: sib(-1), down: sib(1), into: !c.fixed && !sub && !!prevTop && !hasKids ? prevTop : null, child: !sub && bcDraft.length < MAX_BCATS };
}
function bcMenu(i) {
  const k = bcCan(i), c = k.c, it = (a, ic, tx, cls = "") => `<button type="button" class="bc-mi ${cls}" data-bm="${a}"><i class="bc-mic">${ic.length > 2 ? ico(ic) : ic}</i><span>${tx}</span></button>`;
  $("bcSh").innerHTML = `<p class="bc-sh-t">${esc(c.name)}</p>` + it("ren", "pencil", "이름 바꾸기") + (k.up || k.down ? it("order", "↕", "순서 바꾸기") : "")
    + (bcPosts(c.id).length ? it("move", "↪", `글 옮기기 <small>(${bcPosts(c.id).length})</small>`) : "")
    + (k.child ? it("child", "plus", "이 밑에 새 카테고리") : "") + (k.into ? it("into", "↳", `「${esc(k.into.name)}」 밑으로 넣기`) : "") + (k.sub ? it("out", "↰", "밖으로 빼기") : "")
    + it("rm", "trash", "지우기", "del") + `<button type="button" class="btn ghost bc-sh-x" data-bm="x">닫기</button>`;
  $("bcSh").dataset.i = String(i); $("bcSh").dataset.mode = "menu";
  if (!$("bcSheet").open) $("bcSheet").showModal();
}
function bcForm(mode, i) { // mode: add · child · ren
  const c = i != null ? bcDraft[i] : null, tops = bcDraft.filter((x) => bcTop(x));
  const t = mode === "ren" ? "이름 바꾸기" : mode === "child" ? `「${esc(c.name)}」 밑에 새 카테고리` : "새 카테고리";
  $("bcSh").innerHTML = `<p class="bc-sh-t">${t}</p><input class="bc-in2" id="bcNm" maxlength="20" placeholder="카테고리 이름 (예: 그림책)" value="${mode === "ren" ? esc(c.name) : ""}" />`
    + (mode === "add" ? `<label class="bc-where">넣을 곳<select id="bcWhere"><option value="">맨 위 칸</option>${tops.map((x) => `<option value="${esc(x.id)}">「${esc(x.name)}」 밑</option>`).join("")}</select></label>` : "")
    + `<div class="bc-sh-b"><button type="button" class="btn ghost" data-bm="x">취소</button><button type="button" class="btn dark" data-bm="ok">확인</button></div>`;
  $("bcSh").dataset.mode = mode; $("bcSh").dataset.i = i != null ? String(i) : "";
  if (!$("bcSheet").open) $("bcSheet").showModal();
  setTimeout(() => $("bcNm")?.focus(), 60);
}
function bcMoveForm(i) { // v561: 이 카테고리 글을 골라서 다른 카테고리로
  const c = bcDraft[i], ps = bcPosts(c.id), md = (s) => { const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
  $("bcSh").innerHTML = `<p class="bc-sh-t">「${esc(c.name)}」 글 옮기기</p>
    <label class="bc-all"><input type="checkbox" id="bcAll" /> 전체 고르기 <small>(${ps.length}개)</small></label>
    <div class="bc-posts">${ps.map((b) => `<label class="bc-post"><input type="checkbox" value="${esc(b.id)}" /><span>${esc(b.title || "(제목 없음)")}</span><small>${md(b.created_at)}</small></label>`).join("")}</div>
    <label class="bc-where">옮겨 갈 곳<select id="bcTo">${bcDraft.filter((x) => x.id !== c.id).map((x) => `<option value="${esc(x.id)}">${bcTop(x) ? "" : "ㄴ "}${esc(x.name)}</option>`).join("")}<option value="">미분류</option></select></label>
    <div class="bc-sh-b"><button type="button" class="btn ghost" data-bm="x">취소</button><button type="button" class="btn dark" data-bm="mvok">옮기기</button></div>`;
  { const nx = bcDraft.find((x) => x.parent === c.id); if (nx) $("bcTo").value = nx.id; } // 하위 카테고리가 있으면 그걸 먼저
  $("bcSh").dataset.mode = "move"; $("bcSh").dataset.i = String(i);
  $("bcAll").addEventListener("change", (e) => $("bcSh").querySelectorAll(".bc-posts input").forEach((x) => { x.checked = e.target.checked; }));
  if (!$("bcSheet").open) $("bcSheet").showModal();
}
function bcMove(i, dir) {
  const c = bcDraft[i];
  if (!bcTop(c)) { const j = i + dir; [bcDraft[i], bcDraft[j]] = [bcDraft[j], bcDraft[i]]; return; }
  const blocks = []; for (const x of bcDraft) { if (bcTop(x)) blocks.push([x]); else blocks.at(-1).push(x); } // 위 카테고리는 하위와 한 묶음으로 옮겨요
  const k = blocks.findIndex((bl) => bl[0] === c), j = k + dir; [blocks[k], blocks[j]] = [blocks[j], blocks[k]]; bcDraft = blocks.flat();
}
function bcOk() {
  const mode = $("bcSh").dataset.mode, i = $("bcSh").dataset.i === "" ? null : Number($("bcSh").dataset.i);
  const name = ($("bcNm")?.value || "").trim().slice(0, 20); if (!name) { $("bcNm")?.focus(); return; }
  if (bcDraft.some((c, k) => c.name.trim() === name && !(mode === "ren" && k === i))) { toast("같은 이름의 카테고리가 있어요"); return; }
  if (mode === "ren") bcDraft[i].name = name;
  else { const par = mode === "child" ? bcDraft[i].id : $("bcWhere")?.value || ""; bcDraft.push({ id: bcId(), name, ...(par ? { parent: par } : {}) }); }
  $("bcSheet").close(); paintBcEdit();
}
// v562: 순서 바꾸기 — 메뉴를 닫고 목록이 보이는 채로 아래 막대 ▲▼ (옮기는 줄은 노랗게)
let bcMvC = null;
function bcMvPaint() {
  const c = bcMvC; if (!c) return; paintBcEdit(); const i = bcDraft.indexOf(c); if (i < 0) { bcMvOff(); return; }
  const k = bcCan(i), li = $("bcList").querySelector(`li[data-i="${i}"]`); li?.classList.add("bc-moving");
  $("bcMvT").innerHTML = `<b>${esc(c.name)}</b> 옮기는 중`; $("bcMv").querySelector('[data-mv="-1"]').disabled = !k.up; $("bcMv").querySelector('[data-mv="1"]').disabled = !k.down;
  li?.scrollIntoView({ block: "center", behavior: "smooth" });
}
function bcMvOn(c) { bcMvC = c; $("bcMv").hidden = false; bcMvPaint(); }
function bcMvOff() { bcMvC = null; $("bcMv").hidden = true; paintBcEdit(); }
$("bcMv").addEventListener("click", (e) => { const b = e.target.closest("[data-mv]"); if (!b || b.disabled || !bcMvC) return; const d = Number(b.dataset.mv); if (!d) { bcMvOff(); return; } const i = bcDraft.indexOf(bcMvC); if (i >= 0) bcMove(i, d); bcMvPaint(); });
$("bcPlus").addEventListener("click", () => bcForm("add"));
$("bcList").addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li && e.target.closest("[data-menu]")) { if (bcMvC) bcMvOff(); bcMenu(Number(li.dataset.i)); } });
$("bcSheet").addEventListener("click", (e) => { if (e.target === $("bcSheet")) $("bcSheet").close(); });
$("bcSh").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "bcNm") { e.preventDefault(); bcOk(); } });
$("bcSh").addEventListener("click", (e) => {
  const b = e.target.closest("[data-bm]"); if (!b) return; const a = b.dataset.bm, i = Number($("bcSh").dataset.i);
  if (a === "x") { $("bcSheet").close(); return; }
  if (a === "ok") { bcOk(); return; }
  if (a === "ren" || a === "child") { bcForm(a, i); return; }
  if (a === "move") { bcMoveForm(i); return; }
  if (a === "order") { $("bcSheet").close(); bcMvOn(bcDraft[i]); return; }
  if (a === "mvok") { const ids = [...$("bcSh").querySelectorAll(".bc-posts input:checked")].map((x) => x.value); if (!ids.length) { toast("옮길 글을 골라 주세요"); return; }
    const to = $("bcTo").value; for (const id of ids) bcMoves.set(id, to); $("bcSheet").close(); paintBcEdit();
    const nm = to ? bcDraft.find((x) => x.id === to)?.name : "미분류"; toast(`글 ${ids.length}개를 「${nm}」(으)로 옮겼어요 · 「저장」을 눌러야 저장돼요`); return; }
  const c = bcDraft[i];
  if (a === "up" || a === "down") bcMove(i, a === "up" ? -1 : 1);
  else if (a === "into") { const t = bcDraft.slice(0, i).reverse().find((x) => bcTop(x)); if (t) c.parent = t.id; }
  else if (a === "out") { const par = c.parent; delete c.parent; bcDraft.splice(i, 1); const end = bcDraft.reduce((k, x, n) => (x.id === par || x.parent === par ? n : k), -1); bcDraft.splice(end + 1, 0, c); }
  else if (a === "rm") {
    const n = (myBlog?.list || []).filter((x) => x.cat === c.id).length, kidsN = bcDraft.filter((x) => x.parent === c.id).length;
    if ((n || kidsN) && !confirm(`"${c.name}" 카테고리를 지울까요?${n ? `\n안에 있는 글 ${n}개는 지워지지 않고 미분류로 옮겨져요.` : ""}${kidsN ? `\n하위 카테고리 ${kidsN}개는 위 칸으로 올라와요.` : ""}`)) return;
    bcDraft.splice(i, 1); for (const x of bcDraft) if (x.parent === c.id) delete x.parent;
  }
  $("bcSheet").close(); paintBcEdit();
});
$("bcClose").addEventListener("click", () => $("bcEdit").close());
$("bcSave").addEventListener("click", async () => {
  bcSort();
  const list = bcDraft.map((c) => ({ id: c.id, name: c.fixed ? c.name : c.name.trim().slice(0, 20), ...(c.kid ? { kid: c.kid } : {}), ...(c.parent && !catTop(bcDraft, c) ? { parent: c.parent } : {}), ...(c.sd ? { sd: 1 } : {}), ...(c.ms ? { ms: 1 } : {}) })).filter((c) => c.name); // v562: 하위(진행글 포함)·처음 만들어 준 표시 지키기
  if (new Set(list.map((c) => c.name)).size !== list.length) { toast("같은 이름의 카테고리가 있어요"); return; }
  $("bcSave").disabled = true;
  try {
    await sync.setBlogCats(list);
    { const ok = new Set(list.map((c) => c.id)), by = new Map(); // v561: 글 옮기기
      for (const [id, to] of bcMoves) { const b = myBlog?.list.find((x) => x.id === id); const t = ok.has(to) ? to : ""; if (!b || (b.cat || "") === t) continue; if (!by.has(t)) by.set(t, []); by.get(t).push(id); }
      for (const [t, ids] of by) { await sync.setBlogCatMany(ids, t); for (const b of myBlog.list) if (ids.includes(b.id)) b.cat = t || null; }
      bcMoves = new Map(); }
    if (myBlog) { myBlog.cats = list; paintBlog($("myBlog"), myBlog); }
    $("bcEdit").close(); toast("카테고리를 저장했어요");
  } catch { toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요"); }
  $("bcSave").disabled = false;
});
$("momBlog").addEventListener("click", (e) => blogAct(e, momNow, $("momBlog")));
$("pMeta").addEventListener("click", (e) => { const b = e.target.closest("[data-u]"); if (b) openMom(b.dataset.u); });

// 글감·태그 모아보기 (사진 격자)
let grid = null; // { st, mode, type, tag, open }
function openGrid(st, opt) { grid = { st, mode: opt.mode, type: opt.mode === "topic" ? opt.type || "all" : "all", tag: opt.tag || "", open: "" }; paintGrid(); if (!$("topicsPage").open) $("topicsPage").showModal(); $("topicsPage").scrollTop = 0; }
function gridItems() {
  const { st, mode, tag } = grid;
  if (mode === "topic") return blogTopics(st).map((g) => ({ key: g.key, type: tType(g.topic), thumb: topicCover(g.topic, "tp-cover"), label: g.topic.title, posts: g.posts }));
  return st.list.filter((b) => (b.tags || []).includes(tag)).map((b) => ({ key: b.id, type: b.topic?.title ? tType(b.topic) : "", thumb: blogThumb(b, "tp-cover"), label: b.title, posts: [b] }));
}
function paintGrid() {
  const all = gridItems();
  $("tpTitle").textContent = grid.mode === "topic" ? `${grid.st.nick}님의 글감` : `#${grid.tag}`;
  $("tpTabs").innerHTML = [["all", "전체"], ...Object.entries(TOPIC).map(([k, v]) => [k, v[0]])]
    .map(([k, v]) => `<button type="button" data-t="${k}" class="${k === grid.type ? "on" : ""}">${v}</button>`).join("");
  const list = grid.type === "all" ? all : all.filter((x) => x.type === grid.type);
  $("tpCount").innerHTML = `<b>${list.length}</b>건`;
  $("tpGrid").innerHTML = list.length ? list.map((x) => `<button type="button" class="tp-item${x.key === grid.open ? " open" : ""}" data-key="${esc(x.key)}">
      ${x.thumb}<span>${esc(x.label)}</span>${x.posts.length > 1 ? `<small>글 ${x.posts.length}</small>` : ""}</button>
      ${x.key === grid.open ? `<div class="tp-more">${x.posts.map((p) => `<button type="button" data-id="${p.id}">${esc(p.title)}</button>`).join("")}</div>` : ""}`).join("")
    : `<p class="muted">이 종류는 아직 없어요.</p>`;
  fillTopicImgs($("tpGrid"));
}
$("tpTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b && grid) { grid.type = b.dataset.t; grid.open = ""; paintGrid(); } });
$("tpGrid").addEventListener("click", (e) => {
  if (!grid) return;
  const p = e.target.closest("[data-id]"); if (p) { openBlogPost(p.dataset.id, grid.st); return; }
  const b = e.target.closest("[data-key]"); if (!b) return;
  const g = gridItems().find((x) => x.key === b.dataset.key); if (!g) return;
  if (g.posts.length === 1) openBlogPost(g.posts[0].id, grid.st);
  else { grid.open = grid.open === g.key ? "" : g.key; paintGrid(); }
});
$("tpClose").addEventListener("click", () => $("topicsPage").close());

// 블로그 글 보기
let blogNow = null, blogSt = null;
const blogViewed = new Set();
async function openBlogPost(id, st = null) {
  blogSt = st;
  if (!$("blogView").open) $("blogView").showModal();
  $("bvTitle").textContent = "불러오는 중…"; $("bvTitle").hidden = false; for (const x of ["bvMeta", "bvBody", "bvTopic", "bvPhotos", "bvTags", "bvActions"]) $(x).innerHTML = "";
  try {
    const b = await sync.getBlog(id);
    if (!b) { $("blogView").close(); toast("볼 수 없는 글이에요 (지워졌거나 나만 보기로 바뀌었어요)", 3500); return; }
    blogNow = b; paintBlogPost();
    $("blogView").scrollTop = 0;
    if (!blogViewed.has(id)) {
      blogViewed.add(id);
      sync.bumpBlogView(id).then((n) => { if (n != null && blogNow?.id === id && n !== blogNow.views) { blogNow.views = n; paintBlogMeta(); const x = blogSt?.list.find((y) => y.id === id); if (x) x.views = n; } }).catch(() => blogViewed.delete(id));
    }
  } catch { $("bvTitle").textContent = "불러오지 못했어요. 인터넷 연결을 확인해 주세요."; }
}
function paintBlogMeta() {
  const b = blogNow;
  $("bvMeta").innerHTML = `<button type="button" class="nick-link" data-u="${esc(b.user_id)}">${avatar(b.nick, b.face, "av xs")}${esc(b.nick)}</button> · ${ago(b.created_at)}${b.updated_at && Date.parse(b.updated_at) - Date.parse(b.created_at) > 60000 ? " · 고침" : ""} · ${seeMeta(b)}`;
}
// v488: 남의 블로그 글 맨 아래 「새 글 알림 받기」
function paintBvSub(hint = false) {
  const b = blogNow, el = $("bvSub"); if (!el || !b) return;
  el.hidden = !b.user_id || b.user_id === sync.myId() || !sync.myId();
  if (el.hidden) return;
  if (!followsLoaded) { followsLoaded = true; sync.myFollows().then((nb) => { follows = new Map(nb.map((m) => [m.user_id, m])); if (blogNow === b) paintBvSub(); }).catch(() => { followsLoaded = false; }); }
  el.innerHTML = `${subOn(b.user_id) ? "" : `<p>${esc(b.nick || "")}님의 다른 글도 받아 볼까요?</p>`}${subBtn(b.user_id, b.nick)}${hint ? `<p class="sub-hint">${esc(b.nick || "")}님이 블로그에 새 글을 올리면 알림으로 알려 드려요. 다시 누르면 꺼져요.</p>` : ""}`;
}
function paintBlogPost() {
  const b = blogNow, mine = b.user_id === sync.myId();
  paintBlogMeta();
  $("bvTitle").textContent = b.title; $("bvTitle").hidden = !!b.topic?.short; // 짧은 글은 제목 없이 본문만
  paintBvSub();
  $("bvTopic").innerHTML = b.topic?.title ? topicCardsHtml(b.topic) : "";
  fillTopicImgs($("bvTopic"));
  // 글 사이사이에 쓴 순서대로 사진 (예전 글은 사진이 맨 뒤)
  const ph = b.photos || [];
  $("bvBody").dataset.bv = ""; // v477
  if (isShort(b) && ph.length) { // 바나나그램: 인스타처럼 사진을 옆으로 넘겨 보고, 글은 아래에
    $("bvBody").innerHTML = `<div class="sg-car"><div class="sg-track">${ph.map((p) => `<img data-sp="${esc(p)}" alt="">`).join("")}</div>${ph.length > 1 ? `<span class="sg-cnt">1/${ph.length}</span><button type="button" class="sg-nav sg-prev" aria-label="이전 사진" hidden>‹</button><button type="button" class="sg-nav sg-next" aria-label="다음 사진">›</button><div class="sg-dots">${ph.map((_, i) => `<i class="${i ? "" : "on"}" data-i="${i}"></i>`).join("")}</div>` : ""}</div>${plainText(b.body) ? `<p class="sg-text">${esc(plainText(b.body))}</p>` : ""}`;
    fillSnImgs($("bvBody"), true);
    const tr = $("bvBody").querySelector(".sg-track");
    if (ph.length > 1) tr.addEventListener("scroll", () => {
      const i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
      $("bvBody").querySelector(".sg-cnt").textContent = `${i + 1}/${ph.length}`;
      $("bvBody").querySelectorAll(".sg-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
      $("bvBody").querySelector(".sg-prev").hidden = i <= 0; $("bvBody").querySelector(".sg-next").hidden = i >= ph.length - 1;
    }, { passive: true });
    // v265: 컴퓨터에서도 넘기기 — 양옆 화살표 · 점 누르기 · 키보드 ←→
    const go = (i) => tr.scrollTo({ left: Math.max(0, Math.min(ph.length - 1, i)) * tr.clientWidth, behavior: "smooth" });
    const cur = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
    if (ph.length > 1) $("bvBody").querySelector(".sg-car").addEventListener("click", (e) => {
      if (e.target.closest(".sg-prev")) go(cur() - 1); else if (e.target.closest(".sg-next")) go(cur() + 1);
      else if (e.target.dataset.i != null && e.target.closest(".sg-dots")) go(Number(e.target.dataset.i));
    });
    if (ph.length > 1) { tr.tabIndex = 0; tr.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") { e.preventDefault(); go(cur() - 1); } else if (e.key === "ArrowRight") { e.preventDefault(); go(cur() + 1); } }); }
  } else {
    const el = $("bvBody"), paint = () => { el.innerHTML = richHtml(b.body, ph, "ph-row inl", "rt-p", [], foFix(b.topic?.folio, () => { if (el.dataset.bv === String(b.id)) paint(); }), b.topic?.pw); fillPhotoRows(el); }; // v477: AR을 새로 찾으면 다시
    el.dataset.bv = String(b.id); paint();
  }
  $("bvPhotos").innerHTML = docsHtml(b.topic?.files);
  $("bvTags").innerHTML = (b.tags || []).map((t) => `<button type="button" data-tag="${esc(t)}">#${esc(t)}</button>`).join("");
  $("bvActions").innerHTML = [mine ? actBtn("pub", b.is_public ? "lock-open" : "lock", "볼 수 있는 사람 바꾸기", !b.is_public) : "", mine ? actBtn("edit", "pencil", "고치기") : "", mine || sync.amAdmin() ? actBtn("del", "trash", "지우기") : "", !mine && !sync.amAdmin() && sync.myId() ? actBtn("report", "flag", "신고") : ""].join("");
  // 댓글은 공개 글에만
  const shared = seeOf(b) !== "me";
  $("bvSeeBox").hidden = true; seeSet("bvSee", seeOf(b));
  $("bvCmtWrap").hidden = !shared;
  $("bvRx").hidden = !shared || !sync.myId();
  paintRx($("bvLike"), $("bvCmtGo"), b.nLikes, b.liked, b.nCmts, b.user_id === sync.myId());
  if ($("bvWho").dataset.id !== b.id || b.user_id !== sync.myId()) { $("bvWho").hidden = true; $("bvWho").dataset.id = b.id; }
  paintScrap($("bvScrap"), $("bvSWho"), "blog", b);
  $("bvComments").innerHTML = ""; $("bvCnt").textContent = ""; setReTo("bv", null);
  if (shared) loadBlogCmts();
}
async function loadBlogCmts() {
  const b = blogNow; if (!b) return;
  try {
    const list = await sync.blogComments(b.id);
    if (blogNow?.id !== b.id) return;
    const me = sync.myId(), owner = b.user_id === me, adm = sync.amAdmin();
    $("bvCnt").textContent = list.length || "";
    b.nCmts = list.length; paintRx($("bvLike"), $("bvCmtGo"), b.nLikes, b.liked, b.nCmts, b.user_id === sync.myId());
    $("bvComments").innerHTML = cmtTree(list, (c) => c.user_id === me || owner || adm, !adm, "blog_comments");
    fillCh($("bvComments"));
  } catch { $("bvComments").innerHTML = `<li class="muted">댓글을 불러오지 못했어요</li>`; }
}
$("bvComments").addEventListener("click", async (e) => {
  { const w = e.target.closest(".who[data-u]"); if (w) { openMom(w.dataset.u); return; } }
  const rp = e.target.closest("[data-rp]"); if (rp) { reportIt("blog_comment", rp.dataset.rp); return; }
  const r = e.target.closest("[data-r]"); if (r) { setReTo("bv", { id: r.dataset.r, nick: r.dataset.n }); return; }
  const b = e.target.closest("[data-c]"); if (!b || !blogNow) return;
  if (!confirm("이 댓글을 지울까요?")) return;
  try { await sync.deleteBlogComment(b.dataset.c); loadBlogCmts(); }
  catch { toast("지우지 못했어요"); }
});
$("bvSecret").addEventListener("change", () => { $("bvSecNote").hidden = !$("bvSecret").checked; });
$("bvCSend").addEventListener("click", async () => {
  const v = $("bvCIn").value.trim(); if (!v || !blogNow) return;
  if (!sync.myNick()) { openNick(false); return; }
  $("bvCSend").disabled = true;
  try { await sync.addBlogComment(blogNow.id, v, reTo.bv?.id || null, $("bvSecret").checked); $("bvCIn").value = ""; $("bvSecret").checked = false; $("bvSecNote").hidden = true; setReTo("bv", null); await loadBlogCmts(); }
  catch (e) { toast(sync.isBanErr(e) ? BAN_MSG : "댓글을 올리지 못했어요. 인터넷 연결을 확인해 주세요", 3500); }
  $("bvCSend").disabled = false;
});
$("bvClose").addEventListener("click", () => $("blogView").close());
$("bvMeta").addEventListener("click", (e) => {
  const b = e.target.closest("[data-u]"); if (!b) return;
  if (blogSt && blogSt.uid === b.dataset.u && (blogSt.me ? !$("momPage").open : $("momPage").open)) { $("blogView").close(); if ($("topicsPage").open) $("topicsPage").close(); return; }
  $("blogView").close(); openMom(b.dataset.u);
});
$("bvTags").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tag]"); if (!b || !blogNow) return;
  let st = blogSt && blogSt.uid === blogNow.user_id ? blogSt : null;
  if (!st) { try { st = await loadBlog(blogNow.user_id); } catch { toast("불러오지 못했어요"); return; } }
  $("blogView").close();
  openGrid(st, { mode: "tag", tag: b.dataset.tag });
});
$("bvActions").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]"); const p = blogNow; if (!b || !p) return;
  if (b.dataset.a === "report") { reportIt("blog", p.id); return; }
  if (b.dataset.a === "edit") { $("blogView").close(); openBlogEdit(p); return; }
  if (b.dataset.a === "pub") { $("bvSeeBox").hidden = !$("bvSeeBox").hidden; if (p.nb) seeLoad(bvSeePaint); else bvSeePaint(); return; } // 모두 · 서로 이웃만 · 나만 고르기
  if (!confirm("이 글을 지울까요? 사진도 함께 지워지고 되돌릴 수 없어요.")) return;
  try {
    await sync.deleteBlog(p);
    $("blogView").close(); toast("글을 지웠어요");
    for (const st of [myBlog, momNow, grid?.st]) if (st?.list) st.list = st.list.filter((x) => x.id !== p.id);
    if ($("topicsPage").open) paintGrid();
    if (momNow?.list && $("momPage").open) paintBlog($("momBlog"), momNow);
    if (myBlog) paintBlog($("myBlog"), myBlog);
  } catch { toast("지우지 못했어요. 인터넷 연결을 확인해 주세요"); }
});

// v279: 블로그 목록에 하트·댓글 수 (0이면 안 보여요)
const blCnt = (b) => (b.like_count ? `<span class="bl-cnt hb">${ico("heart")}${b.like_count}</span>` : "") + (b.cmt_count ? `<span class="bl-cnt">${ico("message-circle")}${b.cmt_count}</span>` : "")
  + (b.user_id === sync.myId() && scN.get(b.id) ? `<span class="bl-cnt sc" title="스크랩 (나만 보여요)">🔖${scN.get(b.id)}</span>` : ""); // v488: 내 글 스크랩 수 (나한테만)
var scN = new Map(), scNAt = 0;
// 블로그 글쓰기 · 고치기
let bEditing = null, bTags = [];
const bRich = makeRichCE($("beRich"), { placeholder: "오늘 이야기를 적어 보세요", max: BLOG_MAX_PHOTOS, onEdit: peEdit, onChange: (gone) => { if (gone?.file) URL.revokeObjectURL(gone.url); paintBPhotos(); } });
const MAX_TAGS = 10;
// 아이 진행글 카테고리를 골랐을 때만 포트폴리오 칸(컴퓨터)·단추(휴대폰)를 보여 주고, 그 아이 기록으로 맞춤
const beJin = () => {
  const c = jinCats().find((x) => x.id === $("beCat").value);
  $("blogEdit").classList.toggle("jin", !!c?.kid);
  if (c?.kid) { fo.kid = c.kid; if (fs.kid !== c.kid) { fs.kid = c.kid; foSide(); } }
};
$("beCat").addEventListener("change", beJin);
// 가져온 진행글을 공개로 바꿀 때: 책 표지 그림이 들어 있다고 한 번 알려 줌
$("bvSee").addEventListener("click", async (e) => {
  const t = e.target.closest("[data-v]"), p = blogNow; if (!t || !p) return;
  const v = t.dataset.v, was = seeOf(p); if (v === was) { $("bvSeeBox").hidden = true; return; }
  seeSet("bvSee", v); $("bvSee").inert = true;
  try {
    await sync.setBlogSee(p.id, seeCols(v));
    for (const x of [p, ...[myBlog, momNow, grid?.st].map((st) => st?.list?.find((y) => y.id === p.id))]) if (x) Object.assign(x, seeCols(v));
    if (blogNow === p) paintBlogPost();
    if (myBlog) paintBlog($("myBlog"), myBlog);
    toast({ all: "회원 모두 볼 수 있게 바꿨어요", nb: "♥ 서로 이웃만 보게 바꿨어요", me: "🔒 나만 보기로 바꿨어요" }[v]);
  } catch { seeSet("bvSee", was); toast("바꾸지 못했어요. 인터넷 연결을 확인해 주세요"); }
  $("bvSee").inert = false;
});
const bvSeePaint = () => { $("bvSeeP").textContent = seeNote(seeGet("bvSee")); };
const beSeePaint = () => { $("beSeeP").textContent = seeNote(seeGet("beSee")); };
$("beSee").addEventListener("click", (e) => { const t = e.target.closest("[data-v]"); if (!t) return; seeSet("beSee", t.dataset.v); if (t.dataset.v === "nb") seeLoad(beSeePaint); else beSeePaint(); if (t.dataset.v !== "me" && /^원래 (쓴 날|제목):/.test(bEditing?.body || "")) toast("책 표지 그림이 들어 있을 수 있어요. 공개해도 괜찮은지 한 번 봐 주세요", 4500); });
const cleanTag = (t) => String(t || "").replace(/^#+/, "").replace(/[\s,#]+/g, "").slice(0, 20);
function paintBPhotos() {
  const n = bRich.photos().length;
  $("bePhotoCount").textContent = n ? `${n}/${BLOG_MAX_PHOTOS}` : "";
  $("bePhotoAdd").disabled = n >= BLOG_MAX_PHOTOS;
}
function paintBTags() {
  $("beTags").innerHTML = bTags.map((t, i) => `<button type="button" data-rm="${i}" aria-label="태그 빼기">#${esc(t)} ✕</button>`).join("");
  $("beTagIn").hidden = bTags.length >= MAX_TAGS;
}
function addTagsFrom(text) {
  for (const raw of String(text).split(/[\s,]+/)) {
    const t = cleanTag(raw);
    if (t && !bTags.includes(t) && bTags.length < MAX_TAGS) bTags.push(t);
  }
  paintBTags();
}
function openBlogEdit(b = null) {
  if (!AUTH.user || AUTH.offline) { toast("블로그는 인터넷에 연결돼 있을 때 쓸 수 있어요"); return; }
  if (!sync.myNick()) { openNick(false); return; }
  if (!b) sync.pickLogAdd("m_wblog"); // v334: 메뉴 세기
  bEditing = b;
  bRich.photos().forEach((x) => x.file && URL.revokeObjectURL(x.url));
  const items = (b?.photos || []).map((path, i) => ({ path, url: "", w: b?.topic?.pw?.[i] || 0 }));
  bRich.set(b?.body || "", items, (b?.topic?.folio || []).map((f) => ({ ...f })));
  if (b?.photos?.length) sync.photoUrls(b.photos).then((urls) => { const m = new Map(b.photos.map((pa, i) => [pa, urls[i]])); items.forEach((x) => { if (x.path) x.url = m.get(x.path) || ""; }); bRich.refresh(); });
  bTags = [...(b?.tags || [])];
  const cats = jinCats();
  $("beCatRow").hidden = !cats.length;
  $("beCat").innerHTML = `<option value="">미분류</option>` + catOrder(cats).map((c) => `<option value="${esc(c.id)}">${catTop(cats, c) ? "" : "ㄴ "}${esc(c.name)}</option>`).join(""); // v535: 하위 카테고리는 ㄴ
  $("beCat").value = b?.cat && cats.some((c) => c.id === b.cat) ? b.cat : (!b && myBlog?.cat && myBlog.cat !== NOCAT ? myBlog.cat : "");
  beJin();
  $("beTitle").value = b?.title || ""; $("beTagIn").value = "";
  seeSet("beSee", b ? seeOf(b) : "all"); if (b?.nb) seeLoad(beSeePaint); else beSeePaint();
  $("beSave").textContent = b ? "고치기" : "올리기";
  if (wTopic?.url) URL.revokeObjectURL(wTopic.url);
  topicTo = "beTopic"; wTopic = b?.topic?.title ? { ...b.topic } : null;
  bBox.set(b?.topic?.files || []);
  paintBPhotos(); paintBTags(); paintWTopic(); foSide();
  $("beDraftNote").textContent = ""; $("beFmt").hidden = true; $("beFmtBtn").setAttribute("aria-expanded", "false");
  $("blogEdit").showModal();
  $("blogEdit").scrollTop = 0;
  beKb();
  if (!b) bdOffer();
}
$("beClose").addEventListener("click", () => {
  if (!bEditing && bdSave()) toast("쓰던 글을 임시저장했어요. 다음에 글쓰기를 누르면 이어 쓸 수 있어요", 3500);
  $("blogEdit").close();
});
// ---------- v277: 블로그 임시저장 (새 글만 · 이 기기에 · 사진은 빼고) ----------
const BD_KEY = () => "kbc-bdraft-" + (sync.myId() || "");
const hm = (t) => new Date(t).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
function bdCollect() {
  const r = bRich.get(), title = $("beTitle").value.trim();
  const body = r.body.split("\n").filter((l) => l !== MARK).join("\n");
  if (!title && !plainText(body).trim() && !(r.folios || []).length) return null;
  return { t: title, b: body, f: r.folios || [], tags: [...bTags], cat: $("beCat").value, pub: seeGet("beSee"),
    tp: wTopic && !wTopic.file ? { ...wTopic } : null, ph: r.items.length, at: Date.now() };
}
function bdSave(manual = false) {
  if (bEditing) return false;
  const d = bdCollect();
  if (!d) { if (manual) toast("아직 저장할 내용이 없어요"); return false; }
  try { localStorage.setItem(BD_KEY(), JSON.stringify(d)); } catch { if (manual) toast("임시저장하지 못했어요"); return false; }
  $("beDraftNote").textContent = `${hm(d.at)} 저장됨`;
  if (manual) toast(d.ph ? "임시저장했어요 (사진은 빼고 저장돼요)" : "임시저장했어요");
  return true;
}
const bdGet = () => { try { return JSON.parse(localStorage.getItem(BD_KEY()) || "null"); } catch { return null; } };
const bdDrop = () => { try { localStorage.removeItem(BD_KEY()); } catch { /* 괜찮음 */ } };
{ let t; const later = () => { clearTimeout(t); t = setTimeout(() => { if ($("blogEdit").open) bdSave(); }, 2000); };
  $("beRich").addEventListener("input", later); $("beTitle").addEventListener("input", later); }
$("beDraft").addEventListener("click", () => { if (bEditing) { toast("고치는 글은 '고치기'를 눌러 저장해 주세요"); return; } bdSave(true); });
function bdOffer() {
  const d = bdGet(); if (!d) return;
  const day = new Date(d.at), today = new Date();
  const when = day.toDateString() === today.toDateString() ? `오늘 ${hm(d.at)}` : `${day.getMonth() + 1}월 ${day.getDate()}일 ${hm(d.at)}`;
  $("bdWhen").textContent = `${when}에 저장된 글이에요.`;
  $("bdTitle").textContent = d.t || "(제목 없음)";
  const tx = plainText(d.b || "").trim(); $("bdText").textContent = tx.length > 60 ? tx.slice(0, 60) + "…" : tx;
  $("bdPh").hidden = !d.ph;
  $("bdAsk").showModal();
}
$("bdGo").addEventListener("click", () => {
  const d = bdGet(); $("bdAsk").close(); if (!d) return;
  $("beTitle").value = d.t || "";
  bRich.set(d.b || "", [], d.f || []);
  bTags = d.tags || []; paintBTags();
  if (d.cat && [...$("beCat").options].some((o) => o.value === d.cat)) $("beCat").value = d.cat;
  seeSet("beSee", d.pub === false ? "me" : typeof d.pub === "string" ? d.pub : "all"); beSeePaint();
  if (d.tp) { wTopic = d.tp; paintWTopic(); }
  beJin(); paintBPhotos();
  $("beDraftNote").textContent = `${hm(d.at)} 저장됨`;
});
$("bdNew").addEventListener("click", () => { if (!confirm("쓰던 글을 지우고 새로 쓸까요?")) return; bdDrop(); $("bdAsk").close(); });
$("bdAsk").addEventListener("cancel", (e) => e.preventDefault()); // 둘 중 하나는 꼭 고르게
// ---------- v277: 휴대폰 키보드 바로 위에 글쓰기 도구 막대 ----------
function beKb() {
  const vv = window.visualViewport; if (!vv) return;
  const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
  $("blogEdit").style.setProperty("--kb", kb + "px");
  $("blogEdit").classList.toggle("kb-open", kb > 60);
}
window.visualViewport?.addEventListener("resize", beKb);
window.visualViewport?.addEventListener("scroll", beKb);
$("beFmtBtn").addEventListener("click", () => { const on = $("beFmt").hidden; $("beFmt").hidden = !on; $("beFmtBtn").setAttribute("aria-expanded", String(on)); });
$("bePhotoAdd").addEventListener("mousedown", (e) => e.preventDefault()); // 글 쓰던 자리를 놓치지 않게
$("bePhotoAdd").addEventListener("click", () => $("bePhotoFile").click());
$("bePhotoFile").addEventListener("change", () => {
  const files = pickImages($("bePhotoFile"));
  const room = BLOG_MAX_PHOTOS - bRich.photos().length;
  if (files.length > room) toast(`사진은 ${BLOG_MAX_PHOTOS}장까지 넣을 수 있어요`);
  bRich.insert(files.slice(0, room).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
  $("bePhotoFile").value = "";
  paintBPhotos();
});
$("beTopicBtn").addEventListener("click", () => openTopicPick());
const bBox = makeFileBox($("beFileAdd"), $("beFile"), $("beFiles"), $("beFileNote"));
// 글씨 크기·색: 버튼을 눌러도 고른 글자가 풀리지 않게
for (const id of ["bePhotoAdd", "beFmt", "beFmtBtn", "beDraft"]) { $(id).addEventListener("pointerdown", (e) => e.preventDefault()); $(id).addEventListener("mousedown", (e) => e.preventDefault()); }
$("beFmt").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.u) bRich.style("u", fmtUnder($("beRich")) ? "0" : "1"); else if (b.dataset.s) bRich.style("s", b.dataset.s); else bRich.style("c", b.dataset.c);
});
$("beTags").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { bTags.splice(Number(b.dataset.rm), 1); paintBTags(); } });
$("beTagIn").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === "," || e.key === " ") { e.preventDefault(); addTagsFrom($("beTagIn").value); $("beTagIn").value = ""; }
  else if (e.key === "Backspace" && !$("beTagIn").value && bTags.length) { bTags.pop(); paintBTags(); }
});
$("beTagIn").addEventListener("blur", () => { if ($("beTagIn").value.trim()) { addTagsFrom($("beTagIn").value); $("beTagIn").value = ""; } });
$("beTopic").addEventListener("click", (e) => {
  const mrm = e.target.closest("[data-mrm]");
  if (mrm) { const m = topicMore(wTopic); m.splice(Number(mrm.dataset.mrm), 1); wTopic = { ...wTopic, more: m }; paintWTopic(); return; }
  if (e.target.closest("#tpMoreAdd")) { openTopicPick("more"); return; }
  if (e.target.closest("[data-mi]")) return;
  if (e.target.closest("#peTopicRm")) { // 첫 책을 빼면 다음 책이 글감 자리로
    const m = topicMore(wTopic);
    if (wTopic?.url) URL.revokeObjectURL(wTopic.url);
    wTopic = m.length ? { type: "book", ...m[0], ...(m.length > 1 ? { more: m.slice(1) } : {}) } : null; paintWTopic(); return;
  }
  if (e.target.closest("#peTopicAdd") || e.target.closest(".topic-card")) openTopicPick();
});
$("beSave").addEventListener("click", async () => {
  const title = $("beTitle").value.trim(), rich = bRich.get();
  if (!title) { toast("제목을 적어 주세요"); $("beTitle").focus(); return; }
  if ($("beTagIn").value.trim()) { addTagsFrom($("beTagIn").value); $("beTagIn").value = ""; }
  $("beSave").disabled = true;
  try {
    const kept = rich.items.filter((x) => x.path).map((x) => x.path);
    const fresh = rich.items.filter((x) => x.file);
    const up = await uploadRich(rich, "blog");
    const body = up.body, paths = up.paths;
    if (up.failed) setTimeout(() => toast(PHOTO_FAIL(up.failed), 5000), 1800); // v440: 블로그·바나나그램 고치기에서도 알려 줌
    const removed = (bEditing?.photos || []).filter((x) => !kept.includes(x));
    let topic = null;
    if (wTopic) {
      topic = { type: tType(wTopic), title: wTopic.title };
      for (const k of ["cover", "by", "photo", "isbn"]) if (wTopic[k]) topic[k] = wTopic[k];
      if (topicMore(wTopic).length) topic.more = topicMore(wTopic).map(({ title, cover, by, isbn }) => ({ title, ...(cover ? { cover } : {}), ...(by ? { by } : {}), ...(isbn ? { isbn } : {}) }));
      if (wTopic.file) { try { topic.photo = await upPhoto(wTopic.file, "blog"); } catch { /* 사진 없이 */ } }
    }
    const fos = (rich.folios || []).slice(0, FOLIO_MAX); // 글 속 포트폴리오 묶음은 topic.folio 에 쓴 순서대로
    if (fos.length) topic = { ...(topic || {}), folio: fos };
    if (bEditing?.topic?.short) topic = { ...(topic || {}), short: true }; // 바나나그램 글은 고쳐도 바나나그램
    if (up.widths.some(Boolean)) topic = { ...(topic || {}), pw: up.widths }; // v495: 사진 크기
    const fx = await bBox.save("blog", bEditing?.topic?.files); // 붙인 문서 파일
    if (fx.docs.length) topic = { ...(topic || {}), files: fx.docs };
    const oldTp = bEditing?.topic?.photo;
    if (oldTp && oldTp !== topic?.photo) removed.push(oldTp);
    const id = await sync.saveBlog({ id: bEditing?.id, title, body, photos: paths, topic, tags: bTags, cat: $("beCat").value || null, ...seeCols(seeGet("beSee")) });
    if (removed.length) sync.deletePhotos(removed);
    if (fx.gone.length) sync.deleteFiles(fx.gone);
    fresh.forEach((x) => URL.revokeObjectURL(x.url)); bRich.clear();
    if (!bEditing) bdDrop(); // 올렸으니 임시저장은 지움
    if (wTopic?.url) URL.revokeObjectURL(wTopic.url);
    wTopic = null;
    $("blogEdit").close();
    toast(bEditing ? "글을 고쳤어요" : "블로그에 올렸어요");
    await renderMyBlog(true);
    openBlogPost(id, myBlog);
  } catch (e) { toast(sync.isBanErr(e) ? BAN_MSG : "올리지 못했어요. 인터넷 연결을 확인해 주세요", 3500); }
  $("beSave").disabled = false;
});

// ---------- v282: 포트폴리오 모아보기 — 아이 · 기간 · 종류를 골라 한 문서로 (PDF로 저장 가능) ----------
let mb = { kid: null, range: "month", on: new Set(), groups: [] };
const mbDays = () => foDays(mb.range, $("mbFrom").value, $("mbTo").value);
function mbPaint() {
  $("mbKidRow").hidden = kids.length < 2;
  $("mbKids").innerHTML = kids.map((k) => `<button type="button" class="${k.id === mb.kid ? "on" : ""}" data-k="${esc(k.id)}">${esc(k.nick)}</button>`).join("");
  [...$("mbRange").children].forEach((b) => b.classList.toggle("on", b.dataset.r === mb.range));
  $("mbCustom").hidden = mb.range !== "custom";
  const [d0, d1] = mbDays();
  mb.groups = d0 && d1 ? foGather(mb.kid, d0, d1) : [];
  $("mbRangeTxt").textContent = d0 && d1 ? `${shortDay(d0)} ~ ${shortDay(d1)}` : "날짜를 골라 주세요";
  $("mbCats").innerHTML = mb.groups.length
    ? mb.groups.map((g) => `<button type="button" class="${mb.on.has(g.key) ? "on" : ""}" data-c="${esc(g.key)}">${esc(g.name)} <small>${g.n}</small></button>`).join("")
    : `<small class="muted">이 기간에는 기록이 없어요.</small>`;
  $("mbGo").disabled = !mb.groups.some((g) => mb.on.has(g.key));
}
// v371: 독후감 책장 (홈 띠·책 기록 단추 → 새 화면) · 글방 연결 (설정)
const esCtx = () => ({ kids: () => kids, activeKid: () => activeKid, setKid: (id) => { if (id && id !== activeKid) setKid(id); }, records: () => records });
// v414: 독서 리포트 — 지금 고른 아이 기록으로 폰 안에서 셈
$("rpStrip").addEventListener("click", () => rpOpen());
// v448: 리포트 안에서 아이 고르기 (홈에서 고른 아이도 같이 바뀜)
$("rpKids").addEventListener("change", (e) => {
  if (e.target.id !== "rpYear" || !rpArgs) return;
  const [f, kn, arOf] = rpArgs; $("rpBody").innerHTML = f(records, shelfOf, kn, localDay(), arOf, e.target.value); $("rpBody").scrollTop = 0;
});
$("rpKids").addEventListener("click", (e) => {
  const b = e.target.closest("[data-kid]"); if (!b || b.dataset.kid === activeKid) return;
  setKid(b.dataset.kid); rpOpen();
});
let rpArgs = null; // v497: 해마다 보기 — 아이 이름 옆 내리는 단추로 그해만 다시 셈
async function rpOpen() {
  const kidBtns = kids.length < 2 ? "" : kids.map((k) => `<button type="button" class="kid${kidSx(k)}${k.id === activeKid ? " on" : ""}" data-kid="${k.id}">${esc(k.nick)}${gradeOf(k) ? ` <small class="grade">${gradeOf(k)}</small>` : ""}</button>`).join("");
  let yrs = []; try { yrs = (await import("./report.js")).reportYears(records); } catch { /* 없어도 리포트는 보여요 */ }
  const yrSel = yrs.length ? `<select class="rp-ysel" id="rpYear" aria-label="볼 해 고르기"><option value="">최근 12달</option>${yrs.map(([y]) => `<option value="${y}">${y}년</option>`).join("")}<option value="all">전체</option></select>` : "";
  $("rpKids").hidden = !kidBtns && !yrSel;
  $("rpKids").innerHTML = kidBtns + yrSel;
  const kn = kids.find((k) => k.id === activeKid)?.nick || "";
  $("rpTitle").textContent = `📊 ${kn ? kn + " " : ""}독서 리포트`;
  let srvAr = new Map(), srvLex = new Map();
  try { // 기록·앱 자료로 모르는 영어책만 회원들이 채운 AR에서 한 번에 찾아요
    const need = records.filter((r) => shelfOf(r) === "en" && r.isbn && !arNum(r.ar) && !arNum(arRef(r.title, r.authors))).map((r) => r.isbn);
    if (need.length && AUTH.user && !AUTH.offline) srvAr = await sync.bookArMany(need);
    const need2 = need.filter((i) => !arNum(srvAr.get(i))); // v415: AR이 끝내 없으면 렉사일
    if (need2.length && AUTH.user && !AUTH.offline) srvLex = await sync.bookLexMany(need2);
  } catch { /* 못 찾아도 리포트는 보여요 */ }
  const usLex = (r) => { try { const i = usHit(r.isbn, r.title, r.authors); const m = i >= 0 && /^(?:HL|AD|GN)?(-?\d+)$/.exec(US_LEX[i] || ""); return m ? Number(m[1]) : null; } catch { return null; } };
  const arOf = (r) => arNum(r.ar) || arNum(arRef(r.title, r.authors)) || arNum(srvAr.get(r.isbn)) || lexToAr(srvLex.get(r.isbn) ?? usLex(r));
  try { const { reportHtml } = await import("./report.js"); rpArgs = [reportHtml, kn, arOf]; $("rpBody").innerHTML = reportHtml(records, shelfOf, kn, localDay(), arOf); }
  catch { toast("리포트를 열지 못했어요. 인터넷 연결을 확인해 주세요"); return; }
  if (!$("rpDialog").open) $("rpDialog").showModal();
}
$("rpBody").addEventListener("click", (e) => {
  if (e.target.closest("[data-rpunk]")) { const l = $("rpUnk"); if (l) { l.hidden = !l.hidden; if (!l.hidden) l.scrollIntoView({ block: "nearest", behavior: "smooth" }); } return; }
  const b = e.target.closest("[data-rpid]"); if (!b) return;
  $("rpDialog").close(); openView(b.dataset.rpid);
});
$("rpClose").addEventListener("click", () => $("rpDialog").close());
$("esStrip").addEventListener("click", async () => { try { (await import("./essay.js?v406")).openShelf(esCtx()); } catch { alert("바나나문집을 못 열었어요. 인터넷 연결을 확인해 주세요."); } });
$("rEs").addEventListener("click", async () => {
  const x = rec?.existing; if (!x) return;
  try { (await import("./essay.js?v406")).openShelf(esCtx(), { kid: x.kid || activeKid, title: x.title, authors: x.authors || "", publisher: x.publisher || "", cover: x.cover || "", isbn: x.isbn || "" }); } catch { alert("바나나문집을 못 열었어요. 인터넷 연결을 확인해 주세요."); }
});
$("setGb").addEventListener("click", async () => { try { (await import("./essay.js?v406")).openGlbang(esCtx()); } catch { alert("글방 연결을 못 열었어요. 인터넷 연결을 확인해 주세요."); } });
$("portMb").addEventListener("click", () => {
  if (!kids.length) { toast("먼저 아이를 등록해 주세요"); return; }
  if (!kids.some((k) => k.id === mb.kid)) mb.kid = activeKid || kids[0].id;
  if (!$("mbFrom").value) { const t = localDay(); $("mbFrom").value = t.slice(0, 8) + "01"; $("mbTo").value = t; }
  mbPaint();
  if (!mb.on.size) mb.groups.forEach((g) => mb.on.add(g.key)), mbPaint(); // 처음엔 다 골라 둠
  $("mbDialog").showModal(); foEst();
});
$("mbKids").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { mb.kid = b.dataset.k; mbPaint(); } });
$("mbRange").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (b) { mb.range = b.dataset.r; mbPaint(); } });
$("mbCats").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; if (mb.on.has(b.dataset.c)) mb.on.delete(b.dataset.c); else mb.on.add(b.dataset.c); mbPaint(); });
["mbFrom", "mbTo"].forEach((id) => $(id).addEventListener("change", mbPaint));
$("mbGo").addEventListener("click", async () => {
  const [d0, d1, label] = mbDays(), picks = mb.groups.filter((g) => mb.on.has(g.key));
  if (!picks.length) return;
  $("mbGo").disabled = true;
  try {
    const kid = kids.find((k) => k.id === mb.kid);
    const wd = (d) => `${shortDay(d)} (${"일월화수목금토"[new Date(d + "T00:00:00").getDay()]})`;
    const paths = picks.flatMap((g) => (g.memo || []).flatMap((j) => j.photos || [])).concat(mbBookPhotos(picks, d0, d1)); // v328
    const ph = sync.canUpload() && paths.length ? await smallPhotos(paths) : {};
    const sum = picks.map((g) => `<tr><th>${esc(g.name)}</th><td>${g.memo ? `${g.n}개` : esc(g.folio?.s || "")}</td></tr>`).join("");
    const body = `<table class="sum">${sum}</table>` + picks.map((g) => {
      if (g.memo) return `<h3>${esc(g.name)} <small>${g.n}개</small></h3><ul>${g.memo.map((j) => `<li class="it"><span class="d">${wd(j.day)}</span>${j.what ? esc(j.what) : ""}${(j.text || "").trim() ? `<div class="memo">${esc(j.text.trim())}</div>` : ""}${phGrid(j.photos, ph)}</li>`).join("")}</ul>`;
      return `<h3>${esc(g.name)} <small>${esc(g.folio?.s || "")}</small></h3><ul>${(g.rows || []).map((x) => `<li class="it"><div style="display:flex"><span class="d" style="flex:none">${wd(x.day)}</span>${mbCov(x.it.c)}<span style="flex:1;min-width:0">${esc(x.it.t)}${x.it.l ? ` <small style="color:#3E7CB1">${esc(x.it.l)}${x.it.e ? " 추정" : ""}</small>` : ""}${x.it.b ? ` <small style="color:#B8860B;font-weight:800">B 교과연계</small>` : ""}${x.it.m ? ` <small style="color:#7C7F8A">${esc(x.it.m)}</small>` : ""}${x.it.a ? `<div class="bk" style="color:#7C7F8A">${esc(x.it.a)}</div>` : ""}</span></div>${mbMemo(x, d0, d1, ph)}</li>`).join("")}</ul>`;
    }).join("");
    const title = `${kid ? `${kid.nick} · ` : ""}${label} 모아보기`;
    $("mbDialog").close();
    $("pdfFrame").srcdoc = docPage(title, `${shortDay(d0)} ~ ${shortDay(d1)} · ${picks.map((g) => g.name).join(", ")}`, body);
    $("pdfView").dataset.name = `모아보기-${d0}-${d1}`;
    $("pdfView").showModal();
  } catch { toast("만들지 못했어요. 다시 해 주세요", 3000); }
  $("mbGo").disabled = false;
});

// ---------- 블로그: 포트폴리오 불러오기 (아이 · 기간을 골라 읽은 책 · 들은 것 · 메모를 글에 넣음) ----------
const FOLIO_MAX = 12, FOLIO_MAX_ITEMS = 60; // 한 글에 묶음 12개, 묶음마다 60개까지
let fo = { kid: null, range: "month", on: new Set(), groups: [] };
function foDays(range = fo.range, ca = $("foFrom").value, cb = $("foTo").value) {
  const t = new Date(), y = t.getFullYear(), m = t.getMonth(), d = t.getDate();
  if (range === "today") return [localDay(t), localDay(t), "오늘"]; // v423: 팀방 진행글
  if (range === "yest") { const yd = localDay(new Date(y, m, d - 1)); return [yd, yd, "어제"]; }
  if (range === "week") return [localDay(new Date(y, m, d - t.getDay())), localDay(new Date(y, m, d - t.getDay() + 6)), "이번 주"];
  if (range === "prev") { const p = new Date(y, m - 1, 1); return [localDay(p), localDay(new Date(y, m, 0)), `${p.getFullYear()}년 ${p.getMonth() + 1}월`]; }
  if (range === "m3") return [localDay(new Date(y, m - 2, 1)), localDay(new Date(y, m + 1, 0)), "최근 3개월"];
  if (range === "custom") { let a = ca, b = cb; if (a && b && a > b) [a, b] = [b, a]; return [a, b, a && b ? `${shortDay(a)} ~ ${shortDay(b)}` : ""]; }
  return [localDay(new Date(y, m, 1)), localDay(new Date(y, m + 1, 0)), `${y}년 ${m + 1}월`];
}
// 책 제목 앞에 붙일 우리 앱 수준 표시 (초저~고등, 없으면 영어책은 렉사일)
// v475: 렉사일만 있는 영어책도 AR 학년으로 바꿔요 (꽉 찬 칸)
const lexAr = (L) => (L < 0 ? "AR0" : L < 300 ? "AR1" : L < 550 ? "AR2" : L < 700 ? "AR3" : L < 800 ? "AR4" : L < 900 ? "AR5" : "AR6");
// v475: 예전에 붙인 포트폴리오도 보여 줄 때 교과연계 B · 렉사일→AR · 책 목록 AR 점수를 채워요 (저장된 글은 그대로)
const foKoTried = new Set();
function foFix(fs, again) {
  if (!Array.isArray(fs) || !fs.length) return fs || [];
  const need = [], koNeed = [];
  const out = fs.map((f) => (!Array.isArray(f?.i) ? f : { ...f, i: f.i.map((x) => {
    const y = { ...x };
    if (!y.b) { try { if (kbB(y.n || "", y.t || "")) y.b = 1; } catch { /* 목록 아직 */ } }
    const lm = /^(BR|HL|AD|GN)?(-?\d+)L$/.exec(String(y.l || ""));
    if (lm) y.l = lexAr(lm[1] === "BR" ? -1 : Number(lm[2]));
    else if (y.t && !isKoTitle(y.t)) { // v477: 글에 저장된 단계가 비었거나 어림(점선)·추천목록 수준이면, 지금 진짜 AR이 있으면 그걸로 보여 줌 (저장된 글은 그대로)
      try {
        const [l, e] = foLevel({ title: y.t, authors: y.a || "", isbn: y.n || "", publisher: "", shelf: "en" });
        if (l && !e && (!y.l || y.e || (/^AR/.test(l) && !/^AR/.test(y.l)))) { y.l = l; delete y.e; }
      } catch { /* 없음 */ }
      if (y.n && (!y.l || y.e)) need.push(y.n);
    } else if (y.t) { // v480: 예전에 붙인 한글책도 추천 목록 수준 · DB 단계표(잠수네 기준) 어림으로 보여 줌
      const r = { title: y.t, authors: y.a || "", isbn: y.n || "", publisher: "", shelf: "ko" };
      try { const [l, e] = foLevel(r); if (l) { y.l = l; if (e) y.e = 1; else delete y.e; } } catch { /* 없음 */ }
      if (!foKoTried.has(y.t)) { foKoTried.add(y.t); koNeed.push({ r, was: y.l || "" }); }
    }
    return y;
  }) }));
  if (koNeed.length && again) loadLvEst(koNeed.map((x) => x.r)).then(() => { if (koNeed.some((x) => { try { return foLevel(x.r)[0] !== x.was; } catch { return false; } })) again(); }).catch(() => {});
  if (need.length) arPull(need, again); // v477: 모르는 AR은 물어보고, 찾으면 다시 그림
  if (!LV && again && fs.some((f) => Array.isArray(f?.i) && f.i.some((x) => x?.t && !isKoTitle(x.t)))) lvLexCbs.push(again); // v484
  return out;
}
// v484: 렉사일 캡처를 제목+지은이로 넣은 줄(book_lv "렉사일 AD420L · …")도 AR 단계로 · 목록을 처음 읽으면 화면을 다시 그림
const lvLexCbs = []; let lvLexKick = false;
function lvLexN(r) {
  if (!LV) {
    if (!lvLexKick) { lvLexKick = true; lvLoad().then(() => { for (const f of lvLexCbs.splice(0)) { try { f(); } catch { /* 화면이 바뀜 */ } } try { renderDayInline(); } catch { /* 달력 아님 */ } }); }
    return null;
  }
  const m = /렉사일\s*(BR|HL|AD|GN|NC)?(-?\d+)L/.exec(lvLine(r.title, r.authors) || "");
  return m ? (m[1] === "BR" ? -1 : Number(m[2])) : null;
}
// v499: 꽉 찬 AR 칸은 앞·뒤 반으로 — 3.0~3.4는 「AR3」, 3.5~3.9는 「AR3+」 (어림한 점선 칸은 그대로 정수)
const arHalf = (a) => { const f = Math.floor(a); return `AR${f}${a - f >= 0.5 - 1e-9 ? "+" : ""}`; };
function foLevel(r) { // → [단계 글씨, 어림인지]
  { const sa = r.isbn && !arNum(r.ar) && !isKoTitle(r.title) ? arSrvMap().get(r.isbn) : null; if (sa) r = { ...r, ar: sa }; } // v477: 다른 회원이 적은 AR
  // v476: 영어책은 AR 점수부터 · v478: 그다음 렉사일(목록 · 회원이 적은 것)을 AR로 바꿔서 · 그다음 잠수네 어림(점선) · 없을 때만 추천 목록 수준(초중 등)
  if (!isKoTitle(r.title)) { // v472: 영어책은 짧게 「AR2」
    { const a = arNum(r.ar) ?? arNum(arRef(r.title, r.authors)); if (a != null) return [arHalf(a), false]; } // v575: 진짜 AR이 있으면 잠수네 어림(점선)보다 먼저 (Number the Stars AR 4.5인데 점선 AR4로 나오던 것)
    let est = null;
    try { const x = recLevel(shelfOf(r) === "en" ? r : { ...r, shelf: "en" }); if (x.sh === "en" && x.g) { const l = "AR" + (x.g === "K" ? "0" : x.g.replace(/학년\+?/, "")); if (!x.est) { const a = arNum(r.ar) ?? arNum(arRef(r.title, r.authors)); return [a != null ? arHalf(a) : l, false]; } est = l; } } catch { /* 없음 */ }
    try { const i = usHit(r.isbn, r.title, r.authors); const m = i >= 0 && /^(?:HL|AD|GN|BR)?(-?\d+)L?$/.exec(US_LEX[i] || ""); if (m) return [lexAr(/^BR/.test(US_LEX[i]) ? -1 : Number(m[1])), false]; } catch { /* 없음 */ }
    { const L = r.isbn ? lxSrvMap().get(r.isbn) : null; if (L != null) return [lexAr(L), false]; } // v478: 회원이 적은 렉사일
    { const L = lvLexN(r); if (L != null) return [lexAr(L), false]; } // v484: 제목+지은이로 넣은 렉사일 줄도
    if (est) return [est, true];
  }
  if (isKoTitle(r.title)) { // v479: 한글책은 내 잠수네 기록 JK 단계가 먼저 (꽉 찬 칸)
    const m = /^JK(\d+)$/i.exec(String(r.srcLevel || jamLevel(r.title) || "").trim());
    if (m) return [jk2ko(Number(m[1])), false];
    const t = String(r.title || ""), k = koKeys(t, r.series).map((x) => lvEst.ko.get(x)).find(Boolean); // v480: 그다음 우리 DB 단계표(잠수네 기준), 그다음 물꼬방 등
    if (k && KO_G.includes(k)) return [k, false]; // 꽉 찬 칸 (대장님 12/17)
  }
  let s = ""; try { s = midLabel(r.title, r.authors, r.publisher) || ""; } catch { /* 목록을 아직 못 읽음 */ }
  if (s.includes(" 수준")) return [s.split(" 수준")[0], false];
  return ["", false];
}

// 그 아이의 그 기간 기록을 카테고리마다 한 묶음으로 (비공개 메모는 뺌)
function foGather(kid, d0, d1) {
  const mine = (x) => x.kid === kid || (!x.kid && kid === kids[0]?.id);
  const inR = (day) => !!day && day >= d0 && day <= d1;
  const recs = allRecords.filter(mine), jr = allJournal.filter((j) => mine(j) && inR(j.day));
  const out = [];
  for (const c of catsFor(kid).map((x) => decorate(x))) {
    if (c.key === "secret") continue;
    const js = jr.filter((j) => j.cat === c.key);
    if (c.kind === "note") {
      const memo = js.filter((j) => (j.text || "").trim() || j.photos?.length).sort((a, b) => a.day.localeCompare(b.day));
      if (memo.length) out.push({ key: c.key, name: c.name, n: memo.length, memo });
      continue;
    }
    const items = [], days = new Map(), seen = new Set(); // 같은 책(ISBN 또는 제목이 같음)은 한 번만
    const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();
    const day = (k) => { if (!days.has(k)) days.set(k, { tot: null, etc: 0 }); return days.get(k); };
    if (c.book || c.hybrid) for (const r of recs) {
      if (shelfOf(r) !== c.key) continue;
      const ss = r.sessions.filter((s) => inR(s.day)); if (!ss.length) continue;
      for (const s of ss) day(s.day).etc += s.minutes || 0;
      const key = norm(r.title); if ((r.isbn && seen.has(r.isbn)) || seen.has(key)) continue;
      if (r.isbn) seen.add(r.isbn); seen.add(key);
      const [lv, le] = foLevel(r); // v475: 어림 단계는 점선
      let bk = false; try { bk = kbB(r.isbn, r.title); } catch { /* 목록 아직 */ } // v475: 교과서·교과연계 도서는 B 표시
      items.push({ day: ss.reduce((a, s) => (s.day < a ? s.day : a), ss[0].day), it: { t: String(r.title || "").slice(0, 200), ...(r.cover ? { c: r.cover } : {}), ...(lv ? { l: lv } : {}), ...(le ? { e: 1 } : {}), ...(bk ? { b: 1 } : {}), ...(r.isbn ? { n: r.isbn } : {}), ...(r.authors ? { a: String(r.authors).slice(0, 80) } : {}) } });
    }
    const byWhat = new Map();
    for (const j of js) {
      if (j.total) day(j.day).tot = (day(j.day).tot || 0) + (j.minutes || 0); else day(j.day).etc += j.minutes || 0;
      if (!j.what) continue;
      const g = byWhat.get(j.what) || { day: j.day, m: 0, c: "" };
      g.m += j.minutes || 0; if (j.day < g.day) g.day = j.day; if (j.cover && !g.c) g.c = j.cover;
      byWhat.set(j.what, g);
    }
    for (const [what, g] of byWhat) {
      if (seen.has(norm(what))) continue; seen.add(norm(what));
      items.push({ day: g.day, it: { t: String(what).slice(0, 200), ...(g.c ? { c: g.c } : {}), ...(c.kind === "time" && g.m ? { m: fmtMin(g.m) } : {}) } });
    }
    // 그날 전체 시간을 따로 적은 날은 그 시간을, 아니면 하나씩 적은 시간을 더함
    let mins = 0; for (const v of days.values()) mins += c.tot && v.tot != null ? v.tot : v.etc + (v.tot || 0);
    if (!items.length && !mins) continue;
    items.sort((a, b) => a.day.localeCompare(b.day));
    const unit = c.book || c.hybrid ? "권" : c.key === "listen" ? "편" : "가지";
    out.push({ key: c.key, name: c.name, n: items.length, folio: { n: c.name, s: [items.length ? `${items.length}${unit}` : "", mins ? fmtMin(mins) : ""].filter(Boolean).join(" · "), i: items.slice(0, FOLIO_MAX_ITEMS).map((x) => x.it) }, rows: items, mins });
  }
  return out;
}
// v475: 포트폴리오에 영어책 단계(AR2) — 잠수네 기록으로 어림한 단계도 쓰려고, 창을 열 때 한 번 물어 두고 다시 그려요
function foEst() {
  const again = () => { if ($("folioDialog").open) foPaint(); if ($("mbDialog").open) mbPaint(); if ($("blogEdit").open) foSide(); };
  loadLvEst(allRecords.filter((r) => !isFo(r))).then(again).catch(() => {});
  arPull(allRecords.filter((r) => !isFo(r) && !arNum(r.ar) && !isKoTitle(r.title)).map((r) => r.isbn), again); // v477: 다른 회원이 적은 AR
}
const foTeamKids = () => foTeam && tm?.info?.members ? new Set(tm.info.members.filter((m) => m.mine && !m.out).map((m) => m.kid_id)) : null;
function foPaint() {
  $("foKidRow").hidden = kids.length < 2;
  const inT = foTeamKids(); // v524: 팀방 진행글은 이 팀방에 참가한 아이만 (나머지는 회색 · 못 누름)
  if (inT && inT.size && !inT.has(fo.kid)) fo.kid = kids.find((k) => inT.has(k.id))?.id || fo.kid;
  $("foKids").innerHTML = kids.map((k) => { const off = !!(inT && inT.size && !inT.has(k.id)); return `<button type="button" class="${k.id === fo.kid && !off ? "on" : ""}${off ? " fo-off" : ""}" data-k="${esc(k.id)}"${off ? ' disabled aria-disabled="true" title="이 팀방에 참가하지 않은 아이예요"' : ""}>${esc(k.nick)}${off ? "<small>팀방 밖</small>" : ""}</button>`; }).join("");
  [...$("foRange").children].forEach((b) => { b.classList.toggle("on", b.dataset.r === fo.range); b.hidden = foTeam ? !["today", "yest", "custom"].includes(b.dataset.r) : ["today", "yest"].includes(b.dataset.r); });
  $("foCustom").hidden = fo.range !== "custom";
  const [d0, d1] = foDays();
  fo.groups = d0 && d1 ? foGather(fo.kid, d0, d1) : [];
  $("foRangeTxt").textContent = d0 && d1 ? `${shortDay(d0)} ~ ${shortDay(d1)}` : "날짜를 골라 주세요";
  if (foTeam) fo.on = new Set(fo.groups.map((g) => g.key)); // v423: 팀방은 그 기간 기록을 모두 (비공개 메모는 foGather가 뺌)
  $("foCatsLab").hidden = foTeam;
  $("foCats").innerHTML = fo.groups.length
    ? foTeam ? `<p class="fo-all"><b>${esc($("foRangeTxt").textContent)} 기록이 모두 붙어요</b><small>${fo.groups.map((g) => `${esc(g.name)} ${g.n}`).join(" · ")}</small></p>`
      : fo.groups.map((g) => `<button type="button" class="${fo.on.has(g.key) ? "on" : ""}" data-c="${esc(g.key)}">${esc(g.name)} <small>${g.n}</small></button>`).join("")
    : `<small class="muted">이 기간에는 기록이 없어요.</small>`;
  $("foAdd").disabled = !fo.groups.some((g) => fo.on.has(g.key));
}
$("beFolioBtn").addEventListener("mousedown", (e) => e.preventDefault()); // 글 쓰던 자리를 놓치지 않게
$("beFolioBtn").addEventListener("click", () => {
  foTeam = false; $("foAdd").textContent = "글에 넣기";
  if (!kids.length) { toast("먼저 아이를 등록해 주세요"); return; }
  if (!kids.some((k) => k.id === fo.kid)) fo.kid = activeKid || kids[0].id;
  fo.on = new Set(); // 처음엔 아무것도 고르지 않은 채로
  if (!$("foFrom").value) { const t = localDay(); $("foFrom").value = t.slice(0, 8) + "01"; $("foTo").value = t; }
  foPaint(); $("folioDialog").showModal(); foEst();
});
$("foKids").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b && !b.disabled) { fo.kid = b.dataset.k; foPaint(); } });
$("foRange").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (b) { fo.range = b.dataset.r; foPaint(); } });
$("foCats").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; if (fo.on.has(b.dataset.c)) fo.on.delete(b.dataset.c); else fo.on.add(b.dataset.c); foPaint(); });
["foFrom", "foTo"].forEach((id) => $(id).addEventListener("change", foPaint));
$("foAdd").addEventListener("click", async () => {
  const [d0, d1, label] = foDays(), picks = fo.groups.filter((g) => fo.on.has(g.key));
  if (!picks.length) return;
  $("foAdd").disabled = true;
  const kid = kids.find((k) => k.id === fo.kid);
  const R = foTeam ? pRich : bRich; // v423: 팀방 진행글은 게시판 글쓰기에
  const had = new Set(R.folios().map(folioSig)); let dup = 0; // v472: 이미 붙인 묶음은 다시 안 붙여요
  // v472: 팀방 진행글은 하루씩 나눠 붙여요 (어제 · 오늘 두 날이면 날짜마다 따로)
  const nDays = d0 && d1 ? Math.round((new Date(d1 + "T00:00:00") - new Date(d0 + "T00:00:00")) / 864e5) + 1 : 0;
  const dayList = []; if ((foTeam || nDays <= 7) && d0 && d1 && d0 < d1) for (let x = new Date(d0 + "T00:00:00"); localDay(x) <= d1; x.setDate(x.getDate() + 1)) dayList.push(localDay(x));
  const segs = dayList.length ? dayList.map((dd) => ({ label: shortDay(dd), groups: foGather(fo.kid, dd, dd).filter((g) => fo.on.has(g.key)) })).filter((x) => x.groups.length) : [{ label: d0 && d0 === d1 ? shortDay(d0) : d0 && d1 ? `${shortDay(d0)} ~ ${shortDay(d1)}` : label, groups: picks }]; // v524: 「어제·이번 달」 대신 날짜로 (일주일 넘으면 기간 상자 하나)
  const parts = [];
  let room = FOLIO_MAX - R.folios().length, cut = 0;
  try {
    for (const sg of segs) { // v524: 하루치(또는 고른 기간) 포트폴리오 = 상자 하나 · ✕ 하나로 통째로 빼기 · 메모도 상자 안에, 메모 사진은 상자 바로 아래
      const day = { n: `${kid && kids.length > 1 ? `${kid.nick} · ` : ""}${sg.label} 포트폴리오`, g: [] }, pics = [];
      for (const g of sg.groups) {
        if (g.folio) { day.g.push(g.folio); continue; }
        for (const j of g.memo) {
          const mt = String(j.text || "").split("\n").filter((l) => l.trim() !== MARK).join("\n").trim();
          if (mt) day.g.push({ n: `${shortDay(j.day)} ${g.name}`, m: mt.slice(0, 4000) });
          const paths = j.photos || []; let urls = []; if (paths.length) { try { urls = await sync.photoUrls(paths); } catch { /* 사진 없이 */ } }
          for (let k = 0; k < paths.length; k++) { if (!urls[k]) continue; try { const b = await (await fetch(urls[k])).blob(); pics.push({ photo: { file: b, url: URL.createObjectURL(b) } }); } catch { /* 이 사진만 뺌 */ } }
        }
      }
      if (!day.g.length && !pics.length) continue;
      if (day.g.length) { const sig = folioSig(day); if (had.has(sig)) { dup++; continue; } had.add(sig); if (room > 0) { parts.push({ folio: day }); room--; } else { cut++; continue; } }
      parts.push(...pics);
    }
    if (dup && !parts.length) { toast("이미 붙인 포트폴리오예요"); $("foAdd").disabled = false; return; }
    const skipped = R.insertParts(parts);
    $("folioDialog").close(); if (foTeam) paintWPhotos(); else paintBPhotos();
    toast(skipped || cut ? `글에 넣었어요. ${[skipped ? `사진 ${skipped}장` : "", cut ? `묶음 ${cut}개` : ""].filter(Boolean).join(", ")}은 자리가 없어 빠졌어요` : dup ? `글에 넣었어요 · 이미 붙인 묶음 ${dup}개는 뺐어요` : "글에 넣었어요", skipped || cut || dup ? 4000 : undefined);
  } catch { toast("불러오지 못했어요. 다시 눌러 주세요", 3000); }
  $("foAdd").disabled = false;
});
// 글 속 포트폴리오 묶음의 표지를 누르면 책 소개
$("bvBody").addEventListener("click", (e) => {
  const t = e.target.closest(".fo-t"); if (!t || !blogNow) return;
  const fp = String(t.closest(".fo")?.dataset.fg || "0").split(".").map(Number); let fg = blogNow.topic?.folio?.[fp[0]]; for (const k of fp.slice(1)) fg = fg?.g?.[k]; // v524: 하루 상자 안 묶음
  const it = fg?.i?.[Number(t.dataset.fi)]; if (!it) return;
  if (it.n) openSheet(it.n, null, { info: true, title: it.t, author: it.a || "", cover: it.c || "" }); else toast(it.t);
});

// 컴퓨터 화면: 글쓰기 옆에 포트폴리오를 펼쳐 놓고, 보면서 넣고 싶은 것만 골라 넣기
let fs = { kid: null, range: "month", groups: [], open: new Set() };
async function foMemoParts(name, j) { // v524: 메모는 메모 상자로 (내 글과 구분) · 사진은 상자 바로 아래
  const mt = String(j.text || "").split("\n").filter((l) => l.trim() !== MARK).join("\n").trim();
  const parts = mt ? [{ folio: { n: `${shortDay(j.day)} ${name}`, m: mt.slice(0, 4000) } }] : [];
  const paths = j.photos || []; let urls = [];
  if (paths.length) { try { urls = await sync.photoUrls(paths); } catch { /* 사진 없이 */ } }
  for (let k = 0; k < paths.length; k++) { if (!urls[k]) continue; try { const b = await (await fetch(urls[k])).blob(); parts.push({ photo: { file: b, url: URL.createObjectURL(b) } }); } catch { /* 이 사진만 뺌 */ } }
  return parts;
}
function foSide() {
  const box = $("beFolio"), y = box.scrollTop;
  if (!kids.length) { box.innerHTML = ""; return; }
  if (!kids.some((k) => k.id === fs.kid)) fs.kid = activeKid || kids[0].id;
  const t = localDay(), ca = $("fsFrom")?.value || t.slice(0, 8) + "01", cb = $("fsTo")?.value || t;
  const [d0, d1] = foDays(fs.range, ca, cb);
  fs.groups = d0 && d1 ? foGather(fs.kid, d0, d1) : [];
  box.innerHTML = `<h3 class="sec-title">포트폴리오</h3>
    ${kids.length > 1 ? `<div class="fo-chips">${kids.map((k) => `<button type="button" class="${k.id === fs.kid ? "on" : ""}" data-fk="${esc(k.id)}">${esc(k.nick)}</button>`).join("")}</div>` : ""}
    <div class="fo-chips">${[["week", "이번 주"], ["month", "이번 달"], ["prev", "지난달"], ["custom", "직접"]].map(([r, n]) => `<button type="button" class="${fs.range === r ? "on" : ""}" data-fr="${r}">${n}</button>`).join("")}</div>
    <div class="fo-dates"${fs.range === "custom" ? "" : " hidden"}><input type="date" id="fsFrom" value="${esc(ca)}" aria-label="시작 날짜" /><span>~</span><input type="date" id="fsTo" value="${esc(cb)}" aria-label="끝 날짜" /></div>
    <p class="fs-range">${d0 && d1 ? `${shortDay(d0)} ~ ${shortDay(d1)}` : "날짜를 골라 주세요"} · 넣기를 누르면 글 쓰던 자리에 들어가요</p>
    ${fs.groups.length ? fs.groups.map((g) => (g.folio
      ? `<div class="fs-g"><span class="grow"><b>${esc(g.name)}</b><small>${esc(g.folio.s)}</small></span><button type="button" class="fs-see${fs.open.has(g.key) ? " on" : ""}" data-fv="${esc(g.key)}">${fs.open.has(g.key) ? "접기" : "보기"}</button><button type="button" class="fs-add" data-fg="${esc(g.key)}">넣기</button></div>${fs.open.has(g.key) ? `<div class="fs-pv">${folioHtml(g.folio)}</div>` : ""}`
      : `<p class="fs-h">${esc(g.name)} <small>${g.n}</small></p>` + g.memo.map((j) => `<div class="fs-memo"><div class="fs-top"><b>${shortDay(j.day)}</b><button type="button" class="fs-add" data-fm="${esc(j.id)}">넣기</button></div><p class="fs-t" title="눌러서 펼치기">${esc(plainText(j.text || ""))}</p>${j.photos?.length ? `<div class="ph-row" data-paths="${esc(j.photos.join("|"))}"></div>` : ""}</div>`).join(""))).join("")
      : `<p class="muted bl-msg sm">이 기간에는 기록이 없어요.</p>`}`;
  fillPhotoRows(box);
  box.querySelectorAll(".fs-pv details").forEach((d) => (d.open = true)); // 미리보기는 목록을 펼친 채로
  box.scrollTop = y;
}
$("beFolio").addEventListener("mousedown", (e) => { if (e.target.closest(".fs-add")) e.preventDefault(); }); // 글 쓰던 자리를 놓치지 않게
$("beFolio").addEventListener("change", (e) => { if (e.target.id === "fsFrom" || e.target.id === "fsTo") foSide(); });
$("beFolio").addEventListener("click", async (e) => {
  const k = e.target.closest("[data-fk]"); if (k) { fs.kid = k.dataset.fk; foSide(); return; }
  const r = e.target.closest("[data-fr]"); if (r) { fs.range = r.dataset.fr; foSide(); return; }
  const v = e.target.closest("[data-fv]"); if (v) { if (fs.open.has(v.dataset.fv)) fs.open.delete(v.dataset.fv); else fs.open.add(v.dataset.fv); foSide(); return; }
  const t = e.target.closest(".fs-t"); if (t) { t.classList.toggle("open"); return; }
  const b = e.target.closest(".fs-add"); if (!b || b.disabled) return;
  b.disabled = true;
  try {
    let parts = [];
    if (b.dataset.fg) {
      const g = fs.groups.find((x) => x.key === b.dataset.fg); if (!g) return;
      if (bRich.folios().some((f) => folioSig(f) === folioSig(g.folio))) { toast("이미 붙인 포트폴리오예요"); return; } // v472
      if (bRich.folios().length >= FOLIO_MAX) { toast(`묶음은 한 글에 ${FOLIO_MAX}개까지 넣을 수 있어요`); return; }
      parts = [{ folio: g.folio }];
    } else for (const g of fs.groups) { const j = g.memo?.find((x) => x.id === b.dataset.fm); if (j) { parts = await foMemoParts(g.name, j); break; } }
    { const mf = parts.find((x) => x.folio?.m); if (mf) { if (bRich.folios().some((f) => folioSig(f) === folioSig(mf.folio))) { toast("이미 붙인 메모예요"); return; } if (bRich.folios().length >= FOLIO_MAX) { toast(`묶음은 한 글에 ${FOLIO_MAX}개까지 넣을 수 있어요`); return; } } }
    if (!parts.length) return;
    const skipped = bRich.insertParts(parts); paintBPhotos();
    toast(skipped ? `글에 넣었어요. 사진 ${skipped}장은 자리가 없어 빠졌어요` : "글에 넣었어요", skipped ? 3500 : undefined);
  } catch { toast("넣지 못했어요. 다시 눌러 주세요", 3000); } finally { b.disabled = false; }
});

// ---------- 첫 화면 · 로그인 ----------
const welcome = $("welcome");
const hideWelcome = () => { if (welcome.classList.contains("out")) return; welcome.classList.add("out"); setTimeout(() => (welcome.hidden = true), 400); };
let auMode = "login";
function showAuth(mode, msg = "") {
  auMode = mode;
  $("authForm").hidden = false;
  const t = { login: ["로그인", "처음이에요 · 회원가입"], signup: ["회원가입", "이미 가입했어요 · 로그인"],
    reset: ["재설정 메일 보내기", "로그인으로 돌아가기"], newpw: ["새 비밀번호 저장", ""] }[mode];
  $("auGo").textContent = t[0];
  $("auMode").textContent = t[1]; $("auMode").hidden = !t[1];
  $("auForgot").hidden = mode !== "login";
  $("auSns").hidden = mode === "reset" || mode === "newpw";
  $("auEmail").hidden = mode === "newpw";
  $("auPass").hidden = mode === "reset";
  $("auPass").value = "";
  $("auPass").placeholder = mode === "newpw" ? "새 비밀번호 (6자 이상)" : "비밀번호 (6자 이상)";
  $("auPass").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("auHelp").textContent = { signup: "가입하면 기록이 계정에 저장돼서 다른 휴대폰에서도 볼 수 있어요.", reset: "가입한 이메일로 비밀번호를 다시 만드는 링크를 보내요.", newpw: "새로 쓸 비밀번호를 적어 주세요." }[mode] || "";
  $("auMsg").textContent = msg;
}
$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("auEmail").value.trim(), pw = $("auPass").value;
  if (auMode !== "newpw" && !/^\S+@\S+\.\S+$/.test(email)) { $("auMsg").textContent = "이메일 주소를 적어 주세요."; return; }
  if (auMode !== "reset" && pw.length < 6) { $("auMsg").textContent = "비밀번호는 6자 이상이에요."; return; }
  $("auGo").disabled = true;
  $("auMsg").textContent = "잠시만요…";
  try {
    if (auMode === "login") { await sync.signIn(email, pw); location.replace(location.pathname); return; }
    if (auMode === "signup") {
      const mailSent = await sync.signUp(email, pw);
      if (!mailSent) { location.replace(location.pathname); return; }
      $("auMsg").textContent = `${email} 으로 인증 메일을 보냈어요. 메일 속 링크를 누르면 시작돼요.`;
    }
    if (auMode === "reset") { await sync.sendReset(email); $("auMsg").textContent = "재설정 메일을 보냈어요. 메일 속 링크를 눌러 주세요."; }
    if (auMode === "newpw") { await sync.newPassword(pw); location.replace(location.pathname); return; }
  } catch (err) { $("auMsg").textContent = sync.koError(err); }
  $("auGo").disabled = false;
});
$("auMode").addEventListener("click", () => showAuth(auMode === "login" ? "signup" : "login"));
// 카카오 · 구글로 시작하기 (v245) — 구글은 구글 앱 게시가 끝나면 GOOGLE_ON = true 로
const GOOGLE_ON = false;
$("auSns").querySelector('[data-p="google"]').hidden = !GOOGLE_ON;
$("auSns").addEventListener("click", async (e) => {
  const b = e.target.closest(".sns-btn"); if (!b) return;
  b.disabled = true; $("auMsg").textContent = "잠시만요…";
  try { await sync.signInWith(b.dataset.p); } catch (err) { $("auMsg").textContent = sync.koError(err); b.disabled = false; }
});
$("auForgot").addEventListener("click", () => showAuth("reset"));

if (PEEK) {
  document.body.classList.add("peek");
  $("peekBar").hidden = false;
  hideWelcome();
} else {
  if (PEEK_ID) { history.replaceState(null, "", location.pathname); toast("지금은 볼 수 없는 책장이에요 (나만 보기로 바뀌었을 수 있어요)", 3500); }
  const mergeAt = (() => { try { return +localStorage.getItem(MERGE_KEY) || 0; } catch { return 0; } })(), merging = mergeAt && Date.now() - mergeAt < 864e5; // v359: 합치기 하루 안
  if (!AUTH.user) showAuth("login", AUTH.error ? "인터넷에 연결한 뒤 다시 열어 주세요." : merging ? "예전에 가입한 이메일과 비밀번호로 로그인해 주세요. 로그인하면 카카오를 연결해 드려요." : "");
  else if (merging && !sync.myProviders().includes("kakao")) {
    try { localStorage.removeItem(MERGE_KEY); } catch {}
    setTimeout(async () => { hideWelcome(); if (confirm("예전 계정으로 들어왔어요 🙂\n이제 카카오를 이 계정에 연결할까요?\n(카카오로 잠깐 갔다가 돌아와요)")) { try { await sync.linkWith("kakao"); } catch { toast("연결하지 못했어요. 설정 → 카카오 계정 연결에서 다시 해 주세요", 4000); } } }, 900);
  }
  else if (sync.RECOVERY) showAuth("newpw");
  else if (PROFILE === null) setTimeout(() => { hideWelcome(); openTutorial(() => openNick(true)); }, 900); // 처음 가입: 사용법 → 엄마 별명 → 아이 등록
  else if (!kids.length) setTimeout(() => { hideWelcome(); openKids(true); }, 900);
  else if (PROFILE && PROFILE.tu_seen === false) setTimeout(() => { hideWelcome(); openTutorial(); }, 900); // 이미 가입한 회원: 사용법 한 번
  else { welcome.addEventListener("click", hideWelcome); setTimeout(hideWelcome, 1300); setTimeout(() => maybeNews().finally(() => setTimeout(() => maybeA2(), 400)), 1500); }
  if (AUTH.user && sync.amAdmin() && (() => { try { return localStorage.getItem("kbc:usageDay") !== localDay(); } catch { return true; } })()) setTimeout(checkUsage, 2500); // v358: 저장 공간 확인은 하루 한 번
}

// ---------- v276: 예전 주소(kidsbook-theta.vercel.app)로 들어오면 이사 안내 ----------
const OLD_HOST = location.hostname === "kidsbook-theta.vercel.app";
const MOVE_KEY = "kbc-move-later";
function maybeMove() {
  if (!OLD_HOST || PEEK) return;
  try { if (Date.now() - (+localStorage.getItem(MOVE_KEY) || 0) < 864e5) return; } catch { /* 그냥 보여 줌 */ }
  if (document.querySelector("dialog[open]")) { setTimeout(maybeMove, 3000); return; }
  $("moveDialog").showModal();
  mvWho();
}
// v278: 이 회원이 무엇으로 가입했는지 콕 집어 알려 줌 (다른 방법으로 들어가 빈 계정이 생기지 않게)
async function mvWho() {
  if (!AUTH.user || AUTH.offline) return;
  let li; try { li = await sync.loginInfo(); } catch { return; }
  if (!li) return;
  const k = li.prov.includes("kakao"), e = li.hasEmail;
  const nick = sync.myNick() ? `${esc(sync.myNick())}님은 ` : "";
  const em = String(li.email || "").replace(/^(.{1,4})[^@]*(@.*)$/, "$1***$2");
  const how = k && e ? `<b>카카오</b> 또는 <b>이메일(${esc(em)})</b>로 들어올 수 있어요` : k ? `<b>카카오</b>로 가입하셨어요. 새 주소에서도 <b>카카오로 로그인</b>해 주세요` : `<b>이메일(${esc(em)})</b>로 가입하셨어요. 새 주소에서도 카카오 말고 <b>이메일과 비밀번호로 로그인</b>해 주세요`;
  $("mvWho").innerHTML = `🔑 ${nick}${how}.`; $("mvWho").hidden = false;
}
const moveLater = () => { try { localStorage.setItem(MOVE_KEY, String(Date.now())); } catch { /* 다음에 */ } $("moveDialog").close(); };
$("mvLater").addEventListener("click", moveLater);
$("moveDialog").addEventListener("cancel", (e) => { e.preventDefault(); moveLater(); });
// v296: 로그인한 채로 새 주소로 (같은 창에서 이동 — 기다리는 동안 새 창이 막히지 않게)
$("mvGo").addEventListener("click", async (e) => {
  if (!AUTH.user || AUTH.offline) { setTimeout(() => $("moveDialog").close(), 300); return; }
  e.preventDefault();
  const b = $("mvGo"); if (b.dataset.busy) return; b.dataset.busy = "1"; b.textContent = "옮기는 중…";
  location.href = await sync.moveTo(b.href);
});
setTimeout(maybeMove, 1600);

// ---------- 앱을 켤 때 중요한 소식 팝업 ----------
const NEWS_KEY = "kbc-news-seen";
let newsNow = null;
async function maybeNews() {
  if (PEEK || !AUTH.user || AUTH.offline || OLD_HOST) return; // 예전 주소에서는 이사 안내만
  let n; try { n = await sync.latestPopup(); } catch { return; }
  if (!n) return;
  try { if (localStorage.getItem(NEWS_KEY) === n.id) return; } catch { return; }
  if (document.querySelector("dialog[open]")) return;
  newsNow = n;
  $("newsTitle").textContent = n.title || "새 소식";
  const txt = plainText(n.body || "").trim();
  $("newsBody").textContent = txt.length > 220 ? txt.slice(0, 220) + "…" : txt;
  $("newsDialog").showModal();
}
function newsDone() { try { if (newsNow) localStorage.setItem(NEWS_KEY, newsNow.id); } catch { /* 다음에 */ } $("newsDialog").close(); }
$("newsOk").addEventListener("click", newsDone);
$("newsMore").addEventListener("click", () => { const id = newsNow?.id; newsDone(); if (id) openPost(id); });
$("newsDialog").addEventListener("cancel", (e) => { e.preventDefault(); newsDone(); });

// ---------- 서버 사용량 알림 (관리자만) ----------
const usePct = (n, max) => Math.round((1000 * (+n || 0)) / (+max || 1)) / 10; /* 소수점 한 자리 */
async function checkUsage() {
  let u; try { u = await sync.adminUsage(); } catch { return; }
  try { localStorage.setItem("kbc:usageDay", localDay()); } catch {}
  if (!u) return;
  const f = usePct(u.files, u.files_max), d = usePct(u.db, u.db_max), top = Math.max(f, d);
  if (top < 70) return;
  const what = f >= d ? `사진 공간을 ${f}% 썼어요 (${fmtSize(u.files)} / ${gbTxt(u.files_max)})` : `기록 공간을 ${d}% 썼어요 (${fmtSize(u.db)} / ${gbTxt(u.db_max)})`;
  const band = $("usageBand");
  band.classList.toggle("hot", top >= 90);
  $("usageText").textContent = `⚠️ 서버 ${what}${top >= 90 ? " · 곧 가득 차요" : ""}`;
  band.hidden = false;
}
$("usageClose").addEventListener("click", () => ($("usageBand").hidden = true));
$("usageText").addEventListener("click", () => { $("usageBand").hidden = true; openAdmin(); });

// ---------- 바탕화면에 고정하기 안내 (카드뉴스) ----------
// 바탕화면 아이콘(앱)으로 연 게 아니면, 휴대폰에서 처음 한 번만 보여 줌. 닫으면 다시 저절로 뜨지 않음
const A2_KEY = "kbc:a2hsSeen";
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const a2Os = () => (/android/i.test(navigator.userAgent) ? "and" : /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "pc");
let a2 = { os: "ios", at: 0 };
function a2Cards() { return [...$("a2Wrap").querySelectorAll(`.a2c[data-os="${a2.os}"]`)]; }
function a2Paint() {
  const all = $("a2Wrap").querySelectorAll(".a2c"), cs = a2Cards();
  const sc = $("a2Wrap").clientWidth / 540;
  all.forEach((c) => { c.hidden = true; c.style.transform = `scale(${sc})`; });
  cs[a2.at].hidden = false;
  [...$("a2Tabs").children].forEach((b) => b.classList.toggle("on", b.dataset.os === a2.os));
  $("a2Dots").innerHTML = cs.map((_, i) => `<i class="${i === a2.at ? "on" : ""}"></i>`).join("");
  $("a2Prev").disabled = a2.at === 0;
  $("a2Next").textContent = a2.at === cs.length - 1 ? "다 했어요" : "다음";
  $("a2Now").hidden = !a2Prompt || a2.os === "ios"; // v540: 안드로이드·컴퓨터 크롬은 단추 하나로 바로 설치
  // v540: 네이버·카카오톡·인스타 앱 안에서 열면 홈 화면 아이콘이 그 앱을 거쳐 열려요 → 크롬(아이폰은 사파리)으로 열도록
  const ia = A2_INAPP(), box = $("a2InApp");
  box.hidden = !ia;
  if (ia) box.innerHTML = `<b>지금 ${ia} 앱 안에서 열려 있어요</b><span>${/android/i.test(navigator.userAgent) ? "크롬에서 열어야 바나나북코드 앱으로 바로 깔려요" : "오른쪽 아래 ⋯(또는 공유) → <b>Safari로 열기</b> 를 누른 뒤 따라 해 주세요"}</span>${/android/i.test(navigator.userAgent) ? `<button type="button" id="a2Chrome">크롬으로 열기</button>` : ""}`;
}
const A2_INAPP = () => { const u = navigator.userAgent; return /NAVER\(inapp|NAVER/i.test(u) && !/Whale/i.test(u) ? "네이버" : /KAKAOTALK/i.test(u) ? "카카오톡" : /Instagram/i.test(u) ? "인스타그램" : /FBAN|FBAV/i.test(u) ? "페이스북" : /Line\//i.test(u) ? "라인" : /DaumApps/i.test(u) ? "다음" : ""; };
document.addEventListener("click", (e) => { if (!e.target.closest("#a2Chrome")) return; // 안드로이드: 크롬으로 이 주소 열기
  location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.href)};end`; });
// v540: 크롬이 「설치할 수 있어요」를 알려 주면 받아 두었다가 「지금 바로 설치하기」에 써요
let a2Prompt = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); a2Prompt = e; if ($("a2Dialog").open) a2Paint(); });
addEventListener("appinstalled", () => { a2Prompt = null; if ($("a2Dialog").open) closeA2(); toast("바탕화면에 바나나북코드가 생겼어요 🍌"); });
$("a2Now").addEventListener("click", async () => {
  const p = a2Prompt; if (!p) return;
  try { await p.prompt(); const r = await p.userChoice; if (r?.outcome === "accepted") { a2Prompt = null; closeA2(); } } catch { /* 안내대로 */ }
  a2Paint();
});
function openA2(os) { a2 = { os: os || a2Os(), at: 0 }; $("a2Dialog").showModal(); a2Paint(); }
function closeA2() { $("a2Dialog").close(); try { localStorage.setItem(A2_KEY, "1"); } catch {} }
// v540: 네이버·카카오톡 등 앱 안에서 열렸으면(그 앱 아이콘으로 들어온 사람 포함) 홈 위에 띠 — 하루 한 번, 「다시 보지 않기」
const IA_KEY = "kbc:iaBand";
function paintIaBand() {
  const ia = A2_INAPP(), b = $("iaBand"); if (!b) return;
  let st = {}; try { st = JSON.parse(localStorage.getItem(IA_KEY) || "{}"); } catch { /* 없음 */ }
  b.hidden = !ia || PEEK || st.never || st.day === localDay();
  if (!b.hidden) $("iaWhere").textContent = ia;
}
$("iaHow").addEventListener("click", () => { openA2(a2Os()); });
$("iaNo").addEventListener("click", () => { try { localStorage.setItem(IA_KEY, JSON.stringify({ never: true })); } catch { /* 없음 */ } $("iaBand").hidden = true; });
$("iaBand").addEventListener("click", (e) => { if (e.target.closest("button")) return; openA2(a2Os()); });
setTimeout(() => { paintIaBand(); if (!$("iaBand").hidden) try { localStorage.setItem(IA_KEY, JSON.stringify({ day: localDay() })); } catch { /* 없음 */ } }, 0);
function maybeA2() {
  if (OLD_HOST) return; // 예전 주소는 홈 화면에 새로 깔지 않게
  if (PEEK || isStandalone() || !/iphone|ipad|ipod|android/i.test(navigator.userAgent)) return;
  try { if (localStorage.getItem(A2_KEY)) return; } catch { return; }
  if (document.querySelector("dialog[open]")) return;
  openA2();
}
$("a2Tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-os]"); if (b) { a2 = { os: b.dataset.os, at: 0 }; a2Paint(); } });
$("a2Prev").addEventListener("click", () => { if (a2.at > 0) { a2.at--; a2Paint(); } });
$("a2Next").addEventListener("click", () => { if (a2.at < a2Cards().length - 1) { a2.at++; a2Paint(); } else closeA2(); });
$("a2Close").addEventListener("click", closeA2);
$("a2Dialog").addEventListener("cancel", (e) => { e.preventDefault(); closeA2(); });
// 옆으로 밀어서 넘기기
{ let x0 = null; $("a2Wrap").addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  $("a2Wrap").addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (dx < -40) $("a2Next").click(); else if (dx > 40 && a2.at > 0) $("a2Prev").click(); }); }
$("setA2hs").addEventListener("click", () => { $("settingsDialog").close("away"); openA2(); });

// ---------- 연산 프린트 ----------
// 문제는 math.js 가 문제지 번호로 만들어요 (같은 번호 = 같은 문제). 처음 열 때만 불러옴
let WSM = null;
const wsLoad = async () => (WSM ||= await import("./math.js"));
const WS_GRADE_KEY = "kbc:wsGrade";
let wsSel = null; // { id, mode, count, ans }
let wsLast = null; // { id, mode, count, ans } — '다른 문제'용
let wsCur = null; // 지금 미리보기에 띄운 문제지 { id, n } — 인쇄 기록용
function wsDefaultGrade() {
  const saved = localStore.getItem(WS_GRADE_KEY); if (saved) return saved;
  const k = kids.find((x) => x.id === activeKid); const i = k ? gradeIdx(k) : -1;
  return i >= 5 && i <= 10 ? `E${i - 4}` : i >= 11 && i <= 13 ? `M${i - 10}` : i >= 14 && i <= 16 ? "H1" : "E1";
}
let wsGrade = null;
function paintWs() {
  const M = WSM;
  // 초등 / 중등 / 고등을 먼저 고르고, 그 안에서 학년(고등은 과목)
  const lv = (wsGrade || "E1")[0];
  $("wsGrades").innerHTML = `<div class="ws-lv">${[["E", "초등"], ["M", "중등"], ["H", "고등"]].map(([k, t]) => `<button type="button" data-lv="${k}" aria-pressed="${k === lv}">${t}</button>`).join("")}</div>
    <div class="ws-gr" role="radiogroup" aria-label="학년">${M.CURRICULUM.filter((g) => g.g[0] === lv).map((g) => `<button type="button" role="radio" data-g="${g.g}" aria-checked="${g.g === wsGrade}">${g.g[0] === "H" ? g.label : `${g.g.slice(1)}학년`}</button>`).join("")}</div>`;
  const gr = M.CURRICULUM.find((g) => g.g === wsGrade) || M.CURRICULUM[0];
  $("wsUnits").innerHTML = gr.units.map((u) => `
    <section class="ws-unit"><h4>${esc(u.name)}${u.sem ? `<small>${u.sem}학기</small>` : ""}</h4>
      <ul class="ws-steps">${u.steps.map((st) => `<li><button type="button" data-id="${st.id}"><span class="no">${M.circ(st.no)}</span><span class="t">${esc(st.title)}</span><small>${st.n}문제${st.v ? " · 세로셈" : ""}</small></button></li>`).join("")}</ul>
    </section>`).join("");
}
async function openWs() {
  try { await wsLoad(); } catch { toast("연산 프린트를 불러오지 못했어요. 인터넷을 확인해 주세요."); return; }
  wsGrade ||= wsDefaultGrade();
  paintWs();
  $("wsPage").showModal();
}
$("wsOpen").addEventListener("click", openWs);
// ---------- v461: QR 프린트 — 바코드 없는 책(ORT · v469 엘리펀앤피기 · Mr. Men · Little Miss)에 붙일 QR 스티커 ----------
// QR 안에는 https://www.bananabookcode.com/?qr=O2-06 처럼 책 번호만 들어가요. 앱 스캐너·폰 카메라 둘 다 돼요.
let ortList = null, qrStage = null, qrSer = null; // v462: 시리즈(ORT) 먼저 → 단계
let serQr = null; // v469: 엘리펀앤피기 · Mr. Men · Little Miss (단계 없음)
const QR_N = 50; // A4 한 장 5×10칸
const QR_ST = ["1", "1+", "2", "3", "4", "5", "6", "7", "8", "9", "10+", "11+", "12+"];
const qrStLabel = (st) => (st === "10+" || st === "11+" || st === "12+" ? `${st.slice(0, 2)}단계` : `${st}단계`);
async function ortLoad() { ortList ||= (await import("./ortqr.js")).ORT; return ortList; }
async function serLoad() { serQr ||= (await import("./serqr.js")).SER; return serQr; }
const ortTkey = (t) => String(t || "").toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/[^0-9a-z가-힣]/g, ""); // 서버 rx_tkey와 같게
async function openQrBook(code) {
  let b, def = null;
  try {
    if (/^O/.test(code)) b = (await ortLoad()).find((x) => x[0] === code);
    else for (const d of Object.values(await serLoad())) { const x = d.books.find((y) => y[0] === code); if (x) { b = x; def = d; break; } }
  } catch { toast("인터넷을 확인해 주세요"); return; }
  if (!b) { toast("모르는 QR이에요. 바나나북코드에서 뽑은 QR인지 확인해 주세요", 3200); return; }
  const [, st, short, full, series, isbn, cover] = b;
  if (!AUTH.user || PEEK) { toast(`${def ? def.short : `ORT ${st}`} · ${short} — 로그인하면 바로 기록할 수 있어요`, 3200); return; }
  // 이미 기록한 책이면 그 기록을 열어요 (바코드 번호 · 같은 이름(잠수네에서 가져온 기록 포함) · ORT는 단계까지)
  const tk = ortTkey(full), stRe = def ? null : new RegExp(`stage\\s*${st.replace("+", "\\+")}(?![0-9])`, "i");
  const r = (isbn && records.find((x) => x.isbn === isbn)) || records.find((x) => ortTkey(x.title) === tk && (!stRe || !x.series || stRe.test(x.series)));
  if (r) { r.done ? startReread(r, true) : openRecord({ existing: r, pick: true }); return; }
  const au = def ? def.authors : ["Roderick Hunt"], pub = def ? def.publisher : "Oxford University Press";
  openRecord({ isbn: isbn || null, book: { title: full, series, authors: au, publisher: pub, cover: cover || "" }, pick: true });
}
async function openQrPage() {
  try { await Promise.all([ortLoad(), serLoad()]); } catch { toast("QR 프린트를 불러오지 못했어요. 인터넷을 확인해 주세요."); return; }
  $("qrStages").innerHTML = QR_ST.map((st) => `<button type="button" role="radio" data-st="${st}" aria-checked="${st === qrStage}">${qrStLabel(st)}</button>`).join("");
  $("qrSeries").innerHTML = `<button type="button" role="radio" data-ser="ort" aria-checked="false">ORT</button>`
    + Object.entries(serQr).map(([k, d]) => `<button type="button" role="radio" data-ser="${k}" aria-checked="false">${esc(d.name)}</button>`).join("");
  qrSer = null; qrStage = null; qrPaintSer();
  $("qrPage").showModal();
}
function qrPaintSer() {
  [...$("qrSeries").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.ser === qrSer)));
  $("qrStages").hidden = qrSer !== "ort";
  [...$("qrStages").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.st === qrStage)));
  if (qrSer && qrSer !== "ort") { paintQr(); return; } // 단계가 없는 시리즈는 바로 시트
  if (!qrStage) { qrSeq++; $("qrInfo").textContent = qrSer ? "단계를 골라 주세요" : "시리즈를 골라 주세요"; $("qrSheets").innerHTML = ""; }
}
let qrSeq = 0;
const qrReady = () => qrSer && (qrSer !== "ort" || qrStage);
async function paintQr() {
  const my = ++qrSeq, def = qrSer === "ort" ? null : serQr[qrSer];
  const books = def ? def.books : ortList.filter((b) => b[1] === qrStage);
  const tag = (b) => (def ? `${def.short} ${+b[0].slice(-2)}` : `ORT ${b[1]}`);
  [...$("qrStages").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.st === qrStage)));
  $("qrInfo").textContent = `${def ? def.name : `ORT ${qrStLabel(qrStage)}`} ${books.length}권 · A4 ${Math.ceil(books.length / QR_N)}장`;
  $("qrSheets").innerHTML = `<p class="muted">QR 만드는 중…</p>`;
  const svgs = await Promise.all(books.map((b) => WSM_QR(`https://www.bananabookcode.com/?qr=${b[0]}`)));
  if (my !== qrSeq) return;
  const pages = [];
  for (let i = 0; i < books.length; i += QR_N) pages.push(books.slice(i, i + QR_N).map((b, j) => `<div class="qr-cell">${svgs[i + j]}<b>${esc(b[2])}</b><small>${esc(tag(b))}</small></div>`).join(""));
  $("qrSheets").innerHTML = pages.map((p) => `<div class="ws-sc"><div class="qr-page">${p}</div></div>`).join("");
  $("qrSheets").style.setProperty("--s", String(Math.min(1, ($("qrSheets").clientWidth || 360) / 794)));
}
async function WSM_QR(text) { await wsLoad(); return WSM.qrSvg(text); }
$("qrOpen").addEventListener("click", openQrPage);
$("qrClose").addEventListener("click", () => $("qrPage").close());
$("qrSeries").addEventListener("click", (e) => { const b = e.target.closest("[data-ser]"); if (!b) return; qrSer = qrSer === b.dataset.ser ? null : b.dataset.ser; qrStage = null; qrPaintSer(); });
$("qrStages").addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (!b || b.dataset.st === qrStage) return; qrStage = b.dataset.st; paintQr(); });
$("qrPrint").addEventListener("click", () => { if (!qrReady()) { toast("시리즈와 단계를 먼저 골라 주세요"); return; } document.body.classList.add("printing-qr"); window.print(); });
$("qrPage").addEventListener("close", () => document.body.classList.remove("printing-qr"));
addEventListener("afterprint", () => document.body.classList.remove("printing-qr"));
// 폰 기본 카메라로 찍어서 들어온 경우 (?qr=O2-06)
{ const qc = PARAMS.get("qr"); if (qc) { history.replaceState(null, "", location.pathname + location.hash); setTimeout(() => openQrBook(qc), 700); } }
$("wsClose").addEventListener("click", () => $("wsPage").close());
$("wsGrades").addEventListener("click", (e) => {
  const l = e.target.closest("[data-lv]");
  if (l) { if (wsGrade[0] !== l.dataset.lv) { wsGrade = l.dataset.lv + "1"; localStore.setItem(WS_GRADE_KEY, wsGrade); paintWs(); } return; }
  const b = e.target.closest("[data-g]"); if (!b) return;
  wsGrade = b.dataset.g; localStore.setItem(WS_GRADE_KEY, wsGrade); paintWs();
});
const wsSeg = (id, attr, val) => [...$(id).children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset[attr] === String(val))));
$("wsUnits").addEventListener("click", (e) => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  const st = WSM.stepOf(b.dataset.id);
  wsSel = { id: st.id, mode: wsSel?.id === st.id ? wsSel.mode : "h", count: wsSel?.count || 1, ans: wsSel?.ans || false };
  $("wsOptKick").textContent = `${WSM.kickOf(st)} · ${st.total}단계 중 ${st.no}단계`;
  $("wsOptTitle").textContent = `${st.no}) ${st.title}`;
  $("wsModeWrap").hidden = !st.v;
  wsSeg("wsMode", "m", wsSel.mode); paintWsCount();
  $("wsWithAns").checked = wsSel.ans;
  $("wsOpt").showModal();
});
$("wsMode").addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (b && wsSel) { wsSel.mode = b.dataset.m; wsSeg("wsMode", "m", wsSel.mode); } });
// 장 수: 1·2·3장 또는 직접 (1~20장)
function paintWsCount() {
  const custom = wsSel.custom || ![1, 2, 3].includes(wsSel.count);
  wsSeg("wsCount", "n", custom ? "c" : wsSel.count);
  $("wsCntBox").hidden = !custom;
  $("wsCntIn").value = wsSel.count;
}
$("wsCount").addEventListener("click", (e) => {
  const b = e.target.closest("[data-n]"); if (!b || !wsSel) return;
  if (b.dataset.n === "c") { wsSel.custom = true; if (wsSel.count < 4) wsSel.count = 4; }
  else { wsSel.custom = false; wsSel.count = Number(b.dataset.n); }
  paintWsCount();
});
const wsClamp = (n) => Math.max(1, Math.min(20, Math.round(Number(n) || 1)));
$("wsCntBox").addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (b && wsSel) { wsSel.count = wsClamp(wsSel.count + Number(b.dataset.d)); $("wsCntIn").value = wsSel.count; } });
$("wsCntIn").addEventListener("input", () => { if (wsSel && $("wsCntIn").value) wsSel.count = wsClamp($("wsCntIn").value); });
$("wsCntIn").addEventListener("change", () => { if (wsSel) { wsSel.count = wsClamp($("wsCntIn").value); $("wsCntIn").value = wsSel.count; } });
$("wsWithAns").addEventListener("change", () => { if (wsSel) wsSel.ans = $("wsWithAns").checked; });
// v431: 연산 학습지는 로그인한 사람만 · 뽑을 때 바나나 1개 이상 있는지 보고, 인쇄할 때 -1 (다시 뽑기도 -1 · 번호로 열기는 무료)
async function wsCan(what = "연산 학습지") {
  if (!AUTH.user || PEEK) { toast(`로그인하면 ${what}를 뽑을 수 있어요`, 3000); return false; }
  if (sync.amAdmin()) return true;
  let t = 0; try { t = await sync.myBananaTotal(); } catch { toast("인터넷 연결을 확인해 주세요"); return false; }
  if (t < 1) { bnNeed(1, t, `${what}를 뽑으려면`); return false; }
  return true;
}
$("wsGo").addEventListener("click", async () => {
  if (!wsSel) return;
  if (!(await wsCan())) return;
  $("wsOpt").close();
  wsLast = { ...wsSel };
  wsShow(Array.from({ length: wsSel.count }, () => WSM.makeCode(wsSel.id, wsSel.mode === "v")), wsSel.ans);
});
async function wsShow(codes, withAns, free = false) {
  const M = WSM;
  const sheets = codes.map((c) => M.makeSheet(c)).filter(Boolean);
  if (!sheets.length) { toast("문제지 번호를 다시 확인해 주세요"); return; }
  wsCur = { id: M.parseCode(sheets[0].code)?.id || "", n: sheets.length, free, paid: false, tok: crypto.randomUUID?.() || String(Date.now()) + Math.random(), label: $("wsOptTitle")?.textContent || "" };
  if (AUTH.user && !PEEK) sync.wsLogAdd("make", wsCur.id, wsCur.n);
  const qrs = await Promise.all(sheets.map((sh) => M.qrSvg(`${location.origin}/ws.html?c=${sh.code}`)));
  const pages = sheets.map((sh, i) => M.sheetHtml(sh, qrs[i]));
  if (withAns) pages.push(M.answerPageHtml(sheets));
  $("wsSheets").innerHTML = pages.map((p) => `<div class="ws-sc">${p}</div>`).join("");
  if (!$("wsPrev").open) $("wsPrev").showModal();
  wsScale();
}
function wsScale() {
  const w = $("wsSheets").clientWidth || 360;
  $("wsSheets").style.setProperty("--s", String(Math.min(1, w / 794)));
}
addEventListener("resize", () => { if ($("wsPrev").open) wsScale(); });
$("wsPrevClose").addEventListener("click", () => $("wsPrev").close());
$("wsRe").addEventListener("click", async () => {
  if (wsLast?.hj) { // v539: 한자 (이어서 뽑기는 오늘 나올 글자가 정해져 있어요)
    if (wsLast.seqOnly) { toast("매일 이어서 뽑기는 오늘 나올 글자가 정해져 있어요. 무작위로 바꾸면 다른 문제가 나와요", 3200); return; }
    if (!(await wsCan("한자 학습지"))) return; hjShow(hjCodes(wsLast), wsLast.ans); return;
  }
  if (!wsLast) { toast("단계를 골라 새로 뽑아 주세요"); return; }
  if (!(await wsCan())) return;
  wsShow(Array.from({ length: wsLast.count }, () => WSM.makeCode(wsLast.id, wsLast.mode === "v")), wsLast.ans);
});
// v489: 메뉴·공유로 인쇄해도 세요 (문제지가 열려 있을 때 인쇄 창이 뜨면 · 단추로 누른 것과 겹치면 한 번만)
let wsPrintAt = 0;
addEventListener("beforeprint", () => { if ($("wsPrev")?.open) { hjCommit(); hjPfPrint(); } if (Date.now() - wsPrintAt < 3000) return; if ($("wsPrev")?.open && AUTH.user && !PEEK && wsCur) { wsPrintAt = Date.now(); sync.wsLogAdd("print", wsCur.id, wsCur.n); } });
$("wsPrint").addEventListener("click", () => {
  document.body.classList.add("printing-ws");
  wsPrintAt = Date.now();
  if (AUTH.user && !PEEK && wsCur) sync.wsLogAdd("print", wsCur.id, wsCur.n);
  hjCommit(); // v539: 한자 이어서 뽑기 진도
  hjPfPrint(); // v549: 한자 포트폴리오
  window.print(); // 누른 순간 바로 불러야 아이폰이 "자동 프린트 차단"을 띄우지 않아요
  const c = wsCur; // v431: 인쇄할 때 바나나 -1 (뽑은 묶음마다 한 번 · 번호로 연 문제지는 무료)
  if (c && !c.free && !c.paid && AUTH.user && !PEEK && c.kind === "한자 학습지") { // v550: 한자 학습지는 하루에 1개만
    c.paid = true;
    sync.hjCharge("print").then((r) => { if (r?.paid) { toast(`<span class="bn-toast">${BN_SVG}−1 · 한자 학습지 · 오늘은 더 안 빠져요</span>`, 2600, true); bnLoad(); } }).catch(() => { c.paid = false; });
  } else if (c && !c.free && !c.paid && AUTH.user && !PEEK) {
    c.paid = true;
    sync.wsCharge(c.tok, `${c.label}${c.n > 1 ? ` ${c.n}장` : ""}`).then((r) => { if (r?.paid) { toast(`<span class="bn-toast">${BN_SVG}−1 · ${c.kind || "연산 학습지"}</span>`, 2600, true); bnLoad(); } }).catch(() => { c.paid = false; });
  }
});
$("wsPrev").addEventListener("close", () => document.body.classList.remove("printing-ws"));
$("wsCodeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = $("wsCodeIn").value.trim().toUpperCase();
  if (/^HJ/.test(code)) { $("hjCodeIn").value = code; $("hjCodeForm").requestSubmit(); return; } // v539: 한자 번호
  if (!WSM.parseCode(code)) { toast("문제지 번호를 다시 확인해 주세요 (예: E31A2-K4PX)"); return; }
  const c = WSM.parseCode(code);
  wsLast = { id: c.id, mode: c.vertical ? "v" : "h", count: 1, ans: true };
  wsShow([code], true, true); // v431: 번호로 다시 연 문제지는 무료
});

// ---------- v539: 한자 프린트 (한국어문회 8급~5급) — 미리보기·인쇄·바나나는 연산 프린트(wsPrev)를 같이 씀 ----------
let HJM = null;
const hjLoad = async () => { HJM ||= await import("./hanja.js"); HJM.loadFont(); return HJM; };
const HJ_KEY = "kbc:hjOpt";
let hjSel = null; // { lv, range, type, count, ans }
function hjDefault() {
  try { const o = JSON.parse(localStore.getItem(HJ_KEY) || "null"); if (o && o.lv) return o; } catch {}
  return { lv: "8", range: "N", type: "H", count: 1, ans: true, mode: "seq" };
}
// v539: 매일 이어서 뽑기 진도 — 아이별 { "아이id|72NE": { s 바퀴 씨앗, p 다음 자리, c 몇 바퀴째, d 뽑은 장 수 } }
const HJP_KEY = "kbc:hjProg";
let hjKid = null, hjProg = {};
try { hjProg = JSON.parse(localStore.getItem(HJP_KEY) || "{}") || {}; } catch { hjProg = {}; }
const hjpKey = (kid, o) => `${kid || "-"}|${o.lv}${o.range}${o.type}`;
const hjpSave = () => { try { localStore.setItem(HJP_KEY, JSON.stringify(hjProg)); } catch {} };
async function hjpPull() {
  const rows = await sync.hjProgGet(); if (!rows) return;
  for (const r of rows) { const k = `${r.kid_id}|${r.k}`, a = hjProg[k]; if (!a || (r.v?.d || 0) > (a.d || 0)) hjProg[k] = r.v; }
  hjpSave(); if ($("hjPage").open) paintHj();
}
const hjpGet = (o) => hjProg[hjpKey(hjKid, o)] || null;
// 이번에 뽑을 장들의 번호와, 인쇄하면 저장할 다음 진도
function hjSeqPlan(o, count) {
  const H = HJM, n = H.seqPool(o.lv, o.range, o.type).length, per = H.seqPer(o.lv, o.range, o.type);
  let st = { ...(hjpGet(o) || { s: H.newSeed(), p: 0, c: 1, d: 0 }) };
  const codes = [];
  for (let i = 0; i < count; i++) {
    codes.push(H.seqCode(o.lv, o.range, o.type, st.s, st.p));
    st.d++; st.p += per;
    if (st.p >= n) st = { s: H.newSeed(), p: 0, c: st.c + 1, d: st.d }; // 한 바퀴 끝 → 다시 섞어서
  }
  return { codes, next: st, key: hjpKey(hjKid, o) };
}
const hjSave = () => { try { localStore.setItem(HJ_KEY, JSON.stringify(hjSel)); } catch {} };
function paintHj() {
  const H = HJM, o = hjSel, ty = H.typeOf(o.type);
  const canW = true, prac = H.writePractice(o.lv); // v539: 8급~7급도 한자 쓰기(연습용)
  const kidsList = kids.filter((k) => !k.adult);
  if (!kidsList.some((k) => k.id === hjKid)) hjKid = (kidsList.find((k) => k.id === activeKid) || kidsList[0])?.id || null;
  $("hjKids").hidden = kidsList.length < 1;
  $("hjKids").innerHTML = kidsList.map((k) => `<button type="button" role="radio" data-kid="${k.id}" aria-checked="${k.id === hjKid}">${esc(k.nick)}</button>`).join("");
  $("hjLv").innerHTML = H.LEVELS.map((l) => `<button type="button" role="radio" data-lv="${l.k}" aria-checked="${l.k === o.lv}">${l.name}</button>`).join("");
  // 8급은 주제, 7급Ⅱ부터는 이 급수 새 한자 / 이 급수까지 전체
  if (o.lv === "8") { if (o.range === "A") o.range = "N"; }
  else if (o.range !== "A") o.range = "N";
  $("hjRangeLab").textContent = o.lv === "8" ? "주제" : "범위";
  $("hjRange").className = o.lv === "8" ? "hj-topics" : "seg small";
  $("hjRange").innerHTML = o.lv === "8"
    ? H.TOPICS.map((t) => `<button type="button" role="radio" data-r="${t.k}" aria-checked="${t.k === o.range}">${t.name} <small>${H.pool("8", t.k).length}자</small></button>`).join("")
    : `<button type="button" role="radio" data-r="N" aria-checked="${o.range === "N"}">이 급수 새 한자 <small>${H.pool(o.lv, "N").length}자</small></button><button type="button" role="radio" data-r="A" aria-checked="${o.range === "A"}">이 급수까지 전체 <small>${H.pool(o.lv, "A").length}자</small></button>`;
  $("hjTypes").innerHTML = H.TYPES.map((t) => `<button type="button" role="radio" data-t="${t.k}" aria-checked="${t.k === o.type}"><b>${t.name}</b><small>${t.write && prac ? t.subP : t.sub}</small></button>`).join("");
  const t2 = H.typeOf(o.type);
  $("hjCntWrap").hidden = !!t2.all;
  const isM = o.type === "M"; // v539: 모의시험은 그 급수 전체에서 어문회 출제기준대로
  $("hjModeWrap").hidden = !!t2.all || isM;
  $("hjRange").hidden = isM; $("hjRangeLab").hidden = isM;
  [...$("hjMode").children].forEach((x) => x.setAttribute("aria-checked", String(x.dataset.m === (o.mode || "seq"))));
  [...$("hjCount").children].forEach((x) => x.setAttribute("aria-checked", String(Number(x.dataset.n) === o.count)));
  $("hjAnsWrap").hidden = !!t2.noAns;
  $("hjWithAns").checked = o.ans;
  const pool = o.type === "W" ? H.writePool(o.lv, o.range).length : H.pool(o.lv, o.range).length;
  const per = o.type === "M" ? H.makeSheet(H.makeCode(o.lv, o.range, "M")).qs.length : Math.min(t2.per, pool * 2);
  $("hjSum").textContent = t2.all ? `${H.rangeLabel(o.lv, o.range)} ${pool}자 · A4 ${Math.ceil(pool / 50)}장`
    : `${o.type === "W" && !prac ? "쓰기 한자" : H.rangeLabel(o.lv, o.range)} ${pool}자에서 ${o.type === "T" ? `${Math.min(8, pool)}자` : `${per}문제`} × ${o.count}장`;
  // 이어서 뽑기 진도
  if (isM) $("hjSum").textContent = `${H.levelOf(o.lv).name} 전체 ${H.pool(o.lv, "A").length}자 · 어문회 출제기준 ${per}문제 · 낱말 독음·뜻풀이·필순 등 실제 유형 × ${o.count}회`;
  const pg = hjpGet(o), seq = (o.mode || "seq") === "seq" && !t2.all && !isM, sp = H.seqPer(o.lv, o.range, o.type);
  const kn = kids.find((k) => k.id === hjKid)?.nick || "";
  $("hjProg").hidden = !seq;
  if (seq) $("hjProg").innerHTML = pg && pg.d
    ? `${kn ? `<b>${esc(kn)}</b> · ` : ""}${pg.c}바퀴째 · 오늘 <b>${(pg.d || 0) + 1}장째</b> · 이번 바퀴 ${pool}자 중 <b>${Math.min(pool, pg.p)}자</b> 나옴<span class="hj-bar"><i style="width:${Math.min(100, Math.round((pg.p / pool) * 100))}%"></i></span>${pg.p === 0 && pg.c > 1 ? `<small>한 바퀴 끝! 다시 섞어서 시작해요</small>` : ""}<button type="button" class="hj-reset" id="hjReset">처음부터</button>`
    : `${kn ? `<b>${esc(kn)}</b> · ` : ""}첫 장이에요 · 한 장에 ${Math.min(sp, pool)}자씩, ${Math.ceil(pool / Math.max(1, sp))}장이면 ${pool}자를 한 바퀴 다 봐요`;
  void ty;
}
async function openHj() {
  try { await hjLoad(); } catch { toast("한자 프린트를 불러오지 못했어요. 인터넷을 확인해 주세요."); return; }
  hjSel ||= hjDefault();
  paintHj();
  $("hjPage").showModal();
  if (AUTH.user && !PEEK) hjpPull();
}
const hjCodes = (o) => Array.from({ length: HJM.typeOf(o.type).all ? 1 : o.count }, () => HJM.makeCode(o.lv, o.range, o.type));
// 인쇄하면 진도를 저장 (뽑기만 하고 인쇄 안 하면 그대로)
// v549: 한자 포트폴리오 — 신문처럼 처음 쓸 때 '한자' 칸을 만들고, 아이별로 기록 한 줄
function hjEnsureCat() {
  if (catList.some((c) => c.key === "hanja")) return;
  const at = catList.findIndex((c) => c.kind === "note");
  catList.splice(at < 0 ? catList.length : at, 0, { key: "hanja", icon: "language", name: "한자", kind: "time" });
  saveCats(); refreshCats();
}
function hjPfAdd(kid, what, minutes, text) {
  if (!kid || kid === "-") return false;
  hjEnsureCat();
  allJournal.push({ id: uid(), day: localDay(), cat: "hanja", kid, what: String(what).slice(0, 80), minutes: minutes || null, text: text || "" });
  store.setItem(JOURNAL_KEY, JSON.stringify(allJournal)); viewJournal(); render();
  return true;
}
// 한자 학습지를 인쇄하면 그 아이 포트폴리오에 한 줄 (시간은 포트폴리오에서 직접 적어요)
function hjPfPrint() {
  const c = wsCur; if (!c || c.kind !== "한자 학습지" || c.pf || PEEK) return; c.pf = true;
  const kn = kids.find((k) => k.id === hjKid)?.nick || "";
  if (hjPfAdd(hjKid, `${c.label.replace(/^한자 /, "")}${c.n > 1 ? ` ${c.n}장` : ""}`, null, "한자 학습지")) toast(`字 ${esc(kn)} 포트폴리오 「한자」에 적었어요 · 시간은 포트폴리오에서 적어 주세요`, 3200);
}
function hjCommit() {
  const a = wsCur?.adv; if (!a || a.saved) return; a.saved = true;
  hjProg[a.key] = a.next; hjpSave();
  const [kid, k] = a.key.split("|"); if (AUTH.user && !PEEK && kid !== "-") sync.hjProgPut(kid, k, a.next);
}
async function hjShow(codes, withAns, free = false, adv = null) {
  const H = await hjLoad();
  const sheets = codes.map((c) => H.makeSheet(c)).filter(Boolean);
  if (!sheets.length) { toast("문제지 번호를 다시 확인해 주세요"); return; }
  if (sheets.some((sh) => sh.type.k === "T" || sh.type.k === "M") && !(await H.loadStrokes())) toast("획순을 불러오지 못했어요. 획순 없이 보여 드려요", 2600);
  const s0 = sheets[0], step = s0.code.split("-")[0];
  wsCur = { id: step, n: sheets.length, free, paid: false, tok: crypto.randomUUID?.() || String(Date.now()) + Math.random(), label: `한자 ${H.sheetTitle(s0)}`, kind: "한자 학습지", adv };
  if (AUTH.user && !PEEK) sync.wsLogAdd("make", step, sheets.length);
  const qrs = await Promise.all(sheets.map((sh) => (H.hasAnswers(sh) ? WSM_QR(`${location.origin}/hj.html?c=${sh.code}`) : "")));
  const pages = sheets.flatMap((sh, i) => H.sheetPages(sh, qrs[i]));
  if (withAns) pages.push(...H.answerPages(sheets));
  $("wsSheets").innerHTML = pages.map((p) => `<div class="ws-sc">${p}</div>`).join("");
  if (!$("wsPrev").open) $("wsPrev").showModal();
  wsScale();
}
$("hjOpen").addEventListener("click", openHj);
// ---------- v548: 한자 그림 카드 & 한자 게임 — hjcard.html을 창에 띄우고, 아이별 기록은 hj_progress(k="card")에 ----------
const HC_KEY = "kbc:hcard";
let hcSt = {}, hcKid = null;
try { hcSt = JSON.parse(localStore.getItem(HC_KEY) || "{}") || {}; } catch { hcSt = {}; }
const hcSave = () => { try { localStore.setItem(HC_KEY, JSON.stringify(hcSt)); } catch {} };
const hcSend = (m) => $("hcFrame").contentWindow?.postMessage(m, location.origin);
function hcKids() { return [...kids.filter((k) => !k.adult), ...kids.filter((k) => k.adult)].map((k) => ({ id: k.id, nick: k.nick })); } // v562: 엄마도 고를 수 있게 (아이 다음)
async function hcPull() {
  const rows = await sync.hjProgGet(); if (!rows) return;
  for (const r of rows) { if (r.k !== "card") continue; const a = hcSt[r.kid_id]; if (!a || (r.v?.at || 0) > (a.at || 0)) { hcSt[r.kid_id] = r.v; if (r.kid_id === hcKid) hcSend({ t: "hc-state", kid: hcKid, v: r.v }); } }
  hcSave();
}
async function openHc() {
  if (!AUTH.user || AUTH.offline) { toast("한자 그림 카드는 로그인하고 인터넷에 연결돼 있을 때 할 수 있어요", 3000); return; }
  if (!PEEK) { // v550: 계정마다 하루 1개 (처음 열 때)
    let r = null; try { r = await sync.hjCharge("card"); } catch { r = null; }
    if (r && r.ok === false) { bnNeed(r.need || 1, r.total, "한자 그림 카드 & 게임을 하려면"); return; }
    if (r?.paid) { toast(`<span class="bn-toast">${BN_SVG}−1 · 한자 그림 카드 & 게임 · 오늘은 더 안 빠져요</span>`, 2600, true); bnLoad(); }
  }
  const ks = hcKids();
  if (!ks.some((k) => k.id === hcKid)) hcKid = (ks.find((k) => k.id === activeKid) || ks[0])?.id || "-";
  const f = $("hcFrame");
  if (!f.src.includes("/hjcard.html")) f.src = "/hjcard.html"; else hcSend({ t: "hc-init", kids: ks, kid: hcKid, states: hcSt });
  $("hcPage").showModal();
  if (AUTH.user && !PEEK) hcPull();
}
addEventListener("message", (e) => {
  if (e.origin !== location.origin || e.source !== $("hcFrame").contentWindow) return;
  const d = e.data || {};
  if (d.t === "hc-ready") { hcSend({ t: "hc-init", kids: hcKids(), kid: hcKid, states: hcSt }); if (AUTH.user && !PEEK) hcPull(); }
  else if (d.t === "hc-kid") hcKid = d.kid;
  else if (d.t === "hc-save" && d.kid) { hcSt[d.kid] = d.v; hcSave(); if (AUTH.user && !PEEK && d.kid !== "-") sync.hjProgPut(d.kid, "card", d.v); }
  else if (d.t === "hc-close") $("hcPage").close();
  else if (d.t === "hc-pf" && d.kid) { // v549: 오늘의 한자 끝 → 포트폴리오 '한자' 칸
    const kn = kids.find((k) => k.id === d.kid)?.nick || "";
    const ok = !PEEK && hcPfOk(d) && hjPfAdd(d.kid, d.what, Math.max(0, Math.min(600, Math.round(+d.minutes || 0))), d.text || "");
    hcSend({ t: "hc-pf-done", ok });
    if (ok) toast(`字 ${esc(kn)} 포트폴리오 「한자」에 적었어요`, 2600);
  }
});
const hcPfOk = (d) => typeof d.what === "string" && d.what.length <= 80 && kids.some((k) => k.id === d.kid);
$("hcOpen").addEventListener("click", openHc);

$("hjClose").addEventListener("click", () => $("hjPage").close());
$("hjLv").addEventListener("click", (e) => { const b = e.target.closest("[data-lv]"); if (!b || b.dataset.lv === hjSel.lv) return; hjSel.lv = b.dataset.lv; hjSel.range = "N"; hjSave(); paintHj(); });
$("hjRange").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; hjSel.range = b.dataset.r; hjSave(); paintHj(); });
$("hjTypes").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (!b || b.disabled) return; hjSel.type = b.dataset.t; hjSave(); paintHj(); });
$("hjCount").addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (!b) return; hjSel.count = Number(b.dataset.n); hjSave(); paintHj(); });
$("hjWithAns").addEventListener("change", () => { hjSel.ans = $("hjWithAns").checked; hjSave(); });
$("hjGo").addEventListener("click", async () => {
  if (!hjSel || !(await wsCan("한자 학습지"))) return;
  const ty = HJM.typeOf(hjSel.type);
  if ((hjSel.mode || "seq") === "seq" && !ty.all && hjSel.type !== "M") {
    const plan = hjSeqPlan(hjSel, hjSel.count);
    wsLast = { ...hjSel, hj: true, seqOnly: true };
    hjShow(plan.codes, hjSel.ans && !ty.noAns, false, { key: plan.key, next: plan.next });
    return;
  }
  wsLast = { ...hjSel, hj: true };
  hjShow(hjCodes(hjSel), hjSel.ans && !ty.noAns);
});
$("hjKids").addEventListener("click", (e) => { const b = e.target.closest("[data-kid]"); if (!b) return; hjKid = b.dataset.kid; paintHj(); });
$("hjMode").addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (!b) return; hjSel.mode = b.dataset.m; hjSave(); paintHj(); });
$("hjProg").addEventListener("click", (e) => {
  if (!e.target.closest("#hjReset")) return;
  if (!confirm("이 아이의 이 학습지 진도를 처음부터 다시 시작할까요?")) return;
  const k = hjpKey(hjKid, hjSel), z = { s: HJM.newSeed(), p: 0, c: 1, d: 0 }; delete hjProg[k]; hjpSave();
  const [kid, kk] = k.split("|"); if (AUTH.user && !PEEK && kid !== "-") sync.hjProgPut(kid, kk, z);
  paintHj();
});
$("hjCodeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const H = await hjLoad(), c = H.parseCode($("hjCodeIn").value);
  if (!c) { toast("문제지 번호를 다시 확인해 주세요 (예: HJ8NH-K4PX)"); return; }
  wsLast = { lv: c.lv, range: c.range, type: c.type, count: 1, ans: true, hj: true };
  hjShow([c.code], true, true); // 번호로 다시 연 문제지는 무료
});

// ---------- 🔔 새 댓글 알림 (홈 위 종에 안 읽은 개수, 누르면 목록) ----------
// v241: 목록을 열기만 해서는 안 꺼져요. 알림 하나를 눌러 들어가야 그것만 읽음, "모두 읽음"은 한꺼번에
const seenKey = () => "kbc-alert-seen-" + sync.myId();
const readKey = () => "kbc-alert-read-" + sync.myId();
const alKey = (a) => `${a.src}|${a.ref}|${a.created_at}`;
let alerts = [], alSeen = 0, alRead = new Set();
// v299: 하트 알림(lpost·lblog·lrec)은 조용히 — new 표시·빨간 숫자에 안 셈
const AL_QUIET = new Set(["lpost", "lblog", "lrec", "lday"]);
const alNew = (a) => !AL_QUIET.has(a.src) && Date.parse(a.created_at) > alSeen && !alRead.has(alKey(a));
// 하트는 글 하나에 한 줄로 묶음 ("꽌시맘님 외 2명이 하트를 눌렀어요")
function alGroup(list) {
  const out = [], hearts = new Map();
  for (const a of list) {
    if (!AL_QUIET.has(a.src) && a.src !== "nwread") { out.push(a); continue; } // v374: 같이 읽기 알림도 호마다 한 줄로
    const k = a.src + "|" + a.ref, g = hearts.get(k);
    if (g) { if (!g.nicks.includes(a.nick)) g.nicks.push(a.nick); }
    else { const h = { ...a, nicks: [a.nick] }; hearts.set(k, h); out.push(h); }
  }
  return out;
}
function paintBell() {
  const n = alerts.filter(alNew).length;
  $("bellN").hidden = !n; $("bellN").textContent = n > 9 ? "9+" : String(n);
}
function saveAlRead() {
  // 기준 시각보다 옛것·목록에 없는 것은 정리해서 작게 둬요
  const live = new Set(alerts.filter((a) => Date.parse(a.created_at) > alSeen).map(alKey));
  alRead = new Set([...alRead].filter((k) => live.has(k)));
  const arr = [...alRead];
  localStorage.setItem(readKey(), JSON.stringify(arr)); sync.markAlertRead(arr);
}
let alAt = 0; // v350: 마지막으로 알림을 확인한 때
// v428: 평소에는 마지막으로 받은 뒤 생긴 것만 받아 붙여요 (30일치 전체는 처음 · 종을 눌렀을 때만) — 서버 부담 줄이기
let alRaw = null, alFetchAt = 0, alUid = "";
async function checkAlerts(full = false) {
  $("bellBtn").hidden = !sync.myId();
  if (!sync.myId()) return;
  alAt = Date.now();
  try {
    const inc = !full && alRaw && alUid === sync.myId() && Date.now() - alFetchAt < 6 * 3600e3, t0 = Date.now();
    // v350: 알림 · 본 때 · 읽음 · 이웃 — 요청 4개를 하나로
    const { list, seen: srv, read: srvRead, followers: fl } = await sync.alertsBundle(inc ? alFetchAt - 120e3 : Date.now() - 30 * 864e5);
    const k = (x) => `${x.src}|${x.ref}|${x.created_at}|${x.nick || ""}`;
    if (inc) { const had = new Set(alRaw.map(k)), lim = Date.now() - 30 * 864e5;
      alRaw = [...list.filter((x) => !had.has(k(x))), ...alRaw].filter((x) => Date.parse(x.created_at) > lim).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 80); }
    else alRaw = list;
    alFetchAt = t0; alUid = sync.myId();
    followers = new Set(fl);
    alerts = alGroup(alRaw.filter((x) => x.src !== "arty")); // v244: AR 🙏 알림은 안 보여요
    // 다른 기기(휴대폰·컴퓨터)에서 이미 봤으면 여기서도 본 것으로
    alSeen = Math.max(Number(localStorage.getItem(seenKey()) || 0), srv);
    localStorage.setItem(seenKey(), String(alSeen));
    let loc = []; try { loc = JSON.parse(localStorage.getItem(readKey()) || "[]"); } catch { /* 비었어요 */ }
    alRead = new Set([...loc, ...srvRead]);
    paintBell();
    if ($("alertPage").open) paintAlerts();
    if (!npTried) { npTried = true; setTimeout(() => newsPop(0), 2500); } // v566
  } catch { /* 조용히 넘어가요 */ }
}
// v566: 종(🔔)을 한 번도 안 눌러 본 분께 — 확인 안 한 방명록 · 이웃 추가 · 댓글이 있으면 하루 한 번 「새 소식」 창
let npTried = false;
const NP_CMT = new Set(["post", "blog", "rcmt", "ccmt"]);
function newsPop(tries) {
  const uid = sync.myId(); if (!uid || PEEK || AUTH.offline || alSeen) return; // 종을 한 번이라도 눌렀으면 안 띄워요
  const key = `kbc:np:${uid}`, today = localDay(); if (localStorage.getItem(key) === today) return;
  if (document.querySelector("dialog[open]")) { if (tries < 8) setTimeout(() => newsPop(tries + 1), 8000); return; } // 다른 창이 떠 있으면 조금 뒤에
  const nw = alerts.filter(alNew), gb = nw.filter((a) => a.src === "guest"), fo = nw.filter((a) => a.src === "follow"), cm = nw.filter((a) => NP_CMT.has(a.src));
  if (!gb.length && !fo.length && !cm.length) return;
  const who = (l) => { const ns = [...new Set(l.map((a) => a.nick).filter(Boolean))]; return ns.length ? `${esc(ns[0])}님${ns.length > 1 ? ` 외 ${ns.length - 1}명` : ""}` : ""; };
  let d = $("newsPop");
  if (!d) { d = document.createElement("dialog"); d.id = "newsPop"; d.className = "np-dlg"; document.body.append(d);
    d.addEventListener("click", (e) => { const b = e.target.closest("[data-np]"); if (!b) return; localStorage.setItem(key, localDay()); d.close();
      if (b.dataset.np === "gb") openGuest({ uid: sync.myId(), me: true, nick: sync.myNick(), face: sync.myFace?.() || null });
      else if (b.dataset.np === "al") $("bellBtn").click();
      if (b.dataset.np !== "al") { const bb = $("bellBtn"); bb.classList.add("np-hint"); setTimeout(() => bb.classList.remove("np-hint"), 6000); } }); }
  d.innerHTML = `<div class="np-in"><p class="np-t">🔔 확인 안 한 소식이 있어요</p>
    ${gb.length ? `<p class="np-r">📖 방명록에 새 글 <b>${gb.length}개</b><small>${who(gb)}</small></p>` : ""}
    ${fo.length ? `<p class="np-r">💛 나를 이웃으로 추가한 분 <b>${fo.length}명</b><small>${who(fo)} · 서로 이웃을 맺어 보세요</small></p>` : ""}
    ${cm.length ? `<p class="np-r">💬 내 글에 새 댓글 <b>${cm.length}개</b><small>${who(cm)}</small></p>` : ""}
    <p class="np-bell"><span class="np-bi">${ico("bell")}</span><span>앞으로는 화면 오른쪽 위 <b>종(🔔)</b>을 누르면 새 소식을 언제든 볼 수 있어요</span></p>
    <div class="np-b">${gb.length ? `<button type="button" class="btn dark" data-np="gb">방명록 보기</button>` : ""}<button type="button" class="btn ${gb.length ? "" : "dark"}" data-np="al">알림 모두 보기</button><button type="button" class="link-btn np-later" data-np="later">다음에</button></div></div>`;
  d.showModal();
}
// "day:아이id:2026-12-08" → "12월 8일 호수"
const alDayTxt = (ref) => { const [, kid, d] = String(ref).split(":"); const kn = kids.find((k) => k.id === kid)?.nick; return d ? `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일${kn ? " " + kn : ""}` : "내"; };
function alText(a) {
  if (AL_QUIET.has(a.src)) return `<span><b>${esc(a.nicks?.[0] || a.nick || "(알 수 없음)")}</b> 님${a.nicks?.length > 1 ? ` 외 ${a.nicks.length - 1}명` : ""}이 ${a.src === "lpost" ? "내 게시판 글" : a.src === "lblog" ? "내 블로그 글" : a.src === "lday" ? `${alDayTxt(a.ref)} 포트폴리오 기록` : "내 한줄평"}에 ♥를 눌렀어요</span>`;
  if (a.src === "nwread") return `<span><b>${esc(a.nicks?.[0] || a.nick || "(알 수 없음)")}</b> 님${a.nicks?.length > 1 ? ` 외 ${a.nicks.length - 1}집` : ""}이 같은 신문을 같이 읽었어요</span>`; // v374
  if (a.src === "ccmt") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 같이 참여한 글에 댓글을 남겼어요</span>`; // v402: 코너 글 참여자
  if (a.src === "gbw") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님네 아이 글이 올라왔어요${a.body ? ` (${esc(a.body)})` : ""}</span>`; // v402: 글방쪽지 아이 글
  if (a.src === "cnew") return `<span>${a.body ? `<b>${esc(a.body)}</b>에 ` : "참여한 코너에 "}새 글이 올라왔어요</span>`; // v402: body = 코너 이름
  if (a.src === "fb") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 고칠 곳을 알려줬어요</span>`; // v414: 관리자만
  if (a.src === "ca") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 팀방을 신청했어요 · ${esc(a.title || "")}</span>`; // v421: 관리자만
  if (a.src === "tj") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 <b>${esc(a.title || "팀방")}</b>에 참가 신청했어요 · ${esc(a.body || "")}</span>`; // v515: 팀장에게
  if (a.src === "tq") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 <b>${esc(a.title || "팀방")}</b> 그만두기 쪽지를 보냈어요 · ${esc(a.body || "")}</span>`; // v514
  if (a.src === "tqd") { const [kn, st] = String(a.body || "").split("|"); return `<span><b>${esc(a.title || "팀방")}</b> 팀장이 ${esc(kn)} 그만두기를 ${st === "ok" ? "받아 줬어요" : "「다음에」라고 했어요"}</span>`; }
  if (a.src === "tg8") return `<span>내일(${esc(a.body || "")}) <b>${esc(a.title || "팀방")}</b> 대문글 차례예요. 오늘 밤 10시까지 올려 주세요</span>`; // v423
  if (a.src === "tg10") return `<span><b>${esc(a.title || "팀방")}</b> 내일(${esc(a.body || "")}) 대문글이 아직 없어요${a.nick ? ` · ${esc(a.nick)}님 차례` : ""}. 오늘 밤 10시까지 안 올라오면 내일은 모두 결석이에요 · 못 쓰게 되면 팀장님이 순서를 바꿔 주세요</span>`;
  if (a.src === "tg9") return `<span>⚠️ <b>${esc(a.title || "팀방")}</b> ${esc(a.body || "")} 대문글이 올라오지 않았어요${a.nick ? ` · ${esc(a.nick)}님 차례` : ""}</span>`; // v581 // 당사자와 팀장만
  if (a.src === "tstart1") return `<span>내일(${esc(a.body || "")}) <b>${esc(a.title || "팀방")}</b> 팀방이 시작돼요. 내일 만나요!</span>`;
  if (a.src === "tstart0") return `<span>오늘 <b>${esc(a.title || "팀방")}</b> 팀방이 시작했어요! 대문글을 열어 보세요</span>`;
  if (a.src === "tsched") return `<span><b>${esc(a.title || "팀방")}</b> 일정이 바뀌었어요 · ${esc(a.body || "")}</span>`;
  if (a.src === "tabs2") return `<span>⚠️ <b>${esc(a.title || "팀방")}</b> 인증을 2번 빠졌어요 (${esc(a.body || "")}). 한 번 더 빠지면 팀방에서 빠져요 · 못 하는 날은 결석 신청을 미리 해 주세요</span>`; // v559
  if (a.src === "tabs2h") { const [kn, d] = String(a.body || "").split("|"); return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님${kn ? `(${esc(kn)})` : ""}이 <b>${esc(a.title || "팀방")}</b> 인증을 2번 빠졌어요 (${esc(d || "")})</span>`; } // v559: 팀장에게
  if (a.src === "tnote") return `<span>📌 <b>${esc(a.body || "팀방")}</b> 공지가 올라왔어요 · ${esc(a.title || "")}</span>`; // v455
  if (a.src === "tgate") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 대문글을 열었어요 · ${esc(a.title || "")}</span>`;
  if (a.src === "qna") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 질문 게시판에 글을 올렸어요 · ${esc(a.title || "")}</span>`; // v538: 관리자만
  if (a.src === "bnew") return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 새 블로그 글을 올렸어요${a.body ? ` (오늘 ${esc(a.body)}개)` : ""}</span>`; // v488
  if (a.src === "join") return `<span>새 회원 <b>${esc(a.nick || "(별명 없음)")}</b> 님이 들어왔어요</span>`;
  if (a.src === "nick") return `<span><b>${esc(a.nick || "(별명 없음)")}</b> 님이 별명을 변경했어요</span>`; // v346: 관리자만
  return `<span><b>${esc(a.nick || "(알 수 없음)")}</b> 님이 ${a.src === "follow" ? "나를 이웃으로 추가했어요" : a.src === "arty" ? "내가 찾아 적은 AR에 🙏를" : a.src === "guest" ? (a.reply ? "방명록에 답글을" : "내 방명록에 글을") : a.src === "cheer" ? "책 기록에 응원을" : a.src === "rcmt" ? (a.reply ? "같이 댓글 단 기록에 댓글을" : "내 기록에 댓글을") : a.reply ? "내 댓글에 답글을" : `내 ${a.src === "blog" ? "블로그 글" : "글"}에 댓글을`} ${a.src === "follow" ? "" : a.src === "cheer" || a.src === "arty" ? "보냈어요" : "남겼어요"}</span>`;
}
// v428: 읽은 알림(눌러 봤거나 '모두 읽음', 하트는 한 번 본 것)은 접어 두고 '읽은 알림 N개 보기'로
let alShowRead = false;
const alDone = (a) => alRead.has(alKey(a)) || (AL_QUIET.has(a.src) && Date.parse(a.created_at) <= alSeen);
function paintAlerts() {
  const nNew = alerts.filter(alNew).length;
  $("alAll").hidden = !nNew;
  // v450: 최근 7일 알림은 읽어도 그대로(흐리게) 두고, 그보다 오래된 읽은 알림만 접어요
  // v451: 읽은 알림은 최근 것 15개까지만 펼쳐 둠 (관리자처럼 알림이 많은 집)
  const wk = Date.now() - 7 * 864e5, keep = new Set(alerts.filter((a) => alDone(a) && Date.parse(a.created_at) >= wk).sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at)).slice(0, 15));
  const alFold = (a) => alDone(a) && !keep.has(a);
  const AL_TEAM = new Set(["tg8", "tg10", "tstart1", "tstart0", "tsched", "tabs2", "tabs2h", "tj", "tq", "tqd", "tnote"]); // v571: 팀방 알림은 윗줄에 이름·날짜가 다 있어서 아랫줄은 시간만
  const nDone = alerts.filter(alFold).length, shown = alShowRead ? alerts : alerts.filter((a) => !alFold(a));
  $("alList").innerHTML = shown.map((a) => `<li><button type="button" class="al-row${alNew(a) ? " new" : " read"}" data-src="${a.src}" data-ref="${esc(a.ref)}" data-k="${esc(alKey(a))}">
      <span class="al-ic${AL_QUIET.has(a.src) ? " heart" : a.src === "join" || a.src === "nick" ? " join" : ""}">${ico({ blog: "notebook", guest: "book", cheer: "thumb-up", rcmt: "message-circle", follow: "heart", arty: "thumb-up", lpost: "heart", lblog: "heart", bnew: "notebook", lrec: "heart", lday: "heart", join: "user-plus", nick: "pencil", nwread: "news", cnew: "news", gbw: "pencil" }[a.src] || "message-circle")}</span>
      <span class="al-tx">${alText(a)}
        <small>${a.title && !AL_TEAM.has(a.src) ? `「${esc(a.title)}」 · ` : ""}${ago(a.created_at)}</small>${a.body && a.src !== "cnew" && a.src !== "gbw" && !AL_TEAM.has(a.src) ? `<em>${esc(a.body.length > 60 ? a.body.slice(0, 60) + "…" : a.body)}</em>` : ""}</span></button>${a.src === "follow" ? `<button type="button" class="al-fb${follows.has(a.ref) ? " on" : ""}" data-fb="${esc(a.ref)}" data-n="${esc(a.nick || "")}">${follows.has(a.ref) ? "♥ 서로 이웃" : "＋ 서로 이웃 추가"}</button>` : ""}</li>`).join("")
    || `<li class="muted">${nDone ? "최근 7일 동안 새 소식이 없어요" : "최근 30일 동안 새 소식이 없어요"}</li>`;
  if (nDone) $("alList").insertAdjacentHTML("beforeend", `<li class="al-more"><button type="button" class="link-btn" id="alReadTog">${alShowRead ? "지난 알림 접기" : `지난 알림 ${nDone}개 보기`}</button></li>`);
}
$("alList").addEventListener("click", (e) => { if (e.target.closest("#alReadTog")) { alShowRead = !alShowRead; paintAlerts(); } }); // v408
$("bellBtn").addEventListener("click", async () => {
  mineAl = null; [...$("alTabs").children].forEach((x) => x.classList.toggle("on", x.dataset.t === "al")); $("alPane").hidden = false; $("mineAlPane").hidden = true;
  $("alList").innerHTML = `<li class="muted">불러오는 중…</li>`; $("alAll").hidden = true;
  $("alertPage").showModal(); alShowRead = false;
  await checkAlerts(true); // v428: 종을 누르면 30일치 전체로 (지운 댓글 등도 정리)
  if (!followsLoaded && alerts.some((a) => a.src === "follow")) { try { follows = new Map((await sync.myFollows()).map((m) => [m.user_id, m])); followsLoaded = true; } catch { /* 버튼만 안 맞음 */ } }
  paintAlerts();
});
$("alAll").addEventListener("click", () => {
  const now = Date.now();
  alSeen = now; alRead = new Set();
  localStorage.setItem(seenKey(), String(now)); sync.markAlertSeen(now); saveAlRead();
  paintBell(); paintAlerts();
});
$("alClose").addEventListener("click", () => $("alertPage").close());
// v299: 알림 화면 [알림 | 내가 쓴 글]
let mineAl = null;
const MINE_KIND = { post: ["게시판", "pencil"], blog: ["블로그", "notebook"], cmt: ["게시판 댓글", "message-circle"], bcmt: ["블로그 댓글", "message-circle"] };
async function paintMineAl() {
  const el = $("mineList");
  if (!mineAl) { el.innerHTML = `<li class="muted">불러오는 중…</li>`; try { mineAl = await sync.myWritings(60); } catch { el.innerHTML = `<li class="muted">불러오지 못했어요</li>`; return; } }
  el.innerHTML = mineAl.map((w) => { const [lab, ic] = MINE_KIND[w.kind] || ["글", "pencil"];
    return `<li><button type="button" class="al-row read" data-mk="${w.kind}" data-mr="${esc(w.ref)}"><span class="al-ic">${ico(ic)}</span><span class="al-tx"><span><i class="mine-k">${lab}</i> <b>${esc(w.title || "(제목 없음)")}</b></span><small>${ago(w.created_at)}</small>${w.body ? `<em>${esc(w.body.length > 60 ? w.body.slice(0, 60) + "…" : w.body)}</em>` : ""}</span></button></li>`; }).join("")
    || `<li class="muted">아직 쓴 글이 없어요</li>`;
}
$("alTabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-t]"); if (!b) return;
  [...$("alTabs").children].forEach((x) => x.classList.toggle("on", x === b));
  const mine = b.dataset.t === "mine"; $("alPane").hidden = mine; $("mineAlPane").hidden = !mine;
  if (mine) paintMineAl();
});
$("mineList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-mk]"); if (!b) return;
  $("alertPage").close();
  const k = b.dataset.mk, r = b.dataset.mr;
  if (k === "post" || k === "cmt") openPost(r); else openBlogPost(r);
});
$("alList").addEventListener("click", async (e) => {
  // 나를 이웃으로 추가한 사람 → 나도 추가하면 서로 이웃
  const fb = e.target.closest("[data-fb]");
  if (fb) {
    const k = fb.previousElementSibling?.dataset.k;
    if (k && !alRead.has(k)) { alRead.add(k); saveAlRead(); paintBell(); fb.previousElementSibling.classList.replace("new", "read"); }
    fb.disabled = true;
    if (follows.has(fb.dataset.fb)) { if (await dropFollow(fb.dataset.fb, fb.dataset.n)) { fb.textContent = "＋ 서로 이웃 추가"; fb.classList.remove("on"); } fb.disabled = false; return; }
    try {
      await sync.setFollow(fb.dataset.fb, true); fb.disabled = false;
      follows = new Map([[fb.dataset.fb, { user_id: fb.dataset.fb, nick: fb.dataset.n, face: null }], ...follows]); followers.add(fb.dataset.fb);
      fb.textContent = "♥ 서로 이웃"; fb.classList.add("on"); browseLoaded = false;
      toast(`${fb.dataset.n}님과 서로 이웃이 됐어요 ♥`);
    } catch { fb.disabled = false; toast("추가하지 못했어요. 인터넷 연결을 확인해 주세요"); }
    return;
  }
  const b = e.target.closest("[data-ref]"); if (!b) return;
  if (b.dataset.k && !alRead.has(b.dataset.k)) { alRead.add(b.dataset.k); saveAlRead(); paintBell(); }
  $("alertPage").close();
  const { src, ref } = b.dataset;
  if (src === "blog" || src === "lblog" || src === "bnew") openBlogPost(ref);
  else if (src === "lpost") openPost(ref);
  else if (src === "lrec") { go("home"); openView(ref.replace(/^note:/, "")); }
  else if (src === "lday") { const [, kid, d] = ref.split(":"); if (kid && kid !== "-" && kid !== activeKid && kids.some((k) => k.id === kid)) setKid(kid); selDay = d; calYM = d.slice(0, 7); go("port"); renderCalendar(); }
  else if (src === "join" || src === "nick") openMom(ref);
  else if (src === "fb") { openAdmin(); setTimeout(() => $("admFbH")?.scrollIntoView({ block: "start" }), 600); } // v414
  else if (src === "ca") { openAdmin(); setTimeout(() => $("admCaH")?.scrollIntoView({ block: "start" }), 600); } // v421
  else if (["tg8", "tg10", "tstart1", "tstart0", "tsched", "tq", "tqd", "tj", "tabs2", "tabs2h"].includes(src)) openCorner(ref); // v423: 팀방으로
  else if (src === "tgate" || src === "tnote" || src === "qna") openPost(ref);
  else if (src === "nwread") { // v374: 그 호의 같이 읽기(식탁 이야기)로
    openCorner("news").then((ok) => {
      if (ok === false) return;
      const p = nw.posts.find((x) => x.id === ref), ed = p?.topic?.news?.ed || "kid", i = nwIssues(ed).findIndex((x) => x.id === ref);
      nw.ed = ed; if (i >= 0) nw.at[ed] = i; nw.tab = "read"; nwPaint();
    }).catch(() => {});
  }
  else if (src === "guest") { // 내 방명록이면 내 것, 남의 방명록(내 글에 달린 답글)이면 그 집 것
    if (ref === sync.myId()) { go("blog"); renderMyBlog().then(() => myBlog && openGuest(myBlog)); }
    else loadBlog(ref).then((st) => openGuest(st)).catch(() => toast("불러오지 못했어요"));
  } else if (src === "cheer") { go("home"); openView(ref); }
  else if (src === "arty") openBookPage(ref, {});
  else if (src === "follow") openMom(ref);
  else if (src === "rcmt") { const [owner, recId] = ref.split("/"); openRc(owner, recId, b.querySelector("small")?.textContent.match(/「(.+)」/)?.[1] || ""); }
  else openPost(ref);
});
// v350: 알림은 5분마다 (전엔 3분) · 다른 앱에 1분 넘게 있다 돌아오면 바로 한 번
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - alAt > 3 * 60 * 1000) checkAlerts(); }); // v428: 1분 → 3분
setInterval(() => { if (document.visibilityState === "visible" && Date.now() - alAt > 4 * 60 * 1000) checkAlerts(); }, 5 * 60 * 1000); // v429: 다시 5분 (새 것만 받아서 가벼워요)
checkAlerts();

// 기록 화면에서 아이 바꾸기: 그 아이 책장 기준으로 다시 열어요 (이미 읽던 책이면 이어서)
$("rKids").addEventListener("click", (e) => {
  const b = e.target.closest("[data-kid]"); if (!b || !rec || b.dataset.kid === activeKid) return;
  const { isbn, book, self } = rec, bk = book || (rec.existing ? { title: rec.existing.title, authors: rec.existing.authors ? [rec.existing.authors] : [], publisher: rec.existing.publisher, category: rec.existing.category, pages: rec.existing.totalPages, cover: rec.existing.cover, description: rec.existing.description } : null);
  setKid(b.dataset.kid);
  const pair = recsOf(isbn), ex = chosenShelf === "focus" ? pair.fo : pair.read;
  if (ex && ex.done) { if (!startReread(ex, true)) { $("recordPage").close(); return; } }
  else if (ex) openRecord({ existing: ex, pick: true });
  else openRecord({ isbn, book: bk, self: self && !bk, pick: true });
  toast(`${kidNow()?.nick || ""} 책장에 기록해요`);
});

// ---------- 교과서 수록도서: 제목 옆 학년 동그라미 ----------
// 바코드(ISBN)가 같으면 바로, 아니면 제목+지은이로 맞춰 봐요 (짧은 제목은 지은이까지 같아야 해요)
function nT(s) { return String(s || "").toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(/[^0-9a-z가-힣]/g, ""); } // 함수로 둬야 홈 화면(먼저 그림)에서도 쓸 수 있어요
// v362: 기록이 수천 권인 집에서 추천 목록 '읽은 책' 맞추기가 수 초 걸려서 — 기록 색인을 한 번만 만들어 씀 (결과는 예전과 같음: 기록 순서상 먼저 맞는 기록)
const recIdx = () => tickGet("ridx", () => {
  const byIsbn = new Map(), byNt = new Map(), byP3 = new Map(), push = (m, k, x) => { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); };
  records.forEach((r, i) => {
    const x = { r, i, nt: nT(r.title), au: String(r.authors || "").replace(/\s/g, "") };
    if (r.isbn && !byIsbn.has(r.isbn)) byIsbn.set(r.isbn, x);
    push(byNt, x.nt, x); if (x.nt.length >= 3) push(byP3, x.nt.slice(0, 3), x);
  });
  return { byIsbn, byNt, byP3 };
});
function recMatch(isbns, nt0, a0, rev) {
  const I = recIdx(); let best = null;
  for (const s of isbns) { const x = I.byIsbn.get(s); if (x && (!best || x.i < best.i)) best = x; }
  const ok = (x) => { const auOk = a0 && x.au.includes(a0); return (x.nt === nt0 && (nt0.length >= 4 || auOk)) || (auOk && ((nt0.length >= 3 && x.nt.startsWith(nt0)) || (rev && x.nt.length >= 4 && nt0.startsWith(x.nt)))); };
  for (const x of (nt0.length >= 3 ? I.byP3.get(nt0.slice(0, 3)) : I.byNt.get(nt0)) || []) if ((!best || x.i < best.i) && ok(x)) best = x;
  return best?.r || null;
}
const TB_I = new Map(), TB_T = [];
for (const [t, a, g, is] of TEXTBOOK) {
  for (const i of is.split(" ").filter(Boolean)) TB_I.set(i, (TB_I.get(i) || "") + g);
  TB_T.push([nT(t), a.replace(/\s/g, ""), g]);
}
for (const [, , , t, a, , , , , is] of MID_TB) { if (is) TB_I.set(is, (TB_I.get(is) || "") + "중"); TB_T.push([nT(t), String(a).split(/[ (·,]/)[0], "중"]); } // 2022 개정 중학교
function tbGrades(isbn, title, authors) {
  const gs = new Set([...(TB_I.get(isbn || "") || "")]);
  const nt = nT(title), au = String(authors || "").replace(/\s/g, "");
  if (nt) for (const [t, a, g] of TB_T) {
    const auOk = a && au.includes(a);
    if ((nt === t && (t.length >= 4 || auOk)) || (auOk && ((t.length >= 3 && nt.startsWith(t)) || (nt.length >= 4 && t.startsWith(nt))))) for (const c of g) gs.add(c);
  }
  return [...gs].sort((p, q) => TB_ORDER.indexOf(p) - TB_ORDER.indexOf(q));
}
const TB_ORDER = "123456중고";

// ---------- 교과서 수록도서 목록 (홈 카드 → 학년 탭 · 검색 · 읽은 책 표시) ----------
const TB_TABS = ["1", "2", "3", "4", "5", "6", "중1", "중2", "중3"]; // 중학교는 2022 개정 국어 비문학 원래 책(학년·학기별) + 맨 아래 예전 538권 접어 두기. 고등 목록은 빼기로 함
function tbName(g) { return g === "중" ? "중학교" : g === "고" ? "고등학교" : `${g}학년`; }
let tbTab = null;
// 이 아이가 기록한 책과 교과서 목록 맞춰 보기 → { 목록 번호: 기록 }
function tbMine() {
  const hit = new Map();
  TEXTBOOK.forEach(([t, a, , is], i) => {
    const r = recMatch(is.split(" ").filter(Boolean), nT(t), a.replace(/\s/g, ""), true);
    if (r) hit.set(i, r);
  });
  return hit;
}
function tbKidTab() {
  const g = gradeOf(kids.find((k) => k.id === activeKid) || {});
  return /^초[1-6]$/.test(g) ? g[1] : /^중[1-3]$/.test(g) ? g : /^(고|졸업)/.test(g) ? "중3" : "1";
}
// 추천 목록(교과서·서울대·미국 학교): 표지로 보기 / 목록으로 보기 (세 목록이 함께 기억)
const REC_VIEW_KEY = "kbc-rec-view";
const recView = () => { try { return localStorage.getItem(REC_VIEW_KEY) === "l" ? "l" : "g"; } catch { return "g"; } };
function recTools(countId, listId) {
  const tools = $(countId).parentElement, v = recView();
  if (!tools.querySelector(".rec-vt")) tools.insertAdjacentHTML("beforeend", `<div class="sp-vt rec-vt" role="group" aria-label="보기 방식"><button type="button" data-v="g">${ico("layout-grid")}표지로 보기</button><button type="button" data-v="l">${ico("list")}목록으로 보기</button></div>`);
  tools.querySelectorAll(".rec-vt [data-v]").forEach((b) => { b.classList.toggle("on", b.dataset.v === v); b.setAttribute("aria-pressed", String(b.dataset.v === v)); });
  $(listId).className = v === "l" ? "sp-list rec-list" : "shelf tb-shelf";
  return v === "l";
}
const recRow = (i, t, a, c, done, tags) => `<li data-i="${i}" title="${esc(t)}${a ? ` · ${esc(a)}` : ""}">${c ? `<img class="sp-cv" src="${esc(c)}" alt="" loading="lazy">` : `<div class="sp-cv">${esc(t)}</div>`}<span class="sp-t"><b>${esc(t)}</b><small>${esc(a)}${tags.map((x) => `<i class="rec-tag">${esc(x)}</i>`).join("")}</small></span>${done ? `<span class="rec-ok">✓ 읽음</span>` : ""}</li>`;
// 추천 목록: 쪽 번호(컴퓨터 48권 · 휴대폰 24권) + 제목·지은이로 찾기
const recQ = { tb: "", snu: "", us: "" }, recPg = { tb: 1, snu: 1, us: 1 };
const recRender = { tb: () => renderTb(), snu: () => renderSnu(), us: () => renderUs() };
function pagerHtml(cur, pages) {
  if (pages <= 1) return "";
  const show = [...new Set([1, cur - 1, cur, cur + 1, pages])].filter((x) => x >= 1 && x <= pages).sort((a, b) => a - b);
  let h = "", last = 0;
  for (const x of show) { if (x - last > 1) h += `<span class="gap">…</span>`; h += `<button type="button" data-p="${x}"${x === cur ? ' class="on" aria-current="page"' : ""}>${x}</button>`; last = x; }
  return `<button type="button" data-p="${cur - 1}" aria-label="이전 쪽"${cur === 1 ? " disabled" : ""}>‹</button>${h}<button type="button" data-p="${cur + 1}" aria-label="다음 쪽"${cur === pages ? " disabled" : ""}>›</button>`;
}
function recPage(key, list, txt) {
  const q = nT(recQ[key]), l = q ? list.filter((it) => nT(txt(it)).includes(q)) : list;
  const per = WIDE.matches ? 48 : 24, pages = Math.max(1, Math.ceil(l.length / per));
  recPg[key] = Math.min(Math.max(1, recPg[key] || 1), pages);
  $(key + "Pg").innerHTML = pagerHtml(recPg[key], pages);
  if (q) $(key + "Count").textContent += ` · "${recQ[key].trim()}" ${l.length}권 찾음`;
  const s = (recPg[key] - 1) * per;
  return l.slice(s, s + per);
}
for (const key of ["tb", "snu", "us"]) {
  let t;
  $(key + "Q").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { recQ[key] = $(key + "Q").value; recPg[key] = 1; recRender[key](); }, 200); });
  $(key + "Pg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]"); if (!b || b.disabled) return;
    recPg[key] = Number(b.dataset.p); recRender[key](); $(key + "Page").scrollTop = 0;
  });
  const reset = () => { recQ[key] = ""; $(key + "Q").value = ""; recPg[key] = 1; };
  $(key + "Page").addEventListener("close", reset);
  $(key + "Open")?.addEventListener("click", reset, true); // 열 때 찾기 칸·쪽을 처음으로
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".rec-vt [data-v]"); if (!b) return;
  try { localStorage.setItem(REC_VIEW_KEY, b.dataset.v); } catch { /* 이번만 */ }
  if ($("tbPage").open && tbMode === "tb") renderTb();
  if ($("snuPage").open) renderSnu();
  if ($("usPage").open) renderUs();
});
function renderTbCard() {} // 홈 카드는 정보용 (읽은 권수는 목록 안에서만)
let TB_COVER = {}; // "제목|지은이" → 표지 주소 (tbcovers.js, 목록을 열 때 한 번 불러옴)
const MID_CV = (c) => (c ? `https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F${c.split(":")[0]}%3Ftimestamp%3D${c.split(":")[1]}` : "");
const midAu = (a) => String(a || "").split(/[ (·,]/)[0];
function tbRow(mine) {
  return ({ x: [t, a, , is], i }) => {
    const r = mine.get(i), c = r?.cover || TB_COVER[t + "|" + a];
    return `<li><button type="button" data-i="${i}">${c ? `<img class="cb-cv" src="${esc(c)}" alt="" loading="lazy">` : `<span class="cb-cv"></span>`}<span class="cb-t"><b>${esc(t)}${kbMark(r?.isbn || is.split(" ").find(Boolean) || "", t)}</b><small>${esc(a)}</small></span>${r ? `<i class="cb-rd" aria-label="읽은 책">✓</i>` : ""}</button></li>`;
  };
}
function renderTb() {
  // 「교과서 수록」: 수업 연계 탭과 같은 모양 — 오른쪽 위 학년 고르기 하나 · 읽은 책 / 아직 안 읽은 책 묶음
  const sel = $("cbSel");
  if (sel.dataset.m !== "tb") { sel.innerHTML = TB_TABS.map((g) => `<option value="${g}">${/^중/.test(g) ? g : `초${g}`}</option>`).join(""); sel.dataset.m = "tb"; }
  if (!TB_TABS.includes(tbTab)) tbTab = "중1";
  sel.value = tbTab;
  $("tbPg").innerHTML = "";
  if (/^중/.test(tbTab)) { renderMidTb(); return; }
  const mine = tbMine();
  const all = TEXTBOOK.map((x, i) => ({ x, i })).filter(({ x }) => x[2].includes(tbTab));
  all.sort((p, q) => (mine.has(q.i) - mine.has(p.i)) || (!!TB_COVER[q.x[0] + "|" + q.x[1]] - !!TB_COVER[p.x[0] + "|" + p.x[1]]));
  $("tbCount").textContent = `초${tbTab} ${all.length}권 · 읽은 책 ${all.filter(({ i }) => mine.has(i)).length}권`;
  const q = nT(recQ.tb), l = q ? all.filter(({ x }) => nT(x[0] + " " + x[1]).includes(q)) : all;
  if (q) $("tbCount").textContent += ` · "${recQ.tb.trim()}" ${l.length}권 찾음`;
  const row = tbRow(mine);
  const rd = l.filter(({ i }) => mine.has(i)), un = l.filter(({ i }) => !mine.has(i));
  let h = "";
  if (rd.length) h += `<h3 class="cb-subj">읽은 책 <small>${rd.length}권</small></h3><ul class="cb-list">${rd.map(row).join("")}</ul>`;
  if (un.length) h += `<h3 class="cb-subj">아직 안 읽은 책 <small>${un.length}권</small></h3><ul class="cb-list">${un.map(row).join("")}</ul>`;
  $("tbList").innerHTML = h || `<p class="muted">찾는 책이 없어요.</p>`;
  $("tbSrc").textContent = "출처: 교육부·한국교육학술정보원 '독서로' 교과서 수록 도서 + 서점의 학년·학기별 교과서 수록도서 분류 (2026년 11월 정리). 표지는 책 검색으로 찾은 것이라 판이 다를 수 있어요.";
}
// 중1~중3: 2022 개정 국어 교과서 비문학 글의 원래 책 — 학기 → 분야 → 책 (교과서에 실린 글 · 교과서 출판사)
function renderMidTb() {
  const g = Number(tbTab[1]), q = nT(recQ.tb);
  const all = MID_TB.map((x, i) => ({ x, i })).filter(({ x }) => x[0] === g);
  const mineOf = ({ x }) => recMatch(x[9] ? [x[9]] : [], nT(x[3]), midAu(x[4]), true);
  const l = q ? all.filter(({ x }) => nT(x[3] + " " + x[4] + " " + x[7]).includes(q)) : all;
  const got = all.filter((o) => mineOf(o)).length;
  $("tbCount").textContent = `${tbTab} 국어 비문학 원래 책 ${all.length}권 · 읽은 책 ${got}권` + (q ? ` · "${recQ.tb.trim()}" ${l.length}권 찾음` : "");
  let h = "";
  for (const s of [1, 2]) {
    const ls = l.filter(({ x }) => x[1] === s); if (!ls.length) continue;
    h += `<h3 class="cb-subj">${s}학기 <small>${ls.length}권</small></h3>`;
    const by = new Map(); for (const o of ls) { if (!by.has(o.x[2])) by.set(o.x[2], []); by.get(o.x[2]).push(o); }
    for (const [f, os] of by) {
      h += `<p class="cb-field">${esc(f)}</p><ul class="cb-list">${os.map((o) => {
        const [, , , t, a, p, , w, tb, is, cv] = o.x, r = mineOf(o), c = r?.cover || MID_CV(cv);
        return `<li><button type="button" data-mi="${o.i}">${c ? `<img class="cb-cv" src="${esc(c)}" alt="" loading="lazy">` : `<span class="cb-cv"></span>`}<span class="cb-t"><b>${esc(t)}${kbMark(is, t)}</b><small>${esc([a, p].join(" · "))}</small><small class="cb-w">「${esc(w)}」 · ${esc(tb)}</small></span>${r ? `<i class="cb-rd" aria-label="읽은 책">✓</i>` : ""}</button></li>`;
      }).join("")}</ul>`;
    }
  }
  if (!h) h = `<p class="muted">찾는 책이 없어요.</p>`;
  // 예전(2015 개정) 중학교 수록도서는 맨 아래 접어 두기 — 열 때 그리기
  const old = TEXTBOOK.filter((x) => x[2].includes("중")).length;
  h += `<details class="tb-old" id="tbOld"${q ? " open" : ""}><summary>예전 교과서(2015 개정) 중학교 수록도서 ${old}권</summary><div id="tbOldBody"></div></details>`;
  $("tbList").innerHTML = h;
  if (q) paintTbOld();
  $("tbSrc").textContent = "출처: 2022 개정 중학교 국어 교과서 — 창비 『국어 교과서 작품 읽기』 중1·중2·중3 수필·비문학 권의 '작품 출처'와 '수록 교과서 보기'를 바탕으로 책에서 온 글만 골랐어요(10종 교과서 전부는 아니에요). 교과서 표기는 출판사(대표 저자)예요. 중3 교과서는 2027년 3월부터 바뀌어요. 우리 아이 교과서 출판사는 학교알리미(schoolinfo.go.kr) → 교육활동 → 교과서 선정 현황에서 볼 수 있어요. 예전 목록: 교육부·한국교육학술정보원 '독서로'. 표지는 책 검색으로 찾은 것이라 판이 다를 수 있어요.";
}
function paintTbOld() {
  const body = $("tbOldBody"); if (!body || body.dataset.done) return;
  const mine = tbMine(), q = nT(recQ.tb);
  let all = TEXTBOOK.map((x, i) => ({ x, i })).filter(({ x }) => x[2].includes("중"));
  if (q) all = all.filter(({ x }) => nT(x[0] + " " + x[1]).includes(q));
  all.sort((p, q2) => (mine.has(q2.i) - mine.has(p.i)) || (!!TB_COVER[q2.x[0] + "|" + q2.x[1]] - !!TB_COVER[p.x[0] + "|" + p.x[1]]));
  body.innerHTML = all.length ? `<ul class="cb-list">${all.map(tbRow(mine)).join("")}</ul>` : `<p class="muted">찾는 책이 없어요.</p>`;
  body.dataset.done = "1";
}
$("tbList").addEventListener("toggle", (e) => { if (e.target.id === "tbOld" && e.target.open) paintTbOld(); }, true);
$("tbList").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-mi]"); if (!b) return;
  const [, , , t, a, , , , , is, cv] = MID_TB[Number(b.dataset.mi)], au = midAu(a);
  const r = recMatch(is ? [is] : [], nT(t), au, true);
  let isbn = r?.isbn || is;
  if (!isbn) {
    b.classList.add("loading");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(t)}`);
      const list = res.ok ? (await res.json()).results || [] : [];
      isbn = list.find((x) => x.isbn && nT(x.title).startsWith(nT(t)) && (x.authors || []).join("").includes(au))?.isbn;
    } catch {}
    b.classList.remove("loading");
  }
  const cover = r?.cover || MID_CV(cv);
  if (isbn) { openSheet(isbn, null, { info: true, title: t, author: au, cover }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "교과서 수록 (중학교 국어)"; paintMid("sMid", t, au); $("sTitle").textContent = t; $("sAuthor").textContent = au;
  $("sPages").textContent = ""; $("sDesc").textContent = "책 소개를 찾지 못했어요"; $("sMine").hidden = true;
  setImg($("sCover"), cover); $("scanSheet").showModal();
  paintRates("", t);
});
$("tbOpen").addEventListener("click", async () => {
  tbTab = tbKidTab(); cbG = cbKid(); cbS = cbSemNow();
  tbModeSet(tbMode); $("tbPage").showModal(); $("tbPage").scrollTop = 0;
  if (!Object.keys(TB_COVER).length) { try { TB_COVER = (await import("./tbcovers.js")).TB_COVER; renderTb(); } catch {} }
});
$("tbClose").addEventListener("click", () => $("tbPage").close());
$("tbTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; tbTab = b.dataset.g; recPg.tb = 1; renderTb(); });
$("tbList").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-i]"); if (!b) return;
  const i = Number(b.dataset.i), [t, a, , is] = TEXTBOOK[i], r = tbMine().get(i);
  // 기록한 책도 안 한 책도 책 소개 창부터 (바코드가 없으면 제목·지은이로 찾아서 바코드를 알아냄)
  let isbn = r?.isbn || is.split(" ").find(Boolean);
  if (!isbn) {
    b.classList.add("loading");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(t)}`);
      const list = res.ok ? (await res.json()).results || [] : [];
      const a0 = a.replace(/\s/g, "").split(/[,·]/)[0].replace(/외.*$/, "");
      const hit = list.find((x) => x.isbn && nT(x.title).startsWith(nT(t)) && a0 && (x.authors || []).join("").replace(/\s/g, "").includes(a0));
      isbn = hit?.isbn;
    } catch {}
    b.classList.remove("loading");
  }
  // 책 소개 + 읽은 친구들 별점 (기록하기는 없음). 목록 위에 겹쳐 열려서 닫으면 목록으로 돌아와요
  const cover = r?.cover || TB_COVER[t + "|" + a] || "";
  if (isbn) { openSheet(isbn, null, { info: true, title: t, author: a, cover }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "교과서 수록도서"; paintMid("sMid", t, a); $("sTitle").textContent = t; $("sAuthor").textContent = `${a}`;
  $("sPages").textContent = ""; $("sDesc").textContent = "책 소개를 찾지 못했어요"; $("sMine").hidden = true;
  setImg($("sCover"), cover); $("scanSheet").showModal();
  paintRates("", t);
});
const tbHtml = (gs) => gs.length ? `<span class="tb-gs">${gs.map((g) => { const nm = g === "중" ? "중학교" : g === "고" ? "고등학교" : `초등 ${g}학년`; return `<i class="tb-g${g === "중" ? " m" : g === "고" ? " h" : ""}" title="${nm} 교과서 수록도서" aria-label="${nm} 교과서 수록">${g}</i>`; }).join("")}</span>` : "";

// ---------- 수업 연계: 2026 초등 교과수업연계도서 (경기도학교도서관사서협의회, DB class_books) — 학년씩 그때그때 불러와요 ----------
let tbMode = "tb", cbG = 1, cbS = 1;
const CB = new Map(); // 학년 → 줄들
function cbKid() { const m = /^초([1-6])$/.exec(gradeOf(kids.find((k) => k.id === activeKid) || {}) || ""); return m ? Number(m[1]) : 1; }
function cbSemNow() { const m = new Date().getMonth() + 1; return m >= 3 && m <= 8 ? 1 : 2; }
const cbAu = (a) => String(a || "").split(/\s*\/\s*/)[0].replace(/\s*(글그림|글·그림|글|그림|엮음|지음)$/, "").trim();
function tbModeSet(m) {
  tbMode = m === "cb" ? "cb" : "tb";
  const cb = tbMode === "cb";
  $("tbMode").querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.m === tbMode)));
  for (const id of ["tbQ", "tbList", "tbPg"]) $(id).hidden = cb;
  $("tbTabs").hidden = true; // 학년은 오른쪽 위 고르기 하나로
  $("tbCount").parentElement.hidden = cb;
  $("cbBody").hidden = !cb; $("cbSel").hidden = false;
  if (cb) renderCb(); else renderTb();
}
async function renderCb() {
  const sel = $("cbSel"), body = $("cbBody");
  if (sel.dataset.m !== "cb") { sel.innerHTML = [1, 2, 3, 4, 5, 6].flatMap((g) => [1, 2].map((s) => `<option value="${g}-${s}">초${g} · ${s}학기</option>`)).join(""); sel.dataset.m = "cb"; }
  sel.value = `${cbG}-${cbS}`;
  $("tbSrc").textContent = "출처: 경기도학교도서관사서협의회 「2026학년도 교과수업연계도서」. 단원 이름을 누르면 학습목표가 보여요. 표지는 책 검색으로 찾은 것이라 판이 다를 수 있어요.";
  const g = cbG, s = cbS;
  let rows = CB.get(g);
  if (!rows) {
    body.innerHTML = `<p class="muted">불러오는 중…</p>`;
    rows = await sync.classBooks(g);
    if (rows) CB.set(g, rows);
    if (tbMode !== "cb" || g !== cbG || s !== cbS) return;
  }
  if (!rows) { body.innerHTML = `<p class="muted">목록을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</p>`; return; }
  const list = rows.filter((r) => r.sem === s || r.sem === 0);
  if (!list.length) { body.innerHTML = `<p class="muted">이 학기 목록이 없어요.</p>`; return; }
  const subj = new Map();
  for (const r of list) {
    if (!subj.has(r.subj)) subj.set(r.subj, new Map());
    const u = subj.get(r.subj), k = r.unit || "";
    if (!u.has(k)) u.set(k, []);
    u.get(k).push(r);
  }
  let h = "";
  for (const [sj, units] of subj) {
    const n = [...units.values()].reduce((a, x) => a + x.length, 0);
    h += `<h3 class="cb-subj">${esc(sj)} <small>${n}권</small></h3>`;
    for (const [u, rs] of units) {
      const goal = rs[0].goal || "";
      h += `<details class="cb-unit"><summary>${esc(u || "단원")}</summary>${goal ? `<p class="cb-goal">${esc(goal).replace(/\n/g, "<br>")}</p>` : ""}</details>`;
      h += `<ul class="cb-list">${rs.map((r) => {
        const rec = recMatch(r.isbn ? [r.isbn] : [], nT(r.title), cbAu(r.author).replace(/\s/g, "").split(/[,·]/)[0], true), c = rec?.cover || r.cover;
        return `<li><button type="button" data-cb="${r.id}">${c ? `<img class="cb-cv" src="${esc(c)}" alt="" loading="lazy">` : `<span class="cb-cv"></span>`}<span class="cb-t"><b>${esc(r.title)}${kbMark(r.isbn, r.title)}</b><small>${esc([cbAu(r.author), r.pub].filter(Boolean).join(" · "))}</small></span>${rec ? `<i class="cb-rd" aria-label="읽은 책">✓</i>` : ""}</button></li>`;
      }).join("")}</ul>`;
    }
  }
  body.innerHTML = h;
}
$("tbMode").addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (b) { tbModeSet(b.dataset.m); $("tbPage").scrollTop = 0; } });
$("cbSel").addEventListener("change", () => { if (tbMode === "tb") { tbTab = $("cbSel").value; recPg.tb = 1; renderTb(); $("tbPage").scrollTop = 0; return; } const [g, s] = $("cbSel").value.split("-").map(Number); cbG = g; cbS = s; renderCb(); $("tbPage").scrollTop = 0; });
$("cbBody").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-cb]"); if (!b) return;
  const r = (CB.get(cbG) || []).find((x) => x.id === Number(b.dataset.cb)); if (!r) return;
  const t = r.title, a = cbAu(r.author);
  let isbn = r.isbn;
  if (!isbn) {
    b.classList.add("loading");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(t)}`);
      const list = res.ok ? (await res.json()).results || [] : [];
      const a0 = a.replace(/\s/g, "").split(/[,·]/)[0].replace(/외.*$/, "");
      isbn = list.find((x) => x.isbn && nT(x.title).startsWith(nT(t)) && a0 && (x.authors || []).join("").replace(/\s/g, "").includes(a0))?.isbn;
    } catch {}
    b.classList.remove("loading");
  }
  if (isbn) { openSheet(isbn, null, { info: true, title: t, author: a, cover: r.cover || "" }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "교과수업 연계도서"; paintMid("sMid", t, a); $("sTitle").textContent = t; $("sAuthor").textContent = a;
  $("sPages").textContent = ""; $("sDesc").textContent = "책 소개를 찾지 못했어요"; $("sMine").hidden = true;
  setImg($("sCover"), r.cover || ""); $("scanSheet").showModal();
  paintRates("", t);
});

// ---------- 서울대 추천도서 (홈 버튼 → 분야 탭 · 표지 책장 · 책 소개) ----------
let SNU = null, SNU_COVER = {}, snuTab = "전체";
const SNU_TABS = ["전체", "문학", "인문", "사회", "과학"];
async function snuLoad() {
  if (!SNU) SNU = (await import("./snu.js")).SNU;
  if (!Object.keys(SNU_COVER).length) { try { SNU_COVER = (await import("./snucovers.js")).SNU_COVER; } catch {} }
}
const snuAu = (i) => SNU[i][1] || SNU_COVER[i]?.[3] || "";
function snuMine() {
  const hit = new Map();
  SNU.forEach(([t], i) => {
    const isbn = SNU_COVER[i]?.[2];
    const r = recMatch(isbn ? [isbn] : [], nT(t), snuAu(i).replace(/\s/g, "").split(/[,·]/)[0], false);
    if (r) hit.set(i, r);
  });
  return hit;
}
function renderSnu() {
  const mine = snuMine();
  $("snuTabs").innerHTML = SNU_TABS.map((c) => {
    const ix = SNU.map((x, i) => i).filter((i) => c === "전체" || SNU[i][2] === c);
    return `<button type="button" role="tab" data-c="${c}" aria-selected="${c === snuTab}"><b>${c}</b><small>${ix.filter((i) => mine.has(i)).length}/${ix.length}</small></button>`;
  }).join("");
  const list = SNU.map((x, i) => i).filter((i) => snuTab === "전체" || SNU[i][2] === snuTab);
  $("snuCount").textContent = `${snuTab === "전체" ? "전체" : snuTab} ${list.length}권 · 읽은 책 ${list.filter((i) => mine.has(i)).length}권`;
  const pageL = recPage("snu", list, (i) => SNU[i][0] + " " + snuAu(i));
  if (recTools("snuCount", "snuList")) {
    $("snuList").innerHTML = pageL.map((i) => { const r = mine.get(i); return recRow(i, SNU[i][0], snuAu(i), r?.cover || SNU_COVER[i]?.[0], !!r, SNU[i][2] ? [SNU[i][2]] : []); }).join("");
  } else $("snuList").innerHTML = pageL.map((i) => {
    const t = SNU[i][0], a = snuAu(i), r = mine.get(i), c = r?.cover || SNU_COVER[i]?.[0];
    return `<li data-i="${i}" title="${esc(t)}${a ? ` · ${esc(a)}` : ""}">
      ${c ? `<img class="cover" src="${esc(c)}" alt="${esc(t)}" loading="lazy">` : `<div class="cover tb-nocover"><b>${esc(t)}</b><small>${esc(a)}</small></div>`}
      ${r ? `<span class="done-badge" aria-label="기록한 책">✓</span>` : ""}</li>`;
  }).join("");
}
function paintSnu(i, el = $("sSnu")) {
  const [, , cat, y0, y1, ny, best, cols] = SNU[i];
  const cs = cols.length > 4 ? `${cols.slice(0, 4).join(", ")} 외 ${cols.length - 4}곳` : cols.join(", ");
  el.innerHTML = `<h4 class="us-h"><svg class="snu-mk" viewBox="0 0 30 20" width="27" height="18" aria-hidden="true"><rect width="30" height="20" rx="5" fill="#1F3A6E"/><text x="15" y="14.2" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff" font-family="sans-serif" letter-spacing=".3">SNU</text></svg> 서울대 신입생 추천 · ${esc(cat)}</h4>
    <div class="sn-g"><div><b>${ny}년</b><small>추천 받은 해</small></div><div><b>${best ? `${best}위` : "–"}</b><small>TOP 순위 최고</small></div><div><b>${cols.length}곳</b><small>단과대 TOP3</small></div></div>
    <p>${y0 === y1 ? `${y0}년` : `${y0}~${y1}년`}${cs ? ` · ${esc(cs)}` : ""}</p>`;
  el.hidden = false;
}
$("snuOpen").addEventListener("click", async () => {
  try { await snuLoad(); } catch { toast("목록을 불러오지 못했어요"); return; }
  renderSnu(); $("snuPage").showModal(); $("snuPage").scrollTop = 0;
});
$("snuClose").addEventListener("click", () => $("snuPage").close());
$("osOpen").addEventListener("click", () => { $("osPage").showModal(); $("osPage").scrollTop = 0; });
$("osClose").addEventListener("click", () => $("osPage").close());
$("snuTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; snuTab = b.dataset.c; recPg.snu = 1; renderSnu(); });
$("snuList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-i]"); if (!b) return;
  const i = Number(b.dataset.i), t = SNU[i][0], a = snuAu(i), r = snuMine().get(i);
  const isbn = r?.isbn || SNU_COVER[i]?.[2], cover = r?.cover || SNU_COVER[i]?.[0] || "";
  if (isbn) { openSheet(isbn, null, { info: true, title: t, author: a, cover, snu: i }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "서울대 추천도서"; paintMid("sMid", t, a); $("sTitle").textContent = t; $("sAuthor").textContent = a ? `${a}` : "";
  $("sPages").textContent = ""; $("sDesc").textContent = ""; $("sMine").hidden = true;
  setImg($("sCover"), cover); paintSnu(i); $("scanSheet").showModal();
  paintRates("", t);
});


// ---------- 미국 학교 추천 (ALA 노터블 · 텍사스 블루보닛 · 플로리다 선샤인, 최근 3년) ----------
var US = null, US_COVER = {}, US_INTRO = {}, US_LEX = {}, US_T = new Map(), US_I = new Map(), usTab = "전체";
function FLAG_(w) { w = w || 16; return `<svg class="us-star" viewBox="0 0 20 20" width="${w}" height="${w}" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#2F3D7A"/><path d="M10 4.3l1.75 3.6 3.95.55-2.87 2.75.7 3.9L10 13.25 6.47 15.1l.7-3.9L4.3 8.45l3.95-.55z" fill="#fff"/></svg>`; }
// 뉴베리 대상 = 금색 동그라미 '뉴', 아너 = 은색 동그라미 '뉴', 나머지 미국 추천 = 남색 별
function NB_(w, gold) { w = w || 16; const [a, b, ink] = gold ? ["#F3D27A", "#C9962A", "#6B4A08"] : ["#E9ECEF", "#A7AEB6", "#4A525B"]; return `<svg class="us-star" viewBox="0 0 20 20" width="${w}" height="${w}" aria-hidden="true"><defs><linearGradient id="nb${gold ? "g" : "s"}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><circle cx="10" cy="10" r="10" fill="url(#nb${gold ? "g" : "s"})"/><circle cx="10" cy="10" r="8.3" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/><text x="10" y="13.6" text-anchor="middle" font-size="10" font-weight="800" fill="${ink}" font-family="sans-serif">뉴</text></svg>`; }
// 뉴베리이면서 다른 미국 추천 목록에도 있으면 '뉴' + 별 둘 다
function usMark(i, w) {
  const s = US[i][3], nb = s.some((x) => x.startsWith("뉴베리 대상")) ? NB_(w, true) : s.some((x) => x.startsWith("뉴베리 아너")) ? NB_(w, false) : "";
  const us = s.some((x) => !x.startsWith("뉴베리")) ? FLAG_(w) : "";
  return nb && us ? `<span class="us-pair">${nb}${us}</span>` : nb || us;
}
const usMarkName = (i) => { const s = US[i][3], n = s.some((x) => x.startsWith("뉴베리 대상")) ? "뉴베리 대상" : s.some((x) => x.startsWith("뉴베리 아너")) ? "뉴베리 아너" : ""; return [n, s.some((x) => !x.startsWith("뉴베리")) ? "미국 학교 추천" : ""].filter(Boolean).join(" · "); };
const usKey = (t) => nT(String(t || "").replace(/^\s*(the|a|an)\s+/i, ""));
const usLast = (a) => nT(String(a || "").replace(/\s+jr\.?$/i, "").split(/[\s,]+/).filter(Boolean).pop());
// 표시: 노란 B = 교과서 수록도서(textbook.js) + 교과수업 연계도서(DB class_books), 작은 초록 점 = 잠수네 위클리(DB grade_books, 목록으로는 안 보여 줌)
// 제목 글자에는 넣지 않고 보여 줄 때만 제목 뒤에 붙여요
var KB_I = null, KB_K = null, KB_BI = null, KB_BK = null, KB_TI = null, KB_TK = null;
function kbIn(I, K, isbn, title) {
  if (!I) return false;
  if (isbn && I.has(String(isbn))) return true;
  const t = String(title || ""), a = nT(t);
  if (a && K.has(a)) return true;
  const b = nT(t.split(/[:：]/)[0]);
  return b.length >= 6 && K.has(b);
}
function kbTb() {
  if (KB_TI) return;
  KB_TI = new Set(); KB_TK = new Set();
  for (const [t, , g, is] of TEXTBOOK) { if (!/[1-6]/.test(g)) continue; /* 예전(2015 개정) 중·고등만 있는 책은 B 빼기 */ const k = nT(t); if (k) KB_TK.add(k); for (const x of String(is || "").split(" ")) if (x) KB_TI.add(x); }
  for (const x of MID_TB) { const k = nT(x[3]); if (k) KB_TK.add(k); if (x[9]) KB_TI.add(x[9]); }
}
function kbB(isbn, title) { kbTb(); return kbIn(KB_TI, KB_TK, isbn, title) || kbIn(KB_BI, KB_BK, isbn, title); }
function kbHit(isbn, title) { return kbB(isbn, title) || kbIn(KB_I, KB_K, isbn, title); }
function kbMark(isbn, title) {
  return (kbB(isbn, title) ? `<span class="kb-mk" role="img" aria-label="교과서·교과연계 도서" title="교과서·교과연계 도서"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#FFCC00"/><text x="10" y="14.6" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="13.5" fill="#fff">B</text></svg></span>` : "")
    + (kbIn(KB_I, KB_K, isbn, title) ? `<span class="kb-dot" aria-hidden="true"></span>` : "");
}
function kbTitle(id, isbn, title) { const el = $(id); if (!el) return; el.querySelectorAll(".kb-mk, .kb-dot").forEach((x) => x.remove()); const m = kbMark(isbn, title); if (m) el.insertAdjacentHTML("beforeend", m); }
function usLoaded(m) {
  US = m.US; US_COVER = m.US_COVER || {}; US_INTRO = m.US_INTRO || {}; US_LEX = m.US_LEX || {}; US_T.clear(); US_I.clear();
  for (const k in US_COVER) if (US_COVER[k][1]) US_I.set(US_COVER[k][1], Number(k));
  US.forEach(([t], i) => {
    const ks = new Set([usKey(t), ...String(t).split(":").map(usKey).filter((k) => k.length >= 6)]);
    for (const k of ks) { if (!US_T.has(k)) US_T.set(k, []); US_T.get(k).push(i); }
  });
}
// 이 책이 미국 학교 추천 목록에 있나? (바코드가 같거나, 영어 제목 + 지은이 성이 같으면)
function usHit(isbn, title, authors) {
  if (!US) return -1;
  if (isbn && US_I.has(isbn)) return US_I.get(isbn);
  if (/[가-힣]/.test(title || "")) return -1;
  const au = nT(Array.isArray(authors) ? authors.join(" ") : authors);
  const ks = [usKey(title), ...String(title || "").split(":").map(usKey).filter((k) => k.length >= 6)];
  for (const k of ks) for (const i of US_T.get(k) || []) {
    if (au ? au.includes(usLast(US[i][1])) : k.length >= 10) return i;
  }
  return -1;
}
const usNb = (i) => US[i][3].find((x) => x.startsWith("뉴베리")) || "";
const usYear = (i) => Math.max(...US[i][3].map((x) => Number((x.match(/\d{4}/) || [0])[0])));
const usBandOk = (i, tab) => tab === "전체" || (tab === "뉴베리" ? !!usNb(i) : US[i][2].split(" ").some((b) => tab === "3–5학년" ? b === "35" || b === "36" : b === "68"));
// 렉사일 띠: 숫자가 낮을수록 연한 색. 모르는 책은 회색 띠에 학년
const usLexN = (i) => { const m = /^(?:HL|AD|GN)?(\d+)$/.exec(US_LEX[i] || ""); return m ? Number(m[1]) : null; };
const usLexTxt = (i) => (US_LEX[i] ? (US_LEX[i] === "NP" ? "NP" : `${US_LEX[i]}L`) : "");
function usLexBand(i) {
  const n = usLexN(i), t = usLexTxt(i);
  if (!t) return `<span class="lex-band none">${usBandTxt(i).replace("~", "–") || "뉴베리"}</span>`;
  const lv = n == null ? 0 : n < 500 ? 1 : n < 700 ? 2 : n < 900 ? 3 : n < 1100 ? 4 : 5;
  return `<span class="lex-band l${lv}">${t}</span>`;
}
const usBandTxt = (i) => { const b = US[i][2].split(" "); if (!b.some((x) => /\d/.test(x))) return ""; return b.includes("68") && (b.includes("35") || b.includes("36")) ? "3~8학년" : b.includes("68") ? "6~8학년" : b.includes("36") && !b.includes("35") ? "3~6학년" : "3~5학년"; };
const usSrcName = (s) => s.replace(/^ALA (\d+)/, "ALA 노터블 $1").replace(/^텍사스 /, "텍사스 블루보닛 ").replace(/^플로리다 /, "플로리다 선샤인 ");
function usMine() {
  const hit = new Map();
  for (const r of records) { const i = usHit(r.isbn, r.title, r.authors); if (i >= 0 && !hit.has(i)) hit.set(i, r); }
  return hit;
}
function renderUs() {
  const mine = usMine();
  $("usTabs").innerHTML = ["전체", "3–5학년", "6–8학년", "뉴베리"].map((c) => {
    const ix = US.map((x, i) => i).filter((i) => usBandOk(i, c));
    return `<button type="button" role="tab" data-c="${c}" aria-selected="${c === usTab}"><b>${c}</b><small>${ix.filter((i) => mine.has(i)).length}/${ix.length}</small></button>`;
  }).join("");
  const list = US.map((x, i) => i).filter((i) => usBandOk(i, usTab));
  // 렉사일 낮은 책부터, 렉사일을 모르는 책은 뒤에 (학년 낮은 순 → 표지 있는 책 먼저)
  const bandRank = (i) => (US[i][2].includes("35") ? 0 : US[i][2].includes("36") ? 1 : US[i][2].includes("68") ? 2 : 3);
  list.sort((p, q) => ((usLexN(p) ?? 9999) - (usLexN(q) ?? 9999)) || (bandRank(p) - bandRank(q)) || (!!US_COVER[q]?.[0] - !!US_COVER[p]?.[0]));
  $("usCount").textContent = `${usTab} ${list.length}권 · 읽은 책 ${list.filter((i) => mine.has(i)).length}권`;
  const pageL = recPage("us", list, (i) => US[i][0] + " " + US[i][1]);
  if (recTools("usCount", "usList")) {
    $("usList").innerHTML = pageL.map((i) => { const r = mine.get(i), x = [usBandTxt(i), usLexTxt(i)].filter(Boolean).join(" · "); return recRow(i, US[i][0], US[i][1], r?.cover || US_COVER[i]?.[0], !!r, x ? [x] : []); }).join("");
  } else $("usList").innerHTML = pageL.map((i) => {
    const [t, a] = US[i], r = mine.get(i), c = r?.cover || US_COVER[i]?.[0];
    return `<li data-i="${i}" title="${esc(t)} · ${esc(a)}">
      ${c ? `<img class="cover" src="${esc(c)}" alt="${esc(t)}" loading="lazy">` : `<div class="cover tb-nocover"><b>${esc(t)}</b><small>${esc(a)}</small></div>`}
      ${r ? `<span class="done-badge" aria-label="기록한 책">✓</span>` : ""}${usNb(i) ? `<span class="us-badge">${usMark(i, 18)}</span>` : ""}${usLexBand(i)}</li>`;
  }).join("");
}
function paintUs(i, el = $("sSnu")) {
  const [t, a, , srcs] = US[i], q = encodeURIComponent(`${t} ${a}`);
  el.innerHTML = `<h4 class="us-h">${usMark(i, 18)} 미국 학교 추천${usBandTxt(i) ? ` · ${usBandTxt(i)}` : ""}</h4>${US_INTRO[i] ? `<p class="us-intro">${esc(US_INTRO[i])}</p>` : ""}${usLexTxt(i) ? `<p class="us-lex">렉사일 <b>${usLexTxt(i)}</b> <small>참고용</small></p>` : ""}
    <ul class="us-src">${srcs.map((s) => `<li>${esc(usSrcName(s))}</li>`).join("")}</ul>
    <div class="us-links"><a href="https://www.google.com/search?q=${q}%20AR%20level%20lexile" target="_blank" rel="noopener">AR·렉사일 찾기 ↗</a></div>`;
  el.hidden = false;
}
function usChip(i) {
  const c = $("sUs"); if (!c) return;
  c.hidden = i < 0; c.dataset.i = i;
  if (i >= 0) c.innerHTML = `${usMark(i, 15)}<span>${usMarkName(i).replace("미국 학교 추천", "미국 추천")}</span>`;
}
$("sUs").addEventListener("click", () => { const i = Number($("sUs").dataset.i); if (i < 0) return; if ($("sSnu").hidden) paintUs(i); else $("sSnu").hidden = true; });
$("usOpen").addEventListener("click", async () => {
  if (!US) { try { usLoaded(await import("./us.js")); } catch { toast("목록을 불러오지 못했어요"); return; } }
  renderUs(); $("usPage").showModal(); $("usPage").scrollTop = 0;
});
$("usClose").addEventListener("click", () => $("usPage").close());
$("usTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; usTab = b.dataset.c; recPg.us = 1; renderUs(); });
$("usList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-i]"); if (!b) return;
  const i = Number(b.dataset.i), [t, a] = US[i], r = usMine().get(i);
  const isbn = r?.isbn || US_COVER[i]?.[1], cover = r?.cover || US_COVER[i]?.[0] || "";
  if (isbn) { openSheet(isbn, null, { info: true, title: t, author: a, cover, us: i }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "미국 학교 추천"; paintMid("sMid", t, a); $("sTitle").textContent = t; $("sAuthor").textContent = `${a}`;
  $("sPages").textContent = ""; $("sDesc").textContent = ""; $("sMine").hidden = true;
  setImg($("sCover"), cover); paintUs(i); $("scanSheet").showModal();
  paintRates("", t);
});
// 책장 표지의 작은 국기 · 스캔 칩에 쓰려고 미리 불러 둬요
import("./us.js").then((m) => { usLoaded(m); try { render(); } catch {} }).catch(() => {});
sync.kbList().then((o) => { if (!o?.i) return; KB_I = new Set(o.i); KB_K = new Set(o.k || []); KB_BI = new Set(o.bi || []); KB_BK = new Set(o.bk || []); try { render(); } catch {} }).catch(() => {}); // 노란 B · 초록 점
document.addEventListener("click", (e) => { if (!e.target.closest?.(".kb-mk")) return; e.preventDefault(); e.stopPropagation(); toast("교과서·교과연계 도서예요"); }, true);

// ---------- 하트 · 댓글 (인스타처럼 간결한 기호) ----------
function HEART_() { return `<svg class="rx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.6-4.5-9.4-9.1C1.4 8 3.5 4.4 7.1 4.4c2.1 0 3.7 1.1 4.9 2.9 1.2-1.8 2.8-2.9 4.9-2.9 3.6 0 5.7 3.6 4.5 6.8-1.8 4.6-9.4 9.1-9.4 9.1z"/></svg>`; }
function BUBBLE_() { return `<svg class="rx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.3 16.9A9 9 0 1 1 7.1 19.7L2.6 21.4Z"/></svg>`; }
// own: 내 글·내 기록 → 하트를 누르면 누가 눌렀는지 펼쳐져요 (숫자 옆 작은 화살표)
function paintRx(likeBtn, cmtBtn, n, liked, c, own = false) {
  likeBtn.classList.toggle("on", !!liked);
  likeBtn.innerHTML = `${HEART_()}${n ? `<span>${n}</span>${own ? `<i class="rx-chev">▾</i>` : ""}` : ""}`;
  likeBtn.setAttribute("aria-label", `좋아요${n ? ` ${n}` : ""}`);
  if (cmtBtn) { cmtBtn.innerHTML = `${BUBBLE_()}${c ? `<span>${c}</span>` : ""}`; cmtBtn.setAttribute("aria-label", `댓글${c ? ` ${c}` : ""}`); }
}
// 하트를 누른 회원 말풍선 (주인에게만): 별명을 누르면 그 집으로
// v414: 휴대폰은 10명까지 보이고 「외 N명」, 컴퓨터(넓은 화면)는 처음부터 다
const whoShowN = () => (matchMedia("(min-width: 900px)").matches ? Infinity : 10);
function whoHtml(list, all) {
  const show = all ? list : list.slice(0, whoShowN());
  return show.map((m) => `<button type="button" class="who-n" data-u="${esc(m.user_id)}">${esc(m.nick)}</button>`).join(`<i> · </i>`)
    + (list.length > show.length ? `<button type="button" class="who-more">외 ${list.length - show.length}명</button>` : "");
}
async function toggleWho(box, kind, id, owner = null) {
  if (!box.hidden) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = `<span class="muted">불러오는 중…</span>`;
  try { const list = await sync.likers(kind, id, owner); box._list = list; box.innerHTML = list.length ? whoHtml(list, false) : `<span class="muted">아직 없어요</span>`; }
  catch { box.innerHTML = `<span class="muted">불러오지 못했어요</span>`; }
}
document.addEventListener("click", (e) => {
  const n = e.target.closest(".who-bub .who-n"); if (n) { openMom(n.dataset.u); return; }
  const m = e.target.closest(".who-bub .who-more"); if (m) { const b = m.closest(".who-bub"); b.innerHTML = (b.classList.contains("sc-who") ? scrapHead(b._list || []) : "") + whoHtml(b._list || [], true); }
});
// ---------- v310: 스크랩 (블로그 글 · 게시판 글) ----------
// 남의 글: 하트·댓글 옆 책갈피(아이콘만) → 내 블로그 「🔖 스크랩」 칸(나만 보기)에 링크로 담아요
// 내 글: 스크랩한 사람이 있으면 책갈피 + 숫자, 누르면 누가 했는지 이름 (글쓴이에게만, 알림은 없음)
function BOOKMARK_() { return `<svg class="rx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z" stroke-linejoin="round"/></svg>`; }
const scrapHead = (list) => `<b class="sc-h">🔖 이 글을 스크랩한 이웃 ${list.length}명</b>`;
async function loadScraps(force = false) {
  if (!sync.myId() || AUTH.offline) return scr;
  if (!force && scr.list && Date.now() - scr.at < 60000) return scr;
  try { const [list, folders] = await Promise.all([sync.myScraps(), sync.scrapFolders().catch(() => scr.folders || [])]); scr = { list, folders, set: new Set(list.map((x) => scrKey(x.kind, x.target))), at: Date.now() }; }
  catch { if (!scr.list) scr.list = []; }
  return scr;
}
async function paintScrap(btn, who, kind, item) {
  if (!btn || !item) return;
  const me = sync.myId(), mine = item.user_id === me;
  btn.dataset.k = kind; btn.dataset.id = item.id; btn.dataset.mine = mine ? "1" : "";
  if (who.dataset.id !== item.id) { who.hidden = true; who.dataset.id = item.id; }
  if (!me || AUTH.offline) { btn.hidden = true; return; }
  if (mine) {
    btn.hidden = true;
    try {
      const list = await sync.scrapWho(kind, item.id); if (btn.dataset.id !== item.id) return;
      btn._list = list; btn.hidden = !list.length; btn.classList.toggle("on", list.length > 0);
      btn.innerHTML = `${BOOKMARK_()}<span>${list.length}</span><i class="rx-chev">▾</i>`; btn.setAttribute("aria-label", `스크랩 ${list.length} · 누가 했는지 보기`);
    } catch { btn.hidden = true; }
    return;
  }
  btn.hidden = false; btn.innerHTML = BOOKMARK_();
  const s = await loadScraps(); if (btn.dataset.id !== item.id) return;
  const on = s.set.has(scrKey(kind, item.id));
  btn.classList.toggle("on", on); btn.setAttribute("aria-label", on ? "스크랩 빼기" : "스크랩");
}
async function scrapClick(btn, who) {
  const kind = btn.dataset.k, id = btn.dataset.id; if (!kind || !id) return;
  if (btn.dataset.mine) {
    if (!who.hidden) { who.hidden = true; return; }
    const list = btn._list || []; if (!list.length) return;
    who._list = list; who.hidden = false; who.innerHTML = scrapHead(list) + whoHtml(list, false);
    return;
  }
  if (!sync.myNick()) { toast("스크랩하려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  const on = !btn.classList.contains("on"), k = scrKey(kind, id);
  btn.classList.toggle("on", on); btn.setAttribute("aria-label", on ? "스크랩 빼기" : "스크랩");
  try { await sync.setScrap(kind, id, on); if (on) scr.set.add(k); else scr.set.delete(k); scr.at = 0; if (on) openScSheet(kind, id); else toast("스크랩에서 뺐어요"); }
  catch { btn.classList.toggle("on", !on); toast("인터넷 연결을 확인해 주세요"); }
}
// v488: 스크랩 담기 창 (인스타 컬렉션처럼) — 전체에는 늘 담기고, 폴더는 골라서 · ＋ 새 폴더
let scSheetIt = null, scF = "";
const scFolders = () => scr.folders || [];
function paintScSheet() {
  const it = scSheetIt; if (!it) return;
  const row = (scr.list || []).find((x) => x.kind === it.kind && x.target === it.id), inF = new Set(row?.folders || it.folders || []);
  it.folders = [...inF];
  $("scSheetIn").innerHTML = `<div class="sc-sh-head"><b>어디에 담을까요?</b><button type="button" class="link-btn" data-sc="new">＋ 새 폴더</button></div>
    <ul class="sc-fl"><li><span>🔖 전체</span><small>기본</small><i class="sc-ck on" aria-hidden="true">✓</i></li>
    ${scFolders().map((f) => `<li><button type="button" data-sc="tog" data-f="${esc(f.id)}"><span>${esc(f.name)}</span><small>${(scr.list || []).filter((x) => x.folders?.includes(f.id)).length}</small><i class="sc-ck${inF.has(f.id) ? " on" : ""}" aria-hidden="true">${inF.has(f.id) ? "✓" : ""}</i></button></li>`).join("")}</ul>
    ${scFolders().length ? "" : `<p class="muted sc-tip">폴더를 만들면 스크랩을 나눠 볼 수 있어요. 안 고르면 전체에만 담겨요.</p>`}
    <button type="button" class="btn sc-done" data-sc="done">완료</button><small class="muted sc-tip">담은 글은 나만 보여요</small>`;
}
async function openScSheet(kind, id) {
  scSheetIt = { kind, id, folders: [] };
  await loadScraps(true); paintScSheet();
  if (!$("scSheet").open) $("scSheet").showModal();
}
async function scNewFolder() {
  const name = (prompt("새 폴더 이름", "") || "").trim().slice(0, 20); if (!name) return null;
  if (scFolders().some((f) => f.name === name)) { toast("같은 이름 폴더가 있어요"); return null; }
  const f = { id: "f" + Date.now().toString(36), name }, list = [...scFolders(), f];
  try { await sync.setScrapFolders(list); scr.folders = list; return f; } catch { toast("인터넷 연결을 확인해 주세요"); return null; }
}
$("scSheet").addEventListener("click", async (e) => {
  if (e.target === $("scSheet")) { $("scSheet").close(); return; }
  const b = e.target.closest("[data-sc]"); if (!b || !scSheetIt) return;
  const it = scSheetIt, a = b.dataset.sc;
  if (a === "done") { $("scSheet").close(); return; }
  let fs = new Set(it.folders);
  if (a === "new") { const f = await scNewFolder(); if (!f) return; fs.add(f.id); }
  else if (a === "tog") { const f = b.dataset.f; if (fs.has(f)) fs.delete(f); else fs.add(f); }
  const arr = [...fs];
  try { await sync.setScrapIn(it.kind, it.id, arr); it.folders = arr; const row = (scr.list || []).find((x) => x.kind === it.kind && x.target === it.id); if (row) row.folders = arr; }
  catch { toast("인터넷 연결을 확인해 주세요"); }
  paintScSheet();
});
$("scSheet").addEventListener("close", () => { scSheetIt = null; if (myBlog && $("myBlog").isConnected && myBlog.cat === SCRAP) paintBlog($("myBlog"), myBlog); });
function scrapPaneHtml() {
  const all = scr.list || [], fl = scFolders();
  if (scF && !fl.some((f) => f.id === scF)) scF = "";
  const list = scF ? all.filter((x) => x.folders?.includes(scF)) : all;
  return `<section><div class="pop-head"><h3 class="sec-title">🔖 스크랩 <small class="muted">${all.length}</small></h3><small class="muted">나만 보여요</small></div>
    <div class="sc-chips"><button type="button" class="${scF ? "" : "on"}" data-act="scf" data-f="">전체 <small>${all.length}</small></button>${fl.map((f) => `<button type="button" class="${scF === f.id ? "on" : ""}" data-act="scf" data-f="${esc(f.id)}">${esc(f.name)} <small>${all.filter((x) => x.folders?.includes(f.id)).length}</small></button>`).join("")}<button type="button" class="sc-add" data-act="scfnew">＋ 새 폴더</button></div>
    ${list.length ? `<ul class="sc-list">${list.map((x) => `<li class="sc-row${x.ok ? "" : " gone"}"><button type="button" class="sc-open" data-act="scrapopen" data-k="${esc(x.kind)}" data-id="${esc(x.target)}"${x.ok ? "" : " disabled"}>
      ${x.ok && x.photo ? `<img class="sc-th" data-sp="${esc(x.photo)}" alt="">` : `<span class="sc-th">🔖</span>`}
      <span><b>${x.ok ? esc(x.title || "") : "볼 수 없는 글"}</b><small>${x.kind === "post" ? "게시판" : "블로그"}${x.ok && x.nick ? ` · ${esc(x.nick)}` : ""}${x.ok ? "" : " · 지워졌거나 나만 보기로 바뀌었어요"}</small></span></button>
      <button type="button" class="sc-x" data-act="scfmv" data-k="${esc(x.kind)}" data-id="${esc(x.target)}" aria-label="담을 폴더 고르기">폴더</button><button type="button" class="sc-x" data-act="scrapx" data-k="${esc(x.kind)}" data-id="${esc(x.target)}" aria-label="스크랩에서 빼기">빼기</button></li>`).join("")}</ul>`
      : `<p class="muted bl-msg">다른 집 블로그 글이나 게시판 글에서 책갈피를 누르면 여기에 모여요.</p>`}</section>`;
}
// 한줄평 하트 (v201): 기록 하나의 한줄평에 따로 누르는 하트 — rec_likes 에 rec_id "note:기록번호" 로 저장
// (포트폴리오 날짜 하트 "day:…" 와는 따로 셉니다). 내 한줄평이면 누른 사람 보기
// 누른 하트는 NH 에 기억해 두어, 한줄평 더 보기·접기처럼 목록을 다시 그려도 그대로 보여요 (v202)
const NH = new Map();
// 한줄평 하트 수를 한 번에 불러와서 채워요 (남의 집 책장 칸)
async function fillNh(root, owner) {
  const bs = [...root.querySelectorAll(".nh[data-nh][data-rid]")].filter((b) => b.dataset.nh === owner); if (!bs.length || !owner) return;
  try {
    const m = await sync.recReacts(owner, bs.map((b) => "note:" + b.dataset.rid));
    for (const b of bs) {
      const v = m.get("note:" + b.dataset.rid); if (!v || !b.isConnected) continue;
      NH.set(owner + "|" + b.dataset.rid, { m: v.mine, n: v.n });
      b.dataset.m = v.mine ? "1" : "0"; b.dataset.n = v.n; b.classList.toggle("on", v.mine);
      b.innerHTML = `${HEART_()}${v.n ? `<span>${v.n}</span>` : ""}`;
    }
  } catch { /* 하트 수는 다음에 */ }
}
// v256: 댓글 하트 — 숫자 채우기 · 누르면 바로 바뀌고 서버에 저장 (안 되면 되돌림)
const chPaint = (b, n, m) => { b.dataset.n = n; b.dataset.m = m ? "1" : "0"; b.classList.toggle("on", !!m); b.innerHTML = `${HEART_()}${n ? `<span>${n}</span>${b.dataset.own ? `<i class="rx-chev" data-chw>▾</i>` : ""}` : ""}`; };
async function fillCh(root) {
  const bs = [...root.querySelectorAll(".ch[data-ch]")]; if (!bs.length) return;
  const tb = bs[0].dataset.tb;
  try { const m = await sync.cmtLikeCounts(tb, bs.map((b) => b.dataset.ch)); for (const b of bs) { const v = m.get(b.dataset.ch); if (v && b.isConnected) chPaint(b, v.n, v.mine); } }
  catch { /* 하트 수는 다음에 */ }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest?.(".ch[data-ch]"); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  if (e.target.closest("[data-chw]")) { // v518: 내 댓글 하트 ▾ → 누른 사람
    const li = b.closest("li"); let box = li?.querySelector(":scope > .who-bub.ch-who");
    if (li && !box) { box = Object.assign(document.createElement("div"), { className: "who-bub ch-who", hidden: true }); li.appendChild(box); }
    if (box) toggleWho(box, "cmt", b.dataset.ch, b.dataset.tb); return;
  }
  if (b.disabled) return;
  const on = b.dataset.m !== "1", n0 = Number(b.dataset.n) || 0;
  chPaint(b, Math.max(0, n0 + (on ? 1 : -1)), on); b.disabled = true;
  try { await sync.likeCmt(b.dataset.tb, b.dataset.ch, on); }
  catch { chPaint(b, n0, !on); toast("하트를 남기지 못했어요. 잠시 뒤 다시 해 주세요"); }
  finally { b.disabled = false; }
}, true);
function nhBtn(x) {
  if (!x?.uid || !x?.rid || !sync.myId() || AUTH.offline) return "";
  const st = NH.get(x.uid + "|" + x.rid), lm = st ? st.m : !!x.lm, n = st ? st.n : Number(x.ln) || 0, own = x.uid === sync.myId();
  return `<button type="button" class="nh${lm ? " on" : ""}" data-nh="${esc(x.uid)}" data-rid="${esc(x.rid)}" data-n="${n}" data-m="${lm ? 1 : 0}" aria-label="한줄평 좋아요${n ? ` ${n}` : ""}">${HEART_()}${n ? `<span>${n}</span>${own ? `<i class="rx-chev">▾</i>` : ""}` : ""}</button>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest(".nh[data-nh]"); if (!b) return;
  e.stopPropagation();
  const owner = b.dataset.nh, rid = "note:" + b.dataset.rid;
  if (owner === sync.myId()) {
    if (!Number(b.dataset.n)) { toast("아직 하트를 받지 않았어요"); return; }
    const li = b.closest(".hr-tx") || b.closest("li"); let box = li?.querySelector(":scope > .who-bub");
    if (!box && li) { box = document.createElement("div"); box.className = "who-bub"; box.hidden = true; li.append(box); }
    if (box) toggleWho(box, "rec", rid, owner); return;
  }
  if (!sync.myNick()) { toast("하트를 누르려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  const on = b.dataset.m !== "1", n0 = Number(b.dataset.n) || 0;
  const paint = (m, n) => { NH.set(owner + "|" + b.dataset.rid, { m, n }); b.dataset.m = m ? "1" : "0"; b.dataset.n = n; b.classList.toggle("on", m); b.innerHTML = `${HEART_()}${n ? `<span>${n}</span>` : ""}`; b.setAttribute("aria-label", `한줄평 좋아요${n ? ` ${n}` : ""}`); };
  paint(on, Math.max(0, n0 + (on ? 1 : -1)));
  try { await sync.likeRec(owner, rid, on); }
  catch { paint(!on, n0); toast("인터넷 연결을 확인해 주세요"); }
}, true);
// 포트폴리오 기록 하나하나: 구경 중이면 그 집, 아니면 내 것 (로그인했을 때만)
function rxOwner() { return !sync.myId() || AUTH.offline ? null : PEEK ? PEEK_UID || null : sync.myId(); }
function rxSlot(id, title, cls = "", owner = "") { return (owner ? sync.myId() && !AUTH.offline : rxOwner()) ? `<div class="rx ${cls}" data-rx="${esc(id)}"${owner ? ` data-o="${esc(owner)}"` : ""} data-t="${esc(String(title || "").slice(0, 200))}"><button type="button" class="rx-like">${HEART_()}</button><button type="button" class="rx-cmt">${BUBBLE_()}</button></div>` : ""; }
var rxState = new Map(); // id → { n, mine, c }
async function fillReacts(root) {
  const owner = root.querySelector("[data-rx][data-o]")?.dataset.o || rxOwner(); if (!owner) return;
  const els = [...root.querySelectorAll("[data-rx]")]; if (!els.length) return;
  try {
    const m = await sync.recReacts(owner, els.map((x) => x.dataset.rx));
    for (const el of els) {
      const v = m.get(el.dataset.rx); if (!v || !el.isConnected) continue;
      rxState.set(el.dataset.rx, v);
      paintRx(el.querySelector(".rx-like"), el.querySelector(".rx-cmt"), v.n, v.mine, v.c, owner === sync.myId());
    }
  } catch { /* 하트 · 댓글 수는 다음에 */ }
}
async function rxClick(btn) {
  const el = btn.closest("[data-rx]"), id = el.dataset.rx, owner = el.dataset.o || rxOwner(); if (!owner) return;
  if (btn.classList.contains("rx-cmt")) { openRc(owner, id, el.dataset.t); return; }
  if (owner === sync.myId()) { // 내 기록: 누가 눌렀는지 펼치기
    if (!rxState.get(id)?.n) return;
    let box = el.nextElementSibling;
    if (!box?.classList.contains("who-bub")) { box = document.createElement("div"); box.className = "who-bub"; box.hidden = true; el.after(box); }
    toggleWho(box, "rec", id, owner); return;
  }
  if (!sync.myNick()) { toast("하트를 누르려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  const v = rxState.get(id) || { n: 0, mine: false, c: 0 }, on = !v.mine;
  v.mine = on; v.n = Math.max(0, v.n + (on ? 1 : -1)); rxState.set(id, v);
  paintRx(btn, el.querySelector(".rx-cmt"), v.n, v.mine, v.c);
  try { await sync.likeRec(owner, id, on); }
  catch { v.mine = !on; v.n = Math.max(0, v.n + (on ? -1 : 1)); paintRx(btn, el.querySelector(".rx-cmt"), v.n, v.mine, v.c); toast("인터넷 연결을 확인해 주세요"); }
}
// 기록 하나의 댓글 창
let rcNow = null;
async function openRc(owner, recId, title = "") {
  rcNow = { owner, recId, title };
  $("rcTitle").innerHTML = `${BUBBLE_()}<span>${esc(title || "댓글")}</span>`;
  $("rcList").innerHTML = `<li class="muted">불러오는 중…</li>`;
  $("rcNew").hidden = !sync.myId(); $("rcIn").value = "";
  if ($("rcDialog").open) $("rcDialog").close(); // v406: 다른 창(회원 기록 등) 뒤에 깔려 있으면 닫았다가 맨 앞에 다시
  $("rcDialog").showModal();
  await paintRc();
}
async function paintRc() {
  const r = rcNow; if (!r) return;
  try {
    const list = await sync.recComments(r.owner, r.recId);
    if (rcNow !== r) return;
    const me = sync.myId();
    $("rcList").innerHTML = list.map((c) => `<li><div><button type="button" class="who" data-u="${esc(c.user_id)}">${avatar(c.nick, c.face, "av xs")}<b>${esc(c.nick)}</b></button><small>${ago(c.created_at)}</small>${edMark(c)}${edBtn(c, "rec_comments", 300)}${c.user_id === me || r.owner === me || sync.amAdmin() ? `<button type="button" class="x" data-c="${c.id}" aria-label="댓글 지우기">✕</button>` : ""}</div><p data-bd="${esc(c.id)}">${linkHtml(esc(c.body))}</p></li>`).join("")
      || `<li class="muted">첫 댓글을 남겨 보세요</li>`;
    const v = rxState.get(r.recId); if (v) { v.c = list.length; const el = document.querySelector(`#diRx [data-rx="${CSS.escape(r.recId)}"]`); if (el) paintRx(el.querySelector(".rx-like"), el.querySelector(".rx-cmt"), v.n, v.mine, v.c, r.owner === sync.myId()); }
  } catch { $("rcList").innerHTML = `<li class="muted">댓글을 불러오지 못했어요. 이 집이 책장을 나만 보기로 바꿨을 수 있어요</li>`; }
}
$("rcSend").addEventListener("click", async () => {
  const r = rcNow, body = $("rcIn").value.trim(); if (!r || !body) return;
  if (!sync.myNick()) { toast("댓글을 남기려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  $("rcSend").disabled = true;
  try { await sync.addRecComment(r.owner, r.recId, r.title, body); $("rcIn").value = ""; await paintRc(); }
  catch { toast("댓글을 남기지 못했어요. 인터넷 연결을 확인해 주세요"); }
  $("rcSend").disabled = false;
});
$("rcList").addEventListener("click", async (e) => {
  { const w = e.target.closest(".who[data-u]"); if (w) { openMom(w.dataset.u); return; } }
  const x = e.target.closest("[data-c]"); if (!x || !confirm("이 댓글을 지울까요?")) return;
  try { await sync.deleteRecComment(x.dataset.c); await paintRc(); } catch { toast("지우지 못했어요"); }
});
$("bvScrap").addEventListener("click", () => scrapClick($("bvScrap"), $("bvSWho")));
$("pScrap").addEventListener("click", () => scrapClick($("pScrap"), $("pSWho")));
$("bvCmtGo").addEventListener("click", () => { $("bvCIn").scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => $("bvCIn").focus(), 250); });
$("bvLike").addEventListener("click", async () => {
  const b = blogNow; if (!b) return;
  if (b.user_id === sync.myId()) { if (b.nLikes) toggleWho($("bvWho"), "blog", b.id); return; } // 내 글: 누가 눌렀는지 펼치기
  if (!sync.myNick()) { toast("하트를 누르려면 엄마 별명을 먼저 정해 주세요"); openNick(false); return; }
  const on = !b.liked;
  b.liked = on; b.nLikes = Math.max(0, (b.nLikes || 0) + (on ? 1 : -1)); paintRx($("bvLike"), $("bvCmtGo"), b.nLikes, b.liked, b.nCmts);
  try { await sync.likeBlog(b.id, on); }
  catch { b.liked = !on; b.nLikes = Math.max(0, b.nLikes + (on ? -1 : 1)); paintRx($("bvLike"), $("bvCmtGo"), b.nLikes, b.liked, b.nCmts); toast("인터넷 연결을 확인해 주세요"); }
});

// ---------- 신고 ----------
const BAN_MSG = "글쓰기가 잠시 막혀 있어요. 관리자에게 문의해 주세요";
async function reportIt(kind, id) {
  if (!confirm("이 글을 신고할까요?\n관리자가 확인해서 부적절하면 지워요.")) return;
  try { await sync.report(kind, id); toast("신고했어요. 알려 주셔서 고마워요"); }
  catch { toast("신고하지 못했어요. 인터넷 연결을 확인해 주세요"); }
}

// ---------- 👑 회원 관리 (관리자만) ----------
const KIND_KO = { post: "게시판 글", comment: "게시판 댓글", blog: "블로그 글", blog_comment: "블로그 댓글", guest: "방명록" };
const DAY = 864e5;
let admMembers = [], admSort = "act", admUser = null, admFilt = "";
const maskEmail = (e) => String(e || "").replace(/^(.{1,3})[^@]*@.*$/, "$1…@…");
const admDay = (t) => { if (!t) return "-"; const d = new Date(t); return `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, "0")}`; };
// v349: 마지막 활동 — 시각이 있으면 "방금 전 · 12분 전 · 3시간 전"까지 (서버에 이미 있는 기록만 써요)
const agoText = (t) => {
  if (!t) return "기록 없음";
  const ms = Date.now() - Date.parse(t);
  if (String(t).length > 10 && ms < DAY) { const m = Math.floor(ms / 60000); return m < 5 ? "방금 전" : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; }
  const n = Math.floor(ms / DAY); return n <= 0 ? "오늘 기록" : n === 1 ? "어제 기록" : `${n}일 전`;
};
$("setAdmin").addEventListener("click", () => { $("settingsDialog").close(); openAdmin(); });
async function openAdmin() {
  $("admList").innerHTML = `<li class="muted">불러오는 중…</li>`; $("admTiles").innerHTML = ""; $("admStore").innerHTML = ""; $("admMenu").innerHTML = `<p class="muted">불러오는 중…</p>`; $("admRep").hidden = true; $("admIsbn").hidden = true;
  if (!$("adminPage").open) $("adminPage").showModal();
  try {
    const [ms, reps, acts, kg] = await Promise.all([sync.adminMembers(), sync.adminReports(), sync.adminActivity(7).catch(() => []), sync.adminKidGrades().catch(() => [])]);
    const am = new Map(acts.map((a) => [a.user_id, a])), gm = new Map(kg.map((g) => [g.user_id, g.grades || []]));
    admMembers = ms.map((m) => ({ ...m, act: am.get(m.user_id) || null, grades: gm.get(m.user_id) || [] }));
    paintAdmKids();
    paintAdmAct();
    const now = Date.now();
    // v334: 이번 주 한눈에 (회원 수) · 아래 7일 활용도 칸과 한 묶음
    const tiles = [[ms.length, "전체 회원"], [ms.filter((m) => now - Date.parse(m.joined) < 7 * DAY).length, "이번 주 가입"], [ms.filter((m) => now - (m.last_record ? Date.parse(m.last_record) : Date.parse(m.joined)) > 14 * DAY).length, "2주 넘게 쉰 회원"]];
    $("admTiles").innerHTML = tiles.map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join("");
    $("admRep").hidden = !reps.length;
    $("admRep").innerHTML = `🚨 신고된 글 <b>${reps.length}개</b> 확인하기 ›`;
    paintAdmList();
    paintArReq();
    paintAdmMenu();
    paintAdmDl();
    paintAdmCorner();
    paintAdmWs(); paintAdmFlow(); // v489
    // 관리 도구: 저장 공간
    try { const u = await sync.adminUsage(); if (u) $("admStore").innerHTML = [[`${usePct(u.files, u.files_max).toFixed(1)}%`, `사진 공간 (${fmtSize(u.files)} / ${gbTxt(u.files_max)})`], [`${usePct(u.db, u.db_max).toFixed(1)}%`, `기록 공간 (${fmtSize(u.db)} / ${gbTxt(u.db_max)})`]].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join(""); } catch { /* 숫자 없이 */ }
    // 할 일: 아직 ISBN을 안 찾아본 책 (잠수네 기록이 새로 올라오면 늘어나요)
    try { const t = await sync.adminIsbnTodo(); $("admIsbn").hidden = !t?.untried; if (t?.untried) $("admIsbn").innerHTML = `📚 ISBN 안 찾아본 책 <b>${t.untried}권</b>${(t.members || []).length ? ` <small>${t.members.slice(0, 3).map((m) => `${esc(m.nick)} ${m.n}`).join(" · ")}</small>` : ""}`; } catch { $("admIsbn").hidden = true; }
  } catch { $("admList").innerHTML = `<li class="muted">불러오지 못했어요. 관리자만 볼 수 있어요.</li>`; }
}
// v286: 자녀 학년 — 회원 줄에 "아이 2명 (초3·7세)", 위에 학년별 통계
const kidsTxt = (m) => `${m.kids}명${m.grades?.length ? ` ${m.grades.map((g) => `<i class="kg-chip${g === "졸업" ? " adult" : ""}">${esc(g === "?" ? "학년 모름" : g === "졸업" ? "어른?" : g)}</i>`).join("")}` : ""}`;
const KG_ORDER = ["3세", "4세", "5세", "6세", "7세", "초1", "초2", "초3", "초4", "초5", "초6", "중1", "중2", "중3", "고1", "고2", "고3", "?"];
function paintAdmKids() {
  const box = $("admKids"), cnt = new Map(); let all = 0;
  for (const m of admMembers) for (const g of m.grades || []) if (g !== "졸업") { cnt.set(g, (cnt.get(g) || 0) + 1); all++; }
  box.hidden = !all; if (!all) return;
  const homes = admMembers.filter((m) => m.grades?.some((g) => g !== "졸업")).length; // "졸업"은 예전에 엄마를 아이 칸에 넣은 경우라 통계에서 빼요

  box.innerHTML = `<details><summary>👧 자녀 학년 · 아이 <b>${all}명</b> <small>(${homes}집)</small></summary>
    <table class="kg-tb"><thead><tr><th>학년</th><th>아이 수</th><th>비율</th></tr></thead><tbody>${KG_ORDER.filter((g) => cnt.get(g)).map((g) => `<tr><td>${g === "?" ? "학년 모름" : g}</td><td>${cnt.get(g)}명</td><td>${Math.round((cnt.get(g) / all) * 100)}%</td></tr>`).join("")}</tbody><tfoot><tr><td>합계</td><td>${all}명</td><td>100%</td></tr></tfoot></table>
  </details>`;
}
// v334: 메뉴 사용 — 아래 메뉴 · 자주 쓰는 버튼 · 바나나책방 서랍 · 사랑방을 한 표에 (관리자 계정은 빼고 셈)
let admMenuDays = 7;
const MENU_GROUPS = [
  ["아래 메뉴", [["m_home", "홈"], ["m_port", "포트폴리오"], ["m_blog", "블로그"], ["m_board", "게시판"], ["m_stats", "소식"]]],
  ["자주 쓰는 버튼", [["m_scan", "책 스캔"], ["m_short", "바나나그램 쓰기"], ["m_snmore", "바나나그램 더 보기"], ["m_wblog", "블로그 새 글"], ["m_wpost", "게시판 새 글"], ["m_book", "책 페이지 열기"], ["m_mom", "이웃 집 구경"], ["m_bell", "알림 종"], ["m_bn", "바나나 서랍"]]],
  ["바나나책방 서랍", [["open", "서랍 열기"], ["nsl", "논술학원 선정도서"], ["tb", "교과서 수록도서"], ["snu", "서울대 추천도서"], ["ct", "고전 시간여행"], ["us", "미국 학교 추천"], ["os", "원서 주제별 목록"], ["ws", "연산 학습지 뽑기"]]],
  ["바나나 사랑방", [["sar_news", "신문 읽어주는 엄마"], ["sar_gb", "글방쪽지"]]],
];
const MENU_KO = Object.fromEntries(MENU_GROUPS.flatMap(([, xs]) => xs));
async function paintAdmMenu() {
  const box = $("admMenu");
  try {
    const st = await sync.adminMenuStats(admMenuDays);
    $("admMenuSum").textContent = `최근 ${admMenuDays}일 · 회원 ${st.users}명이 눌렀어요`; // v346: 접은 줄에 한 줄 요약
    const by = new Map(st.items.map((x) => [x.item, x])), max = Math.max(1, ...st.items.map((x) => x.n));
    const row = ([k, t]) => { const x = by.get(k) || { n: 0, u: 0 }; return `<tr class="${x.n ? "" : "z"}"><td>${t}</td><td class="mb"><i style="width:${(x.n / max) * 100}%"></i></td><td>${x.n}번</td><td>${x.u}명</td></tr>`; };
    box.innerHTML = `<div class="aw-days">${[7, 30].map((d) => `<button type="button" data-mnd="${d}" aria-pressed="${d === admMenuDays}">${d}일</button>`).join("")}<small>최근 ${admMenuDays}일 · 회원 <b>${st.users}명</b>이 눌렀어요</small></div>
      <table class="kg-tb mn-tb"><thead><tr><th>메뉴</th><th></th><th>횟수</th><th>회원</th></tr></thead>${MENU_GROUPS.map(([g, xs]) => `<tbody><tr class="mn-g"><th colspan="4">${g}</th></tr>${xs.map(row).join("")}</tbody>`).join("")}</table>
      ${st.who.length ? `<details class="mn-who"><summary>많이 누른 회원 ${st.who.length}명</summary><ol class="aw-l">${st.who.map((x) => `<li>${esc(x.nick)} <small>${x.n}번 · 주로 ${esc(MENU_KO[x.top] || x.top)}</small></li>`).join("")}</ol></details>` : ""}
      <p class="muted mn-note">아래 메뉴·버튼은 12월 10일부터 세요 · 같은 메뉴를 10초 안에 또 누르면 한 번으로 · 관리자 계정은 빼고 셈</p>`;
  } catch { box.innerHTML = `<p class="muted">불러오지 못했어요</p>`; }
}
$("admMenu").addEventListener("click", (e) => { const b = e.target.closest("[data-mnd]"); if (b) { admMenuDays = +b.dataset.mnd; paintAdmMenu(); } });
// v358: 자료 내려받기 — 신문 PDF · 게시판 · 블로그 첨부 파일을 누른 횟수 (관리자 빼고)
let admDlDays = 30;
const DL_KO = { news: "🗞️ 신문", post: "📋 게시판", blog: "📝 블로그" };
async function paintAdmDl() {
  const box = $("admDl");
  try {
    const st = await sync.adminFileDlStats(admDlDays);
    $("admDlSum").textContent = `최근 ${admDlDays}일 · ${st.n}번 · 회원 ${st.u}명`;
    const max = Math.max(1, ...st.items.map((x) => x.n));
    box.innerHTML = `<div class="aw-days">${[7, 30].map((d) => `<button type="button" data-dld="${d}" aria-pressed="${d === admDlDays}">${d}일</button>`).join("")}<small>최근 ${admDlDays}일 · <b>${st.n}번</b> · 회원 <b>${st.u}명</b></small></div>
      ${st.items.length ? `<table class="kg-tb mn-tb"><thead><tr><th>자료</th><th></th><th>횟수</th><th>회원</th></tr></thead><tbody>${st.items.map((x) => `<tr><td>${DL_KO[x.kind] || ""} ${esc(x.label || x.path.split("/").pop())}</td><td class="mb"><i style="width:${(x.n / max) * 100}%"></i></td><td>${x.n}번</td><td>${x.u}명</td></tr>`).join("")}</tbody></table>` : `<p class="muted">아직 기록이 없어요</p>`}
      <p class="muted mn-note">12월 11일부터 세요 · 같은 파일을 30초 안에 또 누르면 한 번으로 · 관리자 계정은 빼고 셈</p>`;
  } catch { box.innerHTML = `<p class="muted">불러오지 못했어요</p>`; }
}
$("admDl").addEventListener("click", (e) => { const b = e.target.closest("[data-dld]"); if (b) { admDlDays = +b.dataset.dld; paintAdmDl(); } });
// 아래 메뉴 · 책 스캔 · 종 · 바나나 서랍 · 바나나그램 더 보기 누른 것 세기 (로그인한 회원만, 메뉴 이름만 남아요)
// v489: 회원 흐름 통계용 — 앱을 연 날 · 켜 둔 시간(1분마다, 화면이 보일 때만) · 누른 아래 메뉴 (관리자 통계에서 집별 하루 한 줄)
let pingT = 0, pingOpen = false;
function appPingTick() { if (document.visibilityState !== "visible" || !sync.myId() || PEEK) return; const now = Date.now(), d = pingT ? Math.round((now - pingT) / 1000) : 0; pingT = now; sync.appPing(Math.min(d, 120), null, !pingOpen); pingOpen = true; }
setInterval(appPingTick, 60000); setTimeout(appPingTick, 8000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { pingT = Date.now(); if (sync.myId() && !PEEK) sync.appPing(0, null, true); } else if (pingT && sync.myId() && !PEEK) { sync.appPing(Math.min(Math.round((Date.now() - pingT) / 1000), 120)); pingT = 0; } });
document.addEventListener("click", (e) => { const b = e.target.closest(".tabbar [data-go]"); if (b && sync.myId() && !PEEK && /^[a-z_]{1,20}$/.test(b.dataset.go)) sync.appPing(0, b.dataset.go); }, true);
const MENU_LOG = [[".tabbar [data-go]", (b) => "m_" + b.dataset.go], ["#fab", "m_scan"], ["#bnBtn", "m_bn"], ["#bellBtn", "m_bell"], ["#snMore", "m_snmore"]];
document.addEventListener("click", (e) => {
  if (!sync.myId()) return;
  for (const [sel, k] of MENU_LOG) { const b = e.target.closest(sel); if (b) { sync.pickLogAdd(typeof k === "function" ? k(b) : k); return; } }
}, true);
// v323: 코너 화면 — 코너 글 목록 · 코너장은 글쓰기와 통계
let cnNow = "";
const nwSchTag = (p) => { const t = Date.parse(p.publish_at || p.created_at); if (!(t > Date.now() + (p.publish_at ? 0 : 3 * 60e3))) return ""; /* v544: 방금 쓴 글은 폰 시계가 조금 늦어도 「예약」으로 안 보이게 */ const d = new Date(t); // v360: 예약 글 (글쓴이·관리자만 보여요)
  return `<span class="sch-tag">⏰ ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} 예약</span>`; };
// v392: 코너 글 목록 한 칸 — 번호 · 제목(두 줄까지) · 글쓴이 · 날짜 · 💬 댓글 수 (글방쪽지 · 엄마 칼럼 · 새 코너 공통)
const cnFresh = (p) => { const t = Date.parse(p.created_at); return t <= Date.now() && Date.now() - t < CN_DOT_KEEP; };
function cnRow(p, no, attr, isNew, who) {
  const t = Date.parse(p.created_at), d = new Date(t);
  return `<button type="button" class="cn-row" ${attr}><span class="cn-no">${no}</span><span class="cn-tx"><span class="cn-t">${nwSchTag(p)}${esc(p.title)}${isNew ? `<i class="cn-new">NEW</i>` : ""}</span>`
    + `<span class="cn-m">${esc(who || p.nick)} · ${t > Date.now() ? "예약" : `${d.getMonth() + 1}/${d.getDate()}`}${p.nComments ? ` · <b>💬 ${p.nComments}</b>` : ""}</span></span></button>`;
}
// v475: 코너·팀방 글을 지웠거나(다른 기기 포함) 이미 없는 글이면, 열려 있는 코너 화면을 다시 불러와요 (대문글이 남아 보이던 것)
function dropCornerPost(id) {
  const had = (tm.posts || []).some((x) => x.id === id);
  if (tm.posts) tm.posts = tm.posts.filter((x) => x.id !== id);
  if ((had || $("cornerPage").open) && cnNow) openCorner(cnNow);
}
// v584: 팀방 이름은 늘 한 줄 — 길면 글씨를 조금씩 줄이고(22→17px), 그래도 길면 끝을 … 으로 (누르면 다 보여요)
function tmFit() {
  const h = $("cnTitle"), n = h.querySelector(".tmx-nm"); if (!n || !$("cornerPage").classList.contains("tmx")) return;
  h.style.fontSize = ""; if (h.classList.contains("full")) return;
  for (let z = 21; z >= 17 && n.scrollWidth > n.clientWidth; z--) h.style.fontSize = `${z}px`;
}
$("cnTitle").addEventListener("click", () => { const h = $("cnTitle"), n = h.querySelector(".tmx-nm"); if (n && (h.classList.contains("full") || n.scrollWidth > n.clientWidth)) { h.classList.toggle("full"); tmFit(); } });
addEventListener("resize", () => { if ($("cornerPage").open) tmFit(); });
async function openCorner(cn) {
  const head = sync.amAdmin() || sync.myCorners().includes(cn);
  let list = [];
  try { list = await sync.listCornerPosts(cn); } catch { if (!head) return false; }
  const old = cn === "gb" || cn === "news", info = sync.cornerInfo(cn); // v356: 새 코너는 글이 없어도 열려요 (안내 · 신청 링크)
  if (!list.length && !head && old) return false;
  cnNow = cn;
  $("cnTitle").innerHTML = cn === "gb" ? `${GB_LOGO}글방쪽지` : cn === "news" ? "📰 신문 읽어주는 엄마" : `<span class="tmx-ic">${icHtml(info?.icon)}</span><span class="tmx-nm">${esc(info?.name || "")}</span>`; // v325: 강변글방 로고
  $("cornerPage").classList.toggle("tmx", !old); $("cnTitle").title = old ? "" : info?.name || ""; $("cnTitle").classList.remove("full"); // v584: 팀방 먹색 옷
  $("cnIntro").textContent = old ? "" : info?.intro || ""; $("cnIntro").hidden = !$("cnIntro").textContent;
  $("cnNews").hidden = cn !== "news"; $("cnList").hidden = cn === "news"; $("cornerPage").classList.toggle("is-news", cn === "news"); // v352: 신문 코너는 세 탭
  if (cn === "news") nwOpen(list);
  $("cornerPage").classList.toggle("is-gb", cn === "gb"); $("cnGbTabs").hidden = cn !== "gb"; $("cnGb").hidden = true; $("cnGbW").hidden = true;
  if (cn === "gb") gbwPosts = list;
  if (cn === "gb") requestAnimationFrame(() => { const ths = [...$("cnList").querySelectorAll("[data-ph]")]; if (ths.length) sync.thumbUrls(ths.map((x) => x.dataset.ph)).then((u) => ths.forEach((x, k) => { if (u[k]) x.innerHTML = `<img src="${esc(u[k])}" alt="" loading="lazy">`; })).catch(() => {}); }); // v389: 글방쪽지 · 고전 빙고(아래에 같이 하기) · 아이 글 세 탭 (열면 늘 글방쪽지)
  if (cn === "gb") gbTab("note");
  $("cnList").innerHTML = cn === "gb" && list.length ? list.map((p, i) => { const fut = Date.parse(p.created_at) > Date.now(), nw = !fut && Date.now() - Date.parse(p.created_at) < CN_DOT_KEEP; // v389: 글방쪽지는 카드 — 첫 사진(없으면 강변글방 로고) · 글 첫 두 줄
      return `<li><button type="button" class="pl-row gb-card" data-id="${p.id}">${p.photos?.[0] ? `<span class="gbc-th" data-ph="${esc(p.photos[0])}"></span>` : `<span class="gbc-th logo">${GB_LOGO}</span>`}<span class="gbc-tx"><span class="gbc-tag"><i>글방쪽지 ${list.length - i}편</i>${nw ? `<b>NEW</b>` : ""}${fut ? `<b class="sch">예약</b>` : ""}</span><span class="gbc-t">${nwSchTag(p)}${esc(p.title)}</span><span class="gbc-p">${esc(snBodyTx(p).slice(0, 140))}</span><span class="gbc-m">${esc(p.nick)} · ${gbDate(p.created_at)} · 💬 ${p.nComments || 0}</span></span></button></li>`; }).join("")
    : list.length ? list.map((p, i) => `<li>${cnRow(p, list.length - i, `data-id="${p.id}"`, cnFresh(p))}</li>`).join("")
    : `<li class="muted">아직 코너 글이 없어요.${head ? " 첫 글을 올려 보세요!" : ""}</li>`;
  $("cnWrite").hidden = !head;
  $("cnGuide").textContent = "신문 코너 의견 글 보기 ›"; $("cnGuide").hidden = cn !== "news"; // v389: 글방쪽지 안내 보기는 뺐어요
  cnHead = head;
  const lk = !old && /^https:\/\/\S+$/.test(info?.link || "") ? info.link : ""; // v356: 새 코너 신청 링크 (안내 바로 아래, 새 창)
  $("cnLink").hidden = !lk; if (lk) { $("cnLink").href = lk; $("cnLink").textContent = `📝 ${info.link_label || "신청하기"} ›`; }
  { const kn = kids.filter((k) => !k.adult && k.nick); $("cnKidNick").hidden = !lk || PEEK || !kn.length; /* v559: 바깥 신청 링크 위에 우리 아이 별명 (눌러서 복사) */
    if (lk && kn.length) $("cnKidNick").innerHTML = `<p>신청할 때 <b>바나나북코드 아이 별명 그대로</b> 적어 주세요</p><div>${kn.map((k) => `<button type="button" class="cn-kn-b" data-kn="${esc(k.nick)}">${esc(k.nick)} <small>복사</small></button>`).join("")}</div>`; }
  $("cnEditBtn").hidden = !head || old; // v395: 코너장·관리자는 코너 화면에서 안내·링크 고치기
  const ck = !old && info?.mode === "checkin"; $("cnBoard").hidden = !ck; // v398: 날짜별 인증 코너
  if (ck) { if (!list.length) $("cnList").innerHTML = ""; cnbLoad(cn, head); }
  $("cnLinkNote").classList.remove("st"); $("cnLinkNote").textContent = !old && !(["full", "go"].includes(TM_ST?.[cn]) && !lk) ? info?.link_note || "" : ""; $("cnLinkNote").hidden = !$("cnLinkNote").textContent; // v395: 링크 아래 안내 글
  { const ed = info?.end_day || TM_END[cn], pe = !old && ed && TM_ST?.[cn] === "old"; $("cnPast").hidden = !pe; /* v559: 끝난 신청 링크 코너 = 지난 팀방 (신청 단추는 닫기) · v561: 신청 링크 팀방도 */
    if (pe) { $("cnLink").hidden = true; $("cnKidNick").hidden = true; $("cnPast").innerHTML = `🏁 ${info?.start_day ? `${pastMD(info.start_day)}~` : ""}${pastMD(ed)} 끝난 몰데예요 · <b>「지난 팀방」</b>에 보관돼요`; } }
  $("cnTeam").hidden = true; $("cnTeamBoard").hidden = true; $("cornerPage").classList.remove("is-team", "tm-shut", "tm-in"); tm.posts = list;
  if (!old) tmLoad(cn).then((t) => { if (!t) return; $("cnBoard").hidden = true; $("cnList").hidden = true; $("cnWrite").hidden = true; $("cornerPage").classList.add("is-team"); tbLoad(cn); }); // v422: 팀방이면 모집·참가 신청 · v423: 팀방 보드
  if (!$("cornerPage").open) $("cornerPage").showModal();
  tmFit();
  return true;
}
// ===== v422: 팀방 — 모집·참가 신청 (선착순 · 고른 학년만 · 인원까지 · 시작 날까지) =====
const tm = { k: "", info: null, posts: [], board: null, sel: "", swap: false, swapA: null };
const tmSd = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일(${tbDow(d)})에 시작해요`; // v584
const tmMd = (d) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");
async function tmLoad(cn) {
  tm.k = cn; let info = null;
  try { info = await sync.cornerJoinInfo(cn); } catch { return false; }
  if (cnNow !== cn || !info?.team) return false;
  // v423: 팀장은 저절로 참가 — 학년이 맞는 아이(없으면 첫 아이)로
  if (info.head && !PEEK && !(info.members || []).some((m) => m.mine) && kids.length) {
    const tg = !info.target || info.target === "전체" ? null : info.target.split("·");
    const k = kids.find((x) => !x.adult && (!tg || tg.includes(gradeOf(x)))) || kids.find((x) => !x.adult) || kids[0];
    try { await sync.cornerJoin(cn, k.id, k.nick, gradeOf(k)); info = await sync.cornerJoinInfo(cn); toast(`팀장이라 ${k.nick}(으)로 저절로 참가했어요`); } catch { /* 다음에 다시 */ }
  }
  tm.info = info; tmPaint(); $("cnTeam").hidden = false; return true;
}
function tmPaint() {
  const i = tm.info, t = localDay(), open = !!i.start && t <= i.start, full = !!i.cap && i.n >= i.cap;
  const tg = !i.target || i.target === "전체" ? null : i.target.split("·");
  const mine = new Set((i.members || []).filter((m) => m.mine).map((m) => m.kid_id));
  const can = (k) => (tg ? tg.includes(gradeOf(k)) : true);
  const ks = kids.filter((k) => !k.adult || !tg);
  const qOf = (id) => (i.members || []).find((m) => m.mine && m.kid_id === id)?.q || null; // v514: 내 아이 취소 쪽지
  let h = `<div class="tm-sum"><span class="tm-st ${i.end && t > i.end ? "end" : !open ? "go" : full ? "full" : "on"}">${i.end && t > i.end ? "끝남" : !open ? "진행 중" : full ? "마감" : "모집 중"}</span>${i.lead_nick ? `<span class="tm-lead-n">팀장 <b>${esc(i.lead_nick)}</b></span>` : ""}<span><b>${i.n}</b> / ${i.cap || "-"}명</span><span>${tg ? esc(tg.join("·")) : "전체 학년"}</span><span>${tmMd(i.start)} ~ ${tmMd(i.end)}</span></div>`;
  if (i.end && t > i.end) h += `<p class="tm-ended">🏁 끝난 팀방이에요 · <b>「지난 팀방」</b>에 보관돼요 · ${pastCmtTxt(i.end, (i.members || []).some((m) => m.mine && !m.out))}</p>`; // v559
  if (i.cap) h += `<div class="tm-bar"><i style="width:${Math.min(100, (i.n / i.cap) * 100)}%"></i></div>`;
  if (open && AUTH.user && !PEEK) {
    h += `<p class="tm-h">${full ? "자리가 다 찼어요" : "어느 아이로 참가할까요? <small>선착순이에요</small>"}</p><div class="tm-kids">${ks.map((k) => { const m = mine.has(k.id), ok = can(k);
      return `<button type="button" class="tm-kid${m ? " in" : ""}" data-tk="${esc(k.id)}"${!m && (!ok || full) ? " disabled" : ""}><span><b>${esc(k.nick)}</b><small>${esc(gradeOf(k) || "학년 없음")}${!m && !ok ? " · 학년이 안 맞아요" : ""}</small></span><em>${m ? (qOf(k.id)?.st === "ask" ? "· 취소 쪽지 보냄" : i.head ? "· 참가 중 ✕" : "· 참가 중") : full ? "· 마감" : ok ? "+ 참가 신청" : ""}</em></button>`; }).join("") || `<small class="muted">아이를 먼저 등록해 주세요</small>`}</div>`;
  } else if (!open) h += `<p class="tm-h">모집이 끝났어요${mine.size ? " · 참가 중이에요" : ""}</p>`;
  const ms = i.members || [];
  h += `<details class="tm-ms"${ms.length && ms.length <= 12 ? " open" : ""}><summary>참가자 ${ms.length}명</summary>${ms.length ? `<ol>${ms.map((m) => `<li${m.mine ? ' class="me"' : ""}><b>${esc(m.nick || "?")}</b>${m.lead ? ` <span class="tm-lead">팀장</span>` : ""} <small>${esc(m.kid || "")} · ${esc(m.grade || "")}</small></li>`).join("")}</ol>` : `<p class="muted">아직 아무도 없어요. 첫 참가자가 되어 보세요!</p>`}</details>`;
  // v582: 자리가 다 찼거나 모집이 끝나면 한 줄로 접어요 — 누르면 원래 내용(참가자 · 참가 취소)이 펴져요
  const box = $("cnTeam"), end = i.end && t > i.end, fold = !end && (full || !open);
  box.classList.toggle("fold", fold);
  $("cornerPage").classList.toggle("tm-shut", fold); $("cornerPage").classList.toggle("tm-in", fold && ms.some((m) => m.mine && !m.out)); // v583: 마감·진행 중이면 모바일에서 팀소개를 빼고, 참가 중인 분은 마감 줄도 빼요
  if (fold) {
    const was = box.dataset.k === String(tm.k) && !!box.querySelector(".tm-fold")?.open;
    const my = [...new Set(ms.filter((m) => m.mine && !m.out).map((m) => m.kid).filter(Boolean))];
    h = `<details class="tm-fold"${was ? " open" : ""}><summary><span class="tm-st ${t >= i.start ? "go" : "full"}">${t >= i.start ? "진행 중" : "마감"}</span><span><b>${i.n}</b>명</span>${i.start && t < i.start ? `<span class="tm-sd">${tmSd(i.start)}</span>` : `<span>${tmMd(i.start)} ~ ${tmMd(i.end)}</span>`}${my.length ? `<span class="tm-my">${esc(my.join("·"))} 참가 중</span>` : ""}</summary><div class="tm-fold-in">${h}</div></details>`;
  }
  box.dataset.k = String(tm.k); box.innerHTML = h;
  // v584: 마감되면 「신청 받는 중」 안내 대신 시작하는 날만, 시작하면 그것도 빼요 (모집 중이면 적어 둔 안내 그대로)
  if (fold) { const ln = $("cnLinkNote"), pre = !!i.start && t < i.start; ln.hidden = !pre; ln.classList.toggle("st", pre); ln.textContent = pre ? tmSd(i.start) : ""; }
}
$("cnTeam").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tk]"); if (!b || b.disabled) return;
  const k = kids.find((x) => x.id === b.dataset.tk); if (!k) return;
  const inn = (tm.info.members || []).some((m) => m.mine && m.kid_id === k.id);
  if (inn && !tm.info.head) { // v514: 참가 취소는 팀장 권한 — 팀장에게 쪽지로 부탁
    const q = (tm.info.members || []).find((m) => m.mine && m.kid_id === k.id)?.q;
    b.disabled = true;
    try {
      if (q?.st === "ask") { if (confirm(`${k.nick} 취소 쪽지를 거둘까요?`)) { await sync.teamQuitCancel(q.id); toast("쪽지를 거뒀어요"); } }
      else { const msg = prompt(`${k.nick} 참가 취소는 팀장이 해 줘요.\n팀장에게 쪽지를 보낼게요. 남길 말 (안 적어도 돼요)`, ""); if (msg !== null) { await sync.teamQuitAsk(tm.k, k.id, msg); toast("팀장에게 쪽지를 보냈어요"); } }
    } catch { toast("처리하지 못했어요. 다시 해 주세요"); }
    await tmLoad(tm.k); tbLoad(tm.k); return;
  }
  if (inn && !confirm(`${k.nick} 참가를 취소할까요? 자리가 다시 나요.`)) return;
  b.disabled = true;
  try {
    if (inn) { await sync.cornerLeave(tm.k, k.id); toast("참가를 취소했어요"); }
    else { const n = await sync.cornerJoin(tm.k, k.id, k.nick, gradeOf(k)); toast(`🎉 ${n}번째로 들어왔어요!`); }
  } catch (err) {
    const m = String(err?.message || err);
    toast(m.includes("full") ? "아쉽게도 자리가 다 찼어요" : m.includes("grade") ? "이 팀방 학년이 아니에요" : m.includes("closed") || m.includes("started") ? "모집이 끝났어요" : "처리하지 못했어요. 다시 해 주세요");
  }
  await tmLoad(tm.k); tbLoad(tm.k);
});
// ===== v423: 팀방 보드 — 그날 대문글 + 진행글 · 순서 달력 · 출석부 · 예약결석 · 순서 바꾸기(팀장) =====
// v581: 글이 올라갈 수 있는 시간 — 대문글 전날 16시 ~ 전날 밤 22시(v582) · 출석글은 대문글이 올라오면 바로(전날부터 미리) ~ 그날 밤 12시 (공지는 없음)
function tmWin(w) {
  if (!w?.day || !["gate", "prog"].includes(w.kind)) return null;
  const y = +w.day.slice(0, 4), m = +w.day.slice(5, 7) - 1, d = +w.day.slice(8, 10);
  return w.kind === "gate" ? { from: new Date(y, m, d - 1, 16), to: new Date(y, m, d - 1, 22) } : { from: new Date(y, m, d - 1, 16), to: new Date(y, m, d, 23, 59, 59) };
}
const TB_DOW = ["일", "월", "화", "수", "목", "금", "토"];
const tbDow = (d) => TB_DOW[new Date(d + "T00:00:00").getDay()];
async function tbLoad(cn) {
  let b = null; try { b = await sync.teamBoard(cn); } catch { return; }
  if (cnNow !== cn || !b) return;
  tm.board = b;
  try { const l = await sync.listTeamPosts(cn); if (cnNow !== cn) return; tm.posts = l; } catch { /* 처음 받은 100개로 */ } // v581: 팀방 글 전부(본문 없이) — 출석부가 100개에서 끊기지 않게
  const days = (b.days || []).map((x) => x.day), t = localDay();
  if (!days.includes(tm.sel)) tm.sel = days.includes(t) ? t : days.find((d) => d > t) || days[days.length - 1] || "";
  tbPaint(); $("cnTeamBoard").hidden = false;
}
function tbPaint() {
  const B = tm.board, me = AUTH.user?.id, t = localDay(), now = new Date(), tom = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const days = B.days || [], d = tm.sel;
  const restM = new Map((B.rest || []).map((x) => [x.day, x.name])); // v523: 공휴일 = 팀방 쉬는 날 (대문글·출석 없음)
  const isFut = (p) => Date.parse(p.created_at) > Date.now(), posts = (tm.posts || []).filter((p) => p.topic?.team && (!isFut(p) || p.user_id === me)); // v581: 내 예약 글(대문글·출석글)은 나한테 보여요
  const gateOf = (day) => posts.find((p) => p.topic.team === "gate" && p.topic.day === day);
  const progOf = (day) => posts.filter((p) => p.topic.team === "prog" && p.topic.day === day).sort((a, b) => b.created_at.localeCompare(a.created_at)); // v581: 새 글이 위
  const mems = B.members || [], meM = mems.find((m) => m.u === me), amIn = !!meM && !meM.out;
  const users = [...new Map(mems.map((m) => [m.u, m])).values()];
  const kidsOf = (u) => mems.filter((m) => m.u === u).map((m) => m.kid).join("·");
  const abs = new Set((B.abs || []).map((a) => `${a.u}|${a.day}`));
  const did = new Set(posts.filter((p) => ["prog", "gate"].includes(p.topic.team) && !isFut(p)).map((p) => `${p.user_id}|${p.topic.day}`));
  // v455: 팀방 공지 — 팀장·관리자가 쓰고 3개까지 맨 위에 고정 · 나머지는 「지난 공지」
  const canNote = B.head || sync.amAdmin(), ndt = (p) => { const x = new Date(p.created_at); return `${x.getMonth() + 1}/${x.getDate()}`; };
  const nts = posts.filter((p) => p.topic.team === "notice");
  const pinT = (p) => Number(p.topic.pinAt) || Date.parse(p.created_at);
  const pins = nts.filter((p) => p.topic.pin !== false).sort((a, b) => pinT(b) - pinT(a)).slice(0, 3);
  const rest = nts.filter((p) => !pins.includes(p)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const nm = sync.cornerInfo(tm.k)?.name || "";
  // 목록 제목: 팀방 이름·날짜 머리말은 빼고 부제만 (한 줄에 다 보이게)
  const tT = (p, w) => { let x = String(p.title || "").trim(); if (nm && x.startsWith(nm)) x = x.slice(nm.length).trim(); else if (nm && x.startsWith(`[${nm}`)) x = x.slice(nm.length + 1).replace("]", " ·").trim();
    const bk = (nm.match(/^\[[^\]]+\]/) || [])[0]; if (bk && w !== "공지" && x.startsWith(bk)) x = x.slice(bk.length).trim(); // v586: 앞을 [아잠인증방] 만 쓴 제목도 떼고 보여 줌
    return x.replace(new RegExp(`^(\\d+/\\d+\\s*)?${w}\\s*[·:\\-]?\\s*`), "").trim(); };
  const line = (p, tag, cls, tx, sub = "") => `<button type="button" class="tb-l ${cls}" data-pid="${p.id}">${cls.includes("prog") ? `<span class="tb-ar" aria-hidden="true">↳</span>` : ""}${tag}${nwSchTag(p)}<b>${tx}</b><small>${sub}${p.nComments ? ` <span class="tb-cm">💬 ${p.nComments}</span>` : ""}</small></button>`;
  const noteL = (p) => `<div class="tb-nr">${line(p, `<span class="tb-tag note">공지</span>`, "note", esc(tT(p, "공지") || p.title), `${esc(p.nick)}`)}${canNote && p.user_id === me ? `<button type="button" class="link-btn" data-tbpin="${p.id}" data-on="${pins.includes(p) ? 0 : 1}">${pins.includes(p) ? "고정 풀기" : "다시 고정"}</button>` : ""}</div>`;
  const N = pins.map(noteL).join("") + (rest.length ? `<button type="button" class="tb-more" data-tbold>${tm.oldN ? "지난 공지 접기" : `지난 공지 ${rest.length}개`}</button>${tm.oldN ? rest.map(noteL).join("") : ""}` : "");
  const NW = canNote ? `<button type="button" class="link-btn tb-note-w" data-tbw="notice">공지 쓰기</button>` : "";
  if (!days.length) { $("cnTeamBoard").innerHTML = `<div class="tb-main">${NW}${N ? `<div class="tb-list">${N}</div>` : ""}<p class="muted tb-empty">참가자가 생기면 대문글 순서가 저절로 짜여요.</p></div>`; return; }
  // v443: 모집 중에는 순서가 계속 바뀌니 모집 마지막 날(시작 전날)부터 보여 줌 · 팀장·관리자는 늘 보임
  const d0 = days[0].day, open0 = localDay(new Date(+d0.slice(0, 4), +d0.slice(5, 7) - 1, +d0.slice(8, 10) - 1));
  const early = t < open0;
  if (early && !B.head && !sync.amAdmin()) { $("cnTeamBoard").innerHTML = `<div class="tb-main">${NW}${N ? `<div class="tb-list">${N}</div>` : ""}<p class="muted tb-empty">대문글 순서는 시작 전날(${tmMd(open0)})에 보여요.</p></div>`; return; }
  // 왼쪽 — v581: 잠수네처럼 대문글 아래에 출석글이 붙는 목록 (대문글이 있어야 출석글)
  const solo = B.gate === "head", nowT = Date.now(), dW = (x) => `${tmMd(x)}(${tbDow(x)})`, dB = (x) => `${tmMd(x)}<span class="tb-wd">(${tbDow(x)})</span>`; // v584: 단추의 요일은 모바일에서 빼요
  const live = (day) => { const g = gateOf(day); return g && !isFut(g) ? g : null; };
  const myG = days.find((x) => x.u === me && !gateOf(x.day) && tmWin({ kind: "gate", day: x.day }).to.getTime() > nowT);
  const gOpen = myG && tmWin({ kind: "gate", day: myG.day }).from.getTime() <= nowT;
  const tRow = days.find((x) => x.day === t), nxG = days.find((x) => x.day > t && live(x.day));
  const mineOn = (day) => posts.some((p) => p.topic.team === "prog" && p.topic.day === day && p.user_id === me);
  const wDays = [tRow && live(t) && !(mineOn(t) && nxG) ? t : "", nxG ? nxG.day : ""].filter(Boolean); // 대문글이 올라온 날: 오늘 · 다음 날(미리)
  const hasDraft = (k, day) => { try { return !!localStorage.getItem(PD_KEY({ k: tm.k, kind: k, day })); } catch { return false; } };
  const nRow = days.find((x) => x.day === tom && !gateOf(tom)), nw = nRow && tmWin({ kind: "gate", day: tom }); // v582: 내일 대문글은 오늘 밤 10시까지
  const why = tRow && !live(t) ? "오늘은 대문글이 없어서 출석글을 쓸 수 없어요" : "다음 대문글이 올라오면 쓸 수 있어요";
  let L = `<div class="tb-acts">${amIn && myG ? `<button type="button" class="tb-gw${gOpen ? "" : " wait"}" data-tbw="gate" data-d="${myG.day}">${dB(myG.day)} 대문글 ${gOpen ? "쓰기" : "예약"}</button>` : ""}`
    + (!amIn ? "" : wDays.length ? wDays.map((x) => `<button type="button" class="tb-pw" data-tbw="prog" data-d="${x}">${dB(x)} 글쓰기</button>`).join("") : `<button type="button" class="tb-pw off" data-tbwhy="${esc(why)}">글쓰기</button>`)
    + (amIn && myG && hasDraft("gate", myG.day) ? `<button type="button" class="tb-dr" data-tbw="gate" data-d="${myG.day}"><i>!</i> 임시대문글 있음</button>` : "") + `${NW}</div>`
    + (amIn && myG ? `<p class="tb-hint">대문글은 전날 오후 4시~밤 10시 · 예약도 돼요</p>` : "");
  if (tRow && !live(t)) L += `<div class="tb-miss"><p>오늘은 대문글이 올라오지 않아 출석이 없어요 · 모두 결석이에요</p></div>`;
  if (nRow && nowT >= nw.from) L += `<div class="tb-miss"><p>${nowT > nw.to ? `내일(${dW(tom)})은 대문글이 올라오지 않아 출석이 없어요 · 모두 결석이에요` : `<b>내일(${dW(tom)}) 대문글이 아직 없어요</b> · ${esc(nRow.nick || "?")}님 차례 (오늘 밤 10시까지)`}</p></div>`;
  if (restM.has(t)) L += `<div class="tb-rest"><b>오늘은 쉬는 날</b><p>${esc(restM.get(t))}이라 대문글·출석글이 없고 결석으로 세지 않아요</p></div>`;
  tm.open ||= new Set(); tm.full ||= new Set();
  const nDid = (day) => new Set(posts.filter((p) => ["prog", "gate"].includes(p.topic.team) && p.topic.day === day && !isFut(p)).map((p) => p.user_id)).size;
  const shown = days.filter((x) => gateOf(x.day) || progOf(x.day).length || x.day < t).map((x) => x.day).reverse();
  const top = shown.find((x) => live(x)) || shown[0], fut = shown.filter((x) => x > t && !live(x)).length, dn = (tm.dn || 3) + fut; // 최근 3일만 (내 예약 대문글은 따로)
  const block = (day) => { const g = gateOf(day), pr = progOf(day), row = days.find((x) => x.day === day), isTop = day === top || day === t || tm.open.has(day);
    const h = g ? line(g, `<span class="tb-tag gate">대문글</span>`, "gate", `<span class="tb-dt">${dB(day)}</span> ${esc(tT(g, "대문글"))}`, esc(g.nick)) : `<div class="tb-l gate none"><span class="tb-tag gate">대문글</span><b><span class="tb-dt">${dB(day)}</span> 대문글 없음</b><small>${esc(row?.nick || "")}</small></div>`;
    const pl = (p) => line(p, `<span class="tb-tag in">출석</span>`, `prog${p.user_id === me ? " mine" : ""}`, esc(tT(p, "진행글") || "진행글"), `${esc(p.nick)}${kidsOf(p.user_id) ? `<span class="tb-kd"> · ${esc(kidsOf(p.user_id))}</span>` : ""}`);
    const lim = isTop ? (tm.full.has(day) ? pr.length : 10) : 0;
    let vis = pr.slice(0, lim); const mine = pr.filter((p) => p.user_id === me && !vis.includes(p)); vis = vis.concat(mine);
    const left = pr.length - vis.length;
    const more = !isTop && left ? `<button type="button" class="tb-more in" data-tbopen="${day}">출석 ${nDid(day)}명 보기</button>` : isTop && left ? `<button type="button" class="tb-more in" data-tbfull="${day}">출석글 ${left}개 더 보기</button>` : isTop && day !== t && day !== top && pr.length ? `<button type="button" class="tb-more in" data-tbopen="${day}">접기</button>` : isTop && pr.length > 10 ? `<button type="button" class="tb-more in" data-tbfull="${day}">접기</button>` : "";
    return `<div class="tb-day" data-tbd="${day}">${h}${vis.map(pl).join("")}${more}${!pr.length && g && isTop && !isFut(g) ? `<p class="muted tb-none">아직 출석글이 없어요</p>` : ""}</div>`; };
  const L1 = N + shown.slice(0, dn).map(block).join("") + (shown.length > dn ? `<button type="button" class="tb-more" data-tbdn>지난 날 더 보기</button>` : "");
  L += L1 ? `<div class="tb-list">${L1}</div>` : `<p class="muted tb-empty">첫 대문글이 올라오면 여기에 글이 쌓여요.</p>`;
  // 오른쪽: 순서 달력 — v472: 한 줄에 한 주(평일만 월~금 · 매일 월~일), 예약결석한 차례는 빨갛게, 팀장은 날짜를 눌러 맞바꾸기
  const wk = B.days_mode === "daily" ? 7 : 5, absDay = (x) => abs.has(`${x.u}|${x.day}`);
  const monOf = (dd) => { const z = new Date(dd + "T00:00:00"); z.setDate(z.getDate() - ((z.getDay() + 6) % 7)); return localDay(z); };
  const weeks = []; for (const x of [...days, ...[...restM].filter(([k]) => !days.some((y) => y.day === k)).map(([day, name]) => ({ day, rest: name }))].sort((a, b) => a.day.localeCompare(b.day))) { const m0 = monOf(x.day); let w = weeks[weeks.length - 1]; if (!w || w.m !== m0) weeks.push((w = { m: m0, c: Array(wk).fill(null) })); const di = (new Date(x.day + "T00:00:00").getDay() + 6) % 7; if (di < wk) w.c[di] = x; }
  const sw = B.head && tm.swap, swA = sw && tm.swapA ? days.find((x) => x.day === tm.swapA) : null;
  const cell = (x) => { if (!x) return `<span class="tb-cd emp"></span>`; if (x.rest) return `<button type="button" class="tb-cd rest${x.day === d ? " sel" : ""}" data-tbday="${x.day}" title="${esc(x.rest)}"><span>${+x.day.slice(5, 7)}/${+x.day.slice(8)}</span><b>${esc(x.rest.replace(/^대체공휴일\((.+)\)$/, "$1 대체"))}</b></button>`; const gg = gateOf(x.day), ab = absDay(x);
    return `<button type="button" class="tb-cd${x.day === d && !sw ? " sel" : ""}${x.day === t ? " today" : ""}${x.u === me ? " me" : ""}${ab ? " ab" : ""}${swA?.day === x.day ? " pick" : ""}" data-tbday="${x.day}"><span>${+x.day.slice(5, 7)}/${+x.day.slice(8)}</span><b>${esc(x.nick || "?")}</b>${ab ? "<em>예약결석</em>" : ""}${gg ? "<i>✓</i>" : ""}</button>`; };
  const warn = B.head && !solo ? days.filter((x) => x.day >= t && absDay(x) && !gateOf(x.day)) : [];
  let R = `${early ? `<p class="muted tb-early">팀원에게는 ${tmMd(open0)}부터 보여요 (팀장·관리자만 지금 보여요)</p>` : ""}`
    + (warn.length ? `<div class="tb-warn"><p>⚠ 대문글 차례인데 예약결석한 분이 있어요 · 날짜를 눌러 다른 분과 바꿔 주세요</p>${warn.map((x) => `<button type="button" data-tbsw="${x.day}">${tmMd(x.day)} <b>${esc(x.nick || "?")}</b> ›</button>`).join("")}</div>` : "")
    + (solo ? `<details class="tb-box" open><summary>대문글 <small>팀장 혼자 · ${B.days_mode === "daily" ? "매일" : "평일만"} · 공휴일 쉼</small></summary><p class="tb-solo">팀장 <b>${esc(days[0]?.nick || tm.info?.lead_nick || "")}</b>님이 날마다 대문글을 열어요. 팀원은 출석글만 써요.</p>${B.head ? `<button type="button" class="link-btn tb-gmode" data-tbg="rot">돌아가며 쓰기로 바꾸기</button>` : ""}` : "")
    + (solo ? "" : `<details class="tb-box"${tm.calOpen ? " open" : ""} data-tbfold="cal"><summary>대문글 순서 <small>${B.days_mode === "daily" ? "매일" : "평일만"} · 공휴일 쉼</small></summary>`
    + (B.head ? `<p class="tb-swh">${sw ? swA ? `<b>${tmMd(swA.day)} ${esc(swA.nick || "?")}</b>님과 바꿀 분을 아래에서 골라 주세요` : "바꿀 날짜를 눌러 주세요" : "팀장은 순서를 맞바꿀 수 있어요"} <button type="button" class="link-btn" data-tbsw="${sw ? "off" : "on"}">${sw ? "그만 바꾸기" : "순서 바꾸기"}</button></p>` : "")
    + `<div class="tb-cal w${wk}"><div class="tb-wh">${TB_DOW.slice(1).concat(TB_DOW[0]).slice(0, wk).map((x) => `<span>${x}</span>`).join("")}</div>${weeks.map((w) => `<div class="tb-wk">${w.c.map(cell).join("")}</div>`).join("")}</div>`)
    + (!solo && B.head ? `<button type="button" class="link-btn tb-gmode" data-tbg="head">팀장 혼자 쓰기로 바꾸기</button>` : ""); let W = ""; // v515: 출석부는 PC에서 두 칸 아래 넓게
  if (swA && !solo) { // 맞바꿀 사람 고르기: 그 사람의 (오늘 이후) 첫 차례 날짜와 맞바꿔요
    const nx = (u) => days.find((x) => x.u === u && x.day >= t);
    R += `<div class="tb-swl">${users.filter((m) => !m.out && m.u !== swA.u).map((m) => { const n = nx(m.u); return `<button type="button" data-tbswu="${m.u}"><b>${esc(m.nick || "?")}</b><small>${n ? tmMd(n.day) : "차례 없음"}</small></button>`; }).join("")}</div>`;
  }
  R += `</details>`;
  // 출석부 — v472: 기간 전체를 한 판에 (지난 날 O · X, 예약결석 예, 앞으로는 빈칸, 오늘 노랑)
  { const mo = (x) => +x.day.slice(5, 7), dn = (x) => +x.day.slice(8), leadNick = tm.info?.lead_nick || "";
    const aD = [...days, ...[...restM].filter(([k]) => !days.some((y) => y.day === k) && k >= (days[0]?.day || "") && k <= (days[days.length - 1]?.day || "")).map(([day, name]) => ({ day, rest: name }))].sort((a, b) => a.day.localeCompare(b.day)); // v523: 쉬는 날도 자리만 흐리게
    const head = aD.map((x, k) => `<th class="${x.day === t ? "td" : ""}${k && mo(x) !== mo(aD[k - 1]) ? " mb" : ""}">${k === 0 || mo(x) !== mo(aD[k - 1]) ? `<small>${mo(x)}월</small>` : ""}${dn(x)}</th>`).join("");
    tm.attFull = `<div class="tb-att"><table><thead><tr><th></th>${head}<th>결석</th></tr></thead><tbody>${users.map((m) => { let miss = 0;
      const cells = aD.map((x, k) => { const kk = `${m.u}|${x.day}`, cl = `${x.day === t ? " td" : ""}${k && mo(x) !== mo(aD[k - 1]) ? " mb" : ""}`;
        if (x.rest) return `<td class="hd${cl}" title="${esc(x.rest)}">·</td>`; if (did.has(kk)) return `<td class="ok${cl}">O</td>`; if (abs.has(kk)) return `<td class="rs${cl}">예</td>`; if (x.day < t) { miss++; return `<td class="no${cl}">X</td>`; } return `<td class="${cl.trim()}"></td>`; }).join("");
      const isLead = !!leadNick && m.nick === leadNick; // v472: 팀장 줄은 이름이 길어도 「팀장」 한 마디로
      return `<tr class="${m.out ? "out" : ""}${isLead ? " lead" : ""}"><th title="${esc(m.nick || "?")}"><span class="nk">${isLead ? "팀장" : esc(m.nick || "?")}</span><small>${esc(kidsOf(m.u))}</small></th>${cells}<td class="${miss >= 3 ? "no" : ""}">${m.out ? "탈락" : miss}</td></tr>`; }).join("")}</tbody></table></div>`;
    // v515: 출석부 — 사람마다 점 한 줄 (점 하나 = 하루, 주마다 살짝 띄움) · 전체 표는 따로
    const wk = (d) => { const z = new Date(d + "T00:00:00"); z.setDate(z.getDate() - ((z.getDay() + 6) % 7)); return localDay(z); };
    const rows = users.map((m) => { let miss = 0;
      const dots = aD.map((x, k) => { const kk = `${m.u}|${x.day}`, gap = k && wk(x.day) !== wk(aD[k - 1].day) ? " gp" : "", td = x.day === t ? " td" : "";
        let c = "e", lb = "아직";
        if (x.rest) { c = "h"; lb = `쉬는 날 · ${x.rest}`; } else if (did.has(kk)) { c = "g"; lb = "출석"; } else if (abs.has(kk)) { c = "y"; lb = "예약결석"; } else if (x.day < t) { c = "r"; lb = "결석"; miss++; }
        return `<i class="ad ${c}${gap}${td}" title="${tmMd(x.day)} ${lb}" data-tbad="${tmMd(x.day)} ${lb}"></i>`; }).join("");
      const isLead = !!leadNick && m.nick === leadNick, gone = m.out || miss >= 3;
      return `<div class="ad-row${gone ? " out" : ""}${isLead ? " lead" : ""}"><span class="ad-nk" title="${esc(m.nick || "?")}">${isLead ? "팀장" : esc(m.nick || "?")}</span><span class="ad-dots">${dots}</span><b class="ad-n">${gone ? "탈락" : miss}</b></div>`; }).join("");
    R += `<details class="tb-box"${tm.attOpen ? " open" : ""} data-tbfold="att"><summary>출석부 <small>결석 3번이면 탈락</small></summary><div class="ad-list">${rows}</div><p class="ad-key"><i class="ad g"></i>출석 <i class="ad r"></i>결석 <i class="ad y"></i>예약결석 <i class="ad e"></i>아직${restM.size ? ' <i class="ad h"></i>쉬는 날' : ""}</p><button type="button" class="link-btn" data-tbattfull>전체 표 보기 →</button></details>`; }
  // 예약결석
  if (amIn || B.head) {
    const fut = days.filter((x) => x.day >= t || B.head), myAbs = (B.abs || []).filter((a) => a.u === me); // v515: 팀장·관리자는 지난 날도
    const dayOpts = (sel) => days.map((x) => `<option value="${x.day}"${x.day === sel ? " selected" : ""}>${tmMd(x.day)} (${tbDow(x.day)})</option>`).join("");
    R += `<details class="tb-box"><summary>예약결석 <small>${amIn ? `내 예약결석 ${myAbs.length}/3` : "팀장"}</small></summary><div class="tb-abs">`
      + (B.head ? `<select id="tbAbsWho">${users.filter((m) => !m.out).map((m) => `<option value="${m.u}"${m.u === me ? " selected" : ""}>${esc(m.nick || "?")}</option>`).join("")}</select>` : "")
      + `<select id="tbAbsDay">${fut.map((x) => `<option value="${x.day}">${tmMd(x.day)} (${tbDow(x.day)})</option>`).join("")}</select><button type="button" class="link-btn" data-tbabs="on">걸기</button>`
      + `${(B.abs || []).filter((a) => a.u === me || B.head).sort((a, b) => a.day.localeCompare(b.day)).map((a) => `<div class="tb-ab"><span><i class="tb-abn">${esc(users.find((m) => m.u === a.u)?.nick || "?")}</i>${B.head ? "" : " · "}${B.head ? `<select class="tb-absmv" data-from="${a.day}" data-u="${a.u}" aria-label="날짜 바꾸기">${dayOpts(a.day)}</select>` : tmMd(a.day)}</span>${a.day >= t || B.head ? `<button type="button" class="link-btn" data-tbabsoff="${a.day}" data-u="${a.u}">${B.head ? "지우기" : "풀기"}</button>` : ""}</div>`).join("")}</div></details>`;
  }
  // v514: 그만두기 — 시작한 뒤에는 팀장에게 쪽지로 · 팀장이 받아 주면 그 아이는 「그만둠」
  { const qs = B.quits || [], askQ = qs.filter((q) => q.st === "ask"), mineQ = qs.filter((q) => q.u === me);
    if (B.head && askQ.some((q) => q.u !== me)) R = `<div class="tb-quits"><p><b>그만두기 쪽지 ${askQ.filter((q) => q.u !== me).length}</b></p>${askQ.filter((q) => q.u !== me).map((q) => `<div class="tb-q"><span><b>${esc(q.nick || "?")}</b> · ${esc(q.kid || "")}${q.msg ? `<small>${esc(q.msg)}</small>` : ""}</span><button type="button" class="link-btn" data-tbqd="${q.id}" data-ok="1">받아주기</button><button type="button" class="link-btn" data-tbqd="${q.id}" data-ok="0">다음에</button></div>`).join("")}</div>` + R;
    const myKids = mems.filter((m) => m.u === me && !m.out);
    if (amIn && myKids.length && days[0].day <= t) {
      R += `<details class="tb-box"><summary>그만두기 <small>팀장에게 쪽지</small></summary><div class="tb-abs">${myKids.map((m) => { const q = mineQ.find((x) => x.kid === m.kid && x.st === "ask"), dn = mineQ.find((x) => x.kid === m.kid && x.st === "no");
        return q ? `<div class="tb-ab"><span>${esc(m.kid || "")} · 팀장에게 보냈어요</span><button type="button" class="link-btn" data-tbqc="${q.id}">쪽지 거두기</button></div>`
          : `<div class="tb-ab"><span>${esc(m.kid || "")}${dn ? " · 팀장이 「다음에」라고 했어요" : ""}</span><button type="button" class="link-btn" data-tbq="${esc(m.kid || "")}">그만두고 싶어요</button></div>`; }).join("")}</div></details>`;
    }
  }
  $("cnTeamBoard").innerHTML = `<div class="tb-main">${L}</div><div class="tb-side">${R}</div>${W ? `<div class="tb-full">${W}</div>` : ""}`;
}
$("cnTeamBoard").addEventListener("change", async (e) => { // v515: 팀장·관리자 예약결석 날짜 바꾸기
  const sl = e.target.closest(".tb-absmv"); if (!sl) return; const from = sl.dataset.from, to = sl.value; if (!to || to === from) return;
  if (!confirm(`${tmMd(from)} 예약결석을 ${tmMd(to)}로 옮길까요?`)) { sl.value = from; return; }
  sl.disabled = true;
  try { await sync.teamAbsentMove(tm.k, sl.dataset.u, from, to); toast(`${tmMd(to)}로 옮겼어요`); }
  catch (err) { toast(String(err?.message || err).includes("dup") ? "그날은 이미 예약결석이에요" : "옮기지 못했어요"); }
  tbLoad(tm.k);
});
$("cnTeamBoard").addEventListener("toggle", (e) => { const f = e.target?.dataset?.tbfold; if (f === "cal") tm.calOpen = e.target.open; else if (f === "att") tm.attOpen = e.target.open; }, true); // v515: 접고 편 것 기억 (다시 그려도)
$("cnTeamBoard").addEventListener("click", async (e) => {
  const ad = e.target.closest("[data-tbad]"); if (ad) { toast(ad.dataset.tbad); return; } // v515: 점 누르면 날짜
  if (e.target.closest("[data-tbattfull]")) { $("tbAttBody").innerHTML = tm.attFull || ""; $("tbAttDlg").showModal(); return; }
  const B = tm.board; if (!B) return;
  const sv = e.target.closest("[data-tbsw]"); // v472: 팀장 순서 맞바꾸기
  if (sv) { const v = sv.dataset.tbsw; tm.swap = v !== "off"; tm.swapA = v === "on" || v === "off" ? null : v; tbPaint(); return; }
  const su = e.target.closest("[data-tbswu]");
  if (su && tm.swapA) { const a = B.days.find((x) => x.day === tm.swapA), nb = (B.members || []).find((m) => m.u === su.dataset.tbswu);
    if (!a || !nb) return; su.disabled = true;
    try { await sync.teamSwap(tm.k, a.u, nb.u); toast(`${a.nick}님 ↔ ${nb.nick}님 순서를 바꿨어요`); } catch { toast("순서를 바꾸지 못했어요"); }
    tm.swapA = null; tbLoad(tm.k); return; }
  const dy = e.target.closest("[data-tbday]");
  if (dy && tm.swap && dy.classList.contains("rest")) return; // v523: 쉬는 날은 맞바꾸기 없음
  if (dy && tm.swap && B.head) { tm.swapA = tm.swapA === dy.dataset.tbday ? null : dy.dataset.tbday; tbPaint(); return; }
  if (dy) { const day = tm.sel = dy.dataset.tbday; (tm.open ||= new Set()).add(day); tm.dn = 400; tbPaint(); // v581: 달력에서 누르면 그날 묶음으로
    const el = $("cnTeamBoard").querySelector(`[data-tbd="${day}"]`); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); else { const x = B.days.find((y) => y.day === day); toast(x ? `${tmMd(day)} 대문글은 ${x.nick || "?"}님 차례예요` : `${tmMd(day)}은 쉬는 날이에요`); } return; }
  const wy = e.target.closest("[data-tbwhy]"); if (wy) { toast(wy.dataset.tbwhy, 3000); return; }
  const op = e.target.closest("[data-tbopen]"); if (op) { const s = (tm.open ||= new Set()), day = op.dataset.tbopen; s.has(day) ? s.delete(day) : s.add(day); tbPaint(); return; }
  const fu = e.target.closest("[data-tbfull]"); if (fu) { const s = (tm.full ||= new Set()), day = fu.dataset.tbfull; s.has(day) ? s.delete(day) : s.add(day); tbPaint(); return; }
  if (e.target.closest("[data-tbdn]")) { tm.dn = (tm.dn || 3) + 7; tbPaint(); return; }
  if (e.target.closest("[data-tbold]")) { tm.oldN = !tm.oldN; tbPaint(); return; }
  const pid = e.target.closest("[data-pid]"); if (pid) { openPost(pid.dataset.pid); return; }
  const w = e.target.closest("[data-tbw]"); if (w) { wTeamPre = { k: tm.k, kind: w.dataset.tbw, day: w.dataset.d || localDay() }; openWrite(); return; }
  const pn = e.target.closest("[data-tbpin]"); // v455: 공지 고정 풀기 · 다시 고정 (쓴 사람만)
  if (pn) { const on = pn.dataset.on === "1"; pn.disabled = true;
    try { const p = await sync.getPost(pn.dataset.tbpin); await sync.savePost({ id: p.id, board: p.board, title: p.title, body: p.body, photos: p.photos || [], topic: { ...(p.topic || {}), pin: on, ...(on ? { pinAt: Date.now() } : {}) } }); toast(on ? "공지를 다시 고정했어요" : "공지 고정을 풀었어요"); }
    catch { toast("바꾸지 못했어요"); }
    openCorner(tm.k); return; }
  const tg = e.target.closest("[data-tbg]"); // v514: 대문글 돌아가며 ↔ 팀장 혼자
  if (tg) { const g = tg.dataset.tbg;
    if (!confirm(g === "head" ? "오늘부터 대문글을 팀장 혼자 쓸까요?\n앞으로의 대문글 차례가 모두 팀장으로 바뀌어요." : "오늘부터 대문글을 돌아가며 쓸까요?\n앞으로의 차례를 들어온 순서대로 다시 짜요.")) return;
    tg.disabled = true; try { await sync.teamGateSet(tm.k, g); toast(g === "head" ? "이제 팀장 혼자 대문글을 써요" : "이제 돌아가며 대문글을 써요"); } catch { toast("바꾸지 못했어요"); } tbLoad(tm.k); return; }
  const tq = e.target.closest("[data-tbq]"); // v514: 그만두기 쪽지 (팀원 → 팀장)
  if (tq) { const kn = tq.dataset.tbq, kid = kids.find((k) => k.nick === kn); if (!kid) { toast("아이를 찾지 못했어요"); return; }
    const msg = prompt(`${kn} 팀방을 그만두고 싶다고 팀장에게 쪽지를 보내요.\n팀장에게 남길 말 (안 적어도 돼요)`, ""); if (msg === null) return;
    tq.disabled = true; try { await sync.teamQuitAsk(tm.k, kid.id, msg); toast("팀장에게 쪽지를 보냈어요"); } catch { toast("보내지 못했어요"); } tbLoad(tm.k); return; }
  const tqc = e.target.closest("[data-tbqc]");
  if (tqc) { tqc.disabled = true; try { await sync.teamQuitCancel(tqc.dataset.tbqc); toast("쪽지를 거뒀어요"); } catch { toast("처리하지 못했어요"); } tbLoad(tm.k); return; }
  const tqd = e.target.closest("[data-tbqd]"); // 팀장: 받아주기 · 다음에
  if (tqd) { const ok = tqd.dataset.ok === "1"; if (ok && !confirm("받아 주면 그 아이는 「그만둠」이 되고 출석부에서 빠져요. 받아 줄까요?")) return;
    tqd.disabled = true; try { await sync.teamQuitDecide(tqd.dataset.tbqd, ok); toast(ok ? "그만두기를 받아 줬어요" : "「다음에」로 답했어요"); } catch { toast("처리하지 못했어요"); } tbLoad(tm.k); return; }
  const ab = e.target.closest("[data-tbabs]"), off = e.target.closest("[data-tbabsoff]");
  if (ab || off) {
    const day = off ? off.dataset.tbabsoff : $("tbAbsDay")?.value, who = off ? off.dataset.u : $("tbAbsWho")?.value || null;
    if (!day) return;
    try { const n = await sync.teamAbsent(tm.k, day, !off, who && who !== AUTH.user?.id ? who : null); toast(off ? (tm.board?.head ? "예약결석을 지웠어요" : "예약결석을 풀었어요") : `${tmMd(day)} 예약결석을 걸었어요 (${n}/3)`); }
    catch (err) { const m = String(err?.message || err); toast(m.includes("max") ? "예약결석은 3번까지예요" : m.includes("past") ? "지난 날은 팀장님만 고칠 수 있어요" : "처리하지 못했어요"); }
    tbLoad(tm.k);
  }
});
// ===== v398: 코너 고치기 — 아이콘 눌러 고르기 · 우리 색 8가지 =====
const CNE_ICONS = ["📌", "🧩", "📚", "✏️", "📰", "🎯", "🏆", "🧠", "🔬", "🎨", "🎵", "🌱", "🍌", "🗓️", "💬", "⭐"];
const CNE_COLORS = [["#2F5D3A", "숲 초록"], ["#6F9F97", "세이지 청록"], ["#C89B3C", "바나나 금색"], ["#7A5A2F", "흙 갈색"], ["#B5653A", "벽돌 주황"], ["#B83F7A", "자두 분홍"], ["#7E5BB5", "라벤더 보라"], ["#3E6FA8", "바다 파랑"]];
function cnePaintPick() {
  const ic = $("cneIcon").value.trim(), co = ($("cneColor").value || "").toLowerCase();
  $("cneIcons").innerHTML = CNE_ICONS.map((e) => `<button type="button" data-ic="${e}" class="${e === ic ? "on" : ""}">${e}</button>`).join("");
  $("cneSw").innerHTML = CNE_COLORS.map(([c, n]) => `<button type="button" data-co="${c}" class="${c.toLowerCase() === co ? "on" : ""}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join("");
}
$("cneIcons").addEventListener("click", (e) => { const b = e.target.closest("[data-ic]"); if (b) { $("cneIcon").value = b.dataset.ic; cnePaintPick(); } });
$("cneSw").addEventListener("click", (e) => { const b = e.target.closest("[data-co]"); if (b) { $("cneColor").value = b.dataset.co; cnePaintPick(); } });
$("cneIcon").addEventListener("input", cnePaintPick); $("cneColor").addEventListener("input", cnePaintPick);

// ===== v398: 코너 신청서 (회원 → 대장님) =====
const caAdd = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return localDay(x); };
const CA_MODE = { link: "신청 링크로", checkin: "날짜별 인증", special: "특별한 코너" };
const CA_ST = { wait: "기다리는 중", open: "열렸어요 🎉", hold: "보류", no: "이번엔 어려워요" };
let caMode = "checkin";
let caGate = "rot"; // v514: 대문글 — rot 돌아가며 · head 팀장 혼자
const CA_GDESC = { rot: "팀장이 먼저, 그다음 늦게 들어온 분부터 하루씩 대문글을 열어요.", head: "팀장이 날마다 대문글을 열어요. 팀원은 진행글만 써요." };
const CA_MAX_DAYS = 31; // v416: 코너 기간 최대 한 달
// v420: 참가할 학년 — 팀장이 마음대로 켜고 끄기 (고른 학년 아이만 참가)
const CA_GR = [["유아", ["5세", "6세", "7세"]], ["초등", ["초1", "초2", "초3", "초4", "초5", "초6"]], ["중등", ["중1", "중2", "중3"]], ["고등", ["고1", "고2", "고3"]]];
const CA_GALL = CA_GR.flatMap((r) => r[1]);
const caOn = new Set();
function caPaintGr() {
  $("caGrades").innerHTML = CA_GR.map(([n, gs]) => `<div class="ca-gr"><small>${n}</small>${gs.map((g) => `<button type="button" data-g="${g}" class="${caOn.has(g) ? "on" : ""}">${g}</button>`).join("")}</div>`).join("");
  const sel = CA_GALL.filter((g) => caOn.has(g));
  $("caWho").textContent = !sel.length ? "참가할 학년을 하나 이상 눌러 주세요" : sel.length === CA_GALL.length ? "전체 학년 — 누구나 참가할 수 있어요" : `${sel.join(" · ")} 아이만 참가할 수 있어요`;
}
const caTarget = () => { const sel = CA_GALL.filter((g) => caOn.has(g)); return sel.length === CA_GALL.length ? "전체" : sel.join("·"); };
const CA_MDESC = { link: "🎉 몰입데이처럼 짧은 이벤트예요. 신청 링크로 사람을 모아요. 대문글 순서·인증·결석은 없고, 승인되면 「안내 고치기」에서 신청 링크와 안내 글을 적어요.", checkin: "기존 잠수네 팀방 방식이에요. 날짜마다 글을 올려 인증해요.", special: "한 권 깊이 읽기처럼 다양한 아이디어예요. 방법은 관리자와 상의해요." };
async function openCa() {
  const t = localDay(); $("caStart").min = caAdd(t, 1); $("caStart").max = caAdd(t, 14); if (!$("caStart").value || $("caStart").value < caAdd(t, 1) || $("caStart").value > caAdd(t, 14)) $("caStart").value = caAdd(t, 10);
  caEndRange();
  caPaintGr();
  caGate = "rot"; $("caGates").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.g === "rot")); $("caGDesc").textContent = CA_GDESC.rot;
  caModeUi();
  $("caMine").innerHTML = "";
  $("caDialog").showModal(); $("caDialog").scrollTop = 0; $("caX").focus({ preventScroll: true }); // v524: 열 때 맨 위부터 (입력칸으로 저절로 내려가지 않게)
  try {
    const mine = await sync.myCornerApps();
    $("caMine").innerHTML = mine.length ? `<div class="ca-mine"><b>내 신청</b>${mine.map((a) => `<div class="ca-mi"><span>${esc(a.name)} <small>${a.start_day.slice(5).replace("-", "/")} · ${CA_MODE[a.mode] || ""}</small></span><em class="ca-st ${a.status}">${CA_ST[a.status] || a.status}</em>${a.memo ? `<small class="ca-memo">관리자: ${esc(a.memo)}</small>` : ""}${a.status === "wait" ? `<button type="button" class="link-btn" data-cadel="${a.id}">신청 취소</button>` : ""}</div>`).join("")}</div>` : "";
  } catch { /* 목록만 못 봄 */ }
}
$("sarApply").addEventListener("click", openCa);
$("caCancel").addEventListener("click", () => $("caDialog").close());
$("caX").addEventListener("click", () => $("caDialog").close()); // v524: 팀방 신청 창 오른쪽 위 ✕
// v416: 코너 기간은 최대 한 달 (시작 날짜 + 30일까지)
function caEndRange() { const st = $("caStart").value; $("caEnd").min = st; $("caEnd").max = st ? caAdd(st, CA_MAX_DAYS - 1) : ""; const en = $("caEnd").value; if (en && (en < st || en > $("caEnd").max)) $("caEnd").value = ""; }
$("caStart").addEventListener("change", caEndRange);
$("caGrades").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; const g = b.dataset.g; caOn.has(g) ? caOn.delete(g) : caOn.add(g); caPaintGr(); });
document.querySelectorAll("#caDialog .ca-gl").forEach((b) => b.addEventListener("click", () => { if (b.dataset.ga === "all") CA_GALL.forEach((g) => caOn.add(g)); else caOn.clear(); caPaintGr(); }));
$("caGates").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; caGate = b.dataset.g; $("caGates").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); $("caGDesc").textContent = CA_GDESC[caGate]; });
const caName = () => $("caName").value.normalize("NFC").trim();
const caTail = () => $("caTail").value.normalize("NFC").replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim(); // 이름 뒤에 붙이는 말 (안 써도 돼요)
const CA_NM3 = /^[가-힣A-Za-z0-9]{3}$/; // v585: 날짜별 인증 팀방 이름은 딱 3글자 · 1년 안에 같은 이름 안 됨 (서버도 확인)
const caNmUi = () => { const ck = caMode === "checkin", v = caName(), h = $("caNmHint"); h.hidden = !ck; if (!ck) return; const ok = CA_NM3.test(v), n = [...v].length;
  const tl = caTail(); h.classList.toggle("ok", ok); h.textContent = ok ? `이렇게 보여요: [${v}]${tl ? ` ${tl}` : ""}` : !n ? "딱 3글자로 지어 주세요 · 1년 안에 쓴 이름은 안 돼요" : n === 3 ? "띄어쓰기·기호·그림 없이 글자로만 3글자예요" : `지금 ${n}글자예요 · 딱 3글자로 지어 주세요`; };
$("caName").addEventListener("input", caNmUi); $("caTail").addEventListener("input", caNmUi);
const caModeUi = () => { const lk = caMode === "link"; $("caGateBox").hidden = lk; $("caCapL").hidden = lk; $("caTailL").hidden = caMode !== "checkin"; $("caName").placeholder = caMode === "checkin" ? "예: 아침방" : "예: 테트리스 몰데"; caNmUi(); }; // v561: 신청 링크(몰데)는 대문글·인원 칸 없이
$("caModes").addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (!b) return; caMode = b.dataset.m; $("caModes").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); $("caMDesc").textContent = CA_MDESC[caMode] || ""; caModeUi(); });
$("caMine").addEventListener("click", async (e) => { const b = e.target.closest("[data-cadel]"); if (!b || !confirm("이 신청을 취소할까요?")) return; try { await sync.cornerAppCancel(b.dataset.cadel); toast("신청을 취소했어요"); openCa(); } catch { toast("취소하지 못했어요"); } });
$("caSend").addEventListener("click", async () => {
  const name = caName(), st = $("caStart").value, en = $("caEnd").value, t = localDay();
  if (!name) { toast("팀방 이름을 적어 주세요"); $("caName").focus(); return; }
  if (caMode === "checkin" && !CA_NM3.test(name)) { toast("팀방 이름은 띄어쓰기 없이 딱 3글자예요"); $("caName").focus(); return; }
  if (!$("caExplain").value.trim()) { toast("관리자에게 어떤 코너인지 설명해 주세요"); $("caExplain").focus(); return; }
  if (!st || st < caAdd(t, 1) || st > caAdd(t, 14)) { toast("시작 날짜는 내일부터 2주 뒤 사이로 골라 주세요"); $("caStart").focus(); return; }
  if (!en) { toast("끝 날짜를 골라 주세요 (최대 한 달)"); $("caEnd").focus(); return; }
  if (en < st) { toast("끝 날짜가 시작보다 빨라요"); return; }
  if (en > caAdd(st, CA_MAX_DAYS - 1)) { toast("코너 기간은 최대 한 달이에요"); $("caEnd").focus(); return; }
  const cap = Number($("caCap").value); // v418: 인원 10~30명
  if (!caOn.size) { toast("참가할 학년을 하나 이상 눌러 주세요"); return; }
  if (caMode !== "link" && (!Number.isInteger(cap) || cap < 10 || cap > 30)) { toast("인원은 10명부터 30명까지 정할 수 있어요"); $("caCap").focus(); return; }
  $("caSend").disabled = true;
  try {
    await sync.cornerAppAdd({ name: caMode === "checkin" ? `[${name}]${caTail() ? ` ${caTail()}` : ""}` : name, intro: $("caIntro").value.trim(), explain: $("caExplain").value.trim(), start_day: st, end_day: en, cap: caMode === "link" ? null : cap, mode: caMode, target: caTarget(), ...(caMode === "checkin" ? { gate: caGate } : {}) });
    ["caName", "caTail", "caIntro", "caExplain", "caEnd"].forEach((id) => { $(id).value = ""; }); caOn.clear();
    $("caDialog").close(); toast("신청했어요! 관리자가 보고 알려 드릴게요");
  } catch (err) { const m = String(err?.message || ""); if (/ca name/.test(m)) { toast(/dup/.test(m) ? `「${name}」은 1년 안에 쓴 이름이에요. 다른 이름으로 지어 주세요` : "팀방 이름은 띄어쓰기 없이 딱 3글자예요", 3500); $("caName").focus(); } else toast("신청하지 못했어요 (기다리는 신청은 3개까지예요)"); } finally { $("caSend").disabled = false; }
});
async function paintAdmCnApps() {
  const box = $("admCnApps"); if (!box) return;
  let list = []; try { list = await sync.adminCornerApps() || []; } catch { box.innerHTML = `<p class="muted">불러오지 못했어요</p>`; return; }
  const w = list.filter((a) => a.status === "wait").length;
  $("admCaSum").innerHTML = w ? `<span class="adm-bad">${w}</span> 승인 기다림` : "기다리는 신청 없음"; // v443: 빨간 숫자
  const card = (a) => `<div class="ca-card${a.status === "wait" ? " wait" : ""}"><div class="ca-top"><b>${esc(a.name)}</b><em class="ca-md ${a.mode}">${CA_MODE[a.mode] || a.mode}</em></div>
    <small class="muted">${esc(a.nick || "?")} · ${a.start_day.slice(5).replace("-", "/")}${a.end_day ? `~${a.end_day.slice(5).replace("-", "/")}` : ""}${a.cap ? ` · ${a.cap}명` : ""}${a.target ? ` · ${esc(a.target)}` : ""} · ${ago(a.created_at)}</small>
    ${a.intro ? `<p class="ca-intro">${esc(a.intro)}</p>` : ""}<p class="ca-ex">${esc(a.explain)}</p>
    ${a.mode === "special" && a.status === "wait" ? `<small class="muted">특별한 코너는 열면 숨긴 채 만들어져요 — 코너 관리에서 양식을 맞추고 숨기기를 풀어 주세요</small>` : ""}
    ${a.status === "wait" ? `<div class="ca-btns"><button type="button" class="btn ghost" data-cad="no" data-id="${a.id}">거절</button><button type="button" class="btn ghost" data-cad="hold" data-id="${a.id}">보류</button><button type="button" class="btn dark" data-cad="open" data-id="${a.id}">열기</button></div>`
      : `<small class="ca-st ${a.status}">${CA_ST[a.status]}${a.memo ? ` · ${esc(a.memo)}` : ""}</small>`}</div>`;
  const waits = list.filter((a) => a.status === "wait"), done = list.filter((a) => a.status !== "wait"); // v443: 지난 신청은 접어 둠
  box.innerHTML = !list.length ? `<p class="muted">아직 신청이 없어요</p>`
    : waits.map(card).join("") + (done.length ? `<details class="ca-done"><summary>지난 신청 ${done.length}개 보기</summary>${done.map(card).join("")}</details>` : "");
}
$("admCnApps").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-cad]"); if (!b) return;
  const st = b.dataset.cad, ko = { open: "열까요?", hold: "보류할까요?", no: "거절할까요?" }[st];
  const memo = prompt(`이 코너를 ${ko}\n신청한 회원에게 보일 한 줄 메모 (비워도 돼요)`, ""); if (memo === null) return;
  try { await sync.adminCornerAppDecide(b.dataset.id, st, memo.trim()); toast(st === "open" ? "코너를 열었어요 — 신청한 회원이 코너장이 됐어요" : "알려 드렸어요"); await sync.loadCorners(); paintAdmCnApps(); paintAdmCnMng(); paintSarRows(); }
  catch { toast("처리하지 못했어요"); }
});

// ===== v398: 날짜별 인증 코너 — 일정표 + 인증(500자 · 사진 1장) =====
let cnb = { k: "", head: false, days: [], checks: [], open: "" };
const cnbMd = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
async function cnbLoad(k, head) {
  cnb.k = k; cnb.head = head;
  if (!cnb.days.length || cnb.kLoaded !== k) $("cnBoard").innerHTML = `<p class="muted">일정 불러오는 중…</p>`;
  try { const b = await sync.cornerBoard(k); cnb.days = b?.days || []; cnb.checks = b?.checks || []; cnb.kLoaded = k; } catch { $("cnBoard").innerHTML = `<p class="muted">일정을 불러오지 못했어요</p>`; return; }
  const t = localDay(); if (!cnb.open || !cnb.days.some((d) => d.id === cnb.open)) cnb.open = (cnb.days.find((d) => d.day === t) || [...cnb.days].reverse().find((d) => d.day <= t) || {}).id || "";
  cnbPaint();
}
function cnbPaint() {
  const t = localDay(), me = AUTH.user?.id, mine = new Set(cnb.checks.filter((c) => c.user_id === me).map((c) => c.day_id));
  const passed = cnb.days.filter((d) => d.day <= t).length;
  let h = `<div class="cnb-sum">내 인증 <b>${mine.size}</b> / ${cnb.days.length}${passed ? ` · 지금까지 ${passed}칸` : ""}</div>`;
  if (!cnb.days.length) h += `<p class="muted">${cnb.head ? "아직 일정이 없어요. 아래에서 일정을 넣어 주세요." : "코너장님이 곧 일정을 올려 주실 거예요."}</p>`;
  h += cnb.days.map((d) => {
    const done = mine.has(d.id), today = d.day === t, fut = d.day > t, op = cnb.open === d.id;
    const cs = cnb.checks.filter((c) => c.day_id === d.id), my = cs.find((c) => c.user_id === me);
    let row = `<div class="cnb-day${today ? " today" : ""}${fut ? " fut" : ""}${op ? " open" : ""}" data-day="${d.id}"><button type="button" class="cnb-hd" data-tog="${d.id}"><span class="cnb-st${done ? " done" : ""}">${done ? "✓" : today ? "오늘" : ""}</span><span class="cnb-t">${cnbMd(d.day)} · ${esc(d.title)}</span><small>${fut ? "아직" : `${d.n}명`}</small></button>`;
    if (op && !fut) {
      row += `<div class="cnb-body">${my ? "" : `<textarea class="cnb-in" maxlength="500" rows="3" placeholder="오늘 소감 (500자까지 · 안 써도 돼요)"></textarea><div class="cnb-act"><label class="cnb-ph">📷 사진<input type="file" accept="image/*" hidden class="cnb-file"></label><span class="cnb-phn"></span><button type="button" class="btn dark cnb-go" data-go="${d.id}">${d.day < t ? "늦게 인증하기" : "인증하기"}</button></div>`}
        ${cs.map((c) => `<div class="cnb-ck"><div class="cnb-who"><b>${esc(c.nick || "?")}</b> <small>${ago(c.at)}</small><button type="button" class="cnb-like${c.liked ? " on" : ""}" data-like="${c.id}">${c.liked ? "♥" : "♡"} ${c.likes || ""}</button>${c.user_id === me || cnb.head ? `<button type="button" class="cnb-x" data-delck="${c.id}" aria-label="인증 지우기">✕</button>` : ""}</div>${c.body ? `<p>${esc(c.body)}</p>` : ""}${c.photo ? `<img class="cnb-img" data-ph="${esc(c.photo)}" alt="" loading="lazy">` : ""}</div>`).join("") || `<p class="muted">첫 번째로 인증해 보세요!</p>`}
        ${cnb.head ? `<button type="button" class="link-btn cnb-deld" data-delday="${d.id}">이 일정 지우기</button>` : ""}</div>`;
    } else if (op && cnb.head) row += `<div class="cnb-body"><button type="button" class="link-btn cnb-deld" data-delday="${d.id}">이 일정 지우기</button></div>`;
    return row + `</div>`;
  }).join("");
  if (cnb.head) h += `<details class="cnb-add"><summary>＋ 일정 넣기 (코너장)</summary><p class="muted">한 줄에 하나씩: 날짜 · 할 일 — 예) 12/22 1장</p><textarea id="cnbAddTx" rows="4" placeholder="12/22 1장&#10;12/23 2장"></textarea><button type="button" class="btn dark" id="cnbAddGo">넣기</button></details>`;
  $("cnBoard").innerHTML = h;
  const imgs = [...$("cnBoard").querySelectorAll("img[data-ph]")];
  if (imgs.length) sync.thumbUrls(imgs.map((i) => i.dataset.ph)).then((u) => imgs.forEach((im, i) => { if (u[i]) im.src = u[i]; })).catch(() => {});
}
function cnbParse(tx) {
  const y0 = +localDay().slice(0, 4), m0 = +localDay().slice(5, 7), out = [];
  for (const line of tx.split("\n")) {
    const m = line.trim().match(/^(?:(\d{4})[.\-\/]\s*)?(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?\s*[·\-:,\/|]?\s*(.+)$/); if (!m) continue;
    const mo = +m[2], da = +m[3]; let y = m[1] ? +m[1] : y0; if (!m[1] && mo < m0 - 6) y++; // 12월에 1월 일정이면 내년
    if (mo < 1 || mo > 12 || da < 1 || da > 31) continue;
    out.push({ day: `${y}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`, title: m[4].trim().slice(0, 60) });
  }
  return out;
}
$("cnBoard").addEventListener("change", (e) => { const f = e.target.closest(".cnb-file"); if (f) { const n = f.closest(".cnb-act")?.querySelector(".cnb-phn"); if (n) n.textContent = f.files?.[0] ? "사진 1장" : ""; } });
$("cnBoard").addEventListener("click", async (e) => {
  const tg = e.target.closest("[data-tog]"); if (tg) { cnb.open = cnb.open === tg.dataset.tog ? "" : tg.dataset.tog; cnbPaint(); return; }
  const go = e.target.closest("[data-go]");
  if (go) {
    const box = go.closest(".cnb-body"), body = box.querySelector(".cnb-in")?.value.trim() || "", file = box.querySelector(".cnb-file")?.files?.[0];
    go.disabled = true;
    try {
      let photo = ""; if (file) photo = await upPhoto(file, "board");
      await sync.cornerCheckSave({ day_id: go.dataset.go, corner: cnb.k, body: body.slice(0, 500), photo });
      toast("인증했어요! 🎉"); await cnbLoad(cnb.k, cnb.head);
    } catch { toast("인증하지 못했어요"); go.disabled = false; }
    return;
  }
  const lk = e.target.closest("[data-like]");
  if (lk) { const c = cnb.checks.find((x) => x.id === lk.dataset.like); if (!c) return; const on = !c.liked; c.liked = on; c.likes = (c.likes || 0) + (on ? 1 : -1); cnbPaint(); try { await sync.cornerCheckLike(c.id, on); } catch { c.liked = !on; c.likes += on ? -1 : 1; cnbPaint(); } return; }
  const dc = e.target.closest("[data-delck]"); if (dc) { if (!confirm("이 인증을 지울까요?")) return; try { await sync.cornerCheckDel(dc.dataset.delck); await cnbLoad(cnb.k, cnb.head); } catch { toast("지우지 못했어요"); } return; }
  const dd = e.target.closest("[data-delday]"); if (dd) { if (!confirm("이 일정을 지울까요? 이 날 인증도 같이 지워져요")) return; try { await sync.cornerDayDel(dd.dataset.delday); await cnbLoad(cnb.k, cnb.head); } catch { toast("지우지 못했어요"); } return; }
  if (e.target.closest("#cnbAddGo")) {
    const rows = cnbParse($("cnbAddTx").value);
    if (!rows.length) { toast("12/22 1장 처럼 한 줄에 하나씩 적어 주세요"); return; }
    try { await sync.cornerDaysAdd(rows.map((r) => ({ ...r, corner: cnb.k }))); toast(`일정 ${rows.length}개를 넣었어요`); await cnbLoad(cnb.k, cnb.head); } catch { toast("넣지 못했어요"); }
  }
});
// v389: 글방쪽지 세 탭 — 고전 빙고 · 같이 하기는 gbx.js 가 그려요
let cnHead = false;
const gbDate = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
const gbMod = () => import("./gbx.js?v578");
const gbRpc = (n, a) => sync.sbClient().then((c) => c.rpc(n, a)); // v401: sbClient()는 Promise
const gbCtx = () => ({ kids: () => kids, activeKid: () => activeKid, setKid: (id) => { if (id && id !== activeKid) setKid(id); }, records: () => records, gradeOf, openRecord, findBook: () => openTitle(), toast });
function gbTab(t) {
  for (const b of $("cnGbTabs").querySelectorAll("[data-gbtab]")) b.classList.toggle("on", b.dataset.gbtab === t);
  $("cnList").hidden = t !== "note"; $("cnWrite").hidden = t !== "note" || !cnHead; $("cnGb").hidden = t !== "bingo"; $("cnGbW").hidden = t !== "write";
  if (t === "write") { $("cornerPage").scrollTop = 0; gbwPaint(); return; }
  if (t === "bingo") $("cnGbTabs").querySelector('[data-gbtab="bingo"]').classList.remove("dot");
  if (t === "bingo") { $("cornerPage").scrollTop = 0; gbMod().then((m) => m.gbPane($("cnGb"), gbCtx())).catch(() => { $("cnGb").innerHTML = `<p class="muted" style="padding:20px 0">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`; }); }
  else if (sync.myId()) gbMod().then((m) => m.gbDot(gbCtx())).then((d) => { $("cnGbTabs").querySelector('[data-gbtab="bingo"]').classList.toggle("dot", !!d); }).catch(() => {});
}
$("cnGbTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-gbtab]"); if (b) gbTab(b.dataset.gbtab); });
// v466: 바나나 사랑방 「고전 놀이터」 — 고전 빙고(글방쪽지에서 옮김) + 고전 시간여행(서랍에서 옮김)
function cpTab(t) {
  for (const b of $("cpTabs").querySelectorAll("[data-cp]")) { const on = b.dataset.cp === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); }
  $("cpBingo").hidden = t !== "bingo"; $("cpCt").hidden = t !== "ct";
  if (t === "bingo") gbMod().then((m) => m.gbPane($("cpBingo"), gbCtx())).catch(() => { $("cpBingo").innerHTML = `<p class="muted" style="padding:20px 0">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`; });
}
$("cpRow").addEventListener("click", () => { if (!AUTH.user) { toast("로그인하면 고전 놀이터를 쓸 수 있어요"); return; } sync.pickLogAdd("sar_cp"); $("cpPage").showModal(); $("cpPage").scrollTop = 0; cpTab("bingo"); });
$("cpTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-cp]"); if (!b) return; if (b.dataset.cp === "ct") { sync.pickLogAdd("ct"); openCt(); return; } cpTab(b.dataset.cp); }); // 시간여행은 누르면 바로 열려요
$("cpClose").addEventListener("click", () => $("cpPage").close());
$("cpCtGo").addEventListener("click", () => { sync.pickLogAdd("ct"); openCt(); });
$("recordPage").addEventListener("close", () => { if (($("cornerPage").open && !$("cnGb").hidden) || ($("cpPage").open && !$("cpBingo").hidden)) gbMod().then((m) => m.gbRefresh()).catch(() => {}); });
// v389: 글방쪽지 '아이 글' 탭 — 선생님 글을 읽고 아이가 쓴 글을 아이 포트폴리오 '글방' 칸(메모처럼)에 남겨요
// 볼 사람: 나만 보기(포트폴리오에만) · 다른 이들도 보기(gb_writes에도 — 로그인한 회원 누구나 읽어요). 엄마 글은 그냥 댓글
let gbwPost = null, gbwPosts = [], gbwSel = "", gbwKid = "", gbwPub = false, gbwFlt = "all";
const gbwKids = () => kids.filter((k) => !k.adult);
const gbwMine = () => allJournal.filter((j) => j.cat === "gb" && j.gbPost && gbwKids().some((k) => k.id === j.kid));
function gbwShow(p) { // 선생님 글 아래: 회원은 '이 글 읽고 아이 글 쓰기' · 그 글을 쓴 선생님은 아이들 글 읽기
  const box = $("pGbW");
  const on = p.topic?.corner === "gb" && !!sync.myId() && !PEEK;
  box.hidden = !on; if (!on) return;
  gbwPost = p;
  if (p.user_id && p.user_id === sync.myId()) {
    box.innerHTML = `<p class="gbw-note" style="margin-top:0">아이들 글을 불러오는 중…</p>`;
    gbRpc("gb_writes_for", { p_post: p.id }).then(({ data, error }) => {
      if (error) throw error;
      const L = data || [];
      box.innerHTML = `<b style="color:var(--forest)">✏️ 아이들이 보낸 글 ${L.length}편</b><p class="gbw-note" style="margin-top:4px">'다른 이들도 보기'로 남긴 글이에요</p>${L.map((w) => `<div class="gbw-tw"><div class="gbw-m"><b>${esc(w.kid_name || "아이")}</b>${w.grade ? `<span class="gbw-gr">${esc(w.grade)}</span>` : ""}· ${esc(w.nick || "")} · ${gbDate(w.created_at)}</div><p>${esc(w.body)}</p></div>`).join("")}`;
    }).catch(() => { box.innerHTML = `<p class="gbw-note" style="margin-top:0">아이들 글을 불러오지 못했어요</p>`; });
    return;
  }
  const done = gbwKids().filter((k) => gbwMine().some((j) => j.kid === k.id && j.gbPost === p.id));
  box.innerHTML = (gbwKids().length ? `<button type="button" class="btn lime gbw-go" id="gbwOpen">✏️ 이 글 읽고 아이 글 쓰기</button><p class="gbw-note">${done.length ? `${done.map((k) => esc(k.nick || "아이")).join(", ")} 글을 남겼어요 ✓ · ` : ""}엄마 생각은 아래 댓글로 남겨 주세요</p>` : "") + `<div id="gbwPv"></div>`;
  gbRpc("gb_writes_for", { p_post: p.id }).then(({ data, error }) => { // 다른 이들도 보기로 남긴 아이 글
    if (error || gbwPost !== p || !$("gbwPv")) return;
    const L = data || []; if (!L.length) return;
    $("gbwPv").innerHTML = `<b class="gbw-pvh">✏️ 아이들 글 ${L.length}편</b>${L.map((w) => `<div class="gbw-tw"><div class="gbw-m"><b>${esc(w.kid_name || "아이")}</b>${w.grade ? `<span class="gbw-gr">${esc(w.grade)}</span>` : ""}· ${w.mine ? "우리 집" : esc(w.nick || "")} · ${gbDate(w.created_at)}</div><p>${esc(w.body)}</p></div>`).join("")}`;
  }).catch(() => {});
}
$("pGbW").addEventListener("click", async (e) => {
  if (!e.target.closest("#gbwOpen") || !gbwPost) return;
  const id = gbwPost.id; $("postView").close();
  if (!$("cornerPage").open) { if (!(await openCorner("gb"))) return; }
  gbwSel = id; gbTab("write");
});
function gbwEnsureCat() { // 처음 쓸 때 포트폴리오에 '글방' 칸을 만들어 둬요 (신문 칸처럼, 메모 앞)
  if (catList.some((c) => c.key === "gb")) return;
  const at = catList.findIndex((c) => c.kind === "note");
  catList.splice(at < 0 ? catList.length : at, 0, { key: "gb", icon: "pencil", name: "글방", kind: "note" });
  saveCats(); refreshCats();
}
// 선생님(글방쪽지 글을 쓴 계정)이 아이 글 탭을 열면: 받은 아이 글을 선생님 글마다 묶어서 (읽기만 · 새 글 = 마지막으로 본 뒤)
const gbwTOpen = {};
async function gbwTeacher() {
  const box = $("cnGbW"), me = sync.myId(), posts = gbwPosts.filter((p) => p.user_id === me && !(Date.parse(p.created_at) > Date.now()));
  box.innerHTML = `<p class="muted" style="padding:20px 0">아이들 글을 불러오는 중…</p>`;
  let got;
  try { got = await Promise.all(posts.map((p) => gbRpc("gb_writes_for", { p_post: p.id }).then(({ data, error }) => { if (error) throw error; return data || []; }))); }
  catch { box.innerHTML = `<p class="muted" style="padding:20px 0">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`; return; }
  let seen = 0; try { seen = +localStorage.getItem("gbwTSeen") || 0; } catch {}
  const isNew = (w) => Date.parse(w.created_at) > seen, all = got.flat(), nNew = all.filter(isNew).length;
  if (posts.length && !Object.keys(gbwTOpen).length) gbwTOpen[posts[0].id] = true;
  box.innerHTML = `<div class="gbw-card"><b style="font-size:17px;color:var(--forest)">✏️ 아이들이 보낸 글 ${all.length}편</b><p class="gbw-note" style="margin-top:4px">회원들이 '다른 이들도 보기'로 남긴 글이에요${nNew ? ` · 새 글 ${nNew}편` : ""}</p></div>`
    + posts.map((p, i) => { const L = got[i], n = L.filter(isNew).length, on = !!gbwTOpen[p.id];
      return `<div class="gbw-tp"><button type="button" class="gbw-tph" data-tp="${p.id}"><span class="gb-no">${posts.length - i}</span><span class="gbw-tpt"><b>${esc(p.title)}</b><small>${gbDate(p.created_at)} · ${on ? "접기 ▲" : "펼치기 ▼"}</small></span><i class="${n ? "new" : ""}">${n ? `새 글 ${n} · ` : ""}${L.length}편</i></button>${on ? (L.length ? L.map((w) => `<div class="gbw-tw"><div class="gbw-m"><b>${esc(w.kid_name || "아이")}</b>${w.grade ? `<span class="gbw-gr">${esc(w.grade)}</span>` : ""}· ${esc(w.nick || "")} · ${gbDate(w.created_at)}${isNew(w) ? ` <span class="gbw-tag pub">새 글</span>` : ""}</div><p>${esc(w.body)}</p></div>`).join("") : `<p class="gbw-note" style="text-align:center">아직 받은 글이 없어요</p>`) : ""}</div>`; }).join("")
    + `<p class="gbw-mom" style="margin-top:14px">선생님은 읽기만 해요 · 답장이나 코멘트는 없어요</p>`;
  try { localStorage.setItem("gbwTSeen", String(Date.now())); } catch {}
}
function gbwPaint() {
  const box = $("cnGbW"), ks = gbwKids();
  if (!sync.myId()) { box.innerHTML = `<p class="muted" style="padding:20px 0">로그인하면 아이 글을 남길 수 있어요.</p>`; return; }
  if (!ks.length && gbwPosts.some((p) => p.user_id === sync.myId())) { gbwTeacher(); return; }
  if (!ks.length) { box.innerHTML = `<p class="muted" style="padding:20px 0">아이를 먼저 추가하면 아이 글을 남길 수 있어요.</p>`; return; }
  const posts = gbwPosts.filter((p) => !(Date.parse(p.created_at) > Date.now()));
  if (!posts.length) { box.innerHTML = `<p class="muted" style="padding:20px 0">선생님 글이 올라오면 그 글을 읽고 아이 글을 쓸 수 있어요.</p>`; return; }
  if (!posts.some((p) => p.id === gbwSel)) gbwSel = posts[0].id;
  if (!ks.some((k) => k.id === gbwKid)) gbwKid = (ks.find((k) => k.id === activeKid) || ks[0]).id;
  const keep = $("gbwText")?.value || "";
  const sel = posts.find((p) => p.id === gbwSel) || posts[0];
  box.innerHTML = `<div class="gbw-src"><span class="gbw-src-th">${GB_LOGO}</span><span class="gbw-src-tx"><small>이 글을 읽고 써요</small><b id="gbwPostT">${esc(sel.title)}</b></span>${posts.length > 1 ? `<span class="gbw-src-chg">바꾸기</span>` : ""}<select id="gbwPost" class="gbw-src-sel" aria-label="읽은 선생님 글 고르기"${posts.length > 1 ? "" : " disabled"}>${posts.map((p) => `<option value="${p.id}"${p.id === sel.id ? " selected" : ""}>${esc(p.title)} (${gbDate(p.created_at)})</option>`).join("")}</select></div>
<div class="gbw-card">
${ks.length > 1 ? `<div class="gbw-who"><span>누가 써요?</span><div class="gbw-pills" id="gbwKids">${ks.map((k) => `<button type="button" data-kid="${esc(k.id)}" class="${k.id === gbwKid ? "on" : ""}">${esc(k.nick || "아이")}</button>`).join("")}</div></div>` : ""}
<textarea id="gbwText" maxlength="2000" placeholder="선생님 글을 읽고 떠오른 생각을 써 보세요">${esc(keep)}</textarea>
<div class="gbw-cnt"><small id="gbwCnt">${keep.length} / 2000자</small></div>
<div class="gbw-seg" id="gbwPub"><button type="button" data-pub="0" class="${gbwPub ? "" : "on"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/></svg>나만 보기</button><button type="button" data-pub="1" class="${gbwPub ? "on" : ""}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14l11 -11"/><path d="M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5"/></svg>다른 이들도 보기</button></div>
<p class="gbw-hint">${gbwPub ? "포트폴리오에 남고, 선생님 글 아래에서 다른 회원들도 함께 읽어요" : "포트폴리오 '글방' 칸에만 남아요"}</p>
<button type="button" class="gbw-save" id="gbwGo">${gbwPub ? "남기고 함께 보기" : "남기기"}</button></div>
<p class="gbw-mom">엄마 생각은 선생님 글 아래 댓글로 남겨 주세요</p>
<h3 class="gbw-h" id="gbwMineH">우리 아이 글</h3><div id="gbwList"></div><div id="gbwFr"></div>`;
  gbwList(); gbwFriends();
}
function gbwFriends() { // 아이 글 탭 맨 아래 '친구들 글' — 다른 집이 '다른 이들도 보기'로 남긴 글
  gbRpc("gb_writes_recent").then(({ data, error }) => {
    const box = $("gbwFr"); if (error || !box) return;
    const L = (data || []).filter((w) => !w.mine); if (!L.length) { box.innerHTML = ""; return; }
    box.innerHTML = `<h3 class="gbw-h">친구들 글</h3>${L.map((w) => `<div class="gbw-it"><div class="gbw-m"><b>${esc(w.kid_name || "아이")}</b>${w.grade ? `<span class="gbw-gr">${esc(w.grade)}</span>` : ""}· ${esc(w.nick || "")} · ${gbDate(w.created_at)}</div><div class="gbw-t">「${esc(w.post_title || "")}」을 읽고</div><p>${esc(w.body)}</p>${String(w.body).length > 90 ? `<span class="gbw-more">펼치기</span>` : ""}</div>`).join("")}`;
  }).catch(() => {});
}
function gbwList() {
  const ks = gbwKids(), all = gbwMine(), has = ks.filter((k) => all.some((j) => j.kid === k.id));
  if (gbwFlt !== "all" && !has.some((k) => k.id === gbwFlt)) gbwFlt = "all";
  const L = all.filter((j) => gbwFlt === "all" || j.kid === gbwFlt).sort((a, b) => String(b.day).localeCompare(String(a.day)));
  $("gbwList").innerHTML = (has.length > 1 ? `<div class="gbw-pills flt" id="gbwFlt"><button type="button" data-f="all" class="${gbwFlt === "all" ? "on" : ""}">모두</button>${has.map((k) => `<button type="button" data-f="${esc(k.id)}" class="${gbwFlt === k.id ? "on" : ""}">${esc(k.nick || "아이")}</button>`).join("")}</div>` : "")
    + (L.length ? L.map((j) => `<div class="gbw-it"><div class="gbw-m"><b>${esc(ks.find((k) => k.id === j.kid)?.nick || "아이")}</b>${gradeOf(ks.find((k) => k.id === j.kid) || {}) ? `<span class="gbw-gr">${esc(gradeOf(ks.find((k) => k.id === j.kid)))}</span>` : ""}· ${esc(String(j.day).slice(5).replace("-", "/"))}<span class="gbw-tag${j.gbPub ? " pub" : ""}">${j.gbPub ? "함께 보기" : "나만 보기"}</span></div><div class="gbw-t">「${esc(j.gbTitle || "")}」을 읽고</div><p>${esc(j.gbBody ?? j.text ?? "")}</p>${String(j.gbBody ?? j.text ?? "").length > 90 ? `<span class="gbw-more">펼치기</span>` : ""}</div>`).join("")
      : `<div class="gbw-none">아직 쓴 글이 없어요. 위에서 첫 글을 남겨 보세요!</div>`);
}
$("cnGbW").addEventListener("click", async (e) => {
  const it = e.target.closest(".gbw-it"); if (it) { it.classList.toggle("open"); const m = it.querySelector(".gbw-more"); if (m) m.textContent = it.classList.contains("open") ? "접기" : "펼치기"; return; }
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.tp) { gbwTOpen[b.dataset.tp] = !gbwTOpen[b.dataset.tp]; gbwTeacher(); return; }
  if (b.dataset.kid) { gbwKid = b.dataset.kid; for (const x of $("gbwKids").querySelectorAll("button")) x.classList.toggle("on", x === b); return; }
  if (b.dataset.pub) { gbwPub = b.dataset.pub === "1"; gbwPaint(); return; }
  if (b.dataset.f) { gbwFlt = b.dataset.f; gbwList(); return; }
  if (b.id !== "gbwGo") return;
  const p = gbwPosts.find((x) => x.id === $("gbwPost").value), k = gbwKids().find((x) => x.id === gbwKid);
  const body = $("gbwText").value.trim();
  if (!p || !k) { toast("누가 썼는지 골라 주세요", 2500); return; }
  if (!body) { toast("글을 적어 주세요", 2500); return; }
  b.disabled = true;
  if (gbwPub) {
    const { error } = await (await sync.sbClient()).from("gb_writes").insert({ user_id: sync.myId(), post_id: p.id, kid: k.id, kid_name: String(k.nick || "아이").slice(0, 20), grade: gradeOf(k) || "", body });
    if (error) { b.disabled = false; toast("보내지 못했어요. 인터넷 연결을 확인해 주세요", 3000); return; }
  }
  { const d = localDay(); // 홈 독후감 책장 '다른 글' 탭에도 (책장은 늘 우리 집만 봐요)
    const { error } = await (await sync.sbClient()).from("essay_books").insert({ user_id: sync.myId(), kind: "other", kid: k.id, title: `「${p.title}」을 읽고`.slice(0, 200), ym: d.slice(0, 7), grp: "글방쪽지", cat: "글방쪽지", pieces: [{ k: "kid", l: "글", x: body }] });
    if (error) toast("바나나문집에는 못 넣었어요 · 포트폴리오에는 남아요", 3000); else import("./essay.js?v406").then((m) => m.esStale?.()).catch(() => {}); }
  gbwEnsureCat();
  allJournal.push({ id: uid(), day: localDay(), cat: "gb", kid: k.id, gbPost: p.id, gbTitle: p.title, gbBody: body, gbPub: gbwPub, text: `「${p.title}」 글방쪽지를 읽고\n\n${body}` });
  store.setItem(JOURNAL_KEY, JSON.stringify(allJournal)); viewJournal(); render();
  toast(gbwPub ? `✏️ ${k.nick || "아이"} 글을 남기고 함께 보게 했어요` : `✏️ ${k.nick || "아이"} 글을 포트폴리오 '글방' 칸에 남겼어요`, 3000);
  $("gbwText").value = ""; gbwFlt = "all"; gbwPaint(); $("gbwMineH").scrollIntoView({ block: "start", behavior: "smooth" });
});
$("cnGbW").addEventListener("change", (e) => { if (e.target.id === "gbwPost") { gbwSel = e.target.value; const p = gbwPosts.find((x) => x.id === gbwSel); if (p) $("gbwPostT").textContent = p.title; } });
$("cnGbW").addEventListener("input", (e) => { if (e.target.id === "gbwText") $("gbwCnt").textContent = `${e.target.value.length} / 2000자`; });
// v345: 코너 통계는 관리자 화면에 — 두 코너 최근 30일 (관리자 · 그 코너 코너장은 빼고 셈)
async function paintAdmCorner() {
  const box = $("admCorner");
  try {
    const cns = sync.cornersAll().map((x) => [x.key, esc(x.name) + (x.hidden ? " (숨김)" : "")]);
    const [st, ...posts] = await Promise.all([sync.cornerSarStats(30), ...cns.map(([cn]) => sync.listCornerPosts(cn).catch(() => []))]);
    box.innerHTML = cns.map(([cn, t], k) => {
      const x = st.find((y) => y.item === "sar_" + cn) || { n: 0, u: 0, guest: 0, who: [] };
      const ps = posts[k], sum = (f) => ps.reduce((a, p) => a + (p[f] || 0), 0);
      // v345: 연재 글마다 조회 · 댓글 · 하트
      const pl = ps.length ? `<p class="aw-h">연재 글 ${ps.length}개 · 조회 ${sum("views")} · 댓글 ${sum("nComments")} · ♥ ${sum("nLikes")}</p><ol class="aw-l cn-pl" reversed>${ps.map((p) => `<li>${esc(p.title)} <small>조회 ${p.views || 0} · 댓글 ${p.nComments} · ♥ ${p.nLikes}</small></li>`).join("")}</ol>` : `<p class="muted">아직 연재 글이 없어요</p>`;
      // v391: 들어온 회원 — 최근에 들어온 사람부터, 2칸(컴퓨터 3칸)으로, 24명씩 더 보기
      const ws = [...x.who].sort((a, b) => String(b.last || "").localeCompare(String(a.last || ""))), WN = 24;
      const who = ws.length ? `<p class="aw-h">들어온 회원 <small>${ws.length}명 · 최근 순</small></p><ul class="aw-who">${ws.map((w, i) => `<li${i >= WN ? " hidden" : ""}>${esc(w.nick)} <small>${w.n}번 · ${ago(w.last)}</small></li>`).join("")}</ul>${ws.length > WN ? `<button type="button" class="aw-more" onclick="const h=[...this.previousElementSibling.querySelectorAll('li[hidden]')];h.slice(0,${WN}).forEach((l)=>{l.hidden=false});const r=h.length-${WN};if(r>0)this.textContent='더 보기 (나머지 '+r+'명)';else this.remove()">더 보기 (나머지 ${ws.length - WN}명)</button>` : ""}` : `<p class="muted">아직 들어온 회원이 없어요</p>`;
      return `<details class="cn-st"><summary><b>${t}</b> <small>글 ${ps.length}개 · 댓글 ${sum("nComments")} · ♥ ${sum("nLikes")} · 들어온 ${x.n}번 · 회원 ${x.u}명${x.guest ? ` · 손님 ${x.guest}번` : ""}</small></summary>${pl}${who}</details>`;
    }).join("") + `<p class="muted mn-note">사랑방 줄 · 게시판 안내 줄을 눌러 코너에 들어온 횟수 · 관리자와 그 코너 코너장은 빼고 셈</p>`;
    gbMod().then((m) => m.gbAdminStats()).then((h) => box.insertAdjacentHTML("afterbegin", h)).catch(() => {}); // v389: 고전 빙고 통계
  } catch { box.innerHTML = `<p class="muted">불러오지 못했어요</p>`; }
  paintAdmCnMng(); paintAdmCnApps(); paintAdmFb();
}
// v356: 관리자 — 사랑방 코너 만들기 · 고치기 (코너장은 회원 화면에서 임명)
let cneKey = "";
function paintAdmCnMng() {
  const box = $("admCnMng"); if (!box) return;
  const hd = (k) => admMembers.filter((m) => sync.cornerOf(m.user_id).includes(k)).map((m) => m.nick || "?");
  box.innerHTML = sync.cornersAll().map((x) => `<button type="button" class="cnm-row" data-cne="${esc(x.key)}"><span class="cnm-ic" style="background:${cnColor(x.key)}">${icHtml(x.icon)}</span><span class="cnm-t"><b>${esc(x.name)}${x.hidden ? " <em>숨김</em>" : ""}</b><small>순서 ${x.sort} · 코너장 ${esc(hd(x.key).join(", ") || "없음")}${x.link ? " · 신청 링크 있음" : ""}</small></span><span class="cnm-go">고치기 ›</span></button>`).join("")
    + `<button type="button" class="btn ghost cnm-add" data-cne="">＋ 새 코너 만들기</button>`;
}
let cneHead = false; // v395: 코너장은 자기 코너 안내·링크만 고쳐요 (이름·순서·숨기기는 관리자)
function openCnEdit(k, head = false) {
  cneKey = k; cneHead = head && !sync.amAdmin(); const x = k ? sync.cornerInfo(k) : null;
  document.querySelectorAll("#cnEdit .cne-adm").forEach((el) => { el.hidden = cneHead; });
  $("cneTitle").textContent = cneHead ? (tm.info && tm.k === k && !$("cnTeam").hidden ? "팀방 안내 고치기" : "코너 안내 고치기") : x ? "코너 고치기" : "새 코너 만들기"; // v455
  $("cneName").value = x?.name || ""; $("cneIcon").value = x?.icon || ""; $("cneColor").value = x?.color || "#7A5A2F";
  $("cneSort").value = x ? x.sort : Math.max(0, ...sync.cornersAll().map((y) => y.sort || 0)) + 1;
  $("cneNote").value = x?.note || ""; $("cneIntro").value = x?.intro || ""; $("cneLink").value = x?.link || ""; $("cneLinkLabel").value = x?.link_label || ""; $("cneLinkNote").value = x?.link_note || "";
  $("cneHidden").checked = !!x?.hidden; $("cneOld").hidden = !(k === "gb" || k === "news");
  $("cneMode").value = x?.mode || "link"; cnePaintPick();
  { const team = !!(k && TM_ST && TM_ST[k] && !x?.end_day && TM_ST[k] !== "old"); $("cneDates").hidden = !k || team || k === "gb" || k === "news"; $("cneStart").value = x?.start_day || ""; $("cneEnd").value = x?.end_day || ""; } // v559
  $("cnEdit").showModal();
}
$("admCnMng").addEventListener("click", (e) => { const b = e.target.closest("[data-cne]"); if (b) openCnEdit(b.dataset.cne); });
$("cneCancel").addEventListener("click", () => $("cnEdit").close());
$("cneSave").addEventListener("click", async () => {
  const name = $("cneName").value.trim(), link = $("cneLink").value.trim();
  if (!name && !cneHead) { toast("코너 이름을 적어 주세요"); $("cneName").focus(); return; }
  if (link && !/^https:\/\/\S+$/.test(link)) { toast("링크는 https:// 로 시작하는 주소만 돼요"); $("cneLink").focus(); return; }
  const o = { key: cneKey, name, icon: $("cneIcon").value.trim(), color: $("cneColor").value, sort: parseInt($("cneSort").value, 10) || 10,
    note: $("cneNote").value.trim(), intro: $("cneIntro").value.trim(), link, link_label: $("cneLinkLabel").value.trim(), link_note: $("cneLinkNote").value.trim(), hidden: $("cneHidden").checked, mode: $("cneMode").value };
  $("cneSave").disabled = true;
  try {
    if (cneHead) await sync.cornerHeadSave({ key: cneKey, note: o.note, intro: o.intro, link: o.link, link_label: o.link_label, link_note: o.link_note });
    else await sync.adminCornerSave(o);
    if (cneKey && !$("cneDates").hidden) { const x = sync.cornerInfo(cneKey), s = $("cneStart").value, en = $("cneEnd").value; if (s !== (x?.start_day || "") || en !== (x?.end_day || "")) { await sync.cornerDatesSave(cneKey, s, en); tmStLoad(); } } // v559
    await sync.loadCorners(); $("cnEdit").close(); toast(cneKey ? "코너를 고쳤어요" : "새 코너를 만들었어요"); paintAdmCnMng(); paintSarRows(); sarDots(true);
    if ($("cornerPage").open && cnNow === cneKey) openCorner(cnNow);
  }
  catch { toast("저장하지 못했어요"); } finally { $("cneSave").disabled = false; }
});
$("cnClose").addEventListener("click", () => $("cornerPage").close());
$("cnEditBtn").addEventListener("click", () => openCnEdit(cnNow, true));
$("cnList").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) openPost(b.dataset.id); });
$("cnWrite").addEventListener("click", () => { wCornerPre = cnNow; openWrite(); });
$("cnGuide").addEventListener("click", () => { if (cnNow === "gb") location.href = "/gb.html"; else openPost(CN_OP.news); });
// ---------- v352: 신문 읽어주는 엄마 — 엄마 칼럼 · 같이 읽기 · 우리 집 도장 ----------
// 신문 = 코너 글 topic.news {ed, no, day, items:[{k,t,q}]} + PDF · 칼럼 = topic.news 없는 코너 글(대표 한 줄 topic.line)
// 같이 읽기 = news_reads(공개 이야기 · ♡) · 도장 = 포트폴리오 '신문' 칸 기록(아이별, 한 호에 한 번)
const NW_SEC = { 경제: "#1F5C8A", 과학: "#2E7D6B", 사회: "#A0612A", 국제: "#2F5D3A", 문화: "#7A3E73" };
const NW_ED = { kid: "어린이판", teen: "중고등판" };
const NW_GOAL = 20, NW_ORD = ["첫째", "둘째", "셋째", "넷째", "다섯째"];
const nw = { posts: [], tab: "", ed: "", at: {}, f: "", reads: {}, cnt: {}, kid: "" };
const nwKids = () => kids.filter((k) => !k.adult);
const nwTeen = (k) => { if (!k) return false; const i = gradeIdx(k); return i >= GRADES.indexOf("중1") && i < GRADES.indexOf("졸업"); };
const nwLabel = (k) => { const i = nwKids().findIndex((x) => x.id === k.id); return [gradeOf(k), NW_ORD[i] || ""].filter(Boolean).join(" "); };
const nwIssues = (ed) => nw.posts.filter((p) => p.topic?.news && (p.topic.news.ed || "kid") === ed);
const nwNewest = (ed) => nwIssues(ed).filter((p) => Date.parse(p.created_at) <= Date.now()).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]; // v403: 신문 NEW는 판마다 최신 호 하나만
const nwCols = () => nw.posts.filter((p) => !p.topic?.news);
const nwStamp = (postId, kid) => allJournal.find((j) => j.cat === "news" && j.news === postId && j.kid === kid);
const nwDayTxt = (iso, ed) => { const d = new Date((iso || "") + "T00:00:00"); if (isNaN(d)) return ""; const m = d.getMonth() + 1, dd = d.getDate();
  return ed === "teen" ? `${m}월 ${Math.ceil((dd + new Date(d.getFullYear(), d.getMonth(), 1).getDay()) / 7)}주` : `${m}월 ${dd}일 ${"일월화수목금토"[d.getDay()]}요일`; };
const nwSeen = (k) => { try { return JSON.parse(localStorage.getItem("kbc_nw_" + k) || "[]"); } catch { return []; } };
const nwHomesSeen = (id) => { try { return +(JSON.parse(localStorage.getItem("kbc_nw_homes") || "{}")[id] || 0); } catch { return 0; } };
const nwHomesMark = (id, n) => { try { const o = JSON.parse(localStorage.getItem("kbc_nw_homes") || "{}"); o[id] = n; const ks = Object.keys(o); if (ks.length > 60) delete o[ks[0]]; localStorage.setItem("kbc_nw_homes", JSON.stringify(o)); } catch {} };
const nwMark = (k, id) => { try { const a = nwSeen(k); if (!a.includes(id)) localStorage.setItem("kbc_nw_" + k, JSON.stringify([...a, id].slice(-300))); } catch {} };
function nwEnsureCat() { // 처음 도장 찍을 때 포트폴리오에 '신문' 칸을 만들어 둬요 (메모 앞)
  if (catList.some((c) => c.key === "news")) return;
  const at = catList.findIndex((c) => c.kind === "note");
  catList.splice(at < 0 ? catList.length : at, 0, { key: "news", icon: "news", name: "신문", kind: "time" });
  saveCats(); refreshCats();
}
function nwOpen(list) {
  nw.sch = list.filter((p) => Date.parse(p.created_at) > Date.now()); // v360: 예약 글은 탭에서 빼고 위에 따로
  nw.posts = list.filter((p) => !(Date.parse(p.created_at) > Date.now()));
  const kk = nwKids();
  if (!nw.kid || !kk.some((k) => k.id === nw.kid)) nw.kid = (kk.find((k) => k.id === activeKid) || kk[0])?.id || "";
  if (!nw.ed) nw.ed = nwTeen(kk.find((k) => k.id === nw.kid)) && nwIssues("teen").length ? "teen" : "kid";
  if (!nw.tab) nw.tab = "col";
  nwPaint();
  const ids = nw.posts.filter((p) => p.topic?.news).map((p) => p.id);
  sync.newsReadCounts(ids).then((c) => { nw.cnt = c; nwPaint(); }).catch(() => {});
}
function nwTabs() {
  const cols = nwCols(), lastCol = cols[0];
  const colDot = lastCol && !nwSeen("col").includes(lastCol.id);
  const today = nwIssues("kid")[0];
  // v357: 오늘 신문을 아직 다 안 읽었거나(아이별 도장), 마지막으로 본 뒤 다른 집 이야기가 늘었으면 빨간 점
  // v360: 새 신문은 같이 읽기 탭을 한 번 열면 꺼지고, 그 뒤 다른 집 이야기가 늘면 다시 떠요 (도장과는 상관없음)
  // v405: 탭 빨간 점은 'rdt'(같이 읽기 탭을 연 호)로 — 읽을거리 NEW('iss', 카드를 누른 호)와 따로
  const readDot = !!today && nw.tab !== "read" && ((today.topic.news.day === localDay() && !nwSeen("rdt").includes(today.id))
    || (nwSeen("rdt").includes(today.id) && (nw.cnt[today.id] || 0) > nwHomesSeen(today.id)));
  return `<div class="nw-tabs" role="tablist">${[["col", "읽을거리", colDot], ["read", "같이 읽기", readDot], ["stamp", "우리 집 도장", false]]
    .map(([k, t, d]) => `<button type="button" role="tab" data-nwtab="${k}" class="${nw.tab === k ? "on" : ""}${d ? " dot" : ""}" aria-selected="${nw.tab === k}"><span>${t}</span></button>`).join("")}</div>`;
}
function nwPaint() {
  const box = $("cnNews");
  if (nw.tab === "read") { const t = nwIssues("kid")[0]; if (t) { nwMark("rdt", t.id); if (nw.cnt[t.id] != null) nwHomesMark(t.id, nw.cnt[t.id]); } } // v405: 같이 읽기 탭을 열어도 읽을거리 NEW는 그대로
  const body = nw.tab === "read" ? nwRead() : nw.tab === "stamp" ? nwStampTab() : nwColTab();
  const sch = (nw.sch || []).length ? `<div class="nw-sch"><b>⏰ 예약한 글 ${nw.sch.length}개</b> <small>나와 관리자만 보여요</small>${nw.sch.slice().reverse().map((p) => `<button type="button" class="nw-li" data-nwpost="${p.id}">${nwSchTag(p)}<span class="t">${esc(p.title)}</span></button>`).join("")}</div>` : "";
  box.innerHTML = sch + nwTabs() + body;
  if (nw.tab === "read") nwLoadReads();
  fillSnImgs(box); // v393: 칼럼 첫 사진 · 신문 썸네일
}
// v393: 썸네일 — 신문은 호수·날짜 판(사진을 붙인 호는 그 사진), 칼럼은 첫 사진
const nwTile = (p, cls = "") => { const N = p.topic.news, ed = N.ed || "kid", d = new Date((N.day || "") + "T00:00:00");
  const sub = ed === "teen" ? nwDayTxt(N.day, ed) : isNaN(d) ? "" : `${d.getMonth() + 1}/${d.getDate()} ${"일월화수목금토"[d.getDay()]}`;
  return `<span class="nf-tile ${ed}${cls}">${p.photos?.[0] ? `<img data-sp="${esc(p.photos[0])}" alt="">` : ""}<b>제${N.no || ""}호</b><em>${sub}</em></span>`; };
const nwPrev = (s) => String(s || "").replace(/￼/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
const nwMD = (p) => { const d = new Date(p.created_at); return `${d.getMonth() + 1}/${d.getDate()}`; };
function nwColTab() { // v393: 읽을거리 — 코너장 최신 칼럼 고정 + 칼럼·신문 한 목록
  const cols = nwCols(), f = nw.cf || "", seenC = nwSeen("col"), seenI = nwSeen("iss");
  const iss = nw.posts.filter((p) => p.topic?.news);
  const pin = !f || f === "col" ? cols[0] : null;
  const rest = (f === "col" ? cols.slice(1) : f ? iss.filter((p) => (p.topic.news.ed || "kid") === f) : [...cols.slice(1), ...iss])
    .slice().sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at));
  const chips = `<div class="nw-flt">${[["", "전체"], ["col", "엄마 칼럼"], ["kid", "어린이판"], ["teen", "중고등판"]].map(([k, t]) => `<button type="button" data-nwcf="${k}" class="${f === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
  const colCard = (c, isPin) => { const ph = c.photos?.[0];
    return `<button type="button" class="nf${isPin ? " pin" : ""}" data-nwpost="${c.id}">${ph ? `<span class="nf-th"><img data-sp="${esc(ph)}" alt=""></span>` : ""}<span class="nf-tx"><span class="nf-tg">${isPin ? `<i class="pn">고정</i>` : ""}<i class="col">엄마 칼럼 ${cols.length - cols.indexOf(c)}편</i>${(cnFresh(c) || (c === cols[0] && Date.parse(c.created_at) <= Date.now())) && !seenC.includes(c.id) ? /* v460: 최신 칼럼은 안 읽은 사람에게 계속 NEW */ `<i class="nw">NEW</i>` : ""}</span>`
      + `<b>${esc(c.title)}</b><span class="nf-p">${esc(nwPrev(c.body))}</span><span class="nf-m">${esc(c.nick)} · 코너장 · ${nwMD(c)}${c.nComments ? ` · <em>댓글 ${c.nComments}</em>` : ""}</span></span></button>`; };
  const issCard = (p) => { const N = p.topic.news, ed = N.ed || "kid";
    return `<button type="button" class="nf" data-nwopen="${ed}:${nwIssues(ed).indexOf(p)}"><span class="nf-th">${nwTile(p)}</span><span class="nf-tx"><span class="nf-tg"><i class="${ed}">${NW_ED[ed]} 제${N.no || ""}호</i>${cnFresh(p) && !seenI.includes(p.id) && nwNewest(ed) === p ? `<i class="nw">NEW</i>` : ""}</span>`
      + `<b>${nwDayTxt(N.day, ed)}</b><span class="nf-p">${esc((N.items || []).map((x) => x.t).join(" · "))}</span><span class="nf-m">${(N.items || []).length}꼭지${(p.topic.files || []).some((x) => /\.pdf$/i.test(x.name || x.path)) ? " · PDF" : ""}${nw.cnt[p.id] ? ` · <em class="h">${nw.cnt[p.id]}집 같이 읽음</em>` : ""}</span></span></button>`; };
  const list = (pin ? colCard(pin, true) : "") + rest.map((p) => (p.topic?.news ? issCard(p) : colCard(p, false))).join("");
  return chips + (list ? `<div class="nf-list">${list}</div>` : `<div class="nw-empty">아직 글이 없어요. 곧 만나요!</div>`);
}
function nwPick() { // v393: 「다른 호 ›」 — 달별 썸네일 바둑판
  const ed = nw.pke || nw.ed, iss = nwIssues(ed), kk = nwKids(), cur = nw.ed === ed ? Math.min(nw.at[ed] || 0, iss.length - 1) : -1;
  const g = []; iss.forEach((p, i) => { const k = String(p.topic.news.day || "").slice(0, 7); const last = g[g.length - 1]; if (last && last[0] === k) last[1].push([p, i]); else g.push([k, [[p, i]]]); });
  return `<div class="nw-pk"><button type="button" class="nw-pkbg" data-nwpkx="1" aria-label="닫기"></button><div class="nw-pks"><div class="nw-pkh"><b>다른 호 보기</b><button type="button" class="nw-pkx" data-nwpkx="1" aria-label="닫기">✕</button></div>
    <div class="nw-pan">${["kid", "teen"].map((e) => `<button type="button" data-nwpke="${e}" class="${e === ed ? "on" : ""}">${NW_ED[e]}<small>${e === "kid" ? "매일" : "주 1회"}</small></button>`).join("")}</div>
    <div class="nw-pkb">${iss.length ? g.map(([ym, arr]) => `<h5>${ym.slice(0, 4)}년 ${+ym.slice(5)}월</h5><div class="nw-pkg">${arr.map(([p, i]) => `<button type="button" data-nwpkat="${ed}:${i}" class="${i === cur ? "on" : ""}">${nwTile(p)}${kk.some((k) => nwStamp(p.id, k.id)) ? `<i class="nw-pkst">도장</i>` : ""}<small>${i === cur ? "지금 보는 호" : nw.cnt[p.id] ? `${nw.cnt[p.id]}집 같이 읽음` : "&nbsp;"}</small></button>`).join("")}</div>`).join("")
      : `<p class="muted">아직 올라온 ${NW_ED[ed]}이 없어요.</p>`}</div></div></div>`;
}
function nwRead() {
  const ed = nw.ed, iss = nwIssues(ed);
  const pan = `<div class="nw-pan">${["kid", "teen"].map((e) => `<button type="button" data-nwed="${e}" class="${e === ed ? "on" : ""}">${NW_ED[e]}<small>${e === "kid" ? "매일" : "주 1회"}</small></button>`).join("")}</div>`;
  if (!iss.length) return pan + (ed === "teen" ? `<div class="nw-card nw-soon"><div class="big">🗞️</div><b>중고등판은 곧 나와요</b><p>일주일에 한 번, 한 주의 큰 기사를<br>조금 더 깊게 읽어요</p></div><button type="button" class="nw-tip" data-nwed="kid">그동안은 <b>어린이판</b>을 형제가 같이 읽어도 좋아요 ›</button>`
    : `<div class="nw-empty">아직 올라온 어린이판이 없어요.</div>`);
  const at = Math.min(nw.at[ed] || 0, iss.length - 1), p = iss[at], N = p.topic.news;
  const latest = at === 0, isToday = ed === "kid" ? N.day === localDay() : latest;
  const pills = `<div class="nw-cur">${nwTile(p, " sm")}<span class="t"><small>지금 보는 호${latest ? (ed === "kid" ? (isToday ? " · 오늘" : " · 최신") : " · 이번 주") : ""}</small><b>${NW_ED[ed]} 제${N.no || iss.length - at}호</b></span><button type="button" data-nwpick="1">다른 호 ›</button></div>`; // v393
  const f = (p.topic.files || []).find((x) => /\.pdf$/i.test(x.name || x.path));
  const stamped = nwKids().length && nwKids().every((k) => nwStamp(p.id, k.id));
  const homes = nw.cnt[p.id] || 0;
  const card = `<div class="nw-card"><div class="nw-top"><span class="nw-date${latest ? "" : " old"}">${nwDayTxt(N.day, ed)}${latest ? "" : " · 지난 신문"}</span><b>${NW_ED[ed]} 제${N.no || iss.length - at}호</b></div>
    <div class="nw-chips">${(N.items || []).map((it) => `<span><i style="background:${NW_SEC[it.k] || "#8A8A7A"}"></i>${esc(it.t)}</span>`).join("")}</div>
    <div class="nw-btns">${f ? `<button type="button" class="nw-btn" data-nwpdf="${esc(f.path)}" data-nwlb="${esc(`${NW_ED[ed]} 제${N.no || iss.length - at}호`)}">PDF 보기</button>` : `<button type="button" class="nw-btn" data-nwpost="${p.id}">신문 글 보기</button>`}
    <button type="button" class="nw-btn on" data-nwgo="${p.id}">${stamped ? "이야기 더 남기기" : latest ? "우리도 같이 읽었어요" : "늦게라도 같이 읽었어요"}</button></div></div>
    ${latest ? "" : `<p class="nw-past">지난 호도 읽으면 <b>읽은 날</b> 도장으로 찍혀요 · 신문 모으기 칸도 채워져요</p>`}`;
  const secs = [...new Set((N.items || []).map((x) => x.k).filter(Boolean))];
  const reads = nw.reads[p.id];
  const by = (k) => (reads || []).filter((r) => r.line && (!k || (r.secs || []).includes(k)));
  const flt = reads && by().length ? `<div class="nw-flt"><button type="button" data-nwf="" class="${!nw.f ? "on" : ""}">전체 ${by().length}</button>${secs.map((k) => by(k).length ? `<button type="button" data-nwf="${esc(k)}" class="${nw.f === k ? "on" : ""}">${esc(k)} ${by(k).length}</button>` : "").join("")}</div>` : "";
  const shown = reads ? by(secs.includes(nw.f) ? nw.f : "").sort((a, b) => (b.mine - a.mine) || (b.nLikes - a.nLikes) || (Date.parse(b.created_at) - Date.parse(a.created_at))) : [];
  const stories = !reads ? `<p class="muted nw-load">이야기 불러오는 중…</p>` : shown.length ? shown.map((r) => nwStory(r, N)).join("")
    : `<div class="nw-empty nw-dash">아직 이야기가 없어요.<br><b>첫 번째로 식탁 이야기를 남겨 주세요</b> 🟣<br><small>한 꼭지만 읽어도 좋아요</small></div>`;
  const ttl = isToday ? (ed === "kid" ? "오늘 식탁 이야기" : "이번 주 식탁 이야기") : `제${N.no || iss.length - at}호 식탁 이야기`;
  return pan + pills + card + `<h4 class="nw-hh">${ttl}<small>${homes}집</small></h4>` + flt + stories + (nw.pick ? nwPick() : "");
}
function nwStory(r, N) {
  const ks = r.secs || [], k = ks[0], it = (N.items || []).find((x) => x.k === k); // v353: 고른 꼭지 모두 표시
  // v364: 쓴 사람 별명 + 아이 별명(학년) — 예전 글은 아이 별명이 없어서 "초5 둘째"처럼
  const kidTx = (x) => { const g = String(x.label || "").split(" ")[0]; return x.nick ? `${x.nick}${/\d/.test(g) ? ` ${g}` : ""}` : x.label; };
  const who = [r.profiles?.nick || "", ...(r.kids || []).map(kidTx).filter(Boolean), ...(r.with_who || [])].filter(Boolean).join(" · ");
  const dots = (ks.length ? ks : [""]).map((x) => `<i style="background:${NW_SEC[x] || "#8A8A7A"}"></i>`).join("");
  const lab = ks.length > 1 ? ks.join(" · ") : [k, it?.t].filter(Boolean).join(" · ");
  return `<div class="nw-st${r.mine ? " mine" : ""}"><div class="k">${dots}${r.mine ? `우리 집${lab ? ` · ${esc(lab)}` : ""}` : esc(lab)}${r.mine ? `<span class="tag">${r.pub ? "" : "나만 보기 · "}${ago(r.created_at)}</span>` : ""}</div>
    <q>${esc(r.line)}</q><div class="f"><span>${esc(who)}</span><button type="button" class="h${r.liked ? " on" : ""}" data-nwlike="${r.id}"${r.mine || !r.pub ? " disabled" : ""} aria-label="공감">${r.liked ? "♥" : "♡"} ${r.nLikes || 0}</button></div></div>`;
}
// v364: 같은 집이 같은 이야기를 아이별로 따로 올렸으면 카드 하나로 (첫째·둘째 함께, ♡는 합쳐서)
function nwMerge(rs) {
  const out = [], by = new Map();
  for (const r of rs) {
    const key = r.line ? `${r.user_id}|${r.line.trim()}` : "";
    const m = key && by.get(key);
    if (!m) { const c = { ...r, ids: [r.id], kids: [...(r.kids || [])], with_who: [...(r.with_who || [])], secs: [...(r.secs || [])] }; out.push(c); if (key) by.set(key, c); continue; }
    m.ids.push(r.id);
    for (const k of r.kids || []) if (!m.kids.some((x) => x.label === k.label)) m.kids.push(k);
    for (const w of r.with_who || []) if (!m.with_who.includes(w)) m.with_who.push(w);
    for (const x of r.secs || []) if (!m.secs.includes(x)) m.secs.push(x);
    m.nLikes = (m.nLikes || 0) + (r.nLikes || 0); m.liked = m.liked || r.liked; if (r.pub && !m.pub) m.id = r.id; m.pub = m.pub || r.pub; // v388: 공감은 공개 기록에 붙여요 (관리자 화면에서 나만 보기 기록과 합쳐질 때)
  }
  for (const m of out) m.kids.sort((a, b) => NW_ORD.indexOf((a.label || "").split(" ").pop()) - NW_ORD.indexOf((b.label || "").split(" ").pop()));
  return out;
}
async function nwLoadReads(force) {
  const iss = nwIssues(nw.ed); if (!iss.length) return;
  const p = iss[Math.min(nw.at[nw.ed] || 0, iss.length - 1)];
  if (nw.reads[p.id] && !force) return;
  try { nw.reads[p.id] = nwMerge(await sync.newsReads(p.id)); } catch { nw.reads[p.id] = []; }
  if (nw.tab === "read" && $("cornerPage").open) nwPaint();
}
function nwStampTab() {
  const kk = nwKids();
  if (!kk.length) return `<div class="nw-empty">아이를 먼저 추가해 주세요. 도장은 아이마다 따로 모여요.</div>`;
  const kid = kk.find((k) => k.id === nw.kid) || kk[0];
  const ym = localDay().slice(0, 7), mon = +ym.slice(5);
  const all = allJournal.filter((j) => j.cat === "news" && j.kid === kid.id).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const month = all.filter((j) => String(j.day).startsWith(ym));
  const ROT = [-12, 8, -6, 10, -9, 5, -3, 12]; // v393: 동그란 도장 — 진하게(이야기 씀) · 연하게(읽기만) · 파랑(중고등판), 작은 점 = 분야
  const tiles = Array.from({ length: NW_GOAL }, (_, i) => { const j = month[i]; if (!j) return `<i><em>${i + 1}</em></i>`;
    const no = nw.posts.find((x) => x.id === j.news)?.topic?.news?.no;
    return `<i class="on${j.text ? "" : " lt"}${j.ed === "teen" ? " tn" : ""}" style="--c:${NW_SEC[j.sec] || "#7A3E73"};--r:${ROT[i % ROT.length]}deg"><b>${j.ed === "teen" ? "중" : ""}${no ? `${no}호` : "신문"}</b><small>${+String(j.day).slice(5, 7)}/${+String(j.day).slice(8)}</small><u></u></i>`; }).join("");
  const days = new Set(month.map((j) => j.day)).size, mins = month.reduce((a, j) => a + (+j.minutes || 0), 0), lines = month.filter((j) => j.text).length;
  const rec = all.slice(-10).reverse();
  return `<div class="nw-kids">${kk.map((k) => `<button type="button" data-nwkid="${k.id}" class="${k.id === kid.id ? "on" : ""}">${esc(NW_ORD[kk.indexOf(k)] || k.nick)}${gradeOf(k) ? ` · ${gradeOf(k)}` : ""}</button>`).join("")}</div>
    <div class="nw-card"><div class="nw-bh"><b>${esc(NW_ORD[kk.indexOf(kid)] || kid.nick)}가 ${mon}월에 모은 신문</b><span>${Math.min(month.length, NW_GOAL)} / ${NW_GOAL}장</span></div>
    <div class="nw-tiles">${tiles}</div>
    <div class="nw-lg"><span><i class="sd"></i>진한 도장 = 이야기 씀</span><span><i class="sl"></i>연한 도장 = 읽기만</span><span><i class="sb"></i>중고등판</span><span>작은 점 = 분야</span></div>
    <div class="nw-stats"><div><b>${days}일</b><small>읽은 날</small></div><div><b>${mins}분</b><small>읽은 시간</small></div><div><b>${lines}개</b><small>남긴 이야기</small></div></div></div>
    <div class="nw-bdg">${[["꼬마 기자", 10], ["신문 박사", 20]].map(([t, g]) => `<span class="${month.length >= g ? "got" : ""}">${t} · ${month.length >= g ? "받았어요!" : `${g}개`}</span>`).join("")}</div>
    <h4 class="nw-hh">${esc(NW_ORD[kk.indexOf(kid)] || kid.nick)} 기록</h4>
    <div class="nw-list">${rec.length ? rec.map((j) => `<div class="nw-li rec"><span class="d">${+j.day.slice(5, 7)}/${+j.day.slice(8)}</span><span class="t">${esc(j.what || "신문")}<small>${esc(j.with || "")}${j.text ? ` · <b>“${esc(j.text)}”</b>` : " · 이야기 없음"}</small></span><span class="c">${j.minutes ? `${j.minutes}분` : ""}</span></div>`).join("")
      : `<div class="nw-li muted"><span class="t">아직 도장이 없어요. 「같이 읽기」에서 첫 도장을 찍어 보세요</span></div>`}</div>`;
}
let nwGoPost = null;
function nwSheetOpen(postId) {
  const p = nw.posts.find((x) => x.id === postId); if (!p) return;
  const kk = nwKids();
  if (!kk.length) { toast("아이를 먼저 추가해 주세요. 도장은 아이마다 따로 모여요", 3000); return; }
  nwGoPost = p; const N = p.topic.news;
  $("nwShSub").textContent = `${NW_ED[N.ed || "kid"]} 제${N.no || ""}호 · ${nwDayTxt(N.day, N.ed)} — 한 꼭지만 읽어도 좋아요`;
  $("nwShSecs").innerHTML = (N.items || []).map((it, i) => `<button type="button" data-k="${esc(it.k)}" data-i="${i}" class="${i === 0 ? "on" : ""}">${esc(it.k ? `${it.k} · ` : "")}${esc((it.t || "").slice(0, 14))}${(it.t || "").length > 14 ? "…" : ""}</button>`).join("");
  // v377: 이미 도장 찍은 아이도 고를 수 있어요 — 같은 호에 이야기는 더 남기고, 도장은 호마다 한 번만
  const allDone = kk.every((k) => nwStamp(p.id, k.id));
  $("nwShWho").innerHTML = kk.map((k) => { const done = nwStamp(p.id, k.id); return `<button type="button" data-kid="${k.id}" class="${!done || allDone ? "on" : ""}${done ? " done" : ""}">${esc(NW_ORD[kk.indexOf(k)])}${done ? `<span class="nw-stp" title="이 호 도장 있음">도장</span>` : ""}</button>`; }).join("")
    + ["엄마", "아빠"].map((w) => `<button type="button" data-w="${w}">${w}</button>`).join("");
  $("nwShLine").value = ""; $("nwShCnt").textContent = "0 / 500자"; $("nwShPriv").checked = false; $("nwShMin").value = "10";
  nwHint(); nwGoLabel(); $("nwSheet").showModal();
}
function nwGoLabel() { // v377: 새로 도장 받을 아이가 없으면 「이야기 올리기」
  const p = nwGoPost; if (!p) return;
  const fresh = [...$("nwShWho").querySelectorAll("button.on[data-kid]")].some((b) => !nwStamp(p.id, b.dataset.kid));
  $("nwShGo").textContent = fresh ? "올리고 도장 찍기" : "이야기 올리기";
  $("nwSheet").querySelector(".nw-note").textContent = fresh ? "이야기를 남기면 도장이 진하게 찍혀요 · 안 써도 도장은 찍혀요" : "「도장」 붙은 아이는 이 호 도장을 이미 받았어요 · 이야기만 더 남겨요";
}
function nwHint() { // v353: 고른 기사마다 식탁 질문을 한 줄씩
  const its = [...$("nwShSecs").querySelectorAll("button.on")].map((b) => nwGoPost?.topic.news.items?.[+b.dataset.i]).filter((it) => it?.q);
  $("nwShHint").hidden = !its.length;
  $("nwShHint").innerHTML = its.length ? `<b>💡 식탁 질문</b>` + its.map((it) => `<span class="q"><em>${esc(it.k || "")}</em>${esc(it.q)}</span>`).join("") : "";
}
$("nwShSecs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; b.classList.toggle("on"); if (!$("nwShSecs").querySelector(".on")) b.classList.add("on"); nwHint(); });
$("nwShLine").addEventListener("input", () => { $("nwShCnt").textContent = `${$("nwShLine").value.length} / 500자`; }); // v364: 식탁 이야기 500자
$("nwShWho").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) { b.classList.toggle("on"); nwGoLabel(); } });
$("nwShGo").addEventListener("click", async () => {
  const p = nwGoPost; if (!p) return;
  const N = p.topic.news, kk = nwKids();
  const kidIds = [...$("nwShWho").querySelectorAll("button.on[data-kid]")].map((b) => b.dataset.kid);
  if (!kidIds.length) { toast("같이 읽은 아이를 골라 주세요", 2500); return; }
  const fresh = kidIds.filter((id) => !nwStamp(p.id, id)); // 새로 도장 받을 아이
  if (!fresh.length && !$("nwShLine").value.trim()) { toast("이미 도장을 받은 아이예요. 식탁 이야기를 적어 주세요", 3000); return; }
  const secs = [...$("nwShSecs").querySelectorAll("button.on")].map((b) => b.dataset.k).filter(Boolean);
  const with_who = [...$("nwShWho").querySelectorAll("button.on[data-w]")].map((b) => b.dataset.w);
  const line = $("nwShLine").value.trim().slice(0, 500), minutes = +$("nwShMin").value || null, pub = !$("nwShPriv").checked;
  const ks = kidIds.map((id) => kk.find((k) => k.id === id)).filter(Boolean);
  $("nwShGo").disabled = true;
  try {
    await sync.addNewsRead({ post_id: p.id, ed: N.ed || "kid", kids: ks.map((k) => ({ id: k.id, label: nwLabel(k), nick: String(k.nick || "").slice(0, 12) })), with_who, secs, line: line || null, minutes, pub, read_day: localDay() });
  } catch { $("nwShGo").disabled = false; toast("올리지 못했어요. 인터넷 연결을 확인해 주세요", 3000); return; }
  nwEnsureCat();
  const day = localDay(), what = `${NW_ED[N.ed || "kid"]} 제${N.no || ""}호${secs.length ? ` · ${secs.join(", ")}` : ""}`;
  for (const k of ks) {
    const old = nwStamp(p.id, k.id);
    if (old) { if (line && !old.text) old.text = line; continue; } // 이미 도장 — 이야기 없던 도장이면 진하게
    const others = ks.filter((x) => x.id !== k.id).map((x) => NW_ORD[kk.indexOf(x)]);
    const w = [...others, ...with_who];
    allJournal.push({ id: uid(), day, cat: "news", kid: k.id, news: p.id, ed: N.ed || "kid", sec: secs[0] || "", what, with: w.length ? `${w.join("·")}와` : "혼자", minutes, text: line });
  }
  store.setItem(JOURNAL_KEY, JSON.stringify(allJournal)); viewJournal(); render();
  $("nwShGo").disabled = false; $("nwSheet").close();
  nw.cnt[p.id] = (nw.cnt[p.id] || 0) + (nw.reads[p.id]?.some((r) => r.mine) ? 0 : 1);
  await nwLoadReads(true); nwPaint();
  const fk = ks.filter((k) => fresh.includes(k.id));
  if (!fk.length) { toast("🟣 식탁 이야기를 남겼어요", 2500); return; }
  const n = allJournal.filter((j) => j.cat === "news" && j.kid === fk[0].id && String(j.day).startsWith(day.slice(0, 7))).length;
  toast(`🟣 ${fk.map((k) => NW_ORD[kk.indexOf(k)]).join("·")} 도장 쾅! 이번 달 ${n}장째`, 3000);
});
async function nwPdf(path, label) {
  const w = window.open("", "_blank");
  let pay = null; // v431: 한 호에 한 번만 바나나 2개 (다시 보면 무료)
  try { pay = await sync.newsPdfOpen(path, label); } catch { w?.close(); toast("PDF를 열지 못했어요. 인터넷 연결을 확인해 주세요", 3000); return false; }
  if (pay && pay.ok === false) { w?.close(); bnNeed(pay.need || 2, pay.total, "신문 PDF를 보려면"); return false; }
  try { const u = await sync.fileViewUrl(path); if (w) w.location.href = u; else location.href = u; }
  catch { w?.close(); toast("PDF를 열지 못했어요. 인터넷 연결을 확인해 주세요", 3000); return false; }
  if (pay?.paid) { toast(`<span class="bn-toast">${BN_SVG}−2 · 신문 PDF</span> <small>이 호는 다시 봐도 무료예요</small>`, 3200, true); bnLoad(); }
  return true;
}
$("cnNews").addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t || t.disabled) return;
  const d = t.dataset;
  if (d.nwtab) { nw.tab = d.nwtab; nw.pick = false; nwPaint(); return; }
  if (d.nwed) { nw.ed = d.nwed; nw.f = ""; nwPaint(); return; }
  if (d.nwat) { nw.at[nw.ed] = +d.nwat; nw.f = ""; nwPaint(); return; }
  if (d.nwcf !== undefined) { nw.cf = d.nwcf; nwPaint(); return; } // v393: 읽을거리 고르기
  if (d.nwopen) { const [ed, i] = d.nwopen.split(":"); const op = nwIssues(ed)[+i]; if (op) nwMark("iss", op.id); nw.tab = "read"; nw.ed = ed; nw.at[ed] = +i; nw.f = ""; nwPaint(); $("cnNews").scrollIntoView({ block: "start" }); return; }
  if (d.nwpick) { nw.pick = true; nw.pke = nw.ed; nwPaint(); return; }
  if (d.nwpke) { nw.pke = d.nwpke; nwPaint(); return; }
  if (d.nwpkx) { nw.pick = false; nwPaint(); return; }
  if (d.nwpkat) { const [ed, i] = d.nwpkat.split(":"); nw.pick = false; nw.ed = ed; nw.at[ed] = +i; nw.f = ""; nwPaint(); return; }
  if (d.nwf !== undefined) { nw.f = d.nwf; nwPaint(); return; }
  if (d.nwkid) { nw.kid = d.nwkid; nwPaint(); return; }
  if (d.nwpost) { nwMark("col", d.nwpost); openPost(d.nwpost); return; }
  if (d.nwpdf) { nwPdf(d.nwpdf, d.nwlb).then((ok) => { if (ok) sync.fileDlAdd("news", d.nwpdf, d.nwlb); }); return; } // v358: 신문 PDF 본 횟수 · v431: 바나나 2개
  if (d.nwgo) { nwSheetOpen(d.nwgo); return; }
  if (d.nwlike) {
    const iss = nwIssues(nw.ed), p = iss[Math.min(nw.at[nw.ed] || 0, iss.length - 1)], r = nw.reads[p?.id]?.find((x) => x.id === d.nwlike); if (!r) return;
    r.liked = !r.liked; r.nLikes = Math.max(0, (r.nLikes || 0) + (r.liked ? 1 : -1)); nwPaint();
    try { if (r.liked) await sync.likeNewsRead(r.id, true); else await Promise.all((r.ids || [r.id]).map((id) => sync.likeNewsRead(id, false))); } catch { r.liked = !r.liked; r.nLikes += r.liked ? 1 : -1; nwPaint(); toast("공감하지 못했어요", 2000); }
  }
});
let wSchOk = false;
function peSchPaint() { // v360: 코너 글이면 「⏰ 예약 올리기」 · v370: 게시판 글도
  $("peSchRow").hidden = !wSchOk;
  $("peSchAt").hidden = !$("peSch").checked;
  $("peSave").textContent = writing ? (!$("peSchRow").hidden && $("peSch").checked ? "예약 고치기" : wSchOk ? "지금 올리기" : "고치기") : (!$("peSchRow").hidden && $("peSch").checked ? "예약 올리기" : "올리기");
}
$("peSch").addEventListener("change", peSchPaint);
$("peCorner").addEventListener("change", peSchPaint);
function peNewsPaint() { // 글쓰기: 신문 코너 글이면 종류(칼럼/신문)와 신문 정보 칸
  const on = !$("peCornerRow").hidden && $("peCorner").value === "news";
  $("peNewsRow").hidden = !on;
  const ed = $("peNwEd").value;
  $("peNwIssue").hidden = !ed; $("peNwLineRow").hidden = !!ed;
}
$("peCorner").addEventListener("change", peNewsPaint);
$("peNwEd").addEventListener("change", () => {
  peNewsPaint();
  const ed = $("peNwEd").value; if (!ed || $("peNwNo").value) return;
  sync.listCornerPosts("news").then((l) => { const n = l.filter((p) => p.topic?.news && (p.topic.news.ed || "kid") === ed).reduce((a, p) => Math.max(a, +p.topic.news.no || 0), 0); if (!$("peNwNo").value) $("peNwNo").value = n + 1; }).catch(() => {});
});
// v489: 회원 흐름 — 매일 보는 통계 (관리자만)
let admFlowDay = null;
const fmtSecs = (n) => (n >= 3600 ? `${Math.floor(n / 3600)}시간 ${Math.round((n % 3600) / 60)}분` : n >= 60 ? `${Math.round(n / 60)}분` : `${n || 0}초`);
const SCREEN_NM = { home: "홈", port: "포트폴리오", blog: "블로그", shelf: "내 책장", stats: "소식·통계", board: "게시판" };
async function paintAdmFlow(open = false) {
  const box = $("admFlow");
  try {
    const [f, jh] = await Promise.all([sync.adminFlow(admFlowDay), sync.adminJamHomes().catch(() => [])]);
    const nl = (a, fn, max = 12) => a.length ? `<ol class="aw-l">${a.slice(0, max).map((x) => `<li>${esc(x.nick)} <small>${fn(x)}</small></li>`).join("")}</ol>${a.length > max ? `<p class="muted fl-more">외 ${a.length - max}명</p>` : ""}` : `<p class="muted fl-none">없어요</p>`;
    const sec = (t, n, body) => `<p class="aw-h">${t}${n != null ? ` <small>${n}</small>` : ""}</p>${body}`;
    const d = new Date(f.day + "T00:00:00"), today = localDay() === f.day;
    const md = (x) => { const t = new Date(x + "T00:00:00"); return `${t.getMonth() + 1}/${t.getDate()}`; };
    const scr = Object.entries(f.screens || {}).sort((a, b) => b[1] - a[1]);
    box.hidden = false;
    box.innerHTML = `<details${open ? " open" : ""}><summary>👥 회원 흐름 · ${today ? "오늘" : `${d.getMonth() + 1}/${d.getDate()}`} <b>${f.rec.length}집</b> 기록 · <b>${f.opened}집</b> 들어옴</summary>
      <div class="aw-days"><button type="button" data-fld="-1">‹ 전날</button><button type="button" data-fld="0" aria-pressed="${today}">오늘</button>${today ? "" : `<button type="button" data-fld="1">다음날 ›</button>`}</div>
      <div class="adm-tiles aw-t"><div><b>${f.opened}</b><small>들어온 집 (7일 ${f.opened7})</small></div><div><b>${f.rec.length}</b><small>기록한 집 (7일 ${f.rec7})</small></div><div><b>${f.browse_n}</b><small>구경만 한 집</small></div><div><b>${f.newbie.length}</b><small>새 회원 (7일)</small></div></div>
      ${sec("✏️ 기록 남긴 집", f.rec.length, nl(f.rec, (x) => `${x.n}번${x.first ? " · 첫 기록 🎉" : ""}`))}
      ${sec("🌱 새 회원 (7일)", f.newbie.length, nl(f.newbie, (x) => `${md(String(x.at).slice(0, 10))} 가입 · ${!x.kids ? "아이 등록 전" : !x.recs ? "책 기록 전" : `기록 ${x.recs}권`}`))}
      ${sec("⏸️ 3~6일째 기록 없음", f.lapse3.length, nl(f.lapse3, (x) => `마지막 ${md(x.last)}`))}
      ${sec("💤 1주 넘게 기록 없음", f.lapse7.length, nl(f.lapse7, (x) => `마지막 ${md(x.last)}`))}
      ${sec("🔥 7일 넘게 매일 기록", f.streak.length, nl(f.streak, (x) => `${x.n}일째`))}
      ${sec("💬 글 · 댓글 · 하트", `글 ${f.tot.blog + f.tot.post} · 댓글 ${f.tot.cmt} · 하트 ${f.tot.like}`, nl(f.writers, (x) => [x.blog && `블로그 ${x.blog}`, x.post && `게시판 ${x.post}`, x.cmt && `댓글 ${x.cmt}`, x.like && `하트 ${x.like}`].filter(Boolean).join(" · "), 10))}
      ${sec("⏱️ 오래 머문 집", null, nl(f.long, (x) => `${fmtSecs(x.secs)} · ${x.opens}번 열기`, 10))}
      ${sec("👀 구경만 하고 간 집", f.browse_n, nl(f.browse, (x) => fmtSecs(x.secs), 10))}
      ${scr.length ? sec("📱 많이 누른 메뉴", null, `<ol class="aw-l">${scr.map(([k, n]) => `<li>${esc(SCREEN_NM[k] || k)} <small>${n}번</small></li>`).join("")}</ol>`) : ""}
      ${f.books.length ? sec("📚 여러 집이 기록한 책", null, `<ol class="aw-l">${f.books.map((x) => `<li>${esc(x.t)} <small>${x.n}집</small></li>`).join("")}</ol>`) : ""}
      ${f.blogs.length ? sec("📝 많이 본 블로그 글", null, `<ol class="aw-l">${f.blogs.map((x) => `<li>${esc(x.t || "(제목 없음)")} <small>${esc(x.nick || "")} · ${x.n}명</small></li>`).join("")}</ol>`) : ""}
      ${sec("🗂️ 잠수네 기록 가져온 집", `${jh.length}집 · ${jh.reduce((a, x) => a + x.n, 0).toLocaleString()}권`, nl(jh, (x) => `${x.n.toLocaleString()}권 · 아이 ${x.kids}명${x.from ? ` · ${String(x.from).slice(2, 7).replace("-", ".")}~${String(x.to).slice(2, 7).replace("-", ".")}` : ""}`, 30))}
      <p class="muted fl-note">들어온 집 · 머문 시간 · 구경만 한 집 · 메뉴는 12/17부터 쌓여요. 머문 시간은 앱 화면이 켜져 있던 시간이에요.</p>
    </details>`;
  } catch { box.hidden = true; }
}
$("admFlow").addEventListener("click", (e) => {
  const b = e.target.closest("[data-fld]"); if (!b) return;
  const v = +b.dataset.fld;
  if (!v) admFlowDay = null; else { const base = new Date((admFlowDay || localDay()) + "T00:00:00"); base.setDate(base.getDate() + v); const k = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`; admFlowDay = k >= localDay() ? null : k; }
  paintAdmFlow(true);
});
// 연산 프린트 사용 (v278)
let admWsDays = 7;
async function paintAdmWs() {
  const box = $("admWs");
  try {
    const [st] = await Promise.all([sync.adminWsStats(admWsDays), wsLoad()]);
    const name = new Map(); for (const g of WSM.CURRICULUM) for (const u of g.units) for (const s of u.steps) name.set(s.id, `${g.g[0] === "H" ? g.label : (g.g[0] === "E" ? "초" : "중") + g.g.slice(1)} ${s.title}`);
    box.hidden = false;
    box.innerHTML = `<details><summary>🧮 연산 프린트 · 최근 ${admWsDays}일 <b>${st.make}장</b> 만들었어요</summary>
      <div class="aw-days">${[7, 30].map((d) => `<button type="button" data-wsd="${d}" aria-pressed="${d === admWsDays}">${d}일</button>`).join("")}</div>
      <div class="adm-tiles aw-t"><div><b>${st.make}</b><small>만든 문제지 (${st.make_times}번)</small></div><div><b>${st.print}</b><small>인쇄 창 열림</small></div><div><b>${st.qr}</b><small>QR 정답 보기</small></div><div><b>${st.users}</b><small>쓴 회원</small></div></div>
      ${st.top.length ? `<p class="aw-h">많이 뽑은 단계</p><ol class="aw-l">${st.top.map((x) => `<li>${esc(name.get(x.step) || x.step)} <small>${x.n}장</small></li>`).join("")}</ol>` : ""}
      ${st.who.length ? `<p class="aw-h">많이 쓴 회원</p><ol class="aw-l">${st.who.map((x) => `<li>${esc(x.nick)} <small>${x.n}장</small></li>`).join("")}</ol>` : `<p class="muted">아직 기록이 없어요. 오늘부터 쌓여요.</p>`}
    </details>`;
  } catch { box.hidden = true; }
}
$("admWs").addEventListener("click", (e) => { const b = e.target.closest("[data-wsd]"); if (!b) return; admWsDays = +b.dataset.wsd; paintAdmWs().then(() => { const d = $("admWs").querySelector("details"); if (d) d.open = true; }); });
// AR 고쳐 달라는 요청 (v238)
async function paintArReq() {
  const box = $("admArReq");
  try {
    const q = await sync.adminArRequests();
    box.hidden = !q.length;
    box.innerHTML = `<details${q.length ? " open" : ""}><summary>🔎 AR 고쳐 달라는 요청 <b>${q.length}개</b></summary><ul>${q.map((x) => `<li data-arq="${esc(x.id)}">
      <div><b>${esc(x.title || x.isbn)}</b><small>지금 AR ${x.now_ar ?? x.cur_ar ?? "-"} → <em>${x.ar}</em>${x.src ? ` · ${esc(x.src)}` : ""} · ${esc(x.nick || "(별명 없음)")} · ${ago(x.created_at)}</small></div>
      <span><button type="button" class="btn mini" data-arqa="1">이 값으로 고치기</button><button type="button" class="btn mini ghost" data-arqa="0">그대로 두기</button></span></li>`).join("")}</ul></details>`;
  } catch { box.hidden = true; }
}
$("admArReq").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-arqa]"); if (!b) return;
  const li = b.closest("[data-arq]"); b.disabled = true;
  try {
    const r = await sync.adminArResolve(li.dataset.arq, b.dataset.arqa === "1");
    toast(b.dataset.arqa === "1" ? (r === "ok" || r === "same" ? "AR을 고쳤어요" : "고치지 못했어요") : "그대로 두었어요");
    arMetaCache.clear(); paintArReq();
  } catch { toast("처리하지 못했어요"); b.disabled = false; }
});
// 최근 7일 활용도 · 골라 보기 칩
const ACT_K = [["books", "📖", "책"], ["pf_days", "📅", "포트폴리오", "일"], ["blogs", "✍️", "블로그"], ["posts", "📝", "게시판"], ["cmts", "💬", "댓글"], ["guest", "📒", "방명록"], ["likes", "❤️", "하트"], ["ar", "🔎", "AR"]];
const ACT_F = [["", "전체"], ["books", "책 기록"], ["pf_days", "포트폴리오"], ["write", "블로그·게시판"], ["ar", "AR 적어 준 회원"], ["none", "활동 없음"]];
const actSum = (a) => (a ? ACT_K.reduce((n, [k]) => n + (a[k] || 0), 0) : 0);
function paintAdmAct() {
  const ms = admMembers, n = (f) => ms.filter(f).length, wk = Date.now() - 7 * DAY;
  const tiles = [[n((m) => m.last_sign_in && Date.parse(m.last_sign_in) > wk), "들어온 회원"], [n((m) => m.act?.books), "📖 책 기록"], [n((m) => m.act?.pf_days), "📅 포트폴리오"],
    [n((m) => m.act?.blogs || m.act?.posts), "✍️ 블로그·게시판"], [n((m) => m.act?.cmts || m.act?.guest), "💬 댓글·방명록"], [n((m) => m.act?.ar), "🔎 AR 적은 회원"]];
  $("admAct").hidden = !ms.some((m) => m.act);
  $("admAct").innerHTML = `<div class="act-h"><b>최근 7일 활동한 회원</b><small>${new Date().getMonth() + 1}월 ${new Date().getDate()}일까지</small></div><div class="act-tiles">${tiles.map(([v, t]) => `<div><b>${v}</b><small>${t}</small></div>`).join("")}</div>`;
  $("admFilt").innerHTML = ACT_F.map(([k, t]) => `<button type="button" data-f="${k}" class="${k === admFilt ? "on" : ""}">${t}</button>`).join("");
}
$("admFilt").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; admFilt = b.dataset.f; admPage = 0; paintAdmAct(); paintAdmList(); });
const actChips = (a) => {
  const c = ACT_K.filter(([k]) => a?.[k]).map(([k, ic, t, u]) => `<i class="${k === "ar" ? "ar" : ""}">${ic} ${t} ${a[k]}${u || ""}</i>`).join("");
  return `<span class="act-c">${c || `<i class="zero">7일 동안 활동 없음</i>`}</span>`;
};
// v274: 어떻게 가입했는지 · 지금 무엇으로 로그인하는지 (카카오 / 이메일 / 둘 다)
const VIA_KO = { kakao: "카카오", email: "이메일" };
const admVia = (m) => { const pv = (m.providers || m.signup_via || "").split(",").filter(Boolean); const k = pv.includes("kakao"), e = pv.includes("email") || (k && m.has_pw); return { k, e }; };
const viaTag = (m) => { const { k, e } = admVia(m); return k && e ? `<i class="tag via both">카카오+이메일</i>` : k ? `<i class="tag via kakao">카카오</i>` : e ? `<i class="tag via mail">이메일</i>` : ""; };
function paintAdmList() {
  const q = $("admQ").value.trim().toLowerCase(), now = Date.now();
  let list = admMembers.filter((m) => !q || (m.nick || "").toLowerCase().includes(q) || (m.email || "").toLowerCase().includes(q));
  const a = (m) => m.act || {};
  if (admFilt) list = list.filter((m) => admFilt === "none" ? !actSum(m.act) : admFilt === "write" ? a(m).blogs || a(m).posts : a(m)[admFilt]);
  const tm = (t) => (t ? Date.parse(t) : 0);
  list = [...list].sort(admSort === "joined" ? (a, b) => tm(b.joined) - tm(a.joined) : admSort === "books" ? (a, b) => b.books - a.books
    : admSort === "busy" ? (x, y) => actSum(y.act) - actSum(x.act) || tm(y.act?.last_at) - tm(x.act?.last_at) // v410: 7일 동안 한 일(책·포트폴리오·글·댓글·AR)이 많은 순
    : admSort === "act" ? (x, y) => tm(y.act?.last_at) - tm(x.act?.last_at) || tm(y.last_record) - tm(x.last_record) : (a, b) => tm(b.last_record) - tm(a.last_record));
  // v410: 한 번에 20명씩 페이지로
  const pages = Math.max(1, Math.ceil(list.length / ADM_PG)); if (admPage >= pages) admPage = pages - 1;
  const all = list.length; list = list.slice(admPage * ADM_PG, admPage * ADM_PG + ADM_PG);
  $("admPager").innerHTML = pages > 1 ? `<button type="button" data-pg="${admPage - 1}"${admPage ? "" : " disabled"} aria-label="앞 페이지">‹</button>${Array.from({ length: pages }, (_, i) => `<button type="button" data-pg="${i}" class="${i === admPage ? "on" : ""}">${i + 1}</button>`).join("")}<button type="button" data-pg="${admPage + 1}"${admPage < pages - 1 ? "" : " disabled"} aria-label="뒤 페이지">›</button><small>${all}명</small>` : "";
  $("admList").innerHTML = list.map((m) => {
    const tags = [m.user_id === sync.myId() ? `<i class="tag adm">관리자</i>` : "", now - Date.parse(m.joined) < 7 * DAY ? `<i class="tag new">새 회원</i>` : "",
      now - (tm(m.last_record) || tm(m.joined)) > 14 * DAY ? `<i class="tag idle">2주 넘게 쉼</i>` : "", m.banned ? `<i class="tag ban">글쓰기 막힘</i>` : ""].join("");
    return `<li><button type="button" class="adm-row" data-u="${esc(m.user_id)}">${avatar(m.nick || "?", null, "av")}
      <span class="am"><span><b>${esc(m.nick || "(별명 없음)")}</b>${tags}</span><small>${esc(maskEmail(m.email))}${viaTag(m)} · 가입 ${admDay(m.joined)} · 아이 ${kidsTxt(m)}${m.writings ? ` · 글 ${m.writings}` : ""}</small>${m.act ? actChips(m.act) : ""}</span>
      <span class="ar">${m.books}권<em>${agoText(m.act?.last_at || m.last_record)}</em></span></button></li>`;
  }).join("") || `<li class="muted">찾는 회원이 없어요</li>`;
}
const ADM_PG = 20; let admPage = 0;
$("admQ").addEventListener("input", () => { admPage = 0; paintAdmList(); });
$("admPager").addEventListener("click", (e) => { const b = e.target.closest("[data-pg]"); if (!b || b.disabled) return; admPage = +b.dataset.pg; paintAdmList(); $("admSort").scrollIntoView({ block: "start", behavior: "smooth" }); });
$("admSort").addEventListener("click", (e) => {
  const b = e.target.closest("[data-s]"); if (!b) return;
  admSort = b.dataset.s; admPage = 0; [...$("admSort").children].forEach((x) => x.setAttribute("aria-pressed", String(x === b))); paintAdmList();
});
$("admClose").addEventListener("click", () => $("adminPage").close());
$("admList").addEventListener("click", (e) => { const b = e.target.closest("[data-u]"); if (b) openAdmUser(b.dataset.u); });

// 신고된 글
$("admRep").addEventListener("click", openAdmReports);
async function openAdmReports() {
  $("arList").innerHTML = `<li class="muted">불러오는 중…</li>`;
  if (!$("admRepPage").open) $("admRepPage").showModal();
  try {
    const reps = await sync.adminReports();
    $("arList").innerHTML = reps.map((r) => wRow(r, `신고 ${r.reports}번 · ${r.author ? esc(r.nick || "(별명 없음)") : "(이미 지워진 글)"}`, true)).join("") || `<li class="muted">신고된 글이 없어요 👍</li>`;
  } catch { $("arList").innerHTML = `<li class="muted">불러오지 못했어요</li>`; }
}
$("arClose").addEventListener("click", () => { $("admRepPage").close(); openAdmin(); });
// 글 한 줄 (신고 목록 · 회원 글 목록 같이 씀)
const wRow = (w, who, dismiss) => w.kind === "blog_me" ? `<li class="w-row"><div><small>나만 보기</small><p>나만 보기 글 ${esc(w.title)}개 <span class="muted">(내용은 안 보여요)</span></p></div></li>` : `<li class="w-row"><div><small>${KIND_KO[w.kind] || ""} · ${admDay(w.created_at)}${who ? ` · ${who}` : ""}${!dismiss && w.reports ? ` · <b class="rp">신고 ${w.reports}</b>` : ""}</small>
  ${w.title ? `<b>${w.kind.endsWith("comment") ? "↳ " : ""}${esc(w.title)}</b>` : ""}<p>${esc(plainText(w.body || ""))}</p></div>
  <span class="w-acts">${w.ref && w.author !== null ? `<button type="button" data-view="${w.kind}" data-ref="${esc(w.ref)}" title="보기" aria-label="보기">${ico("eye")}</button>` : ""}<button type="button" class="del" data-del="${w.kind}" data-id="${esc(w.id)}" title="지우기" aria-label="지우기">${ico("trash")}</button>${dismiss ? `<button type="button" class="ok" data-dis="${w.kind}" data-id="${esc(w.id)}" title="괜찮음 (신고만 정리)" aria-label="괜찮음">${ico("check")}</button>` : ""}</span></li>`;
async function wAction(e, after) {
  const v = e.target.closest("[data-view]"), d = e.target.closest("[data-del]"), s = e.target.closest("[data-dis]");
  if (v) { const k = v.dataset.view, ref = v.dataset.ref;
    if (k === "guest") loadBlog(ref).then((st) => openGuest(st)).catch(() => toast("불러오지 못했어요"));
    else k.startsWith("blog") ? openBlogPost(ref) : openPost(ref); return; }
  if (d) {
    if (!confirm(`이 ${KIND_KO[d.dataset.del]}을(를) 지울까요?\n되돌릴 수 없어요.`)) return;
    try { await sync.adminDelete(d.dataset.del, d.dataset.id); toast("지웠어요"); boardLoaded = ""; after(); } catch { toast("지우지 못했어요"); }
  }
  if (s) { try { await sync.adminDismiss(s.dataset.dis, s.dataset.id); toast("신고를 정리했어요"); after(); } catch { toast("정리하지 못했어요"); } }
}
$("arList").addEventListener("click", (e) => wAction(e, openAdmReports));

// 회원 한 명: 쓴 글 · 전부 지우기 · 글쓰기 막기 · 책장 보기
async function openAdmUser(uid) {
  admUser = admMembers.find((m) => m.user_id === uid); if (!admUser) return;
  const m = admUser, me = uid === sync.myId();
  $("auHead").innerHTML = `${avatar(m.nick || "?", null, "av")}<div><b>${esc(m.nick || "(별명 없음)")}</b>${m.act ? actChips(m.act) : ""}<small>${esc(m.email || "")}${viaTag(m)}</small>
    <small>처음 가입: ${VIA_KO[m.signup_via] || "알 수 없음"} · 지금 로그인 방법: ${(({ k, e }) => [k && "카카오", e && "이메일"].filter(Boolean).join(", ") || "알 수 없음")(admVia(m))}</small>
    <small>가입 ${admDay(m.joined)} · 마지막 접속 ${admDay(m.last_sign_in)} · 아이 ${kidsTxt(m)} · 책 ${m.books}권 · ${m.is_public ? "책장 공개" : `<i class="lk">${ico("lock")}</i>나만 보기`}</small></div>`;
  $("auActs").innerHTML = [m.is_public ? `<button type="button" data-act="shelf">${ico("bookshelf")}책장 보기</button>` : "",
    ...sync.cornersAll().map((x) => x.key).map((c) => { const on = sync.cornerOf(m.user_id).includes(c); return `<button type="button" data-act="cn" data-cn="${c}" class="${on ? "on" : ""}">${esc(cnKo(c))} 코너장${on ? " · 해제하기" : " 임명하기"}</button>`; }),
    me ? "" : `<button type="button" data-act="ban" class="${m.banned ? "on" : ""}">${ico("hand-stop")}${m.banned ? "글쓰기 막힘 · 풀기" : "글쓰기 막기"}</button>`,
    me ? "" : `<button type="button" data-act="wipe" class="del">${ico("trash")}쓴 글 전부 지우기</button>`,
    me ? "" : `<button type="button" data-act="kick" class="del">${ico("user-x")}회원 내보내기 (계정 지우기)</button>`].join("");
  $("auList").innerHTML = `<li class="muted">불러오는 중…</li>`;
  $("auTl").innerHTML = `<li class="muted">불러오는 중…</li>`;
  if (!$("admUserPage").open) $("admUserPage").showModal();
  sync.adminTimeline(uid, 7).then((tl) => {
    if (admUser?.user_id !== uid) return;
    const IC = { book: "📖", pf: "📅", blog: "✍️", post: "📝", cmt: "💬", guest: "📒", like: "❤️", ar: "🔎" };
    const tx = (x) => x.kind === "book" ? `「${esc(x.title || "")}」 다 읽음` : x.kind === "pf" ? `포트폴리오 ${esc(x.v || "")}칸` : x.kind === "blog" ? `블로그 「${esc(x.title || "")}」`
      : x.kind === "post" ? `게시판 「${esc(x.title || "")}」` : x.kind === "cmt" ? `${esc(x.v || "")} 댓글 · 「${esc(x.title || "")}」` : x.kind === "guest" ? `「${esc(x.title || "")}」님 방명록`
      : x.kind === "like" ? `「${esc(x.title || "")}」님 포트폴리오에 하트` : `AR <b>${esc(x.v || "")}</b> 적음 · 「${esc(x.title || "")}」`;
    const when = (x) => { const d = new Date(x.at); return x.kind === "pf" ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    $("auTl").innerHTML = tl.map((x) => `<li><small>${when(x)}</small><i>${IC[x.kind] || "•"}</i><span>${tx(x)}</span></li>`).join("") || `<li class="muted">최근 7일 동안 활동이 없어요</li>`;
  }).catch(() => { $("auTl").innerHTML = `<li class="muted">불러오지 못했어요</li>`; });
  try {
    const ws = await sync.adminWritings(uid);
    const wn = ws.reduce((n, w) => n + (w.kind === "blog_me" ? Number(w.title) || 0 : 1), 0); $("auCnt").textContent = wn ? `${wn}개` : "";
    $("auList").innerHTML = ws.map((w) => wRow({ ...w, author: uid }, "", false)).join("") || `<li class="muted">쓴 글이 없어요</li>`;
  } catch { $("auList").innerHTML = `<li class="muted">불러오지 못했어요</li>`; }
}
$("auClose").addEventListener("click", () => { $("admUserPage").close(); openAdmin(); });
$("auList").addEventListener("click", (e) => wAction(e, () => openAdmUser(admUser.user_id)));
$("auActs").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]"); const m = admUser; if (!b || !m) return;
  if (b.dataset.act === "cn") { // v323: 코너장 임명 · 해제
    const c = b.dataset.cn, on = !sync.cornerOf(m.user_id).includes(c);
    if (!confirm(`${m.nick || "이 회원"}님을 ${cnKo(c)} 코너장${on ? "으로 임명할까요?" : "에서 해제할까요?"}`)) return;
    try { await sync.adminCornerSet(m.user_id, c, on); await sync.loadCornerHeads(); boardLoaded = ""; toast(on ? "코너장으로 임명했어요" : "코너장에서 해제했어요"); openAdmUser(m.user_id); } catch { toast("바꾸지 못했어요"); }
    return;
  }
  if (b.dataset.act === "shelf") { for (const id of ["admUserPage", "adminPage"]) $(id).close(); openMom(m.user_id); return; }
  if (b.dataset.act === "ban") {
    const on = !m.banned;
    if (on && !confirm(`${m.nick || "이 회원"}님이 게시판·블로그에 글과 댓글을 못 쓰게 할까요?\n(독서 기록과 책장은 그대로 쓸 수 있어요. 언제든 다시 풀 수 있어요)`)) return;
    try { await sync.adminSetBan(m.user_id, on); m.banned = on; toast(on ? "글쓰기를 막았어요" : "글쓰기를 다시 풀었어요"); openAdmUser(m.user_id); } catch { toast("바꾸지 못했어요"); }
    return;
  }
  if (b.dataset.act === "wipe") {
    if (!confirm(`${m.nick || "이 회원"}님이 쓴 게시판 글·블로그 글·댓글을 전부 지울까요?\n되돌릴 수 없어요.`)) return;
    if (!confirm("정말 전부 지울까요? 한 번 더 확인해요.")) return;
    try { const n = await sync.adminDeleteAll(m.user_id); toast(`${n || 0}개를 지웠어요`); boardLoaded = ""; openAdmUser(m.user_id); } catch { toast("지우지 못했어요"); }
  }
  // 회원 내보내기 (v238): 계정과 기록·글·댓글을 모두 지움 · 별명(없으면 이메일)을 똑같이 적어야 실행
  if (b.dataset.act === "kick") {
    const key = m.nick || m.email || "";
    const typed = prompt(`${m.nick || m.email}님을 내보낼까요?\n계정과 독서 기록·글·댓글·방명록이 모두 지워지고 되돌릴 수 없어요.\n(이 회원이 적은 AR 값은 남아요)\n\n지우려면 ${m.nick ? "별명" : "이메일"}을 똑같이 적어 주세요: ${key}`);
    if (typed == null) return;
    if (typed.trim() !== key && typed.trim().toLowerCase() !== String(m.email || "").toLowerCase()) { toast("적은 이름이 달라서 지우지 않았어요"); return; }
    try {
      await sync.adminDeleteUser(m.user_id, typed.trim());
      admMembers = admMembers.filter((x) => x.user_id !== m.user_id); admUser = null; boardLoaded = "";
      toast(`${m.nick || m.email}님을 내보냈어요`); $("admUserPage").close(); openAdmin();
    } catch (err) { toast(/admin/.test(err?.message || "") ? "관리자는 내보낼 수 없어요" : "내보내지 못했어요"); }
  }
});

// ---------- 처음 사용법 (6장) — 별명이 아직 없는 새 회원에게 한 번, 설정에서 다시 보기 ----------
let tuAt = 0, tuAfter = null;
const tuCards = () => [...$("tuTrack").children];
function tuGo(n) {
  const cs = tuCards(); tuAt = Math.max(0, Math.min(cs.length - 1, n));
  $("tuTrack").style.transform = `translateX(${-tuAt * 100}%)`;
  [...$("tuDots").children].forEach((d, i) => d.classList.toggle("on", i === tuAt));
  $("tuCnt").textContent = `${tuAt + 1} / ${cs.length}`;
  $("tuPrev").style.visibility = tuAt ? "visible" : "hidden";
  $("tuNext").textContent = tuAt === cs.length - 1 ? (tuAfter ? "시작하기" : "닫기") : "다음";
}
function openTutorial(after = null) { tuAfter = after; tuGo(0); $("tutorial").showModal(); }
function closeTutorial() { const f = tuAfter; tuAfter = null; $("tutorial").close(); if (PROFILE && PROFILE.tu_seen === false) { PROFILE.tu_seen = true; sync.markTutorialSeen().catch(() => {}); } if (f) setTimeout(f, 150); }
$("tuPrev").addEventListener("click", () => tuGo(tuAt - 1));
$("tuNext").addEventListener("click", () => (tuAt === tuCards().length - 1 ? closeTutorial() : tuGo(tuAt + 1)));
$("tuSkip").addEventListener("click", closeTutorial);
$("tutorial").addEventListener("cancel", (e) => { e.preventDefault(); closeTutorial(); });
$("tuDots").addEventListener("click", (e) => { const i = [...$("tuDots").children].indexOf(e.target); if (i >= 0) tuGo(i); });
// 손가락으로 옆으로 밀어서 넘기기
let tuX = null;
$("tuTrack").addEventListener("touchstart", (e) => { tuX = e.touches[0].clientX; }, { passive: true });
$("tuTrack").addEventListener("touchend", (e) => { if (tuX == null) return; const dx = e.changedTouches[0].clientX - tuX; tuX = null; if (Math.abs(dx) > 40) tuGo(tuAt + (dx < 0 ? 1 : -1)); });
$("setTutorial").addEventListener("click", () => { $("settingsDialog").close("away"); openTutorial(); });
// 방명록 비밀글 자물쇠: 누를 때 한 줄 안내
$("gbSecret").addEventListener("change", (e) => toast(e.target.checked ? "비밀글: 주인만 볼 수 있어요" : "모두 볼 수 있는 글이에요"));

// ---------- 책 등록 모드 (관리자): 도서관에서 바코드를 찍어 함께 쓰는 책 목록에만 넣음 (내 책장에는 기록 안 남음) ----------
let regMode = false, regCount = 0, regIsbn = null;
$("admBackup").addEventListener("click", async () => {
  if (!sync.amAdmin() || PEEK) return;
  const b = $("admBackup"), sm = b.querySelector("small"), was = sm.textContent;
  b.disabled = true; sm.textContent = "백업을 만드는 중이에요…";
  try {
    const d = await sync.adminBackup();
    if (!d) throw new Error("no");
    const t = d.tables || {}, n = (k) => (Array.isArray(t[k]) ? t[k].length : 0);
    const day = new Date(), p = (x) => String(x).padStart(2, "0");
    const name = `바나나북코드_백업_${day.getFullYear()}${p(day.getMonth() + 1)}${p(day.getDate())}_${p(day.getHours())}${p(day.getMinutes())}.json`;
    const blob = new Blob([JSON.stringify(d)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(`백업을 내려받았어요 · 회원 ${n("userdata")}명 · 블로그 ${n("blogs")}편 · 게시판 ${n("posts")}개 (${fmtSize(blob.size)})`, 4500);
  } catch { toast("백업을 만들지 못했어요. 인터넷 연결을 확인해 주세요"); }
  b.disabled = false; sm.textContent = was;
});
$("admReg").addEventListener("click", () => {
  if (!sync.amAdmin() || PEEK) return;
  $("adminPage").close(); regMode = true; regCount = 0; openScanner();
});
async function openReg(isbn) {
  regIsbn = isbn;
  $("regCount").textContent = regCount ? `오늘 ${regCount}권 등록` : "";
  $("regIsbn").textContent = `ISBN ${isbn}`;
  $("regTitle").value = ""; $("regAuthor").value = ""; $("regPages").value = ""; $("regAr").value = ""; $("regLex").value = ""; regLv0 = { ar: null, lex: null }; // v515: AR·렉사일도
  Promise.all([sync.bookAr(isbn).catch(() => null), sync.bookLex(isbn).catch(() => null)]).then(([ar, lx]) => { if (regIsbn !== isbn) return; const lex = typeof lx === "object" && lx ? lx.lex ?? lx.v ?? null : lx;
    regLv0 = { ar, lex: Number.isFinite(Number(lex)) && lex !== null ? Number(lex) : null };
    if (ar != null && !$("regAr").value) $("regAr").value = ar; if (regLv0.lex != null && !$("regLex").value) $("regLex").value = lexTxt(regLv0.lex); });
  $("regNote").textContent = "책 정보를 찾는 중…";
  setImg($("regCover"), "");
  $("regDialog").showModal();
  const [found, shared] = await Promise.all([lookupBook(isbn).then((x) => x.book).catch(() => null), sync.sharedBook(isbn).catch(() => null)]);
  if (regIsbn !== isbn) return;
  const b = found || shared;
  if (b) {
    $("regTitle").value = b.title || ""; $("regAuthor").value = (b.authors || []).join(", ");
    $("regPages").value = b.pages || shared?.pages || "";
    setImg($("regCover"), b.cover || shared?.cover || "");
  }
  const pages = b?.pages || shared?.pages;
  $("regNote").textContent = shared && pages ? `이미 함께 쓰는 목록에 있는 책이에요 (${pages}쪽)` : pages ? "쪽수까지 찾았어요. 확인만 하고 등록하세요" : b ? "쪽수를 못 찾았어요. 책 마지막 쪽 번호를 적어 주세요" : "책 정보를 못 찾았어요. 제목과 쪽수를 적어 주세요";
  if (!$("regTitle").value) $("regTitle").focus(); else if (!pages) $("regPages").focus();
}
$("regStop").addEventListener("click", () => { $("regDialog").close("stop"); regMode = false; if (regCount) toast(`${regCount}권을 등록했어요`); });
$("regSkip").addEventListener("click", () => { $("regDialog").close("skip"); openScanner(); });
let regLv0 = { ar: null, lex: null };
$("regNext").addEventListener("click", async () => {
  const title = $("regTitle").value.trim(), pages = parseInt($("regPages").value, 10) || null;
  if (!title) { toast("제목을 적어 주세요"); $("regTitle").focus(); return; }
  if (pages && !(pages > 0 && pages < 5000)) { toast("쪽수를 다시 확인해 주세요"); return; }
  const arRaw = $("regAr").value.trim().replace(",", "."), lexRaw = $("regLex").value.trim();
  const ar = arRaw ? Math.round(Number(arRaw) * 10) / 10 : null, lex = lexRaw ? lexNum(lexRaw) : null;
  if (arRaw && !(ar > 0 && ar < 15)) { toast("AR은 0.1 ~ 14.9 사이 숫자로 적어 주세요"); $("regAr").focus(); return; }
  if (lexRaw && lex == null) { toast("렉사일은 숫자로 적어 주세요 (예: 560, BR100)"); $("regLex").focus(); return; }
  const b = { isbn: regIsbn, title, authors: $("regAuthor").value.trim(), publisher: "", cover: $("regCover").getAttribute("src") || "", pages };
  const extra = [];
  try {
    await sync.shareBook(b);
    if (pages) await sync.sharePages(b);
    if (ar != null && ar !== regLv0.ar) { const st = await sync.setBookAr(regIsbn, ar); if (st === "ok") extra.push(`AR ${ar}`); }
    if (lex != null && lex !== regLv0.lex) { const st = await sync.setBookLex(regIsbn, lex); if (st === "ok") { extra.push(`렉사일 ${lexTxt(lex)}`); lexSpread({ isbn: regIsbn, title, au: b.authors }, lex); } }
  } catch { toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요"); return; }
  regCount++; toast(`등록했어요 · ${title}${extra.length ? ` · ${extra.join(" · ")}` : ""}`);
  $("regDialog").close("next"); openScanner();
});
$("regDialog").addEventListener("cancel", () => { regMode = false; });

// ---------- 흘려듣기: 유튜브 주소 붙여넣기 (검색 열쇠 없이 제목·채널·썸네일) + 최근 본 유튜브 ----------
const YT_KEY = "kbc:ytRecent";
const isYtUrl = (s) => /^\s*(https?:\/\/)?([\w-]+\.)?(youtube\.com|youtu\.be)\//i.test(s || "");
const ytRecent = () => { try { return JSON.parse(localStorage.getItem(YT_KEY) || "[]"); } catch { return []; } };
function ytRemember(it) {
  const list = [it, ...ytRecent().filter((x) => x.what !== it.what)].slice(0, 8);
  try { localStorage.setItem(YT_KEY, JSON.stringify(list.map(({ what, cover, channel }) => ({ what, cover, channel })))); } catch {}
}
function paintYtRecent() {
  const list = ytRecent();
  $("tMine").hidden = false;
  $("tMine").innerHTML = list.length ? `<small>최근 본 유튜브 · 눌러서 바로 골라요</small>` + list.map((it, i) => `<button type="button" class="find-item yt" data-yt="${i}">
      ${it.cover ? `<img ${cvAttr(it.cover, it.isbn)} alt="" loading="lazy">` : `<span class="noimg"></span>`}
      <span><b>${esc(it.what)}</b><small>유튜브${it.channel ? ` · ${esc(it.channel)}` : ""}</small></span></button>`).join("") : "";
}
async function ytLookup(q, my) {
  $("tFound").innerHTML = `<small>유튜브 영상 정보를 가져오는 중…</small>`;
  try {
    const r = await fetch(`/api/yt?url=${encodeURIComponent(q.trim())}`);
    const d = r.ok ? await r.json() : null;
    if (my !== tSeq) return;
    if (!d || !d.title) { $("tFound").innerHTML = `<small>영상 정보를 찾지 못했어요. 주소를 다시 확인하거나 아래 버튼으로 이름을 적어 주세요.</small>`; return; }
    const what = d.kind === "channel" ? d.channel : d.channel ? `${d.channel} · ${d.title}` : d.title;
    tFoundList = [{ yt: true, what, title: d.title, channel: d.channel, cover: d.cover || "" }];
    $("tFound").innerHTML = `<small>유튜브 · 눌러서 골라요</small><button type="button" class="find-item yt" data-f="0">
        ${d.cover ? `<img ${cvAttr(d.cover, d.isbn)} alt="" loading="lazy">` : `<span class="noimg"></span>`}
        <span><b>${esc(d.kind === "channel" ? d.channel : d.title)}</b><small>유튜브${d.kind === "channel" ? " 채널" : d.channel ? ` · ${esc(d.channel)}` : ""}</small></span></button>`;
  } catch { if (my === tSeq) $("tFound").innerHTML = `<small>찾지 못했어요. 인터넷 연결을 확인해 주세요.</small>`; }
}

// v453: 이름으로 유튜브 찾기 — 누를 때만 (하루 검색 한도가 있어서)
async function ytSearch(q, my) {
  $("tFound").innerHTML = `<small>유튜브에서 찾는 중…</small>`;
  try {
    const r = await fetch(`/api/ytsearch?q=${encodeURIComponent(q)}`);
    const d = r.ok ? await r.json() : { results: [] };
    if (my !== tSeq) return;
    const list = d.results || [];
    if (!list.length) {
      $("tFound").innerHTML = `<small>${d.error === "quota" ? "오늘은 유튜브 검색을 다 썼어요. 내일 다시 찾거나, 유튜브 앱에서 [공유 → 링크 복사]한 주소를 붙여 넣어 주세요." : d.error === "no key" ? "유튜브 검색을 준비하고 있어요. 지금은 유튜브 주소를 붙여 넣어 주세요." : "유튜브에서 찾지 못했어요. 유튜브 주소를 붙여 넣거나 아래 버튼으로 이름을 적어 주세요."}</small>`;
      return;
    }
    tFoundList = list.map((v) => ({ yt: true, what: v.channel ? `${v.channel} · ${v.title}` : v.title, title: v.title, channel: v.channel, cover: v.cover || "" }));
    $("tFound").innerHTML = `<small>유튜브 · 눌러서 골라요</small>` + list.map((v, i) => `<button type="button" class="find-item yt" data-f="${i}">
        ${v.cover ? `<img src="${esc(v.cover)}" alt="" loading="lazy">` : `<span class="noimg"></span>`}
        <span><b>${esc(v.title)}</b><small>유튜브${v.channel ? ` · ${esc(v.channel)}` : ""}</small></span></button>`).join("");
  } catch { if (my === tSeq) $("tFound").innerHTML = `<small>찾지 못했어요. 인터넷 연결을 확인해 주세요.</small>`; }
}

// ---------- 내 댓글·답글 고치기: 그 자리에서 고치는 칸을 열어요 ----------
document.addEventListener("click", async (e) => {
  const open = e.target.closest("[data-ed]");
  if (open) {
    const li = open.closest("li"), p = li?.querySelector(`[data-bd="${CSS.escape(open.dataset.ed)}"]`); if (!p || li.querySelector(".cmt-ed")) return;
    const box = document.createElement("div"); box.className = "cmt-ed";
    box.innerHTML = `<textarea rows="2" maxlength="${Number(open.dataset.max) || 300}" aria-label="댓글 고치기"></textarea><div><button type="button" class="pill-btn" data-eds>저장</button><button type="button" class="link-btn" data-edx>취소</button></div>`;
    box.dataset.id = open.dataset.ed; box.dataset.tb = open.dataset.tb;
    box.querySelector("textarea").value = p.textContent;
    p.hidden = true; p.after(box); box.querySelector("textarea").focus();
    return;
  }
  const box = e.target.closest(".cmt-ed"); if (!box) return;
  const p = box.previousElementSibling;
  if (e.target.closest("[data-edx]")) { box.remove(); if (p) p.hidden = false; return; }
  const save = e.target.closest("[data-eds]"); if (!save) return;
  const body = box.querySelector("textarea").value.trim();
  if (!body) { toast("내용을 적어 주세요"); return; }
  if (body === p?.textContent) { box.remove(); if (p) p.hidden = false; return; }
  save.disabled = true;
  try {
    const row = await sync.editComment(box.dataset.tb, box.dataset.id, body);
    for (const list of [postNow?.comments, gbNow?.gb]) { const x = list?.find((y) => y.id === box.dataset.id); if (x) Object.assign(x, row); }
    if (p) { p.innerHTML = linkHtml(esc(row.body)); p.hidden = false; }
    const m = box.closest("li")?.querySelector(`[data-em="${CSS.escape(box.dataset.id)}"]`); if (m) m.textContent = " · 수정됨";
    box.remove(); toast("고쳤어요");
  } catch { save.disabled = false; toast("고치지 못했어요. 인터넷 연결을 확인해 주세요"); }
});

// ---------- 고전 시간여행: 민음사 세계문학전집을 이야기의 시대 배경으로 (v197) ----------
let ctData = null;
const ct = { era: "w2", f: "", p: "", sel: null };
// 출판사 판본 (v220): 민음사(no·i·c) + 비룡소·네버랜드(ed: [출판사, 권, ISBN, 표지])
const CT_PUB = { "민": "민음사", "비": "비룡소", "네": "네버랜드", "아": "아이세움" };
const ctEds = (b) => (b.no ? [["민", b.no, b.i, b.c]] : []).concat(b.ed || []);
const ctHasPub = (b, p) => !p || ctEds(b).some((x) => x[0] === p);
const ctPubTags = (b) => ctEds(b).map(([p, n]) => `<i class="t-pub p-${p === "민" ? "m" : p === "비" ? "b" : p === "아" ? "a" : "n"}">${CT_PUB[p]}${n ? ` ${esc(n)}` : ""}</i>`).join("");
const ctLoad = () => ctData ? Promise.resolve(ctData) : import("./era.js").then((m) => (ctData = { eras: m.ERAS, books: m.ERA_BOOKS }));
// 📜 역사 먼저 읽기: 시대마다 초고·중등·고등 역사책 (대장님 확정 목록)
const CT_HIST = {"w0": [["초고", "교양으로 읽는 용선생 세계사", "1~3권"], ["중등", "곰브리치 세계사", ""], ["고등", "살아있는 세계사 교과서", "1권"]], "w1": [["초고", "교양으로 읽는 용선생 세계사", "4~5권"], ["중등", "곰브리치 세계사", ""], ["고등", "살아있는 세계사 교과서", "1권"]], "w2": [["초고", "교양으로 읽는 용선생 세계사", "6~9권"], ["중등", "곰브리치 세계사", ""], ["고등", "살아있는 세계사 교과서", "1권"]], "w3": [["초고", "교양으로 읽는 용선생 세계사", "9~10권"], ["중등", "처음 읽는 세계사", ""], ["고등", "살아있는 세계사 교과서", "2권"]], "w4": [["초고", "교양으로 읽는 용선생 세계사", "11~12권"], ["중등", "처음 읽는 세계사", ""], ["고등", "살아있는 세계사 교과서", "2권"]], "w5": [["초고", "교양으로 읽는 용선생 세계사", "12~14권"], ["중등", "처음 읽는 세계사", ""], ["고등", "거꾸로 읽는 세계사", ""]], "w6": [["초고", "교양으로 읽는 용선생 세계사", "14~15권"], ["중등", "처음 읽는 세계사", ""], ["고등", "거꾸로 읽는 세계사", ""]], "w7": [["초고", "교양으로 읽는 용선생 세계사", "15권"], ["중등", "처음 읽는 세계사", ""], ["고등", "살아있는 세계사 교과서", "2권"]], "k7": [["초고", "한국사 편지", "1권"], ["중고", "살아있는 한국사 교과서", ""]], "k8": [["초고", "한국사 편지", "2~4권"], ["중고", "살아있는 한국사 교과서", ""]], "k9": [["초고", "한국사 편지", "5권"], ["중고", "살아있는 한국 근현대사 교과서", ""]], "k11": [["초고", "한국사 편지", "5권"], ["중고", "살아있는 한국 근현대사 교과서", ""]], "k10": [["초고", "한국사 편지", "5권"], ["중고", "살아있는 한국 근현대사 교과서", ""], ["고등", "전태일 평전", ""]]};
// 🔭 그 시대 더 읽기: 소설·기록·인물 책 (종류 · 추천 나이)
const CT_MORE = {"w0": [["로마인 이야기", "역사 이야기", "고등~성인"], ["사피엔스", "인류사", "고등~성인"]], "w1": [["장미의 이름", "추리 소설", "성인"]], "w2": [["총, 균, 쇠", "역사 교양", "고등~성인"], ["두 도시 이야기", "소설", "중등~"]], "w3": [["톰 아저씨의 오두막", "소설", "중등~"]], "w4": [["80일간의 세계 일주", "모험 소설", "초고~"]], "w5": [["안네의 일기", "일기", "중등~"], ["책도둑", "소설", "중등~"], ["줄무늬 파자마를 입은 소년", "소설", "초고~"], ["쥐", "그래픽노블", "중등~"], ["이것이 인간인가", "기록", "고등~성인"], ["죽음의 수용소에서", "기록", "고등~성인"], ["예루살렘의 아이히만", "교양", "성인"]], "w6": [["페르세폴리스", "그래픽노블", "중등~"], ["연을 쫓는 아이", "소설", "고등~성인"]], "w7": [["팩트풀니스", "교양", "중등~"]], "k8": [["칼의 노래", "소설", "고등~성인"], ["남한산성", "소설", "고등~성인"]], "k9": [["백범일지", "자서전", "중등~"], ["하얼빈", "소설", "고등~성인"], ["파친코", "소설", "성인"], ["토지", "대하소설", "성인"], ["아리랑", "대하소설", "성인"]], "k11": [["태백산맥", "소설", "성인"], ["나목", "소설", "고등~"], ["광장", "소설", "고등~"], ["장마", "소설", "중등~"]], "k10": [["난장이가 쏘아올린 작은 공", "소설", "고등~"]]};
// 🧒 또래 역사소설: 아이·청소년이 읽는 그 시대 이야기 (대장님 확정, 1=영어책)
const CT_KID = {"w0": [["The Golden Goblet", "초고~", 1], ["The Bronze Bow", "초고~", 1]], "w1": [["Catherine, Called Birdy", "초고~", 1], ["The Midwife's Apprentice", "초고~", 1], ["Crispin: The Cross of Lead", "초고~", 1], ["The Door in the Wall", "초고~", 1], ["The Inquisitor's Tale", "초고~", 1]], "w2": [["The Witch of Blackbird Pond", "초고~", 1], ["Johnny Tremain", "초고~", 1], ["Chains", "초고~", 1]], "w3": [["푸른 돌고래 섬", "초등", 0], ["Lyddie", "초고~", 1], ["Elijah of Buxton", "초고~", 1]], "w4": [["초원의 집", "초등", 0], ["Caddie Woodlawn", "초고~", 1], ["Sarah, Plain and Tall", "초등", 1], ["Prairie Lotus", "초고~", 1], ["The Evolution of Calpurnia Tate", "초고~", 1]], "w5": [["별을 헤아리며", "초고~", 0], ["워 호스", "초고~", 0], ["사다코와 천 마리 종이학", "초등", 0], ["The War That Saved My Life", "초고~", 1], ["When Hitler Stole Pink Rabbit", "초고~", 1], ["Esperanza Rising", "초고~", 1], ["Out of the Dust", "초고~", 1], ["Bud, Not Buddy", "초고~", 1]], "w6": [["Countdown", "초고~", 1], ["The Watsons Go to Birmingham—1963", "초고~", 1], ["One Crazy Summer", "초고~", 1], ["Breaking Stalin's Nose", "초고~", 1], ["Inside Out & Back Again", "초고~", 1], ["Red Scarf Girl", "중등~", 1], ["The Wall", "초고~", 1]], "w7": [["A Long Walk to Water", "초고~", 1], ["Ground Zero", "초고~", 1], ["Refugee", "초고~", 1], ["The Breadwinner", "초고~", 1]], "k8": [["사금파리 한 조각", "초고~", 0], ["초정리 편지", "초등", 0], ["책과 노니는 집", "초등", 0], ["담을 넘은 아이", "초등", 0], ["서찰을 전하는 아이", "초고~", 0], ["The Kite Fighters", "초고~", 1], ["Seesaw Girl", "초고~", 1]], "k9": [["마사코의 질문", "초고~", 0], ["국화", "초고~", 0], ["해를 삼킨 아이들", "초고~", 0], ["When My Name Was Keoko", "초고~", 1]], "k11": [["몽실 언니", "초등", 0], ["새나라의 어린이", "초고~", 0], ["야시골 미륵이", "초고~", 0], ["노근리, 그 해 여름", "초고~", 0], ["Year of Impossible Goodbyes", "중등~", 1], ["Keeping Score", "초고~", 1]], "k10": [["괭이부리말 아이들", "초고~", 0], ["아홉 살 인생", "초고~", 0], ["기찻길 옆 동네", "초고~", 0], ["오월의 달리기", "초고~", 0], ["저수지의 아이들", "중등~", 0]]};
// 알약을 누르면 제목(+지은이)으로 찾아 바코드·표지를 알아내서 책 페이지로 (기록하기 · AR 적기까지 되게)
const CT_AU = {"The Wall": "Sis", "Chains": "Anderson", "Countdown": "Wiles", "Refugee": "Gratz", "Ground Zero": "Gratz", "Lyddie": "Paterson", "The Breadwinner": "Ellis", "One Crazy Summer": "Williams-Garcia", "Keeping Score": "Park", "Seesaw Girl": "Park", "The Kite Fighters": "Park", "Prairie Lotus": "Park", "When My Name Was Keoko": "Park", "Year of Impossible Goodbyes": "Choi", "The War That Saved My Life": "Bradley", "Esperanza Rising": "Ryan", "Out of the Dust": "Hesse", "Bud, Not Buddy": "Curtis", "Elijah of Buxton": "Curtis", "The Bronze Bow": "Speare", "The Golden Goblet": "McGraw", "Johnny Tremain": "Forbes", "The Door in the Wall": "de Angeli", "Crispin: The Cross of Lead": "Avi", "Red Scarf Girl": "Jiang", "국화": "김정희", "장마": "윤흥길", "광장": "최인훈", "나목": "박완서", "쥐": "슈피겔만", "하얼빈": "김훈", "파친코": "이민진", "새나라의 어린이": "김남중", "기찻길 옆 동네": "김남중", "오월의 달리기": "김해원", "저수지의 아이들": "정명섭", "아홉 살 인생": "위기철", "몽실 언니": "권정생", "괭이부리말 아이들": "김중미", "초정리 편지": "배유안", "책과 노니는 집": "이영서", "담을 넘은 아이": "김정민", "서찰을 전하는 아이": "한윤섭", "마사코의 질문": "손연자", "해를 삼킨 아이들": "김기정", "야시골 미륵이": "김정희", "노근리, 그 해 여름": "김정희", "사금파리 한 조각": "박", "별을 헤아리며": "로리", "워 호스": "모퍼고", "초원의 집": "와일더", "푸른 돌고래 섬": "오델"};
// 미리 찾아 둔 바코드·표지 (k=카카오 표지 번호, o=Open Library 표지 번호). 없는 책은 누를 때 찾아요
const CT_BOOK = {"토지": ["9791130699462", "k6363233:20260106152138"], "아리랑": ["9788965749318", "k5492229:20240611144006"], "80일간의 세계 일주": ["9788952755636", "k644169:20230918151232"], "거꾸로 읽는 세계사": ["9791191438406", "k5875769:20260531094000"], "괭이부리말 아이들": ["9788936461409", "k534047:20261120110153"], "곰브리치 세계사": ["9788949187112", "k616339:20261129110758"], "기찻길 옆 동네": ["9788936461355", "k534037:20231213180038"], "광장": ["9788932027098", "k495370:20251106110936"], "나목": ["9788933801741", "k513832:20250425170150"], "난장이가 쏘아올린 작은 공": ["9788995151228", "k6564238:20260903145923"], "노근리, 그 해 여름": ["9788958281153", "k775971:20260703110850"], "담을 넘은 아이": ["9788949121857", "k5033066:20260421113944"], "두 도시 이야기": ["9791139728583", "k7080468:20260308121542"], "로마인 이야기": ["9788935610242", "k525285:20261018111329"], "남한산성": ["9788956253534", "k728386:20260310110945"], "마사코의 질문": ["9788957981856", "k770510:20260404110745"], "몽실 언니": ["9788936433895", "k532433:20260123110903"], "백범일지": ["9788971992258", "k994701:20261019110623"], "별을 헤아리며": ["9788963724294", "k6598099:20261126120812"], "사금파리 한 조각": ["9788953296558", "k671160:20240122192204"], "사다코와 천 마리 종이학": ["9788990754066", "k1329517:20211219161219"], "사피엔스": ["9788934972464", "k521598:20260113110825"], "살아있는 세계사 교과서|1권": ["9788958620709", "k786188:20250619112648"], "살아있는 세계사 교과서|2권": ["9788958620716", "k785894:20260109111034"], "살아있는 한국 근현대사 교과서": ["9788958621768", "k785854:20250125113043"], "살아있는 한국사 교과서": ["9788958620211", "k785842:20230610170142"], "새나라의 어린이": ["9791156750147", "k1570876:20260501111142"], "서찰을 전하는 아이": ["9788971846643", "k991133:20260908111038"], "아홉 살 인생": ["9788972782285", "k1007683:20221107222636"], "안네의 일기": ["9788979445244", "k1110675:20221025154547"], "야시골 미륵이": ["9788971969939", "k994399:20250204113805"], "연을 쫓는 아이": ["9791167901187", "k6142847:20261003130619"], "예루살렘의 아이히만": ["9788935656615", "k525352:20261122110804"], "오월의 달리기": ["9788971849736", "k989656:20260320110637"], "워 호스": ["9788974746803", "k1046334:20251023110505"], "이것이 인간인가": ["9788971992647", "k994035:20260414110746"], "장마": ["9788937420078", "k539024:20261111111100"], "장미의 이름": ["9788932909974", "k507066:20250911110404"], "저수지의 아이들": ["9791196957445", "k5347113:20250327142036"], "전태일 평전": ["9788971991343", "k994605:20220803232656"], "죽음의 수용소에서": ["9788936811549", "k5393249:20261201120029"], "줄무늬 파자마를 입은 소년": ["9788949120775", "k615586:20260908111008"], "책과 노니는 집": ["9788954607346", "k690338:20260207110832"], "책도둑": ["9788954681742", "k5824989:20230628172909"], "초원의 집": ["9788949141831", "k7139661:20260130151519"], "초정리 편지": ["9788936461447", "k534100:20260409110626"], "총, 균, 쇠": ["9788970127248", "k953892:20241030114146"], "칼의 노래": ["9788954617246", "k691272:20261010110848"], "태백산맥": ["9788973375493", "k1019494:20221025120904"], "톰 아저씨의 오두막": ["9788952240187", "k4854427:20260512114108"], "파친코": ["9791168340510", "k6117506:20261128122907"], "팩트풀니스": ["9788934985068", "k4890170:20261030113258"], "페르세폴리스": ["9791160802672", "k4955496:20260912114656"], "푸른 돌고래 섬": ["9788980407026", "k1123569:20221025123008"], "하얼빈": ["9788954699914", "k6127558:20261010120709"], "한국사 편지|1권": ["9788991221444", "k1344391:20261120110148"], "한국사 편지|2~4권": ["9788991221451", "k1344810:20261004111041"], "해를 삼킨 아이들": ["9788936461348", "k533817:20231124184714"], "A Long Walk to Water": ["9780547532844", "o7350927"], "Caddie Woodlawn": ["9781416948186", "o11123476"], "Catherine, Called Birdy": ["9780060739423", "o1466478"], "Chains": ["9781416905868", "o5342043"], "Countdown": ["9780545106061", "o6392860"], "Crispin: The Cross of Lead": ["9780786816583", "o11152338"], "Out of the Dust": ["9780590376198", "o7447405"], "Prairie Lotus": ["9780358330837", "o9294526"], "Red Scarf Girl": ["9780064462082", "o6971710"], "Refugee": ["9781338191073", "o9122402"], "Sarah, Plain and Tall": ["9780060241025", "o8144459"], "Seesaw Girl": ["9780440416722", "o257629"], "The Breadwinner": ["9781554987658", "o9255779"], "The Door in the Wall": ["9780440227403", "o238160"], "The Wall": ["9780374347017", "o7166513"], "Keeping Score": ["9780547394459", "o5089878"], "The Kite Fighters": ["9780547328638", "o10708640"], "When My Name Was Keoko": ["9780606247160", "o393470"], "Year of Impossible Goodbyes": ["9780440407591", "o256045"], "The War That Saved My Life": ["9781432865863", "o7410332"], "Esperanza Rising": ["9780439120425", "o275937"], "Bud, Not Buddy": ["9780385729956", "o9342833"], "Elijah of Buxton": ["9780439023443", "o10131267"], "The Bronze Bow": ["9780395137192", "o255407"], "The Golden Goblet": ["9780780734296", "o101274"], "Johnny Tremain": ["9780786106875", "o282869"], "Lyddie": ["9781417746941", "o8013746"], "Ground Zero": ["9781338245752", "o10584296"], "One Crazy Summer": ["9780060760885", "o10134796"], "Breaking Stalin's Nose": ["9781250034106", "o13788110"], "Inside Out & Back Again": ["9781632453501", ""], "The Evolution of Calpurnia Tate": ["9780805088410", "o6297032"], "The Inquisitor's Tale": ["9780525426165", "o7912602"], "The Midwife's Apprentice": ["9780395692295", "o256426"], "The Watsons Go to Birmingham—1963": ["9780590690140", "o10323552"], "The Witch of Blackbird Pond": ["9780440900511", "o4904594"], "When Hitler Stole Pink Rabbit": ["9780440490173", "o1011940"]};
const ctCoverUrl = (c) => !c ? "" : c[0] === "o" ? `https://covers.openlibrary.org/b/id/${c.slice(1)}-M.jpg` : (([id, ts]) => `https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F${id}%3Ftimestamp%3D${ts}`)(c.slice(1).split(":"));
async function ctOpenBook(btn) {
  { const pre = CT_BOOK[`${btn.dataset.cth}|${btn.dataset.ctv || ""}`] || CT_BOOK[btn.dataset.cth];
    if (pre) { openBookPage(pre[0], { title: btn.dataset.cth, cover: ctCoverUrl(pre[1]) }); return; } }
  const t = btn.dataset.cth, v = btn.dataset.ctv || "", hint = CT_AU[t] || "", ko = isKoTitle(t);
  btn.classList.add("loading");
  let hit = null;
  try {
    const q = ko || !hint ? t : `${t} ${hint}`;
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const list = res.ok ? (await res.json()).results || [] : [];
    const n = ctNorm(t), vol = (v.match(/\d+/) || [""])[0];
    const sc = (x) => { const m = ctNorm(x.title); if (!m.startsWith(n)) return -1;
      return (m === n ? 4 : 2) + (vol && new RegExp(`(^|\\D)${vol}(\\D|$)`).test(x.title.slice(t.length)) ? 5 : 0)
        + (hint && (x.authors || []).join(" ").replace(/\s/g, "").toLowerCase().includes(hint.replace(/\s/g, "").toLowerCase()) ? 3 : 0) + (x.isbn ? 2 : 0) + (x.cover ? 1 : 0); };
    hit = list.map((x) => [sc(x), x]).filter(([s]) => s >= 0).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  } catch {}
  btn.classList.remove("loading");
  if (hit?.isbn) openBookPage(hit.isbn, { title: hit.title, author: (hit.authors || []).join(", "), cover: hit.cover || "" });
  else openBookPage("", { title: hit?.title || t, author: (hit?.authors || []).join(", "), cover: hit?.cover || "" });
}
const ctKid = (id) => (CT_KID[id] || []).length ? `<div class="ct-hist ct-kid"><b>🧒 또래 역사소설</b>${CT_KID[id].map(([t, age, en]) => `<button type="button" class="ct-hb" data-cth="${esc(t)}"><span>『${esc(t)}』 <small>${esc(age)}</small>${en ? `<i class="ct-en">영어책</i>` : ""}</span></button>`).join("")}</div>` : "";
const ctMore = (id) => (CT_MORE[id] || []).length ? `<div class="ct-hist ct-more2"><b>🔭 그 시대 더 읽기</b>${CT_MORE[id].map(([t, k, age]) => `<button type="button" class="ct-hb" data-cth="${esc(t)}"><span>『${esc(t)}』 <small>${esc(k)} · ${esc(age)}</small></span></button>`).join("")}</div>` : "";
const ctHist = (id) => (CT_HIST[id] || []).length ? `<div class="ct-hist"><b>📜 역사 먼저 읽기</b>${CT_HIST[id].map(([lv, t, v]) => `<button type="button" class="ct-hb" data-cth="${esc(t)}" data-ctv="${esc(v)}"><i>${lv}</i><span>『${esc(t)}』${v ? ` <small>${esc(v)}</small>` : ""}</span></button>`).join("")}</div>` : "";
const ctNorm = (s) => String(s || "").replace(/[\s·,.:「」『』<>()\[\]-]/g, "").toLowerCase();
const ctTitles = () => tickGet("ctn", () => records.map((r) => ctNorm(r.title))); // v362: 기록 제목은 한 번만 다듬기
const ctRead = (b) => { const n = ctNorm(b.t); return n.length > 1 && ctTitles().some((m) => m === n || (m.startsWith(n) && m.length - n.length < 12)); };
const CT_COLORS = ["#8A4B3C", "#3E5C7A", "#5B3A4A", "#4F6B4A", "#7A5C3E", "#2E4A5A", "#6B4F7A", "#5E6B3A", "#7A2E2E", "#3A5E5A"];
const ctColor = (t) => CT_COLORS[[...String(t)].reduce((a, c) => a + c.charCodeAt(0), 0) % CT_COLORS.length];
// 표지: 카카오 책 검색에서 한 번 찾아 era.js 에 저장해 둔 민음사 판 표지 (v199). 못 불러오면 색깔 표지
const ctImg = (b) => { if (!b.c) return ""; const [id, ts] = b.c.split(":"); return "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=" + encodeURIComponent(`http://t1.daumcdn.net/lbook/image/${id}${ts ? `?timestamp=${ts}` : ""}`); };
const ctCover = (b, cls) => `<span class="${cls}" style="background:${ctColor(b.t)}" aria-hidden="true"><span>${esc(b.t)}</span>${b.c ? `<img src="${esc(ctImg(b))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
async function openCt(opts = {}) {
  if (opts.era) ct.era = opts.era;
  ct.sel = opts.book || null; ct.f = "";
  if (!$("ctPage").open) $("ctPage").showModal();
  $("ctBody").innerHTML = `<p class="muted" style="padding:20px 0">불러오는 중…</p>`;
  try { await ctLoad(); } catch { $("ctBody").innerHTML = `<p class="muted" style="padding:20px 0">불러오지 못했어요. 인터넷 연결을 확인해 주세요</p>`; return; }
  paintCt();
  $("ctPage").scrollTop = 0;
}
// 영어 원서 한 줄: en = [영어 제목, AR, 렉사일, 번역판이면 1]. 누르면 알라딘 외국도서에서 원서 찾기
function ctEnLine(b) {
  const e = b && b.en; if (!e) return "";
  const bits = [e[1] != null ? `AR ${Number(e[1]).toFixed(1)}` : "", e[2] ? `${e[2]}L` : ""].filter(Boolean).join(" · ");
  // v256: 네모 칸·알라딘 대신 한 줄, 누르면 우리 앱의 원서 책 페이지로 (쌍둥이책과 같은 모양)
  return `<p class="bft-line twin-line ct-hl"><a href="#" class="twin-go ct-hang" data-isbn="" data-t="${esc(e[0])}" data-sn=""><span class="ct-hk">📘 ${e[3] ? "영어판" : "원서"}:</span><span class="ct-hv1"><b>${esc(e[0])}</b>${bits ? ` · <span class="nw">${bits.replace(" · ", "</span> · <span class=\"nw\">")}</span>` : ""} ›</span></a></p>`;
}
function paintCt() {
  const { eras, books } = ctData;
  const e = eras.find((x) => x.id === ct.era) || eras[2];
  // 쉬운 책부터 (v224): 비룡소·네버랜드에만 있는 책 → 민음사에도 있는 책 → 민음사 → 민음사 중학생부터 (같은 단계 안은 원래 순서)
  const ctRank = (b) => (b.ed?.length ? (b.no ? 1 : 0) : b.mid ? 3 : 2);
  const inEra = books.filter((b) => b.e === e.id && ctHasPub(b, ct.p)).map((b, i) => [b, i]).sort((x, y) => ctRank(x[0]) - ctRank(y[0]) || x[1] - y[1]).map((x) => x[0]);
  const fl = { mid: (b) => b.mid, sch: (b) => !!b.sch, read: ctRead }[ct.f];
  const list = fl ? inEra.filter(fl) : inEra;
  const cnt = (f) => inEra.filter(f).length;
  const chip = (f, label, n) => `<button type="button" data-ctf="${f}" class="${ct.f === f ? "on" : ""}">${label} <small>${n}</small></button>`;
  const sel = ct.sel ? books.find((b) => b.t === ct.sel) : null;
  const nav = eras.map((x) => `<button type="button" data-cte="${x.id}" class="${x.id === e.id ? "on" : ""}${x.korea && !eras[eras.indexOf(x) - 1]?.korea ? " kr" : ""}"><i aria-hidden="true"></i><span><b>${esc(x.short)}</b><small>${esc(x.yrs)} · ${books.filter((b) => b.e === x.id && ctHasPub(b, ct.p)).length}권</small></span></button>`).join("");
  const intro = `<section class="ct-intro"><div class="ct-i1"><small>${esc(e.yrs)}</small><h2>${esc(e.name)}</h2><p>${esc(e.intro)}</p>${e.q?.length ? `<p class="ct-q"><b>생각해 볼 질문</b> ${esc(e.q[0])}</p>` : ""}</div>
    ${e.ev?.length ? `<div class="ct-ev"><b>무슨 일이 있었나</b>${e.ev.map(([y, t]) => `<p><em>${esc(y)}</em><span>${esc(t)}</span></p>`).join("")}</div>` : ""}
    ${ctHist(e.id)}${ctKid(e.id)}${ctMore(e.id)}
    ${e.life ? `<details class="ct-more"><summary>사람들은 어떻게 살았나</summary><p>${esc(e.life)}</p>${e.motif ? `<p><b>이 시대 이야기에서 자주 보이는 것</b> ${esc(e.motif)}</p>` : ""}</details>` : ""}</section>`;
  const cards = !inEra.length ? `<p class="muted ct-none">${ct.p ? `${CT_PUB[ct.p]} 고전에는` : "아직"} 이 시기를 다룬 책이 없어요. 위의 역사책과 또래 역사소설을 먼저 읽어 보세요.</p>` : list.map((b) => `<button type="button" class="ct-card${sel && sel.t === b.t ? " on" : ""}" data-ctb="${esc(b.t)}">
    <span class="ct-ch">${ctCover(b, "ct-cv")}<span class="ct-tt"><b>${esc(b.t)}</b><small>${esc(b.a)}</small><small>${esc(b.set)}</small></span></span>
    <span class="ct-tags ct-pubs">${ctPubTags(b)}</span><span class="ct-tags">${b.mid ? `<i class="t-mid">중학생부터</i>` : ""}${b.sch ? `<i class="t-sch">외국 학교 추천</i>` : ""}${ctRead(b) ? `<i class="t-read">읽음</i>` : ""}</span>
    ${b.tip ? `<span class="ct-tip">${esc(b.tip)}</span>` : ""}</button>`).join("") || `<p class="muted">이 조건에 맞는 책이 없어요</p>`;
  const detail = sel ? `<button type="button" class="link-btn ct-back" data-ctback>‹ ${esc(e.short)} 책 목록</button>
    <div class="ct-dh">${ctCover(sel, "ct-cv big")}<div><h2>${esc(sel.t)}</h2><small>${esc(sel.a)}</small>
    <span class="ct-tags">${sel.mid ? `<i class="t-mid">중학생부터</i>` : ""}${sel.sch ? `<i class="t-sch">외국 학교 추천</i>` : ""}${ctRead(sel) ? `<i class="t-read">읽음</i>` : ""}</span>${ctEds(sel).length ? `<p class="bft-line ct-hl ct-hang"><span class="ct-hk">📖 판본:</span><span class="ct-hv">${ctEds(sel).map(([p, n, i, c]) => `<button type="button" class="ct-lk ct-ed" data-cted="${esc(i)}" data-ctc="${esc(c || "")}"><b>${CT_PUB[p]}${n ? ` ${esc(n)}` : ""}</b></button>`).join("")}</span></p>` : sel.i ? `<p class="bft-line ct-hl"><button type="button" class="ct-lk" id="ctPageBtn">📖 <b>책 페이지 · 기록하기</b></button> ›</p>` : ""}${ctEnLine(sel)}</div><button type="button" class="wish-btn ct-wish-mini" id="ctWish" hidden></button><button type="button" class="wish-btn lib-btn" id="ctLib" hidden></button></div>
    <div class="ct-sec"><small>이야기 배경 · ${esc(sel.set)}</small><p>${esc(sel.story)}</p></div>
    ${sel.tip ? `<div class="ct-sec ct-know"><b>💡 꼭 알고 읽기</b><p>${esc(sel.tip)}</p></div>` : ""}
    ${sel.sch ? `<div class="ct-sec"><b>🎓 외국 학교에서</b><p>${esc(sel.sch)}</p></div>` : ""}
    ${sel.pair ? `<div class="ct-sec"><b>${BK_B} 함께 읽기</b>${ctPairs(sel.pair)}</div>` : ""}
    ${sel.oth ? `<div class="ct-sec ct-oth"><b>🌍 다른 시선 <i>더 깊이 읽기</i></b><p>${esc(sel.oth)}</p></div>` : ""}` : `<p class="ct-pick"><b>궁금한 책을 눌러 보세요</b><small>시대 배경과 꼭 알고 읽을 것을 알려 드려요</small></p>`;
  $("ctBody").innerHTML = `<div class="ct-wrap${sel ? " has-sel" : ""}"><nav class="ct-nav" aria-label="시대 고르기">${nav}</nav>
    <div class="ct-main">${intro}<div class="ct-fl ct-pf">${["", "민", "비", "네", "아"].map((p) => `<button type="button" data-ctp="${p}" class="${ct.p === p ? "on" : ""}">${p ? CT_PUB[p] : "모든 출판사"}</button>`).join("")}</div><div class="ct-fl"${inEra.length ? "" : " hidden"}>${chip("", "전체", inEra.length)}${chip("mid", "중학생부터", cnt((b) => b.mid))}${chip("sch", "외국 학교 추천", cnt((b) => !!b.sch))}${chip("read", "우리 집이 읽은 책", cnt(ctRead))}</div><div class="ct-grid">${cards}</div></div>
    <aside class="ct-side${sel ? "" : " empty"}">${detail}</aside></div>`;
  if (sel) paintWishBtn($("ctWish"), { isbn: sel.i || "", title: sel.t, authors: sel.a, cover: ctImg(sel) });
  if (sel) paintWishBtn($("ctLib"), { isbn: sel.i || "", title: sel.t, authors: sel.a, cover: ctImg(sel) }, "lib"); // v504
}
// 함께 읽기: 책장에 있는 책이면 눌러서 그 책으로
function ctPairs(p) {
  if (!Array.isArray(p)) return `<p>${ctPairLinks(p)}</p>`;
  return `<ul class="ct-pairs">${p.map(([t, why]) => `<li><b>${ctPairLinks(`『${t}』`)}</b><span>${esc(why)}</span></li>`).join("")}</ul>`;
}
function ctPairLinks(s) {
  return esc(s).replace(/『([^』]+)』/g, (m, t) => {
    const b = ctData.books.find((x) => ctNorm(x.t) === ctNorm(t.replace(/&#39;|&quot;|&amp;/g, "")));
    // v258: 목록에 없는 책도 누르면 제목으로 찾아 책 페이지로 (나니아 나머지 6권 등)
    return b ? `<button type="button" class="link-btn ct-pair" data-ctb="${esc(b.t)}">『${t}』</button>` : `<button type="button" class="link-btn ct-pair" data-cth="${esc(t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"))}">『${t}』</button>`;
  });
}
$("ctBody").addEventListener("click", (ev) => {
  const t = ev.target;
  const e = t.closest("[data-cte]"); if (e) { ct.era = e.dataset.cte; ct.sel = null; ct.f = ""; paintCt(); return; }
  const f = t.closest("[data-ctf]"); if (f) { ct.f = f.dataset.ctf; paintCt(); return; }
  const pf = t.closest("[data-ctp]"); if (pf) { ct.p = pf.dataset.ctp; ct.f = ""; if (ct.sel && !ctHasPub(ctData.books.find((x) => x.t === ct.sel) || {}, ct.p)) ct.sel = null; paintCt(); return; }
  const ed = t.closest("[data-cted]"); if (ed) { const bk = ctData.books.find((x) => x.t === ct.sel); openBookPage(ed.dataset.cted, { title: bk?.t || "", author: bk?.a || "", cover: ctImg({ c: ed.dataset.ctc }) }); return; }
  if (t.closest("[data-ctback]")) { ct.sel = null; paintCt(); return; }
  const hb = t.closest("[data-cth]"); if (hb) { if (!hb.classList.contains("loading")) ctOpenBook(hb); return; }
  if (t.closest("#ctPageBtn")) { const bk = ctData.books.find((x) => x.t === ct.sel); if (bk?.i) openBookPage(bk.i, { title: bk.t, author: bk.a, cover: ctImg(bk) }); return; }
  if (t.closest("#ctWish")) { const el = $("ctWish"); wishAsk(el._info, "").then(() => paintWishBtn(el, el._info)); return; }
  if (t.closest("#ctLib")) { const el = $("ctLib"); wishAsk(el._info, "lib").then(() => paintWishBtn(el, el._info, "lib")); return; }
  const b = t.closest("[data-ctb]");
  if (b) {
    const bk = ctData.books.find((x) => x.t === b.dataset.ctb); if (!bk) return;
    ct.era = bk.e; ct.sel = bk.t; paintCt();
    if (!matchMedia("(min-width: 900px)").matches) $("ctPage").scrollTop = 0;
    else $("ctBody").querySelector(".ct-side")?.scrollIntoView({ block: "nearest" });
  }
});
$("ctClose").addEventListener("click", () => $("ctPage").close());
$("ctCard").addEventListener("click", () => openCt());
// 추천 도서 목록 모음 (v242)
// v318: 바나나 사랑방 (엄마 선생님 코너 · 함께 미션) — 아직 준비 중이라 안내 후 게시판으로
const sarClick = async (e) => {
  const b = e.target.closest(".sar-row"); if (!b || b.id === "cpRow") return; // v466: 고전 놀이터는 따로
  // v322: 코너별로 누른 기록 (관리 화면 통계용) — 글방쪽지는 페이지를 떠나니 잠깐 기다렸다가 이동 · v356: 코너는 서버 목록에서
  if (b.dataset.sar !== "mission") { const p = sync.pickLogAdd("sar_" + b.dataset.sar); if (b.dataset.sar === "gb") await Promise.race([p, new Promise((r) => setTimeout(r, 700))]); }
  if (b.dataset.sar !== "mission" && await openCorner(b.dataset.sar)) return; // v323: 코너 글이 있거나 코너장이면 코너 화면
  if (b.dataset.sar === "news") { go("board"); openPost("01ed4f19-726d-42d3-8da8-e77c4e2aecfd"); return; } // v319: 의견 묻는 글로 바로
  if (b.dataset.sar === "gb") { location.href = "/gb.html"; return; } // v320: 글방쪽지 안내 화면
  toast("곧 열려요! 조금만 기다려 주세요 🙂", 3000);
};
$("sarWrap").addEventListener("click", sarClick);
$("sarTeam").addEventListener("click", sarClick); // v456
// v349: 서랍 빨간 점 — 서랍 안 목록(단추 id) 모음이 마지막으로 열어 본 때와 다르면 켜고, 열면 그 사람에게는 꺼져요
const LISTS_KEY = "kbc:listsSeen";
// v368: 줄에 data-ver가 있으면 그 판까지 셈 → 판이 바뀌면 서랍 빨간 점이 다시 켜짐
const listsSig = () => [...$("listsPage").querySelectorAll(".lp-row[id]")].map((b) => b.id + (b.dataset.ver ? "@" + b.dataset.ver : "")).sort().join(",");
const listsDot = () => { let seen = ""; try { seen = localStorage.getItem(LISTS_KEY) || ""; } catch {} $("listsDot").hidden = seen === listsSig(); };
listsDot();
// v368: 서랍 안 줄 빨간 점 — 새로 바뀐 줄(data-ver)을 그 회원이 아직 안 눌렀으면 켜짐, 누르면 꺼짐
const LP_SEEN = "kbc:lpSeen";
const lpSeen = () => { try { return JSON.parse(localStorage.getItem(LP_SEEN) || "{}") || {}; } catch { return {}; } };
const lpDots = () => { const s = lpSeen(); $("listsPage").querySelectorAll(".lp-row[data-ver]").forEach((b) => { const d = b.querySelector(".lp-dot"); if (d) d.hidden = s[b.id] === b.dataset.ver; }); };
lpDots();
$("listsPage").addEventListener("click", (e) => { const b = e.target.closest(".lp-row[data-ver]"); if (!b) return; const s = lpSeen(); s[b.id] = b.dataset.ver; try { localStorage.setItem(LP_SEEN, JSON.stringify(s)); } catch {} lpDots(); }, true);
$("listsOpen").addEventListener("click", () => { $("listsPage").showModal(); $("listsPage").scrollTop = 0; sync.pickLogAdd("open"); try { localStorage.setItem(LISTS_KEY, listsSig()); } catch {} listsDot(); });
// ---------- v379: 논술학원 선정도서 (서랍 → 학원 탭 · 학년 칩 · 월/호별 목록, 작은 표지) ----------
// 데이터는 nsl.js (열 때 한 번 불러옴). 맨 앞 탭은 2곳 이상 학원이 고른 책
let NSL = null, NSL_COVER = {}, nslAc = "공통", nslG = {}, nslY = {};
const NSL_TABS = ["공통", "기파랑", "논술화랑", "C&A", "천개의고원", "MSC", "한우리", "플라톤", "김종길국어논술"];
const nslTabName = (a) => (a === "공통" ? "여러 학원 공통" : a === "김종길국어논술" ? "김종길" : a);
const NSL_KP = { 선랑: "초3~5", 화랑: "초4~6", 원화: "초5~6", 국선: "초5~중1", "풍월주/기파랑": "초6~중1" }; // 기파랑 반: 원본 표의 권장 학년
const NSL_KP_ORDER = ["선랑", "화랑", "원화", "국선", "풍월주/기파랑"];
const nslKp = (g) => NSL_KP_ORDER.find((k) => g.startsWith(k)) || "";
const nslGName = (g) => { const k = nslKp(g); return k ? (k === "풍월주/기파랑" ? "기파랑" : k) : g; };
// 학년 칩 순서: 예비 초4 → 초1~초6(상위반은 바로 뒤) → 기파랑 반 순서
const nslGKey = (g) => { const k = nslKp(g); if (k) return 100 + NSL_KP_ORDER.indexOf(k); const n = Number((g.match(/초\s?(\d)/) || [])[1] || 9); return n * 10 + (/예비/.test(g) ? 0 : /\(/.test(g) ? 2 : 1); };
// 학년 숫자(공통 탭 묶음용): 기파랑 반은 권장 학년 가운데로
const nslGNum = (g) => { const k = nslKp(g); if (k) return { 선랑: 4, 화랑: 5, 원화: 6, 국선: 6, "풍월주/기파랑": 6 }[k]; return Number((g.match(/초\s?(\d)/) || [])[1] || 0); };
const nslYKey = (y) => (y === "" ? 0 : -Number(String(y).match(/\d{4}/)?.[0] || 0) - (/2학기/.test(y) ? 0.5 : 0));
let nslCommon = null; // [{ t, a, p, isbn, n, acs:[], g }]
function nslBuild() {
  if (nslCommon) return;
  const m = new Map();
  for (const [ac, , g, , t, a, p, isbn] of NSL) {
    const k = nT(t); if (!k) continue;
    let x = m.get(k); if (!x) m.set(k, (x = { t, a, p, isbn, acs: new Set(), gs: {} }));
    x.acs.add(ac); if (!x.a && a) x.a = a; if (!x.p && p) x.p = p; if (!x.isbn && isbn) x.isbn = isbn;
    const n = nslGNum(g); if (n) x.gs[n] = (x.gs[n] || 0) + 1;
  }
  nslCommon = [...m.values()].filter((x) => x.acs.size >= 2).map((x) => {
    const g = Number(Object.entries(x.gs).sort((p, q) => q[1] - p[1] || p[0] - q[0])[0]?.[0] || 0);
    return { t: x.t, a: x.a, p: x.p, isbn: x.isbn, n: x.acs.size, acs: NSL_TABS.filter((a) => x.acs.has(a)).map(nslTabName), g };
  }).sort((p, q) => q.n - p.n || p.t.localeCompare(q.t, "ko"));
}
const nslCnt = () => { const c = new Map(); for (const x of nslCommon || []) c.set(nT(x.t), x.n); return c; };
function nslRow(i, t, a, p, isbn, o = {}) {
  const r = recMatch(isbn ? [isbn] : [], nT(t), String(a || "").replace(/\s/g, "").split(/[,·]/)[0].replace(/외.*$|엮음.*$/, ""), true);
  const c = r?.cover || NSL_COVER[t + "|" + p] || NSL_COVER["~" + nT(t)] || ""; // v382: 같은 책 다른 표기도 표지 같이 쓰기
  const sub = o.sub ?? [a, p].filter(Boolean).join(" · ");
  const pills = (o.short ? `<i class="nsl-p s">단편</i>` : "") + (!o.short && o.n >= 2 ? `<i class="nsl-p n">학원 ${o.n}곳</i>` : "") + (r ? `<i class="nsl-p r">✓ 읽음</i>` : "");
  return `<li data-n="${i}" title="${esc(t)}">${o.w ? `<span class="nsl-w">${esc(o.w)}</span>` : ""}${c ? `<img class="sp-cv" src="${esc(c)}" alt="" loading="lazy">` : `<div class="sp-cv${o.short ? " nsl-short" : ""}">${o.short ? "" : esc(t)}</div>`}<span class="sp-t"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}${o.memo ? `<small class="nsl-memo">${esc(o.memo)}</small>` : ""}</span>${pills ? `<span class="nsl-ps">${pills}</span>` : ""}</li>`;
}
let nslShown = []; // 지금 화면의 줄 → [제목, 지은이, 출판사, ISBN]
function renderNsl() {
  $("nslTabs").innerHTML = NSL_TABS.map((a) => `<button type="button" role="tab" data-a="${esc(a)}" aria-selected="${a === nslAc}">${esc(nslTabName(a))}</button>`).join("");
  if (!NSL) { $("nslGrades").innerHTML = $("nslYears").innerHTML = ""; return; }
  nslBuild();
  const cnt = nslCnt(); nslShown = [];
  const chip = (k, v, on, label) => `<button type="button" data-${k}="${esc(v)}" aria-pressed="${on}">${label}</button>`;
  let h = "";
  if (nslAc === "공통") {
    const G = [["저", "초1~3"], ["4", "초4"], ["5", "초5"], ["6", "초6"]];
    const g = nslG["공통"] || (() => { const k = gradeOf(kids.find((x) => x.id === activeKid) || {}); const n = Number((k.match(/^초(\d)$/) || [])[1] || 0); return n >= 4 ? String(n) : n ? "저" : /^(중|고|졸업)/.test(k) ? "6" : "5"; })();
    nslG["공통"] = g;
    $("nslGrades").innerHTML = G.map(([v, l]) => chip("g", v, v === g, l)).join("");
    $("nslYears").innerHTML = "";
    const l = nslCommon.filter((x) => (g === "저" ? x.g > 0 && x.g <= 3 : String(x.g) === g));
    h += `<h3 class="nsl-h">2곳 이상 학원이 고른 책 <small>${l.length}권</small></h3><ul class="sp-list rec-list">`;
    h += l.map((x) => { nslShown.push([x.t, x.a, x.p, x.isbn]); return nslRow(nslShown.length - 1, x.t, x.a, x.p, x.isbn, { n: x.n, sub: x.acs.join(" · ") }); }).join("") + "</ul>";
  } else {
    const rows = NSL.filter((x) => x[0] === nslAc);
    const gs = [...new Set(rows.map((x) => x[2]))].sort((p, q) => nslGKey(p) - nslGKey(q));
    if (!gs.includes(nslG[nslAc])) {
      const k = gradeOf(kids.find((x) => x.id === activeKid) || {}), n = Number((k.match(/^초(\d)$/) || [])[1] || 0);
      nslG[nslAc] = gs.find((g) => nslGNum(g) === n && !/\(|예비/.test(g)) || gs.find((g) => nslGNum(g) === n) || gs[0];
    }
    const g = nslG[nslAc];
    $("nslGrades").innerHTML = gs.map((v) => chip("g", v, v === g, esc(nslGName(v)) + (nslKp(v) ? ` <small>${NSL_KP[nslKp(v)]}</small>` : ""))).join("");
    const rg = rows.filter((x) => x[2] === g);
    const ys = [...new Set(rg.map((x) => x[1]))].sort((p, q) => nslYKey(p) - nslYKey(q));
    if (!ys.includes(nslY[nslAc + g])) nslY[nslAc + g] = ys[0];
    const y = nslY[nslAc + g];
    $("nslYears").innerHTML = ys.length > 1 ? ys.map((v) => chip("y", v, v === y, esc(v || "연도 모름"))).join("") : "";
    const l = rg.filter((x) => x[1] === y);
    const lead = [y && ys.length === 1 ? y : "", nslKp(g) ? (g.match(/\(([^,)]*수준)/) || [])[1] || "" : ""].filter(Boolean).join(" · ");
    if (lead) h += `<p class="nsl-lead">${esc(lead)}</p>`;
    const weekly = nslAc === "MSC" || nslAc === "김종길국어논술"; // 차시가 줄마다 다른 목록은 묶지 않고 줄 앞에 차시
    const groups = [];
    for (const x of l) { const k = weekly ? "" : x[3]; const last = groups[groups.length - 1]; if (last && last[0] === k) last[1].push(x); else groups.push([k, [x]]); }
    for (const [k, xs] of groups) {
      if (k) h += `<h3 class="nsl-h">${esc(k)} <small>${xs.length}권</small></h3>`;
      h += `<ul class="sp-list rec-list">` + xs.map(([, , , w, t, a, p, isbn, memo]) => {
        nslShown.push([t, a, p, isbn]);
        const short = memo === "단편";
        return nslRow(nslShown.length - 1, t, a, p, isbn, { n: cnt.get(nT(t)), short, w: weekly ? w : "", memo: short ? "" : memo, sub: short ? "교재에 실린 단편" : undefined });
      }).join("") + "</ul>";
    }
  }
  $("nslBody").innerHTML = h;
}
// v380: 목록·표지는 우리 DB(nsl_books)에서 → 기기에 저장해 두고 다음부터 바로 보여 주기
const NSL_KEY = "kbc:nslRows";
let nslFresh = false;
function nslUse(rows) {
  NSL = rows.map((r) => [r.academy, r.yr, r.grade, r.wk, r.title, r.author, r.pub, r.isbn, r.memo]);
  NSL_COVER = {}; nslCommon = null;
  for (const r of rows) if (r.cover) { NSL_COVER[r.title + "|" + r.pub] = r.cover; NSL_COVER["~" + nT(r.title)] ||= r.cover; }
}
async function nslFetch() {
  const c = await sync.sbClient(), cols = "id,academy,yr,grade,wk,title,author,pub,isbn,memo,cover";
  const [a, b] = await Promise.all([0, 1000].map((s) => c.from("nsl_books").select(cols).order("id").range(s, s + 999)));
  if (a.error || b.error || !a.data?.length) throw new Error("nsl");
  return [...a.data, ...(b.data || [])];
}
$("nslOpen").addEventListener("click", async () => {
  $("nslPage").showModal(); $("nslPage").scrollTop = 0;
  let saved = "";
  if (!NSL) { try { saved = localStorage.getItem(NSL_KEY) || ""; if (saved) nslUse(JSON.parse(saved)); } catch { saved = ""; } }
  renderNsl();
  if (nslFresh) return;
  try {
    const rows = await nslFetch(); nslFresh = true;
    const j = JSON.stringify(rows);
    if (j !== saved) { nslUse(rows); try { localStorage.setItem(NSL_KEY, j); } catch { /* 저장 공간 부족이면 다음에 다시 받음 */ } renderNsl(); }
  } catch {
    if (NSL) return;
    try { NSL = (await import("./nsl.js")).NSL; renderNsl(); } catch { $("nslBody").innerHTML = `<p class="muted">목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>`; }
  }
});
$("nslClose").addEventListener("click", () => $("nslPage").close());
$("nslTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (!b) return; nslAc = b.dataset.a; renderNsl(); b.scrollIntoView({ block: "nearest", inline: "center" }); $("nslPage").scrollTop = 0; });
$("nslGrades").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; nslG[nslAc] = b.dataset.g; renderNsl(); });
$("nslYears").addEventListener("click", (e) => { const b = e.target.closest("[data-y]"); if (!b) return; nslY[nslAc + nslG[nslAc]] = b.dataset.y; renderNsl(); });
// 틀린 곳 알려 주기 → 질문 게시판 글쓰기 (제목 미리 넣기)
$("nslAsk").addEventListener("click", () => openFb("논술학원 선정도서")); // v414: 게시판 글쓰기 대신 관리자에게 바로
// v414: '알려주세요' — 적어 보내면 관리자 알림 종에 떠요
let fbTopic = "";
function openFb(topic) {
  if (!AUTH.user || AUTH.offline) { toast("로그인하고 인터넷에 연결돼 있을 때 보낼 수 있어요"); return; }
  fbTopic = topic || ""; $("fbTitle").textContent = topic ? `${topic} · 고쳐주세요` : "고쳐주세요"; $("fbBody").value = "";
  $("fbDialog").showModal(); setTimeout(() => $("fbBody").focus(), 50);
}
$("fbSend").addEventListener("click", async () => {
  const body = $("fbBody").value.trim(); if (!body) { toast("고칠 곳을 적어 주세요"); $("fbBody").focus(); return; }
  $("fbSend").disabled = true;
  try { await sync.feedbackAdd(fbTopic, body); $("fbDialog").close(); toast("보냈어요. 고마워요! 🧡", 2800); }
  catch { toast("보내지 못했어요. 인터넷 연결을 확인해 주세요"); }
  $("fbSend").disabled = false;
});
async function paintAdmFb() {
  const box = $("admFb"); if (!box) return;
  let list = []; try { list = await sync.adminFeedback(); } catch { box.innerHTML = `<p class="muted">불러오지 못했어요</p>`; return; }
  const open = list.filter((f) => !f.done).length; $("admFbSum").textContent = open ? `확인 안 한 것 ${open}개` : "다 확인했어요";
  box.innerHTML = list.length ? list.map((f) => `<div class="ca-card${f.done ? "" : " wait"}"><div class="ca-top"><b>${esc(f.profiles?.nick || "?")}</b><small class="muted">${esc(f.topic || "")} · ${ago(f.created_at)}</small></div><p class="ca-ex">${esc(f.body)}</p><div class="ca-btns"><button type="button" class="btn ghost" data-fbu="${esc(f.user_id)}">회원 보기</button><button type="button" class="btn ${f.done ? "ghost" : "dark"}" data-fbd="${f.id}" data-on="${f.done ? "0" : "1"}">${f.done ? "다시 열기" : "확인했어요"}</button></div></div>`).join("") : `<p class="muted">아직 알려준 것이 없어요</p>`;
}
$("admFb").addEventListener("click", async (e) => {
  const u = e.target.closest("[data-fbu]"); if (u) { openAdmUser(u.dataset.fbu); return; }
  const d = e.target.closest("[data-fbd]"); if (!d) return;
  try { await sync.feedbackDone(d.dataset.fbd, d.dataset.on === "1"); paintAdmFb(); } catch { toast("바꾸지 못했어요"); }
});
// 줄을 누르면 책 소개 (교과서 목록과 같은 방식: 바코드가 없으면 제목·지은이로 찾아봄)
$("nslBody").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-n]"); if (!b) return;
  const [t, a, p, is] = nslShown[Number(b.dataset.n)] || []; if (!t) return;
  const a0 = String(a || "").replace(/\s/g, "").split(/[,·]/)[0].replace(/외.*$|엮음.*$/, "");
  const r = recMatch(is ? [is] : [], nT(t), a0, true);
  let isbn = r?.isbn || is;
  if (!isbn) {
    b.classList.add("loading");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(t)}`);
      const list = res.ok ? (await res.json()).results || [] : [];
      const ok = (x) => x.isbn && nT(x.title).startsWith(nT(t));
      const hit = list.find((x) => ok(x) && a0 && (x.authors || []).join("").replace(/\s/g, "").includes(a0))
        || list.find((x) => ok(x) && p && String(x.publisher || "").replace(/\s/g, "").includes(p.replace(/\s/g, "")))
        || (!a0 && !p ? list.find(ok) : null);
      isbn = hit?.isbn;
    } catch {}
    b.classList.remove("loading");
  }
  const cover = r?.cover || NSL_COVER[t + "|" + p] || "";
  if (isbn) { openSheet(isbn, null, { info: true, title: t, author: a, cover }); return; }
  sheet = { isbn: "", book: null, existing: null, fo: null }; sheetMode(true);
  $("sCat").textContent = "논술학원 선정도서"; paintMid("sMid", t, a); $("sTitle").textContent = t; $("sAuthor").textContent = [a, p].filter(Boolean).join(" · ");
  $("sPages").textContent = ""; $("sDesc").textContent = "책 소개를 찾지 못했어요"; $("sMine").hidden = true;
  setImg($("sCover"), cover); $("scanSheet").showModal();
  paintRates("", t);
});
// v287: 책 고르기 안에서 어떤 목록을 눌렀는지 (관리 화면 통계용)
const PICK_IDS = { nslOpen: "nsl", tbOpen: "tb", snuOpen: "snu", ctCard: "ct", usOpen: "us", osOpen: "os", wsOpen: "ws", qrOpen: "qr" };
$("listsPage").addEventListener("click", (e) => { const b = e.target.closest("[id]"); const k = b && PICK_IDS[b.id]; if (k) sync.pickLogAdd(k); }, true);
$("listsClose").addEventListener("click", () => $("listsPage").close());
// 책 페이지: 책 소개 아래 🕰 시대 배경 (v262) — 고전 시간여행 책이면 그 책만의 시대 설명 + 쌍둥이 책(한글↔영어),
// 또래 역사소설·역사책·더 읽기 책이면 그 시대 소개만. 누르면 고전 시간여행의 그 시대로
const ERA_COL = { w0: "#8A4B3C", w1: "#5B3A4A", w2: "#6B4F7A", w3: "#7A5C3E", w4: "#4F6B4A", w5: "#7A2E2E", w6: "#3E5C7A", w7: "#2E4A5A", k7: "#8A4B3C", k8: "#5E6B3A", k9: "#7A2E2E", k11: "#5B3A4A", k10: "#2E4A5A" };
const eraLead = (t) => (String(t || "").match(/[^.!?]+[.!?]/g) || [t]).slice(0, 2).join(" ").trim();
async function ctBookLink() {
  const el = $("bpEra"); el.hidden = true; el.innerHTML = "";
  const now = bpNow; if (!now) return;
  try { await ctLoad(); } catch { return; }
  if (bpNow !== now) return;
  const n = ctNorm(now.book?.title || now.title || $("bpTitle").textContent);
  const isb = String(now.isbn || now.book?.isbn || "");
  const near = (m) => m.length > 1 && (m === n || (n.startsWith(m) && n.length - m.length < 12));
  const books = ctData.books;
  let bk = (isb && books.find((b) => ctEds(b).some((x) => x[2] === isb))) || books.find((b) => near(ctNorm(b.t)));
  let en = false, kind = "";
  if (!bk) { bk = books.find((b) => b.en && near(ctNorm(b.en[0]))); en = !!bk; }
  let eid = bk?.e;
  if (!bk) { // 고전 시간여행의 역사책 · 또래 역사소설 · 더 읽기 책
    for (const [m, label, ti] of [[CT_KID, "또래 역사소설", 0], [CT_HIST, "역사 먼저 읽기", 1], [CT_MORE, "그 시대 더 읽기", 0]]) {
      for (const [id, rows] of Object.entries(m)) if (rows.some((r) => near(ctNorm(r[ti])))) { eid = id; kind = label; break; }
      if (eid) break;
    }
  }
  if (!eid) return;
  const e = ctData.eras.find((x) => x.id === eid); if (!e) return;
  const tag = `<span class="era-t" style="background:${ERA_COL[eid] || "#3E5C7A"}">${esc(e.short)} · ${esc(e.yrs)}</span>`;
  let body;
  if (bk) {
    const twin = en
      ? `<button type="button" class="era-tw ko" data-twk="${esc(bk.t)}"><span class="era-c2" style="background:${ctColor(bk.t)}">${bk.c ? `<img src="${esc(ctImg(bk))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span><span class="grow"><small>📕 쌍둥이 한글책</small><b>${esc(bk.t)}</b><small>${esc(bk.a)}${bk.no ? ` · 민음사 세계문학전집 ${esc(bk.no)}` : ""}</small></span><em>›</em></button>`
      : bk.en ? `<button type="button" class="era-tw" data-cth="${esc(bk.en[0])}"><span class="era-c2" style="background:${ctColor(bk.en[0])}"></span><span class="grow"><small>📖 쌍둥이 영어책 (${bk.en[3] ? "영어판" : "원서"})</small><b>${esc(bk.en[0])}</b>${bk.en[1] != null || bk.en[2] ? `<small>${[bk.en[1] != null ? `AR ${Number(bk.en[1]).toFixed(1)}` : "", bk.en[2] ? `${bk.en[2]}L` : ""].filter(Boolean).join(" · ")}</small>` : ""}</span><em>›</em></button>` : "";
    body = `<div class="era-h"><b>🕰 시대 배경</b>${tag}<span class="era-w">${esc(bk.set || "")}</span></div>
      ${bk.tip ? `<p class="era-p">${esc(bk.tip)}</p>` : ""}
      <p class="era-i"><b>그때 세계는</b> ${esc(eraLead(e.intro))}</p>
      <button type="button" class="era-lk" data-ere="${eid}" data-erb="${esc(bk.t)}">고전 시간여행에서 이 시대 보기 ›</button>${twin}`;
  } else {
    body = `<div class="era-h"><b>🕰 시대 배경</b>${tag}<span class="era-w">${esc(kind)}</span></div>
      <p class="era-p">${esc(e.intro)}</p>
      <button type="button" class="era-lk" data-ere="${eid}">고전 시간여행에서 이 시대 보기 ›</button>`;
  }
  el.innerHTML = body; el.hidden = false;
}
$("bpEra").addEventListener("click", (ev) => {
  const t = ev.target;
  const lk = t.closest("[data-ere]"); if (lk) { openCt({ era: lk.dataset.ere, book: lk.dataset.erb || null }); return; }
  const k = t.closest("[data-twk]");
  if (k) { const bk = ctData?.books.find((b) => b.t === k.dataset.twk); if (!bk) return; const isb = ctEds(bk).find((x) => x[2])?.[2];
    if (isb) openBookPage(isb, { title: bk.t, author: bk.a, cover: bk.c ? ctImg(bk) : "" }); else { const fb = document.createElement("button"); fb.dataset.cth = bk.t; ctOpenBook(fb); } return; }
  const hb = t.closest("[data-cth]"); if (hb && !hb.classList.contains("loading")) ctOpenBook(hb);
});

// NEW 알약: data-until 시각이 지나면 숨김 (v218)
document.querySelectorAll(".new-pill[data-until]").forEach((el) => { const t = Date.parse(el.dataset.until); if (!isNaN(t) && Date.now() >= t) el.remove(); });

// ---------- v272: 글 아래 '목록으로' 버튼 + 휴대폰 뒤로가기로 맨 위 화면(창) 닫기 ----------
document.addEventListener("click", (e) => { const b = e.target.closest("[data-close]"); if (b) { const d = $(b.dataset.close); d.querySelector(".page-top .x-btn")?.click(); if (d.open) d.close(); } });
{
  const stack = []; // 지금 열려 있는 창 (나중에 연 것이 끝)
  let armed = false, skip = 0, fromPop = false;
  const arm = () => { if (!armed) { history.pushState({ kbcDlg: 1 }, ""); armed = true; } };
  const watch = (d) => new MutationObserver(() => {
    const i = stack.indexOf(d);
    if (d.open && i < 0) { stack.push(d); arm(); }
    else if (!d.open && i >= 0) {
      stack.splice(i, 1);
      if (!stack.length && !fromPop) setTimeout(() => { if (!stack.length && armed) { armed = false; skip++; history.back(); } }, 60);
    }
  }).observe(d, { attributes: true, attributeFilter: ["open"] });
  document.querySelectorAll("dialog").forEach((d) => { watch(d); if (d.open) { stack.push(d); arm(); } });
  addEventListener("popstate", () => {
    armed = false;
    if (skip) { skip--; return; }
    const d = stack[stack.length - 1]; if (!d) return;
    fromPop = true;
    try {
      if (d.dispatchEvent(new Event("cancel", { cancelable: true }))) { // 창마다 ✕ 버튼이 하던 일을 그대로
        const x = d.querySelector(".page-top .x-btn"); if (x) x.click(); else d.close();
      }
    } finally { fromPop = false; }
    setTimeout(() => { if (stack.length) arm(); }, 0); // 아직 열린 창이 있으면 다음 뒤로가기도 받음
  });
}

// ---------- v311: 소식 탭 정리 ----------
// ① 맨 위 「📣 이번 주 · 이번 달」 한 칸에 한줄평 · 독서왕 · AR 도우미를 탭으로 (보이는 것만 탭, 하나뿐이면 탭 없이)
{
  const tab = document.querySelector('section.tab[data-tab="stats"]');
  const wrap = document.createElement("section");
  wrap.id = "wkWrap"; wrap.className = "wk-wrap"; wrap.hidden = true;
  wrap.innerHTML = `<h3 class="sec-title">📣 이번 주 · 이번 달</h3><div class="wk-tabs" role="tablist"></div><div class="wk-body"></div>`;
  tab.prepend(wrap);
  const parts = [["wnWrap", "🏅 한줄평"], ["kings", "🏆 독서왕"], ["arHelp", "🔎 AR 도우미"]];
  const body = wrap.querySelector(".wk-body"), tabs = wrap.querySelector(".wk-tabs");
  for (const [id] of parts) { const el = $(id); body.appendChild(el); if (el.tagName === "DETAILS") el.open = true; }
  let cur = "wnWrap";
  const paintWk = () => {
    const vis = parts.filter(([id]) => !$(id).hidden);
    wrap.hidden = !vis.length;
    if (vis.length && !vis.some(([id]) => id === cur)) cur = vis[0][0];
    tabs.hidden = vis.length < 2;
    tabs.innerHTML = vis.map(([id, t]) => `<button type="button" role="tab" data-w="${id}" class="${id === cur ? "on" : ""}" aria-selected="${id === cur}">${t}</button>`).join("");
    for (const [id] of parts) { $(id).classList.toggle("wk-off", id !== cur); if ($(id).tagName === "DETAILS") $(id).open = true; }
  };
  tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-w]"); if (!b) return; cur = b.dataset.w; paintWk(); });
  const mo = new MutationObserver(paintWk);
  for (const [id] of parts) mo.observe($(id), { attributes: true, attributeFilter: ["hidden"] });
  paintWk();
}
// ② 컴퓨터: 「친구들 책장 구경」 제목 오른쪽에 학년 · 같은 책 읽은 친구 (휴대폰은 그대로 검색창 아래)
{
  const h2 = $("browseWrap").querySelector("h2.page-title"), chips = $("momChips"), home = chips.parentElement;
  const row = document.createElement("div"); row.className = "bw-head"; h2.before(row);
  const col = document.createElement("div"); col.className = "bw-tt"; row.appendChild(col); col.appendChild(h2); // v312: 제목 + 안내 글 한 묶음, 단추는 그 가운데 높이에
  const help = $("browseWrap").querySelector(".browse-help"); if (help) col.appendChild(help);
  const place = () => { if (WIDE.matches) { if (chips.parentElement !== row) row.appendChild(chips); } else if (chips.parentElement !== home) home.prepend(chips); };
  WIDE.addEventListener?.("change", place); place();
}
// ③ 「내 이웃」 제목 오른쪽에 「전체 보기 (n) ›」 (카드 아래 줄은 없앰)
{
  const h = $("nbWrap").querySelector(".sec-title"), row = document.createElement("div");
  row.className = "nb-head"; h.before(row); row.appendChild(h); row.appendChild($("nbAll")); $("nbAll").className = "nb-all";
}

// ---------- v325: 바나나 (기록·글로 모으는 우리 사이트 화폐) · 바나나 사랑방 새 글 점 ----------
// 바나나 수는 서버(my_bananas)가 기록에서 직접 세요 — 화면에서 숫자를 바꿀 수 없어요
var BN = { total: null, items: [], t: 0, own: false, tries: 0 };
const BN_SVG = `<svg class="bn-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.2 6 C 18.2 6, 21 9.6, 20.6 13.6 C 20.1 18.4, 15.4 21.4, 9.6 21.4 C 5.6 21.4, 2.6 20, 2.8 17.8 C 3 16.2, 4.8 15.6, 6.8 15.2 C 10.6 14.4, 12.6 11.8, 12.9 8.8 C 13 7.2, 12.9 6.2, 14.2 6 Z"/><path d="M12.6 2.8 L 16.2 2.4 M 14.4 2.6 L 14.3 6"/><path d="M13.6 15.9 Q 14.7 16.7 15.8 15.8" stroke-width="1.8"/></svg>`;
function bnSoon() { // 무언가 저장하고 알림(toast)이 뜨면 잠시 뒤 바나나를 다시 세어 늘었으면 알려 줘요
  if (!BN || BN.own) return; // 첫 화면 준비 전에는 건너뜀
  clearTimeout(BN.t); BN.t = setTimeout(() => bnLoad(true), 1800);
}
function bnWhen(at) {
  const d = new Date(at), day = localDay(d), today = localDay(), y = localDay(new Date(Date.now() - 864e5));
  return day === today ? "오늘" : day === y ? "어제" : `${d.getMonth() + 1}월 ${d.getDate()}일`;
}
function bnPaint() {
  const tb = document.querySelector(".top-btns"); if (!tb) return;
  let b = $("bnBtn");
  if (!b) {
    b = document.createElement("button"); b.type = "button"; b.id = "bnBtn"; b.className = "bn-btn"; b.setAttribute("aria-label", "내 바나나");
    b.addEventListener("click", bnOpen); tb.prepend(b);
  }
  b.hidden = !AUTH.user || PEEK || BN.total == null;
  const t = Number(BN.total || 0); // v327: 1만 개부터는 "1.2만"처럼 줄여서 (내역 창에는 정확한 숫자)
  b.innerHTML = `${BN_SVG}<b>${t >= 10000 ? `${Math.floor(t / 1000) / 10}만` : t.toLocaleString()}</b>`;
}
async function bnLoad(announce = false) {
  if (!AUTH.user || AUTH.offline || PEEK) { bnPaint(); return; }
  try {
    const r = await sync.myBananas(6); // v326: 최근 몇 개만 if (!r) return;
    const prev = BN.total, prevItems = BN.items || []; BN.total = Number(r.total) || 0; BN.items = r.items || [];
    try { localStorage.setItem("kbc:bn:" + (sync.myId() || ""), String(BN.total)); } catch {} // v350: 다음에 열 때 먼저 보여 줄 숫자
    bnPaint();
    if ($("bnSheet")?.open) bnSheetPaint();
    if (announce && prev != null && BN.total > prev) {
      // v364: 맨 위 것이 아니라 "새로 생긴 것"의 이름으로 — 포트폴리오 기록은 그날 0시로 세서 맨 위가 아닐 수 있어요 (신문 도장 뒤 "렉사일"로 뜨던 것)
      const key = (x) => `${x.kind}|${x.label}|${x.at}`, had = new Set(prevItems.map(key));
      const it = prevItems.length ? BN.items.find((x) => !had.has(key(x))) : null, what = it ? String(it.label).split(" · ")[0] : "";
      BN.own = true; toast(`<span class="bn-toast">${BN_SVG}+${BN.total - prev}${what ? ` · ${esc(what)}` : ""}</span>`, 2800, true); BN.own = false;
    }
  } catch {}
}
// v431: 바나나 모으는 법 · 쓰는 곳
const BN_HOW = `<div class="bn-rule"><b>모으는 법</b><br>책장 첫 책 +10 <small>(아이마다)</small> · 게시판 글 +5 · 블로그 글 +3 <small>(200자 이상, 질문 게시판은 빼고)</small><br>바나나그램 +1 · 한줄평 +1 <small>(20자 이상)</small> · 포트폴리오 기록한 날 +1 · AR·렉사일 처음 넣기 +1<br>팀방 참가 +10 · 팀방 끝까지 마치면 +10 · 팀장: 팀방 열면 +50, 끝까지 마치면 +100</div>
    <div class="bn-rule use"><b>쓰는 곳</b><br>신문 PDF 보기 −2 <small>(한 호에 한 번, 다시 보면 무료)</small> · 연산 학습지 인쇄 −1 <small>(한 번 뽑을 때마다)</small><br>한자 학습지 인쇄 −1 · 한자 그림 카드 &amp; 게임 −1 <small>(각각 하루에 한 번)</small></div>`;
// v431: 바나나가 모자랄 때 — 모으는 법 안내
function bnNeed(need, have, what) {
  let d = $("bnNeedDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "bnNeedDlg"; d.className = "bn-sheet"; document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) d.close(); }); }
  d.innerHTML = `<div class="bn-in"><div class="bn-hd">${BN_SVG}<div class="grow"><b>바나나가 ${need}개 필요해요</b><small>${esc(what || "")} 바나나 ${need}개가 들어요 · 지금 ${Number(have ?? BN.total ?? 0).toLocaleString()}개</small></div><button type="button" class="bn-x" data-x aria-label="닫기">✕</button></div>${BN_HOW}<button type="button" class="fb-go" data-x>알겠어요</button></div>`;
  d.showModal();
}
function bnSheetPaint() {
  const d = $("bnSheet"); if (!d) return;
  d.innerHTML = `<div class="bn-in"><div class="bn-hd">${BN_SVG}<div class="grow"><b>내 바나나 ${Number(BN.total || 0).toLocaleString()}개</b><small>신문 PDF 보기 · 연산 학습지 인쇄에 써요</small></div><button type="button" class="bn-x" data-x aria-label="닫기">✕</button></div>
    ${BN_HOW}
    <ul class="bn-list">${(BN.items || []).slice(0, 5).map((i) => `<li><small>${bnWhen(i.at)}</small><span>${esc(i.label)}</span><b${i.n < 0 ? ' class="minus"' : ""}>${i.n < 0 ? "−" + -i.n : "+" + i.n}</b></li>`).join("") || `<li class="muted">아직 받은 바나나가 없어요</li>`}${(BN.items || []).length > 5 ? `<li class="bn-more" style="justify-content:center;color:#9A9384;border-bottom:0">⋯</li>` : ""}</ul></div>`;
}
function bnOpen() {
  let d = $("bnSheet");
  if (!d) {
    d = document.createElement("dialog"); d.id = "bnSheet"; d.className = "bn-sheet"; document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) d.close(); });
  }
  bnSheetPaint(); d.showModal(); bnLoad();
}
// v350: 서버가 붐빌 때를 생각해 바나나는 뒤로 미뤄 세요 — 앱 연 뒤 8초, 저장 직후(bnSoon), 바나나 창 열 때,
//        5분 넘게 다른 앱에 있다 돌아왔을 때만 (2분마다 세던 것은 없앴어요)
(function bnStart() {
  if (!AUTH.user && BN.tries++ < 20) { setTimeout(bnStart, 1500); bnPaint(); return; }
  try { const v = localStorage.getItem("kbc:bn:" + (sync.myId() || "")); if (v != null && BN.total == null) { BN.total = Number(v) || 0; bnPaint(); } } catch {} // 지난번 숫자 먼저
  setTimeout(() => bnLoad(), 8000); setTimeout(sarDots, 3000);
})();
// v431: 팀방을 끝까지 마치면 한 번 폭죽 축하 — "○월 ○일부터 ○월 ○일까지 ○일 동안 수고했어요"
async function tdCheck() {
  if (!AUTH.user || PEEK || AUTH.offline) return;
  let list = []; try { list = await sync.myTeamDone(); } catch { return; }
  const key = (t) => `kbc:tdone:${sync.myId()}:${t.corner}`;
  const t = list.find((x) => { try { return !localStorage.getItem(key(x)); } catch { return false; } }); if (!t) return;
  try { localStorage.setItem(key(t), "1"); } catch {}
  const s = new Date(t.start + "T00:00:00"), e = new Date(t.end + "T00:00:00"), n = Math.round((e - s) / 864e5) + 1;
  const md = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
  let d = $("tdDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "tdDlg"; d.className = "fc-dlg td-dlg"; document.body.append(d);
    d.addEventListener("click", (ev) => { if (ev.target.closest("[data-see]")) { d.close(); go("port"); mtLoad(true); return; } if (ev.target === d || ev.target.closest("[data-x]")) d.close(); }); }
  const conf = Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#F2A541", "#7FB77E", "#E86A5B", "#5B8DE8", "#FFD23F"][i % 5]};animation-delay:${(i % 7) * 0.18}s;animation-duration:${2.2 + (i % 5) * 0.35}s"></i>`).join("");
  d.innerHTML = `<div class="td-conf" aria-hidden="true">${conf}</div><div class="fc"><div class="fc-art"><span class="fc-ban">${fruitSvg("banana", 4, 0, "fb-svg")}</span></div>
    <h2 class="kw-t">${esc(t.name)} 완주! 🎉</h2>
    <p class="kw-s">${md(s)}부터 ${md(e)}까지 ${n}일 동안<br>${t.head ? "팀을 이끌어 주셔서 정말 고마워요!" : "끝까지 함께해서 정말 수고했어요!"}</p>
    <div class="fc-chips"><span class="fc-chip ban">🍌 +10${t.head ? " · 팀장 +100" : ""}</span><span class="fc-chip">🏁 ${n}일 완주</span></div>
    <p class="td-keep">이 팀방 기록은 포폴 「참가한 팀방」에 계속 남아요</p>
    <div class="td-btns"><button type="button" class="fb-go" data-x>고마워요!</button><button type="button" class="fb-go td-see" data-x data-see>기록 보러 가기</button></div></div>`;
  d.showModal(); bnLoad(true);
}
setTimeout(tdCheck, 6000);
let bnHidAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { bnHidAt = Date.now(); return; }
  if (bnHidAt && Date.now() - bnHidAt > 5 * 60 * 1000) { bnLoad(true); sarDots(); }
});

// 바나나 사랑방: 코너에 새 글이 올라오면 아이콘 오른쪽 위에 빨간 점 (눌러 보면 사라져요)
const GB_LOGO = `<span class="gb-logo" role="img" aria-label="강변글방"></span>`;
// v356: 사랑방 코너 줄은 서버 코너 목록으로 그림 (숨긴 코너는 빼고, 「함께하기 미션」 줄은 맨 아래 그대로)
// v356: 숨긴 코너(준비 중)는 관리자와 그 코너 코너장에게만 보여요 — 미리 글을 올려 두고 열 수 있게
const sarList = () => sync.cornersAll().filter((x) => !x.hidden || sync.amAdmin() || sync.myCorners().includes(x.key));
// v584: 팀방 줄 오른쪽은 늘 상태만 — 진행 중 / 모집 중 / 마감 · 언제 시작 (새 글은 그림 위 빨간 점으로만)
const tmBadge = (x) => { const st = TM_ST?.[x.key], bg = TM_BEG?.[x.key];
  return st === "go" ? "진행 중" : st === "on" ? "모집 중" : st === "full" ? (bg ? `마감 · ${tmMd(bg)} 시작` : "마감") : st === "end" ? "끝남 · 포폴에 보관" : esc(x.note || ""); };
function paintSarRows() {
  const box = document.querySelector("#sarWrap .sar-rows"); if (!box) return;
  const ap = $("sarApply"); if (ap) ap.hidden = !AUTH.user || PEEK || AUTH.offline; // v398: 코너 신청서
  // v456: 사랑방 = 신문 · 글방쪽지 / 그 밖의 코너(팀방 · 모임)는 아래 「바나나 팀방」 상자로
  const tbx = $("sarTeamRows"), ms = $("cpRow"); // v466: 코너 줄은 고전 놀이터 위에
  document.querySelectorAll("#sarWrap .sar-row[data-sar], #sarTeam .sar-row[data-sar]").forEach((r) => r.remove());
  for (const x of sarList()) {
    const rec = !x.hidden && x.key !== "gb" && x.key !== "news" && /^https:\/\//.test(x.link || "") && x.note; // v395: 신청 받는 새 코너는 다른 코너 새 글처럼 분홍 줄 + NEW
    const main = x.key === "news" || x.key === "gb";
    (main ? box : tbx).insertBefore(Object.assign(document.createElement("div"), { innerHTML: `<button type="button" class="sar-row${x.hidden ? " is-prep" : rec && main ? " is-new" : ""}" data-sar="${esc(x.key)}"><span class="sar-ic${x.icon === "heart" ? " is-heart" : ""}" aria-hidden="true">${x.key === "gb" ? GB_LOGO : icHtml(x.icon)}</span><span class="sar-t">${esc(x.name)}</span><span class="sar-soon">${x.hidden ? "준비 중 · 회원에겐 안 보여요" : main ? esc(x.note || "") : TM_ST || !AUTH.user ? tmBadge(x) : ""}</span></button>` }).firstChild, main ? ms : null);
  }
  { const tw = $("sarTeam"); if (tw) tw.hidden = !tbx?.children.length && (!ap || ap.hidden); } // v456
  if (tbx && TM_ST) { // v584: 늘 진행 중 → 모집 중 → 마감(시작 기다림) → 그 밖 → 끝남 (같으면 빨리 시작하는 방부터)
    const rk = { go: 0, on: 1, full: 2, end: 4 }, rows = [...tbx.querySelectorAll(".sar-row[data-sar]")];
    for (const r of rows) { const st = TM_ST[r.dataset.sar]; if (st === "old") r.remove(); else if (st && !r.classList.contains("is-prep")) r.classList.add(`is-${st}`); } // v523: 끝나고 3일 지난 팀방은 홈에서 빼고 포폴 「참가한 팀방」으로
    rows.filter((r) => r.isConnected).map((r, i) => [r, rk[TM_ST[r.dataset.sar]] ?? 3, TM_BEG[r.dataset.sar] || "9", i]).sort((a, b) => a[1] - b[1] || a[2].localeCompare(b[2]) || a[3] - b[3]).forEach(([r]) => tbx.appendChild(r));
  }
  pastBtn(); // v559
  { // v516 · v523: 팀방이 많으면 휴대폰 5개 · PC 3줄(9개)만 보이고 「더 보기」
    const tw = $("sarTeam"), n = tbx?.querySelectorAll(".sar-row[data-sar]").length || 0;
    let mb = $("sarTeamMore");
    if (tw && n > 5) {
      if (!mb) { mb = Object.assign(document.createElement("button"), { type: "button", id: "sarTeamMore", className: "sar-more" }); tw.appendChild(mb); mb.addEventListener("click", () => { tw.classList.toggle("tm-open"); paintSarMore(); }); }
      tw.classList.add("tm-fold"); tw.classList.toggle("tm-many", n > 9); tw.dataset.n = String(n); paintSarMore();
    } else if (mb) { mb.remove(); tw?.classList.remove("tm-fold", "tm-many", "tm-open"); }
  }
}
function paintSarMore() {
  const tw = $("sarTeam"), mb = $("sarTeamMore"); if (!tw || !mb) return;
  const n = Number(tw.dataset.n) || 0, pc = matchMedia("(min-width: 900px)").matches, show = pc ? 9 : 5;
  mb.hidden = n <= show;
  mb.innerHTML = tw.classList.contains("tm-open") ? `접기 <span aria-hidden="true">↑</span>` : `팀방 ${n - show}개 더 보기 <span aria-hidden="true">↓</span>`;
}
// v523: 포폴 「참가한 팀방」 — 우리 집 아이가 참가한 팀방 (끝난 팀방도), 누르면 그 팀방으로
var MT = null, MT_PG = 0;
function mtLoad(open) {
  const box = $("myTeams"); if (!box) return;
  if (!AUTH.user || AUTH.offline || PEEK) { box.hidden = true; return; }
  sync.myTeams().then((d) => { MT = Array.isArray(d) ? d : []; mtPaint(); if (open && !box.hidden) { box.open = true; box.scrollIntoView({ block: "start", behavior: "smooth" }); } }).catch(() => {});
}
function mtPaint() {
  const box = $("myTeams"); if (!box || !MT) return;
  const kn = kidNow()?.nick, MK = kn && MT.some((x) => x.kid_nick === kn) ? MT.filter((x) => x.kid_nick === kn) : kn ? [] : MT; // v531: 고른 아이가 신청한 팀방만
  box.hidden = !!PEEK; if (box.hidden) return;
  if (!MK.length) { // v551: 참가한 팀방이 없어도 단추는 두고, 열면 안내
    $("mtCnt").textContent = ""; $("mtNew").hidden = true;
    $("mtList").innerHTML = `<p class="myt-empty">아직 참가한 팀방이 없어요. 홈의 「바나나 팀방」에서 마음에 드는 팀방에 참가해 보세요!</p>`;
    return;
  }
  const t = localDay(), md = (d) => d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "";
  const by = new Map(); for (const x of MK) { const g = by.get(x.corner) || { ...x, kids: [] }; g.kids.push(x.kid_nick + (x.out ? "(그만둠)" : "")); by.set(x.corner, g); }
  const L = [...by.values()].sort((a, b) => (b.start || "").localeCompare(a.start || ""));
  const seenK = (c) => "kbc:mtSeen:" + c; let nw = 0;
  const row = (x) => { const st = x.end && t > x.end ? ["end", "완주"] : x.start && t > x.start ? ["go", "진행 중"] : ["on", "시작 전"];
    let isNew = false; if (st[0] === "end") { const e = new Date(x.end + "T00:00:00"); e.setDate(e.getDate() + 3); try { isNew = t > localDay(e) && !localStorage.getItem(seenK(x.corner)); } catch {} } if (isNew) nw++;
    return `<button type="button" class="myt-row" data-mt="${esc(x.corner)}"><span class="myt-st ${st[0]}">${st[1]}</span><span class="myt-t"><b>${esc(x.name)}</b><small>${md(x.start)}~${md(x.end)} · ${esc(x.kids.join("·"))}${x.head ? " · 팀장" : ""}</small></span>${isNew ? '<i class="myt-new">NEW</i>' : ""}<span class="myt-go" aria-hidden="true">›</span></button>`; };
  const all = L.map(row); // v523: 3개까지만 · 많으면 「전체 보기」 → 전체 화면 창
  $("mtList").innerHTML = all.slice(0, 3).join("") + (L.length > 3 ? `<button type="button" class="myt-all" id="mtAll">참가한 팀방 전체 ${L.length}개 보기 ›</button>` : "");
  { const d = $("mtDlg"); if (d?.open) { const per = 8, pages = Math.ceil(all.length / per); MT_PG = Math.min(Math.max(0, MT_PG), pages - 1); // v523: 8개씩 쪽 넘기기 (최신부터)
    d.querySelector(".myt-list").innerHTML = all.slice(MT_PG * per, MT_PG * per + per).join("");
    d.querySelector(".myt-pg").innerHTML = pages > 1 ? `<button type="button" data-pg="-1"${MT_PG ? "" : " disabled"} aria-label="이전 쪽">‹</button>${Array.from({ length: pages }, (_, i) => `<button type="button" data-pg="=${i}"${i === MT_PG ? ' aria-current="page"' : ""}>${i + 1}</button>`).join("")}<button type="button" data-pg="1"${MT_PG < pages - 1 ? "" : " disabled"} aria-label="다음 쪽">›</button>` : ""; } }
  $("mtCnt").textContent = ` ${L.length}개`; $("mtNew").hidden = !nw;
}
function mtAllOpen() {
  let d = $("mtDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "mtDlg"; d.className = "myt-dlg"; document.body.append(d);
    d.innerHTML = `<div class="myt-dh"><button type="button" class="myt-x" data-x aria-label="닫기">✕</button><b>🏁 참가한 팀방</b><small id="mtDlgN"></small></div><div class="myt-list"></div><nav class="myt-pg" aria-label="쪽"></nav>`;
    d.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) { d.close(); return; } const g = e.target.closest("[data-pg]"); if (!g || g.disabled) return; const v = g.dataset.pg; MT_PG = v[0] === "=" ? +v.slice(1) : MT_PG + +v; mtPaint(); }); }
  MT_PG = 0; d.showModal(); mtPaint(); $("mtDlgN").textContent = `${new Set((MT || []).map((x) => x.corner)).size}개`; d.scrollTop = 0;
}
document.addEventListener("click", (e) => { if (e.target.closest("#mtAll")) mtAllOpen(); });
document.addEventListener("click", async (e) => { const b = e.target.closest("#mtList [data-mt], #mtDlg [data-mt]"); if (!b) return; if (b.closest("#mtDlg")) $("mtDlg").close(); try { localStorage.setItem("kbc:mtSeen:" + b.dataset.mt, "1"); } catch {} b.querySelector(".myt-new")?.remove(); mtPaint(); await openCorner(b.dataset.mt); });
setTimeout(() => mtLoad(), 2500);
var TM_ST = null; // v523: { 코너키: "on"(모집 중) | "full"(마감) | "go"(진행 중) }
var TM_BEG = {}; // v584: 코너키 → 시작하는 날
var TM_END = {}; // v559: 코너키 → 끝나는 날
function tmStLoad() { if (!AUTH.user || AUTH.offline) return; sync.teamStatus().then((d) => { if (!Array.isArray(d)) return; const m = {}; for (const x of d) { m[x.corner] = x.st === "full" && x.start && x.start <= localDay() ? "go" : x.st; /* v584: 마감된 방은 시작하는 날부터 진행 중 */ if (x.end) TM_END[x.corner] = x.end; if (x.start) TM_BEG[x.corner] = x.start; } const ch = JSON.stringify(m) !== JSON.stringify(TM_ST); TM_ST = m; if (ch) paintSarRows(); else pastBtn(); }).catch(() => {}); }
setTimeout(tmStLoad, 1500); addEventListener("kbc:corners", () => setTimeout(tmStLoad, 300));
paintSarRows();
matchMedia("(min-width: 900px)").addEventListener?.("change", () => paintSarMore());
addEventListener("kbc:corners", () => { paintSarRows(); if (sarLat) sarDots(true); if ($("adminPage")?.open) paintAdmCnMng(); });
var CN_DOT_KEEP = 3 * 864e5; // 글방쪽지 · 신문 읽어주는 엄마: 새 글 빨간 점을 3일 동안 (눌러 봐도 남음)
let sarLat = null;
async function sarDots(cached = false) {
  if (!AUTH.user || AUTH.offline) return;
  let lat; if (cached && sarLat) lat = sarLat; else { try { lat = sarLat = await sync.cornerLatest(); } catch { return; } } // v351: 코너를 요청 하나로
  for (const cn of sarList().map((x) => x.key)) {
    const row = document.querySelector(`.sar-row[data-sar="${cn}"]`); if (!row) continue;
    try {
      const l = lat[cn] ? [lat[cn]] : []; const last = l[0]?.created_at; if (!last) continue;
      const t = Date.parse(last); row.dataset.last = String(t);
      let seen = 0; try { seen = Number(localStorage.getItem("kbc_cn_" + cn)) || 0; } catch {}
      row.querySelector(".sar-ic")?.classList.toggle("has-dot", t > seen || Date.now() - t < CN_DOT_KEEP); // v341: 새 글은 3일 동안 점 유지
      const fresh = Date.now() - t < CN_DOT_KEEP; const tmR = !!row.closest("#sarTeam"); row.classList.toggle("is-new", fresh && !tmR); // v584: 팀방은 상태만 · v344: 새 글 3일 동안 줄을 분홍으로 + 새 글 제목
      const s = row.querySelector(".sar-soon"); if (s && !tmR) s.textContent = fresh ? `NEW · ${l[0].title}` : `새 글 · ${new Date(t).getMonth() + 1}월 ${new Date(t).getDate()}일`;
      const col = cn === "news" && l[0] && !l[0].nw && fresh && t > seen; // v456: 신문 코너에 칼럼(호가 아닌 글)이 새로 올라오면 안 열어 본 집에는 그게 먼저
      const ni = cn === "news" && !col ? lat.newsIssue : null; // v352: 오늘 어린이판이 나왔으면 「오늘의 신문 제N호」 (보라 글씨) · 우리 아이가 다 읽으면 「읽음 ✓」
      row.classList.toggle("nw-today", !!(ni && ni.nw?.day === localDay()));
      if (ni && ni.nw?.day === localDay() && s) {
        const done = nwKids().length && nwKids().every((k) => nwStamp(ni.id, k.id));
        s.textContent = done ? `제${ni.nw.no || ""}호 읽음 ✓` : `NEW · 오늘의 신문 제${ni.nw.no || ""}호`; // v456: 안 읽었으면 다른 코너 새 글처럼 NEW
        row.classList.toggle("nw-done", !!done); row.classList.toggle("is-new", !done); if (!done) row.classList.remove("nw-today");
        row.querySelector(".sar-ic")?.classList.toggle("has-dot", !done);
        sync.newsReadCounts([ni.id]).then((c) => { const n = c[ni.id] || 0; const tt = row.querySelector(".sar-t"); if (tt && n) tt.innerHTML = `신문 읽어주는 엄마<small>오늘 ${n}집 같이 읽었어요</small>`; }).catch(() => {});
      }
    } catch {}
  }
  paintCnNote();
}
// v342: 코너 글은 코너에만 — 대신 게시판 맨 위에 3일 동안 「새 글이 올라왔어요」 한 줄 (누르면 코너로)
function paintCnNote() {
  const box = $("bCnNote"); if (!box) return;
  const ks = sync.cornersShown().map((x) => x.key).filter((cn) => cn === "news" || cn === "gb").map((cn) => /* v547: 팀방 새 글은 팀원 알림으로 — 게시판 줄은 신문·글방쪽지만 */ [cn, Number(document.querySelector(`.sar-row[data-sar="${cn}"]`)?.dataset.last) || 0]).filter(([, t]) => t && Date.now() - t < CN_DOT_KEEP);
  box.hidden = !ks.length;
  box.innerHTML = ks.map(([cn, t]) => `<button type="button" class="cn-note" data-cn="${cn}">${esc(cnLong(cn))} 새 글이 올라왔어요 <small>${new Date(t).getMonth() + 1}월 ${new Date(t).getDate()}일</small> ›</button>`).join("");
}
document.addEventListener("click", (e) => {
  const r = e.target.closest?.(".sar-row[data-sar]"); if (!r || !r.dataset.last) return;
  try { localStorage.setItem("kbc_cn_" + r.dataset.sar, r.dataset.last); } catch {}
  if (Date.now() - Number(r.dataset.last) >= CN_DOT_KEEP) r.querySelector(".sar-ic")?.classList.remove("has-dot");
}, true);

// ---------- v328: 책 기록에 한 줄 메모 · 사진 (한줄평과 따로, 그날 기록에 붙음) · 표지 사진 ----------
var RM = { files: [], cover: null, auto: null };
const RM_MAX = 5;
$("focusRow").insertAdjacentHTML("afterend", `<div class="field" id="rmWrap"><span>메모</span>
  <textarea id="rMemo" class="rm-ta" maxlength="300" rows="2" placeholder="오늘 읽으며 든 생각, 아이가 한 말을 짧게"></textarea>
  <div class="rm-ph" id="rmPh"></div>
  <small class="rm-hint">표지가 없는 책은 첫 사진이 표지 자리에 작게 들어가요</small>
  <input type="file" id="rmIn" accept="image/*" multiple hidden></div>`);
(() => { // 표지 칸을 누르면 표지 사진 고르기
  const img = $("rCover"), w = document.createElement("div");
  w.className = "cv-pick"; img.parentNode.insertBefore(w, img); w.append(img);
  w.insertAdjacentHTML("beforeend", `<span class="cv-cam" id="rmCam">${ico("camera")}표지 사진</span><input type="file" id="rmCovIn" accept="image/*" hidden>`);
  w.addEventListener("click", (e) => { if (PEEK || e.target.tagName === "INPUT") return; $("rmCovIn").click(); });
})();
$("rMemo").addEventListener("input", (e) => { const t = e.target; t.style.height = "auto"; t.style.height = Math.max(104, t.scrollHeight + 2) + "px"; }); // v534: 쓰는 만큼 늘어나요
function rmCovUI() { const s = $("rCover").getAttribute("src") || ""; $("rmCam").hidden = !!s && !s.startsWith("data:image/gif"); } // 빈 표지(투명 그림)일 때만 「표지 사진」
function rmReset() {
  if (!RM) return; // 첫 화면 준비 전
  RM.files.forEach((f) => f.url && URL.revokeObjectURL(f.url));
  RM = { files: [], cover: null, auto: null };
  $("rMemo").value = ""; $("rMemo").style.height = ""; rmPaint(); setTimeout(rmCovUI, 0);
}
function rmPaint() {
  $("rmPh").innerHTML = RM.files.map((f, i) => `<span class="rm-th" style="background-image:url(${f.url})"><button type="button" data-rmx="${i}" aria-label="사진 빼기">✕</button></span>`).join("")
    + (RM.files.length < RM_MAX ? `<button type="button" class="rm-add" id="rmAdd">${ico("camera")}사진</button>` : "");
}
// 아주 작은 표지 (가로 120): 기록 안에 바로 넣어 어디서나 표지처럼 보임
async function tinyCover(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
  const s = Math.min(1, 120 / bmp.width, 180 / bmp.height);
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
  return cv.toDataURL("image/jpeg", 0.72);
}
$("rmPh").addEventListener("click", (e) => {
  const x = e.target.closest("[data-rmx]");
  if (x) { const f = RM.files.splice(Number(x.dataset.rmx), 1)[0]; if (f?.url) URL.revokeObjectURL(f.url); if (!RM.files.length) RM.auto = null; rmPaint(); return; }
  if (e.target.closest("#rmAdd")) $("rmIn").click();
});
$("rmIn").addEventListener("change", async () => {
  const fs = [...$("rmIn").files].slice(0, RM_MAX - RM.files.length); $("rmIn").value = "";
  for (const file of fs) RM.files.push({ file, url: URL.createObjectURL(file) });
  rmPaint();
  if (fs[0] && !RM.auto) { try { RM.auto = await tinyCover(RM.files[0].file); } catch {} }
});
$("rmCovIn").addEventListener("change", async () => {
  const f = $("rmCovIn").files[0]; $("rmCovIn").value = ""; if (!f) return;
  try { RM.cover = await tinyCover(f); $("rCover").src = RM.cover; $("rCover").hidden = false; rmCovUI(); } catch { toast("사진을 열지 못했어요"); }
});
function rmAttach(session) { // 저장할 때: 메모는 바로, 사진은 뒤에서 올린 뒤 그 기록에 붙임
  const memo = $("rMemo").value.trim().slice(0, 300); if (memo) session.memo = memo;
  const files = RM.files.map((f) => f.file); if (!files.length || PEEK || !sync.canUpload()) return;
  (async () => {
    const paths = (await pool(files, 3, async (f) => { try { return await upPhoto(f, ""); } catch { return null; } })).filter(Boolean);
    if (paths.length) { session.photos = paths; saveRecords(); render(); toast(`사진 ${paths.length}장을 기록에 붙였어요`); }
    else toast("사진은 올리지 못했어요. 인터넷 연결을 확인해 주세요", 3500);
  })();
}
function rmCover(r) { if (RM.cover) r.cover = RM.cover; else if (!r.cover && RM.auto) r.cover = RM.auto; }
// 포트폴리오 그날 칸: 책 줄 아래 메모 · 사진
const rmDayHtml = (ss) => {
  const memos = ss.map((s) => s.memo).filter(Boolean), ps = ss.flatMap((s) => s.photos || []);
  return (memos.length ? `<small class="rm-memo">${memos.map(esc).join("<br>")}</small>` : "") + (ps.length ? `<div class="ph-row" data-paths="${esc(ps.join("|"))}"></div>` : "");
};
// 모아보기: 책 표지 · 그 기간의 메모 · 사진
const mbCov = (c) => (c ? `<img src="${esc(c)}" alt="" style="flex:none;width:30px;height:43px;object-fit:cover;margin-right:8px;border-radius:4px">` : `<span style="flex:none;width:30px;height:43px;margin-right:8px;border-radius:4px;background:#EEE9DD"></span>`);
function mbSessions(x, d0, d1) {
  const mine = (r) => r.kid === mb.kid || (!r.kid && mb.kid === kids[0]?.id);
  const r = allRecords.find((r) => mine(r) && ((x.it.n && r.isbn === x.it.n) || r.title === x.it.t));
  return r ? (r.sessions || []).filter((s) => s.day >= d0 && s.day <= d1 && (s.memo || s.photos?.length)) : [];
}
const mbBookPhotos = (picks, d0, d1) => picks.flatMap((g) => (g.rows || []).flatMap((x) => mbSessions(x, d0, d1).flatMap((s) => s.photos || [])));
const mbMemo = (x, d0, d1, ph) => mbSessions(x, d0, d1).map((s) => `${s.memo ? `<div class="memo">${esc(s.memo)}</div>` : ""}${phGrid(s.photos, ph)}`).join("");

// ---------- v330: 책 정보의 읽은·들은 기록은 최근 3개만, 나머지는 「⋯ 더 보기」 · 기록마다 메모·사진 ----------
let VS_SHOW = 3;
function vsFold() {
  const ol = $("vSessions"); if (!ol) return;
  if (ol.classList.contains("vs-chips") || ol.classList.contains("vs-tl")) { fillPhotoRows(ol); return; } // v522: 날짜 알약은 한 줄(옆으로 밀기) · 「N일 모두」로 펼침
  VS_SHOW = 3;
  const ses = [...ol.children].filter((li) => !li.classList.contains("round-h") && !li.classList.contains("vs-more"));
  if (ses.length > VS_SHOW + 1) {
    const cut = ses[ses.length - VS_SHOW], kids0 = [...ol.children];
    const hide = kids0.slice(0, kids0.indexOf(cut));
    const n = hide.filter((li) => !li.classList.contains("round-h")).length;
    hide.forEach((li) => { li.hidden = true; });
    const more = document.createElement("li"); more.className = "vs-more";
    more.innerHTML = `<button type="button">⋯ 지난 기록 ${n}개 더 보기</button>`;
    more.querySelector("button").addEventListener("click", (e) => { e.preventDefault(); hide.forEach((li) => { li.hidden = false; }); more.remove(); });
    ol.prepend(more);
  }
  fillPhotoRows(ol);
}
const vsMemo = (s) => (s.memo || s.photos?.length ? `<div class="vs-memo">${s.memo ? esc(s.memo) : ""}${s.photos?.length ? `<div class="ph-row" data-paths="${esc(s.photos.join("|"))}"></div>` : ""}</div>` : PEEK ? "" : `<i class="vs-pen" aria-hidden="true">✏️</i>`); // v336: 메모 없으면 연필 (눌러서 적기)

// ---------- v331: 지난 기록에도 메모·사진 넣기 (책 정보의 기록 줄을 누르면) · 흘려듣기 등 메모에도 사진 ----------
var VS = { r: null, s: null, items: [] };
document.body.insertAdjacentHTML("beforeend", `<dialog id="vsEdit" class="vs-edit"><form method="dialog">
  <h3 id="vsEditT"></h3>
  <label class="field"><span>오늘의 메모 (선택)</span><textarea id="vsMemoIn" class="rm-ta" maxlength="300" rows="3" placeholder="그날 읽으며 든 생각, 아이가 한 말을 짧게"></textarea></label>
  <div class="rm-ph" id="vsPh"></div><input type="file" id="vsIn" accept="image/*" multiple hidden>
  <div class="vs-day" id="vsDayRow"><span>읽은 날</span><input type="date" id="vsDayIn"><button type="button" class="vs-del" id="vsDel">이 날 지우기</button></div>
  <div class="vs-btns"><button type="button" class="btn ghost" id="vsCancel">취소</button><button type="button" class="btn dark" id="vsSave">저장</button></div>
</form></dialog>`);
function phPick(items, root, addId) { // 사진 칸 그리기 (예전 사진은 주소를 받아 와서)
  root.innerHTML = items.map((p, i) => `<span class="rm-th" style="background-image:url(${p.url || ""})"><button type="button" data-phx="${i}" aria-label="사진 빼기">✕</button></span>`).join("")
    + (items.length < RM_MAX ? `<button type="button" class="rm-add" id="${addId}">${ico("camera")}사진</button>` : "");
}
async function phUrls(items, repaint) {
  const need = items.filter((p) => p.path && !p.url); if (!need.length) return;
  try { const urls = await sync.thumbUrls(need.map((p) => p.path)); need.forEach((p, i) => { p.url = urls[i] || ""; }); repaint(); } catch {}
}
function vsOpen(r, si, newDay) {
  const s = newDay ? { day: newDay, memoOnly: 1 } : r?.sessions?.[si]; if (!r || !s || PEEK) return;
  VS = { r, s, items: (s.photos || []).map((path) => ({ path, url: "" })), add: !!newDay };
  $("vsEditT").textContent = newDay ? `${prettyDay(s.day)} · 메모·사진` : `${prettyDay(s.day)} · ${sessionText(s)}`;
  $("vsMemoIn").value = s.memo || "";
  $("vsDayRow").hidden = !!newDay; $("vsDayIn").value = s.day || ""; $("vsDayIn").max = localDay(); // v555: 그날만 지우기 · 날짜 바꾸기
  const paint = () => phPick(VS.items, $("vsPh"), "vsAdd"); paint(); phUrls(VS.items, paint);
  $("vsEdit").showModal();
}
$("vsPh").addEventListener("click", (e) => {
  const x = e.target.closest("[data-phx]");
  if (x) { const p = VS.items.splice(Number(x.dataset.phx), 1)[0]; if (p?.file) URL.revokeObjectURL(p.url); phPick(VS.items, $("vsPh"), "vsAdd"); return; }
  if (e.target.closest("#vsAdd")) $("vsIn").click();
});
$("vsIn").addEventListener("change", () => {
  for (const f of [...$("vsIn").files].slice(0, RM_MAX - VS.items.length)) VS.items.push({ file: f, url: URL.createObjectURL(f) });
  $("vsIn").value = ""; phPick(VS.items, $("vsPh"), "vsAdd");
});
$("vsCancel").addEventListener("click", () => $("vsEdit").close());
$("vsSave").addEventListener("click", async () => {
  const { r, s, items } = VS; if (!r || !s) return;
  $("vsSave").disabled = true;
  const memo = $("vsMemoIn").value.trim().slice(0, 300);
  if (memo) s.memo = memo; else delete s.memo;
  const kept = items.filter((p) => p.path).map((p) => p.path), fresh = items.filter((p) => p.file);
  const gone = (s.photos || []).filter((p) => !kept.includes(p));
  let paths = kept;
  if (fresh.length) {
    if (!sync.canUpload()) toast("사진은 인터넷에 연결돼 있을 때 올릴 수 있어요. 메모만 저장했어요", 3500);
    else paths = kept.concat((await pool(fresh.map((p) => p.file), 3, async (f) => { try { return await upPhoto(f, ""); } catch { return null; } })).filter(Boolean));
    fresh.forEach((p) => URL.revokeObjectURL(p.url));
  }
  if (paths.length) s.photos = paths; else delete s.photos;
  const nd = $("vsDayIn").value;
  if (!VS.add && /^\d{4}-\d{2}-\d{2}$/.test(nd) && nd !== s.day && nd <= localDay()) vsMoveDay(r, s, nd); // v555
  if (VS.add) { if (!s.memo && !s.photos) { $("vsSave").disabled = false; $("vsEdit").close(); return; } (r.sessions ||= []).push(s); VS.add = false; } // v522: 새 날짜 메모는 저장할 때 기록에 더해요
  if (gone.length) sync.deletePhotos(gone);
  if (!r.cover && paths.length && fresh[0]) { try { r.cover = await tinyCover(fresh[0].file); } catch {} }
  saveRecords(); render(); $("vsSave").disabled = false; $("vsEdit").close();
  if ($("viewPage")?.open || document.querySelector("dialog[open] #vSessions")) fillView(r);
  toast("메모를 저장했어요");
});
// v555: 책 기록 하루치만 고치기 — 날짜 옮기기 / 그날만 지우기 (그 회차를 다 읽은 날 · 포트폴리오에 적힌 그날 읽은 시간도 같이)
function vsDoneSync(r) {
  const f = (r.finishes || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const last = f[f.length - 1];
  r.done = f.some((x) => (x.round || 1) === roundOf(r));
  if (last) { r.doneDay = last.day; r.doneAt = last.at; } else { delete r.doneDay; delete r.doneAt; }
}
function vsMoveDay(r, s, nd) {
  const od = s.day, rd = s.round || 1;
  const alone = !r.sessions.some((x) => x !== s && x.day === od); // 같은 날 다른 기록이 없을 때만 그날 시간도 옮김
  s.day = nd;
  for (const f of r.finishes || []) if ((f.round || 1) === rd && f.day === od) f.day = nd;
  if (alone) { let n = 0; for (const j of journal) if (j.book === r.id && j.day === od) { j.day = nd; n++; } if (n) saveJournal(); }
  r.sessions.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  vsDoneSync(r);
}
$("vsDel").addEventListener("click", () => {
  const { r, s } = VS || {}; if (!r || !s || VS.add) return;
  if (r.sessions.length <= 1) { toast("읽은 날이 하루뿐이에요. 책 기록 아래 「지우기」로 지워 주세요", 3200); return; }
  if (!confirm(`${prettyDay(s.day)} 기록만 지울까요?\n다른 날 기록은 그대로 남아요.`)) return;
  const od = s.day, rd = s.round || 1;
  r.sessions = r.sessions.filter((x) => x !== s);
  if (!r.sessions.some((x) => (x.round || 1) === rd)) {
    r.finishes = (r.finishes || []).filter((f) => (f.round || 1) !== rd);
    if (rd === roundOf(r) && r.round > 1) r.round -= 1;
  }
  if (s.photos?.length) sync.deletePhotos(s.photos);
  if (!r.sessions.some((x) => x.day === od)) { const jn = journal.length; journal = journal.filter((j) => !(j.book === r.id && j.day === od)); if (journal.length !== jn) saveJournal(); }
  vsDoneSync(r);
  saveRecords(); render(); $("vsEdit").close();
  if ($("viewPage")?.open || document.querySelector("dialog[open] #vSessions")) fillView(r);
  toast(`${prettyDay(od)} 기록을 지웠어요`);
});
// 흘려듣기 · 수학 등 (일기가 아닌 칸): 한 줄 메모 아래 사진
var EJ = [];
$("eTextWrap").insertAdjacentHTML("beforeend", `<div class="rm-ph" id="ejPh"></div><input type="file" id="ejIn" accept="image/*" multiple hidden>`);
function ejLoad(paths) { EJ = (paths || []).map((path) => ({ path, url: "" })); const paint = () => phPick(EJ, $("ejPh"), "ejAdd"); paint(); phUrls(EJ, paint); }
const ejItems = () => EJ.slice();
$("ejPh").addEventListener("click", (e) => {
  const x = e.target.closest("[data-phx]");
  if (x) { const p = EJ.splice(Number(x.dataset.phx), 1)[0]; if (p?.file) URL.revokeObjectURL(p.url); phPick(EJ, $("ejPh"), "ejAdd"); return; }
  if (e.target.closest("#ejAdd")) $("ejIn").click();
});
$("ejIn").addEventListener("change", () => {
  for (const f of [...$("ejIn").files].slice(0, RM_MAX - EJ.length)) EJ.push({ file: f, url: URL.createObjectURL(f) });
  $("ejIn").value = ""; phPick(EJ, $("ejPh"), "ejAdd");
});
// 책 정보: 기록 줄을 누르면 메모·사진 고치기
document.addEventListener("click", (e) => {
  const add = e.target.closest?.("#vSessions li[data-add], #vsToday");
  if (add) { // v522: ＋ 오늘 / ＋ 다른 날
    if (add.dataset.add !== "pick") { vsOpen(VS_REC, -1, add.dataset.add); return; }
    const inp = Object.assign(document.createElement("input"), { type: "date", max: localDay() }); inp.style.cssText = "position:fixed;opacity:0;pointer-events:none;left:0;top:0";
    document.body.append(inp); inp.addEventListener("change", () => { const d = inp.value; inp.remove(); if (!d) return;
      const i = (VS_REC?.sessions || []).findIndex((s) => s.day === d); if (i >= 0) vsOpen(VS_REC, i); else vsOpen(VS_REC, -1, d); }, { once: true });
    inp.addEventListener("blur", () => setTimeout(() => inp.remove(), 300), { once: true });
    try { inp.showPicker(); } catch { inp.click(); } return;
  }
  const li = e.target.closest?.("#vSessions li[data-si]"); if (!li || e.target.closest(".ph-thumb")) return;
  vsOpen(VS_REC, Number(li.dataset.si));
});
var VS_REC = null;

// ---------- v333: 달별 기록표 (컴퓨터에서만 보임 · 잠수네 표처럼) ----------
// 최근 12달 + 평균. 기록한 날 / 분야별 하루 평균(그 달 시간 ÷ 기록한 날) / 하루 평균 합계 / 한 달 총 시간. 앱에 적은 기록만
function mtHm(m) { m = Math.round(m || 0); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; } // v496: function으로 (소식·통계 탭에서 앱을 열면 먼저 불려서 앱 전체가 멈췄어요)
function renderMonthTable() {
  const el = $("mtTable"); if (!el) return;
  const now = new Date(), thisM = localDay().slice(0, 7);
  let months = Array.from({ length: 12 }, (_, i) => localDay(new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)).slice(0, 7));
  const inM = new Set(months);
  const days = Object.fromEntries(months.map((m) => [m, new Set()])), mins = {}; // mins[cat][month]
  const add = (day, k, v) => { if (!v || !k) return; const m = day.slice(0, 7); ((mins[k] ||= {})[m] = (mins[k][m] || 0) + v); };
  for (const r of records) { const k = isFo(r) ? "focus" : shelfOf(r) === "en" ? "en" : "ko"; for (const s of r.sessions || []) { if (!s.day || !inM.has(s.day.slice(0, 7))) continue; days[s.day.slice(0, 7)].add(s.day); add(s.day, k, s.minutes || 0); } }
  for (const j of journal) { if (!j.day || !inM.has(j.day.slice(0, 7))) continue; days[j.day.slice(0, 7)].add(j.day); if (j.minutes) add(j.day, j.cat, j.minutes); }
  while (months.length > 1 && !days[months[0]].size) months.shift(); // 기록을 시작한 달부터 (최대 12달)
  const order = CATS.map((c) => c.key);
  const keys = Object.keys(mins).sort((a, b) => ((order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)));
  const nd = (m) => days[m].size;
  const used = months.filter((m) => nd(m));
  const allDays = used.reduce((a, m) => a + nd(m), 0);
  const tot = (m) => keys.reduce((a, k) => a + (mins[k][m] || 0), 0);
  const name = (k) => CAT[k]?.name || shelfName(k) || k;
  const col = (k) => CAT[k]?.color || CAT_COLOR[k] || "#2F5D3A";
  const cell = (v, txt) => (v ? `<td>${txt}</td>` : `<td class="z">·</td>`);
  const head = `<thead><tr><th></th>${months.map((m, i) => `<th class="${m === thisM ? "now" : ""}">${i === 0 || m.endsWith("-01") ? `<small>${m.slice(0, 4)}</small>` : ""}${Number(m.slice(5))}월</th>`).join("")}<th class="avg">평균</th></tr></thead>`;
  const rowDays = `<tr class="mt-days"><th>기록한 날</th>${months.map((m) => cell(nd(m), `${nd(m)}일`)).join("")}<td class="avg">${used.length ? `${Math.round(allDays / used.length)}일` : "·"}</td></tr>`;
  const rowsCat = keys.map((k) => { const sum = used.reduce((a, m) => a + (mins[k][m] || 0), 0); return `<tr><th><i style="background:${col(k)}"></i>${esc(name(k))}</th>${months.map((m) => { const v = mins[k][m] || 0; return cell(v && nd(m), mtHm(v / nd(m))); }).join("")}<td class="avg">${sum && allDays ? mtHm(sum / allDays) : "·"}</td></tr>`; }).join("");
  const allMin = used.reduce((a, m) => a + tot(m), 0);
  const rowSum = `<tr class="mt-sum"><th>하루 평균 합계</th>${months.map((m) => cell(tot(m) && nd(m), mtHm(tot(m) / nd(m)))).join("")}<td class="avg">${allMin && allDays ? mtHm(allMin / allDays) : "·"}</td></tr>`;
  const rowTot = `<tr class="mt-tot"><th>한 달 총 시간</th>${months.map((m) => cell(tot(m), mtHm(tot(m)))).join("")}<td class="avg">${used.length && allMin ? mtHm(allMin / used.length) : "·"}</td></tr>`;
  el.innerHTML = head + `<tbody>${rowDays}${rowsCat}${rowSum}${rowTot}</tbody>`;
  $("mtInfo").textContent = allMin ? "앱에 적은 시간만 모았어요 · 하루 평균 = 그 달 시간 ÷ 기록한 날 · 평균 칸은 기록이 있는 달끼리" : "아직 시간을 적은 기록이 없어요. 책 기록이나 포트폴리오에 읽은 시간을 적으면 여기에 모여요.";
}

// ---------- v336: 책 기록 보기 짧게 — 진도율 짧은 막대 + 우리 집 책장은 작은 단추로 한 줄에 ----------
{
  const lab = $("vHome").closest("label"), row = document.createElement("div");
  row.className = "v-prow"; $("vProgress").before(row); row.append($("vProgress"), lab);
  lab.title = "우리 집 책장에 있는 책";
  lab.querySelector("span").firstChild.textContent = "우리 집 책";
  $("vSessH").insertAdjacentHTML("afterend", `<small class="vs-hint" id="vsHint">날짜를 누르면 메모·사진</small><button type="button" class="vs-all" id="vsAll" hidden></button>`);
  { const h = document.createElement("div"); h.className = "vs-head"; $("vSessH").before(h); $("vSessH").insertAdjacentHTML("afterend", '<small class="vs-cnt" id="vSessCnt"></small>'); $("vsAll").insertAdjacentHTML("beforebegin", '<button type="button" class="vs-todayh" id="vsToday" hidden>＋ 오늘 메모</button>'); h.append($("vSessH"), $("vSessCnt"), $("vsToday"), $("vsAll")); $("vsHint").remove(); }
  $("vProgress").insertAdjacentHTML("afterend", '<span class="v-stars" id="vStars"></span>'); // v522b: 별점은 진행 줄 오른쪽 // v522: 제목 · 설명 · 모두 보기 한 줄
  $("vsAll").addEventListener("click", (e) => { e.preventDefault(); const ol = $("vSessions"), on = ol.classList.toggle("vs-open"); e.currentTarget.textContent = on ? "접기 ‹" : "모두 ›"; });
}
var V_LEVEL = $("vLevel"), V_HOME = $("vHome").closest("label"); // v522: 책 정보 꼬리표 줄로 옮겨 다녀요

// ---------- v340: 글씨 꾸미기에 밑줄 (게시판 · 블로그 글쓰기) — 고른 글자가 이미 밑줄이면 빼고, 아니면 긋기 ----------
function fmtUnder(root) {
  const s = getSelection(); if (!s.rangeCount) return false;
  const n = s.getRangeAt(0).startContainer, el = n.nodeType === 3 ? n.parentElement : n;
  return !!el && root.contains(el) && !!el.closest(".fu-1");
}
$("bCnNote").addEventListener("click", (e) => { const b = e.target.closest("[data-cn]"); if (b) { sync.pickLogAdd("sar_" + b.dataset.cn); openCorner(b.dataset.cn); } });

// v534: 포트폴리오에서 띄우는 창마다 오른쪽 위에 작은 ✕ (맨 아래 「취소」까지 안 내려가도 되게)
for (const id of ["entryDialog", "titleDialog", "manualDialog", "mbDialog", "pdfDialog", "folioDialog", "kidPick", "finishSheet"]) {
  const d = $(id); if (!d || d.querySelector(":scope > .dlg-x")) continue;
  const x = document.createElement("button"); x.type = "button"; x.className = "dlg-x"; x.setAttribute("aria-label", "닫기"); x.textContent = "✕";
  x.addEventListener("click", () => d.close("")); d.prepend(x); d.classList.add("has-x");
}

// ===== v559: 지난 팀방 — 끝난 다음 날 0:05부터 · 팀원은 끝나고 3일 동안 댓글 · 한 달씩 접어서 10개씩 =====
var PAST = null, pastLoading = null; var past = { q: "", kind: "", gr: "", sort: "new", mine: false, open: {}, more: {} };
function pastShut(end) { return Date.now() >= Date.parse(end + "T00:00:00+09:00") + 4 * 86400000; } // 끝난 날 + 3일 밤 12시
function pastMD(d) { return d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : ""; }
function pastCmtTxt(end, mem) { const e = new Date(end + "T00:00:00+09:00"); e.setDate(e.getDate() + 3); return pastShut(end) ? "댓글은 닫혔어요" : mem ? `팀원은 ${e.getMonth() + 1}/${e.getDate()}까지 댓글을 쓸 수 있어요` : "팀원만 댓글을 쓸 수 있어요"; }
function pastLoad(force) { if (!AUTH.user || AUTH.offline) return Promise.resolve([]); if (PAST && !force) return Promise.resolve(PAST); return (pastLoading ||= sync.pastTeams().then((d) => { PAST = Array.isArray(d) ? d : []; return PAST; }).catch(() => PAST || []).finally(() => { pastLoading = null; })); }
function pastCmtGate(p) {
  const k = p.topic?.corner, sh = $("pCShut"), nw = $("pCNew"); if (!sh || !nw) return;
  const old = k && k !== "news" && k !== "gb" && TM_ST?.[k] === "old" && !sync.amAdmin();
  sh.hidden = true; nw.hidden = false; if (!old) return;
  pastLoad().then((L) => { if (postNow !== p) return; const x = L.find((y) => y.corner === k); if (!x) return;
    const ok = !!x.mem && !pastShut(x.end); nw.hidden = !ok; sh.hidden = ok; if (!ok) sh.textContent = `🗂 지난 팀방이에요 · ${pastCmtTxt(x.end, x.mem)}`; });
}
function pastBtn() { const b = $("pastOpen"); if (!b) return; if (!AUTH.user || AUTH.offline || PEEK) { b.hidden = true; return; } pastLoad().then((L) => { b.hidden = !L.length; $("pastN").textContent = L.length ? L.length.toLocaleString() : ""; const tw = $("sarTeam"); if (tw && L.length) tw.hidden = false; }); }
function pastOpen() { pastLoad(true).then(() => { const g = $("pastGr"); if (g.options.length < 2) g.insertAdjacentHTML("beforeend", ["초1", "초2", "초3", "초4", "초5", "초6", "중1", "중2", "중3"].map((x) => `<option>${x}</option>`).join("")); pastPaint(); }); if (!$("pastPage").open) $("pastPage").showModal(); }
function pastPaint() {
  const L = PAST || [], q = past.q.trim().toLowerCase();
  let r = L.filter((x) => (!past.kind || x.kind === past.kind) && (!past.mine || x.mine) && (!past.gr || !x.target || x.target === "전체" || String(x.target).split("·").includes(past.gr))
    && (!q || `${x.name || ""} ${x.lead || ""}`.toLowerCase().includes(q)));
  if (past.sort === "n") r = [...r].sort((a, b) => (b.n || 0) - (a.n || 0) || String(b.end).localeCompare(String(a.end)));
  const box = $("pastList");
  if (!r.length) { box.innerHTML = `<p class="muted past-none">${L.length ? "찾는 팀방이 없어요" : "아직 끝난 팀방이 없어요"}</p>`; return; }
  const row = (x) => `<button type="button" class="past-row" data-pc="${esc(x.corner)}"><span class="past-t"><i class="past-k ${x.kind === "link" ? "pk-l" : "pk-t"}">${x.kind === "link" ? "몰데" : "팀방"}</i><b>${esc(x.name || "")}</b>${x.mine ? `<em>참가</em>` : ""}</span><small>${x.start ? `${pastMD(x.start)}~` : ""}${pastMD(x.end)}${x.n ? ` · ${x.n}명` : ""}${x.lead ? ` · ${esc(x.lead)}` : ""}</small></button>`;
  if (past.sort === "n" || q) { const m = past.more.all || 20; box.innerHTML = r.slice(0, m).map(row).join("") + (r.length > m ? `<button type="button" class="link-btn past-more" data-pm="all">더 보기 (${r.length - m}개)</button>` : ""); return; }
  const G = new Map(); for (const x of r) { const k = String(x.end).slice(0, 7); if (!G.has(k)) G.set(k, []); G.get(k).push(x); }
  const ks = [...G.keys()], first = ks[0]; let h = "";
  ks.forEach((k, i) => { if (i >= 6 && !past.open.__old) return; const xs = G.get(k), op = past.open[k] ?? k === first, m = past.more[k] || 10;
    h += `<div class="past-g"><button type="button" class="past-gh" data-pg="${k}" aria-expanded="${op}"><b>${k.slice(0, 4)}년 ${+k.slice(5)}월 · ${xs.length}개</b><i>${op ? "▴" : "▾"}</i></button>${op ? xs.slice(0, m).map(row).join("") + (xs.length > m ? `<button type="button" class="link-btn past-more" data-pm="${k}">이 달 더 보기 (${xs.length - m}개)</button>` : "") : ""}</div>`; });
  if (ks.length > 6 && !past.open.__old) h += `<button type="button" class="past-gh past-oldb" data-pg="__old"><b>더 지난 달 보기</b><i>▾</i></button>`;
  box.innerHTML = h;
}
$("pastOpen").addEventListener("click", pastOpen);
$("pastClose").addEventListener("click", () => $("pastPage").close());
$("pastQ").addEventListener("input", (e) => { past.q = e.target.value; past.more = {}; pastPaint(); });
for (const [id, key] of [["pastKind", "kind"], ["pastGr", "gr"], ["pastSort", "sort"]]) $(id).addEventListener("change", (e) => { past[key] = e.target.value; past.more = {}; pastPaint(); });
$("pastMine").addEventListener("click", (e) => { past.mine = !past.mine; e.currentTarget.setAttribute("aria-pressed", String(past.mine)); e.currentTarget.classList.toggle("on", past.mine); pastPaint(); });
$("pastList").addEventListener("click", (e) => {
  const g = e.target.closest("[data-pg]"); if (g) { const k = g.dataset.pg, first = $("pastList").querySelector("[data-pg]")?.dataset.pg; past.open[k] = k === "__old" ? true : !(past.open[k] ?? k === first); pastPaint(); return; }
  const m = e.target.closest("[data-pm]"); if (m) { const k = m.dataset.pm; past.more[k] = (past.more[k] || (k === "all" ? 20 : 10)) + (k === "all" ? 20 : 10); pastPaint(); return; }
  const b = e.target.closest("[data-pc]"); if (b) openCorner(b.dataset.pc);
});
