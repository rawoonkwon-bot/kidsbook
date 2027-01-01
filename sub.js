// v705: 부관리자 화면 (운영자가 등록한 분만 열려요 · 숫자와 처리할 일만, 회원 이름은 서버에서 빼고 와요)
//        + 운영자의 「부관리자」 칸 (정하기 · 한 일 보기 · 되돌리기). app.js 가 필요할 때만 불러와요
const $ = (id) => document.getElementById(id);
let X = null; // app.js 가 준 도구
let H = null, FD = null, wired = false;
const KIND = { post: "게시판 글", comment: "게시판 댓글", blog: "블로그 글", blog_comment: "블로그 댓글", guest: "방명록" };
const md = (d) => { const p = String(d || "").split("-"); return p.length === 3 ? `${+p[1]}/${+p[2]}` : ""; };
const row = (t, s, btns, attr = "") => `<div class="s-r"${attr}><span class="m-a"><b>${t}</b><small>${s}</small></span><span class="s-bs">${btns}</span></div>`;
const btn = (act, v, t, on) => `<button type="button" class="s-b${on ? " on" : ""}" data-sa="${act}" data-v="${v}">${t}</button>`;
const nums = (a) => a.map(([n, v, y]) => `<div><span>${n}</span><b>${v}</b><small>${y || ""}</small></div>`).join("");
const sum = (n) => (n ? `<span class="adm-red">${n}개</span>` : "<span>없음</span>");
const fold = (k, t, s) => `<details class="adm-fold adm-c" data-sf="${k}"><summary class="adm-h">${t} <small>${s}</small><span class="af-go">펼치기 ›</span></summary><div class="sf-b adm-ws"><p class="muted">불러오는 중…</p></div></details>`;
const FAIL = `<p class="muted">불러오지 못했어요. 인터넷 연결을 확인해 주세요</p>`;

export async function openSub(ctx) {
  X = ctx; wire();
  $("subBody").innerHTML = `<p class="muted">불러오는 중…</p>`; if (!$("subPage").open) $("subPage").showModal(); $("subPage").scrollTop = 0;
  await load();
}
async function load() {
  try { const [h, vv, jc, dn] = await Promise.all([X.sync.subHome(), X.sync.adminVideoLvVotes().catch(() => []), X.sync.joinCodes().catch(() => null), X.sync.videoLvSigned().catch(() => [])]); H = h; H.vv = vv; H.jc = jc; H.dn = dn; paint(); }
  catch (e) { $("subBody").innerHTML = /not sub/.test(e?.message || "") ? `<p class="muted">부관리자로 등록된 분만 볼 수 있어요</p>` : FAIL; }
}
function first() {
  const { esc, ago } = X, h = H, det = (k, t, n, body, none) => `<details class="adm-r" data-sr="${k}"${n ? " open" : ""}><summary><b>${t}</b>${sum(n)}</summary>${n ? body : `<p class="muted">${none}</p>`}</details>`;
  const w = h.apps.filter((a) => a.status === "wait").length, req = h.ar.length + X.vvTodo(h.vd), vt = X.vvTodo(h.vv), vw = h.vv.filter((x) => !x.hold).length;
  const app = (a) => `<div class="s-ap" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(a.nick || "?")} · ${md(a.start)}~${md(a.end)}${a.mode === "checkin" ? ` · ${X.tmHow(a.days, a.wday)} · 대문글 ${a.gate === "head" ? "팀장 혼자" : "돌아가며"}` : ""}${a.cap ? ` · ${a.cap}명` : ""}${a.target ? ` · ${esc(a.target)}` : ""}${a.status === "hold" ? " · 보류 중" : ""}</small>
    ${a.intro ? `<p>${esc(a.intro)}</p>` : ""}${a.explain ? `<p>${esc(a.explain)}</p>` : ""}<span class="s-bs">${a.status === "wait" ? btn("app", "hold", "보류") : ""}${btn("app", "open", "열기", true)}</span></div>`;
  return `<h2 class="page-title">먼저 볼 것</h2><section class="adm-c adm-first">
    ${`<details class="adm-r" data-sr="app"${w ? " open" : ""}><summary><b>팀방 신청</b>${w ? sum(w) : h.apps.length ? `<span>보류 ${h.apps.length}개</span>` : sum(0)}</summary>${h.apps.map(app).join("") || `<p class="muted">기다리는 신청이 없어요</p>`}${h.apps.length ? `<p class="s-one">거절은 운영자만 할 수 있어요</p>` : ""}</details>`}
    ${det("qna", "답글 없는 질문", h.qna.length, h.qna.map((x) => `<button type="button" class="m-row" data-sq="${esc(x.id)}"><span class="m-a"><b>${esc(x.title || "(제목 없음)")}</b><small>${ago(x.at)} · 눌러서 답글 쓰기</small></span><i class="go">›</i></button>`).join(""), "최근 30일 질문에 모두 답글이 있어요")}
    ${det("req", "AR · 영상 단계 요청", req, h.ar.map((x) => row(esc(x.title), `지금 AR ${x.now ?? "–"} → <em>${x.v}</em>${x.src ? ` · ${esc(x.src)}` : ""}`, btn("ar", 1, "고치기", true) + btn("ar", 0, "그대로"), ` data-id="${esc(x.id)}"`)).join("") + h.vd.map((x) => row(esc(x.title), `지금 ${x.now ? `V${x.now}` : "–"} → <em>V${x.v}</em>${x.why ? ` · ${esc(x.why)}` : ""}${X.vvSg(x.sg, (l) => (l ? `V${l}로 고치기` : "그대로"))}`, btn("vd", 1, "고치기", true) + btn("vd", 0, "그대로"), ` data-id="${esc(x.id)}"`)).join(""), "기다리는 요청이 없어요")}
    ${`<details class="adm-r" data-sr="vv"${vt ? " open" : ""}><summary><b>회원이 적어 준 영상 단계</b>${vt ? sum(vt) : vw ? `<span>관리자를 기다려요 ${vw}개</span>` : sum(0)}</summary>${vw ? `<p class="s-one">${X.VV_P}</p>` : `<p class="muted">기다리는 영상이 없어요</p>`}<div class="adm-arq vv-box s-vv"><ul>${X.vvRows(h.vv)}</ul>${X.vvHeld(h.vv)}${X.vvDone(H.dn)}</div></details>`}
    ${det("rep", "신고된 글", h.rep.length, h.rep.map((x) => `<div class="s-ap" data-id="${esc(x.id)}" data-k="${esc(x.kind)}"><small>${KIND[x.kind] || ""} · 신고 ${x.n}번</small>${x.title ? `<b>${esc(x.title)}</b>` : ""}<p>${esc(X.plainText(x.body))}</p><span class="s-bs"><button type="button" class="s-b" data-sv="${esc(x.ref)}">글 보기</button>${btn("rep", 0, "그대로")}${btn("rep", 1, "숨기기", true)}</span></div>`).join("") + `<p class="s-one">숨긴 글은 지워지지 않아요. 운영자가 되돌릴 수 있어요</p>`, "신고된 글이 없어요")}
    <div class="adm-r"><b>서버 사용량</b><span>사진 ${X.usePct(h.use.files, h.use.files_max).toFixed(1)}% · 기록 ${X.usePct(h.use.db, h.use.db_max).toFixed(1)}%</span></div></section>`;
}
function today() {
  const { esc } = X, t = H.today, d = new Date(t.at), hh = d.getHours(), num = (k) => t.num?.[k] || [0, 0], hrs = t.hours || {}, hm = Math.max(1, ...Object.values(hrs)), pl = (t.places || []).slice(0, 5), pm = Math.max(1, ...pl.map((x) => x.u));
  return `<div class="adm-t2"><h2>오늘</h2><small>${d.getMonth() + 1}월 ${d.getDate()}일 ${hh}시 ${String(d.getMinutes()).padStart(2, "0")}분까지</small></div>
    <section class="adm-c td-a"><div class="td-top"><div><small>들어온 회원</small><b>${t.open}<i>명</i></b><small>어제 이 시간 ${t.open_y}명</small></div><div class="r"><small>지금 보는 중</small><b>${t.now}<i>명</i></b></div></div>
      <div class="td-h" style="--n:${hh + 1}">${Array.from({ length: hh + 1 }, (_, i) => `<i style="height:${((hrs[i] || 0) / hm) * 100}%" title="${i}시 ${hrs[i] || 0}명"></i>`).join("")}</div><div class="td-x"><span>0시</span><span>${hh}시</span></div></section>
    <section class="adm-c td-n">${nums([["책 기록한 회원", `${t.rec}명`, `어제 하루 ${t.rec_y}명`], ...[["새 글", "post", "개"], ["댓글", "cmt", "개"], ["하트", "like", "개"], ["가입", "join", "명"]].map(([n, k, u]) => [n, num(k)[0] + u, `어제 ${num(k)[1]}${u}`])])}</section>
    ${pl.length ? `<section class="adm-c"><h3 class="adm-h3">많이 간 곳</h3>${pl.map((x) => `<div class="td-p"><span>${esc(x.name || X.MENU_KO[x.item] || x.item)}</span><u><i style="width:${(x.u / pm) * 100}%"></i></u><b>${x.u}명</b></div>`).join("")}</section>` : ""}`;
}
const jcN = () => (H.jc || []).filter((x) => x.state === "on").length;
const jcList = () => (H.jc ? X.jcRows(H.jc) || `<li class="muted">아직 만든 코드가 없어요</li>` : `<li class="muted">불러오지 못했어요</li>`);
const codes = () => `<details class="adm-fold adm-c" data-sj><summary class="adm-h">승인코드 <small id="subJcSum">${jcN() ? `${jcN()}개 기다리는 중` : "새 회원 들어오게 하기"}</small><span class="af-go">펼치기 ›</span></summary>
  <p class="s-one">코드 하나로 한 분만 가입할 수 있고 7일 안에 써야 해요. 내가 만든 코드만 보여요</p><form class="jc-row jc-new" id="subJcF"><input class="sub-input" id="subJcMemo" maxlength="30" placeholder="누구에게 줄까요 (메모)" aria-label="메모" autocomplete="off"><button>코드 만들기</button></form><ul class="jc-l" id="subJcList">${jcList()}</ul></details>`;
async function jcPaint() { try { H.jc = await X.sync.joinCodes(); } catch { H.jc = null; } $("subJcList").innerHTML = jcList(); $("subJcSum").textContent = jcN() ? `${jcN()}개 기다리는 중` : "새 회원 들어오게 하기"; }
async function jcMake() {
  const b = $("subJcF").querySelector("button"), m = $("subJcMemo"); b.disabled = true;
  try { const c = await X.sync.joinMake(m.value); m.value = ""; await jcPaint(); X.toast(`승인코드 ${c}를 만들었어요`, 3000); }
  catch (e) { X.toast(/too many/.test(e?.message || "") ? "하루에 20개까지 만들 수 있어요" : "만들지 못했어요. 다시 눌러 주세요"); } b.disabled = false;
}
function paint() {
  const [all, wk, act] = H.tiles;
  $("subBody").innerHTML = first() + codes() + today() + fold("flow", "회원 흐름", "숫자만") + fold("menu", "메뉴 사용", "최근 7일") + fold("gm", "학년별", "아이 수 · 많이 가는 곳")
    + `<section class="adm-c"><h3 class="adm-h3">이번 주 한눈에</h3><div class="adm-tiles"><div><b>${all}</b><small>전체 회원</small></div><div><b>${wk}</b><small>이번 주 가입</small></div><div><b>${act}</b><small>7일 들어온 회원</small></div></div></section>`
    + fold("dl", "자료 내려받기", "최근 30일") + fold("corner", "코너 통계", "최근 30일")
    + `<button type="button" class="adm-reg s-reg" data-so="reg"><span><b>책 등록 모드</b><small>도서관에서 바코드를 찍어 함께 쓰는 책 목록에 넣어요 (내 책장엔 안 남아요)</small></span></button>`
    + `<details class="adm-fold adm-c" data-sf="dev"><summary class="adm-h">개발 자료 <small>읽기만</small><span class="af-go">펼치기 ›</span></summary><div class="sf-b">
      ${H.guide ? devRow("guide", "구조 설명", "화면 · 서버 · 자료가 이어지는 모양") : ""}${devRow("repo", "코드 저장소", "GitHub 공개 저장소")}${devRow("log", "바뀐 기록", "버전마다 무엇이 바뀌었는지")}
      <details class="fl-g" data-sf="db"><summary><b>DB 표와 함수 이름</b></summary><div class="sf-b"></div></details><details class="fl-g" data-sf="load"><summary><b>요청 수 · 걸린 시간</b></summary><div class="sf-b"></div></details>
      ${devRow("idea", "고칠 곳 제안하기", "운영자에게 전해져요")}</div></details>`;
}
const devRow = (k, t, s) => `<button type="button" class="m-row" data-so="${k}"><span class="m-a"><b>${t}</b><small>${s}</small></span><i class="go">›</i></button>`;
const li = (a) => (a.length ? `<ol class="aw-l">${a.map(([t, s]) => `<li>${X.esc(t)} <small>${s}</small></li>`).join("")}</ol>` : `<p class="muted">아직 없어요</p>`);
const days = (cur) => `<div class="aw-days">${[7, 30].map((d) => `<button type="button" data-sd="${d}" aria-pressed="${d === cur}">${d}일</button>`).join("")}</div>`;
const GM = { r: null, d: 14, b: 1 };
async function fill(el, arg) { // 펼칠 때만 서버에 물어봐요
  const k = el.dataset.sf, b = el.querySelector(".sf-b"); if (k === "dev" || (el.dataset.ok && arg == null)) return; el.dataset.ok = "1";
  if (!b.innerHTML.trim()) b.innerHTML = `<p class="muted">불러오는 중…</p>`;
  try {
    if (k === "flow") b.innerHTML = flowHtml(await X.sync.subFlow(FD));
    else if (k === "menu") b.innerHTML = menuHtml(await X.sync.subStat("menu", arg || 7), arg || 7);
    else if (k === "gm") { GM.d = arg || GM.d; GM.r = await X.sync.gradeMenu(GM.d); b.innerHTML = X.gmHtml(GM.r, GM.d, GM.b); }
    else if (k === "dl") { const l = await X.sync.subStat("dl", 30); b.innerHTML = l.length ? `<div class="td-n s-n">${nums(l.map((x) => [X.esc(x.label || "이름 없는 파일"), `${x.n}번`, `회원 ${x.u}명`]))}</div>` : `<p class="muted">아직 기록이 없어요</p>`; }
    else if (k === "corner") { const l = await X.sync.subStat("corner", 30); b.innerHTML = l.length ? `<div class="td-n s-n">${nums(l.map((x) => [X.esc(x.name), `${x.u}명`, `${x.n}번`]))}</div>` : `<p class="muted">아직 기록이 없어요</p>`; }
    else if (k === "db") { const r = await X.sync.subStat("db"); b.innerHTML = `<p class="s-one">회원 기록은 없고 이름만 있어요</p>${(r.tables || []).map((x) => `<details class="s-tb"><summary>${X.esc(x.t)}</summary><small>${X.esc(x.c)}</small></details>`).join("")}<p class="aw-h">함수 ${(r.fns || []).length}개</p><p class="s-fn">${(r.fns || []).map(X.esc).join(" · ")}</p>`; }
    else if (k === "load") { const r = await X.sync.subStat("load"), d = new Date(r.since); b.innerHTML = `<p class="s-one">${d.getMonth() + 1}월 ${d.getDate()}일부터 · 7일 동안 기록을 정리하다 난 오류 ${r.err}번</p><div class="td-n s-n">${nums(r.top.map((x) => [X.esc(x.f), `${Number(x.c).toLocaleString()}번`, `평균 ${Number(x.ms)}ms`]))}</div>`; }
  } catch { delete el.dataset.ok; b.innerHTML = FAIL; }
}
function flowHtml(f) {
  const now = X.localDay() === f.day, sec = (t, body) => `<details class="fl-g"><summary><b>${t}</b></summary>${body}</details>`;
  return `<div class="aw-days"><button type="button" data-fd="-1">‹ 전날</button><button type="button" data-fd="0" aria-pressed="${now}">${now ? "오늘" : md(f.day)}</button>${now ? "" : `<button type="button" data-fd="1">다음날 ›</button>`}</div>
    <div class="adm-tiles aw-t s-t4"><div><b>${f.opened}</b><small>들어온 집<br>7일 ${f.opened7}</small></div><div><b>${f.rec}</b><small>기록한 집<br>7일 ${f.rec7}</small></div><div><b>${f.browse_n}</b><small>구경만 한 집</small></div><div><b>${f.newbie}</b><small>새 회원<br>7일</small></div></div>
    <div class="td-n s-n">${nums([["3~6일째 기록 없음", `${f.lapse3}명`], ["1주 넘게 기록 없음", `${f.lapse7}명`], ["7일 넘게 매일 기록", `${f.streak}명`], ["글", `${f.tot.blog + f.tot.post}개`], ["댓글", `${f.tot.cmt}개`], ["하트", `${f.tot.like}개`]])}</div>
    ${sec("많이 누른 메뉴", li(Object.entries(f.screens || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => [X.SCREEN_NM[k] || k, `${n}번`])))}${sec("여러 집이 기록한 책", li((f.books || []).map((x) => [x.t, `${x.n}집`])))}${sec("많이 본 블로그 글", li((f.blogs || []).map((x) => [x.t || "(제목 없음)", `${x.n}명`])))}`;
}
function menuHtml(st, d) {
  const by = new Map(st.items.map((x) => [x.item, x])), max = Math.max(1, ...st.items.map((x) => x.n));
  return `${days(d)}<p class="s-one">회원 ${st.users}명이 눌렀어요</p><table class="kg-tb mn-tb"><thead><tr><th>메뉴</th><th></th><th>횟수</th><th>회원</th></tr></thead>${X.MENU_GROUPS.map(([g, xs]) => `<tbody><tr class="mn-g"><th colspan="4">${g}</th></tr>${xs.map(([k, t]) => { const x = by.get(k) || { n: 0, u: 0 }; return `<tr class="${x.n ? "" : "z"}"><td>${t}</td><td class="mb"><i style="width:${(x.n / max) * 100}%"></i></td><td>${x.n.toLocaleString()}번</td><td>${x.u}명</td></tr>`; }).join("")}</tbody>`).join("")}</table>`;
}
const ASK = { app: { open: "이 팀방을 열까요?\n바로 회원들에게 보이고 모집이 시작돼요.\n\n신청한 분께 보일 한 줄 (비워도 돼요)", hold: "이 신청을 보류할까요?\n\n신청한 분께 보일 한 줄 (비워도 돼요)" } };
async function act(b) {
  const w = b.closest("[data-id]"), id = w.dataset.id, a = b.dataset.sa, v = b.dataset.v; let memo = "";
  if (a === "app") { memo = prompt(ASK.app[v], ""); if (memo === null) return; }
  else if (a === "rep" && v === "1" && !confirm("이 글을 숨길까요?\n다른 회원에게는 「숨긴 글이에요」라고 보여요. 운영자가 되돌릴 수 있어요.")) return;
  w.querySelectorAll("button").forEach((x) => { x.disabled = true; });
  try {
    const r = a === "app" ? await X.sync.subApp(id, v, memo.trim()) : a === "ar" ? await X.sync.subAr(id, v === "1") : a === "vd" ? await X.sync.subVd(id, v === "1") : await X.sync.subRep(w.dataset.k, id, v === "1");
    X.toast(a === "vd" && (r === "wait" || r === "differ") ? (r === "wait" ? "골랐어요. 관리자도 같게 고르면 끝나요" : "골랐어요. 관리자와 달라서 아직 안 바뀌었어요") : r === "ok" ? (a === "app" ? (v === "open" ? "팀방을 열었어요" : "보류했어요") : a === "rep" ? (v === "1" ? "글을 숨겼어요" : "신고를 정리했어요") : v === "1" ? "고쳤어요" : "그대로 두었어요") : r === "mine" ? "내가 쓴 글이나 신청은 운영자만 처리할 수 있어요" : r === "bad" ? "값이 이상해서 고치지 못했어요" : "이미 처리된 일이에요", 3000);
    if (r === "ok") X.changed(a); await load();
  } catch { X.toast("처리하지 못했어요. 인터넷 연결을 확인해 주세요"); w.querySelectorAll("button").forEach((x) => { x.disabled = false; }); }
}
function wire() {
  if (wired) return; wired = true; const P = $("subPage"), go = (f) => { P.close(); f(); };
  $("subClose").addEventListener("click", () => P.close());
  P.addEventListener("toggle", (e) => { const d = e.target; if (d.open && d.dataset?.sf) fill(d); }, true);
  P.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.id === "subJcF") jcMake(); });
  P.addEventListener("click", (e) => {
    if (e.target.closest(".s-vv")) { X.vvTap(e, load); return; }
    if (e.target.closest("#subJcList")) { X.jcTap(e, jcPaint); return; }
    const t = (s) => e.target.closest(s); let b;
    if ((b = t("[data-sa]"))) { act(b); return; }
    if ((b = t("[data-sq]"))) { go(() => X.openPost(b.dataset.sq)); return; }
    if ((b = t("[data-sv]"))) { const k = b.closest("[data-k]").dataset.k; go(() => X.view(k, b.dataset.sv)); return; }
    if ((b = t("[data-sd]"))) { fill(b.closest("[data-sf]"), +b.dataset.sd); return; }
    if ((b = t("[data-gmb]"))) { GM.b = +b.dataset.gmb; b.closest(".sf-b").innerHTML = X.gmHtml(GM.r, GM.d, GM.b); return; }
    if ((b = t("[data-gmd]"))) { fill(b.closest("[data-sf]"), +b.dataset.gmd); return; }
    if ((b = t("[data-fd]"))) { const v = +b.dataset.fd, z = new Date((FD || X.localDay()) + "T00:00:00"); z.setDate(z.getDate() + v); const k = X.localDay(z); FD = !v || k >= X.localDay() ? null : k; fill(b.closest("[data-sf]"), 1); return; }
    if ((b = t("[data-so]"))) { const k = b.dataset.so;
      if (k === "reg") go(X.reg); else if (k === "idea") X.openFb("부관리자 제안"); else if (k === "guide") { if (/^https:\/\//.test(H.guide)) open(H.guide, "_blank", "noopener"); } else open(`https://github.com/rawoonkwon-bot/kidsbook${k === "log" ? "/commits/main" : ""}`, "_blank", "noopener"); }
  });
}

// ---------- 운영자 화면의 「부관리자」 칸 ----------
const ACT = { hide: "글 숨김", keep: "신고 그대로 둠", ar: "AR 고침", ar_no: "AR 그대로", vd: "영상 단계 고침", vd_no: "영상 단계 그대로", app_open: "팀방 열기", app_hold: "팀방 보류", vv: "영상 단계 둘 다 승인", vv_no: "영상 단계 둘 다 안 쓰기", code: "승인코드 만듦", code_x: "승인코드 취소" };
let boxWired = false;
export async function paintSubAdmin(ctx, box) {
  X = ctx; const { esc, ago } = X;
  if (!boxWired) { boxWired = true; box.addEventListener("click", (e) => adminTap(e, box)); box.addEventListener("submit", (e) => { e.preventDefault(); find(box); }); }
  let r; try { r = await X.sync.adminSubList(); } catch { box.innerHTML = FAIL; return; }
  $("admSubSum").textContent = r.subs.length ? `${r.subs.length}명` : "아직 없어요";
  const val = (l) => (l.act.startsWith("ar") ? ` · ${l.data.was ?? "–"} → ${l.data.v}` : l.act === "vv" ? ` · V${l.data.v}` : l.act.startsWith("code") ? ` · ${esc(l.data.code)}` : l.act.startsWith("vd") ? ` · V${l.data.was ?? "–"} → V${l.data.v}` : "");
  box.innerHTML = `${r.subs.map((s) => row(esc(s.nick || "(별명 없음)"), `${ago(s.at)} 등록`, `<button type="button" class="s-b" data-soff="${esc(s.uid)}" data-nk="${esc(s.nick || "")}">빼기</button>`)).join("")}
    <form class="s-f"><input class="sub-input" id="admSubQ" type="search" placeholder="별명으로 찾기" autocomplete="off" aria-label="부관리자로 정할 회원 별명"><button class="s-b on">찾기</button></form><div id="admSubHit"></div>
    <p class="s-one">등록해도 알림은 안 가요. 그분이 앱을 다시 열면 설정에 「부관리자」가 보여요.</p>
    ${r.log.length ? `<h3 class="adm-h3">부관리자가 한 일</h3>${r.log.map((l) => row(`${ACT[l.act] || l.act}`, `${esc(X.plainText(l.label || ""))}${val(l)}<br>${esc(l.nick || "?")} · ${ago(l.at)}${l.undone_at ? " · 되돌림" : ""}`, !l.undone_at && ["hide", "ar", "vd", "vv"].includes(l.act) ? `<button type="button" class="s-b" data-sundo="${esc(l.id)}">되돌리기</button>` : "")).join("")}` : ""}`;
}
async function find(box) {
  const q = $("admSubQ").value.trim(), out = $("admSubHit"); if (!q) return; out.innerHTML = `<p class="muted">찾는 중…</p>`;
  try { const l = await X.sync.adminSubFind(q); out.innerHTML = l.map((x) => row(X.esc(x.nick), `${new Date(x.at).getMonth() + 1}/${new Date(x.at).getDate()} 가입`, `<button type="button" class="s-b on" data-son="${X.esc(x.uid)}" data-nk="${X.esc(x.nick)}">등록</button>`)).join("") || `<p class="muted">그 별명을 쓰는 회원이 없어요</p>`; } catch { out.innerHTML = FAIL; }
}
async function adminTap(e, box) {
  const on = e.target.closest("[data-son]"), off = e.target.closest("[data-soff]"), un = e.target.closest("[data-sundo]"), b = on || off || un; if (!b) return;
  if (!confirm(on ? `${b.dataset.nk}님을 부관리자로 등록할까요?` : off ? `${b.dataset.nk}님을 부관리자에서 뺄까요?` : "이 일을 되돌릴까요?")) return; b.disabled = true;
  try {
    if (un) { const r = await X.sync.adminSubUndo(un.dataset.sundo); X.toast(r === "ok" ? "되돌렸어요" : r === "changed" ? "그 뒤에 내용이 바뀌어서 되돌리지 않았어요" : "되돌릴 것이 없어요", 3000); X.changed("undo"); }
    else { await X.sync.adminSubSet((on || off).dataset.son || off.dataset.soff, !!on); X.toast(on ? "등록했어요" : "뺐어요"); }
    paintSubAdmin(X, box);
  } catch { X.toast("처리하지 못했어요. 인터넷 연결을 확인해 주세요"); b.disabled = false; }
}
