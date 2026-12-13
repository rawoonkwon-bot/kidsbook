// v371: 독후감 책장 — 아이별로 책마다 독후감·선생님 코멘트·사진·파일을 모아 둬요 (나만 보기)
// 글방 연결: 선생님이 만든 글방 코드로 아이를 연결하면, '글방 책' 표시한 책의 제목만 선생님이 볼 수 있어요
import { ico } from "./icons.js";
import { sbClient, myId, uploadPhoto, thumbUrls, photoUrls, deletePhotos, uploadFile, fileUrl, deleteFiles, FILE_TYPES, fileExt } from "./sync.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (id) => document.getElementById(id);
const ymLabel = (ym) => { const m = String(ym || "").match(/^(\d{4})-(\d{2})/); return m ? `${m[1]}년 ${+m[2]}월` : String(ym || ""); };
const thisYm = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const KIND = { kid: "독후감", teacher: "선생님 코멘트" };

let ctx = null, books = [], kidSel = null, q = "", tab = "book", flt = "all", draft = null, loadedFor = "";

// ---------- 화면 틀 (처음 열 때 한 번 만들어요) ----------
// v370: 아티팩트 "글방 책장" 모양 — 표지 깔린 판·분류 단추·해마다 묶기·번호·한 줄 소개·누르면 독후감이 펼쳐져요
const GCOL = { "세계 고전": "#E2D8EE", "한국 문학·청소년 소설": "#F3D2B0", "번역 청소년·현대 소설": "#CDE1EB", "비문학": "#D6E2CB", "신화": "#F8D3CE" };
function build() {
  if ($("esPage")) return;
  const css = document.createElement("style");
  css.textContent = `
#esPage .page-in{max-width:780px}
.es-tabs{display:flex;gap:20px;margin:0 2px}.es-tabs button{border:0;background:none;font:inherit;font-size:16px;font-weight:700;color:#9aa49c;padding:4px 0;border-bottom:2px solid transparent;cursor:pointer}.es-tabs button.on{color:var(--forest);border-color:var(--forest)}
.es-hero{position:relative;overflow:hidden;border-radius:20px;background:#DCE6D6;padding:14px}
.es-mos{position:absolute;inset:-10px;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px;opacity:.2;transform:rotate(-4deg) scale(1.08)}.es-mos img{width:100%;aspect-ratio:120/174;object-fit:cover;display:block}
.es-stats{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.es-stats div{background:rgba(251,249,244,.82);border-radius:14px;padding:9px 6px;text-align:center}
.es-stats b{display:block;font-size:22px;font-weight:800;line-height:1.15;color:#2A5A36}.es-stats span{font-size:12px;color:#4a6650}
.es-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:none}
.es-chip{flex:none;border:0;border-radius:999px;padding:8px 14px;min-height:38px;font:inherit;font-size:14px;font-weight:700;background:var(--card);color:var(--muted);box-shadow:var(--raise-s);cursor:pointer}.es-chip small{opacity:.75;margin-left:4px;font-weight:600}.es-chip[aria-pressed=true]{background:var(--forest);color:#F3EFE6}
.es-top-btns{display:flex;gap:8px;margin-left:auto}
.es-kids{display:flex;gap:8px;overflow-x:auto;padding:2px 0}
.es-yr{display:flex;align-items:center;gap:10px;margin:14px 2px 10px}.es-yr h3{margin:0;font-size:21px;color:var(--forest-d)}.es-yr span{background:var(--sage-l);color:var(--forest-d);border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700}
.es-bk{display:grid;grid-template-columns:72px minmax(0,1fr);gap:14px;margin:0 0 12px;padding:14px;border-radius:18px;background:var(--card);box-shadow:var(--raise)}
.es-bk.o{grid-template-columns:minmax(0,1fr)}
.es-cw{position:relative}
.es-cv{width:72px;aspect-ratio:120/174;object-fit:cover;border-radius:6px;background:var(--soft);display:block;box-shadow:0 2px 6px #0002}
.es-no{position:absolute;top:-6px;left:-6px;min-width:26px;height:26px;padding:0 6px;border-radius:999px;background:var(--forest);color:#F3EFE6;font-size:12.5px;font-weight:800;display:grid;place-items:center}
.es-bk.o .es-no{position:static;display:inline-grid;margin-right:8px;vertical-align:2px}
.es-bk h4{margin:0;font-size:18px;line-height:1.3}
.es-meta{display:flex;flex-wrap:wrap;gap:4px 8px;margin-top:5px;font-size:14px;color:var(--muted);align-items:center}
.es-tg{background:var(--c,#E2D8EE);color:#2a2a24;border-radius:999px;padding:1px 9px;font-size:12.5px;font-weight:700}
.es-gl{background:#E1EEDF;color:#2A5A36;border-radius:999px;padding:1px 9px;font-size:12.5px;font-weight:700}
.es-desc{margin:7px 0 0;font-size:15.5px;line-height:1.6}
.es-bn{margin:8px 0 0;font-size:14.5px;color:var(--muted);background:var(--soft);border-radius:12px;padding:7px 11px;line-height:1.55}
.es-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center}
.es-open{border:0;background:var(--forest);color:#F3EFE6;border-radius:999px;padding:9px 16px;min-height:42px;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer}.es-open[aria-expanded=true]{background:var(--sage-l);color:var(--forest-d)}
.es-ed{border:0;background:none;color:var(--muted);padding:8px 6px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.es-ess{grid-column:1/-1}
.es-fab{position:sticky;bottom:calc(14px + env(safe-area-inset-bottom));margin:6px 0 0 auto;display:block;border:0;border-radius:999px;background:var(--forest);color:#F3EFE6;font:inherit;font-weight:800;padding:13px 20px;box-shadow:0 6px 16px rgba(0,0,0,.2);cursor:pointer}
.es-empty{color:var(--muted);text-align:center;padding:30px 10px;line-height:1.7}
.es-pc{border-radius:16px;padding:16px 18px;margin:10px 0 0;background:var(--bg);box-shadow:var(--inset)}
.es-pc h5{margin:0 0 8px;font-size:14px;font-weight:800;color:var(--forest-d)}.es-pc p{margin:0;white-space:pre-wrap;line-height:1.85;font-size:16px}
.es-pc.t{background:#E1EEDF;box-shadow:none}.es-pc.t h5{color:#2A5A36}.es-pc.t p{font-size:15px;line-height:1.7}
.es-ph{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}.es-ph img{width:78px;height:78px;object-fit:cover;border-radius:10px;cursor:pointer;background:var(--soft)}
.es-btn .ico,.es-file .ico{width:17px;height:17px;flex:none;margin-right:5px;vertical-align:-3px}.es-btn.sm{display:inline-flex;align-items:center}
.es-file{display:inline-flex;gap:6px;align-items:center;border:0;border-radius:10px;padding:7px 10px;background:var(--soft);font:inherit;font-size:13.5px;margin:8px 6px 0 0;cursor:pointer;color:var(--ink)}
.es-f{margin:0 0 14px}.es-f>label,.es-f>b{display:block;font-weight:800;font-size:13.5px;color:var(--forest-d);margin-bottom:6px}
.es-in{width:100%;font:inherit;font-size:16px;border:0;border-radius:12px;padding:10px 12px;background:var(--card);color:var(--ink);box-shadow:var(--inset)}
textarea.es-in{min-height:140px;line-height:1.7;resize:vertical}textarea.es-in.sh{min-height:70px}
input[type=month].es-in{-webkit-appearance:none;appearance:none;display:block;min-width:0;max-width:100%;min-height:44px;text-align:left}input[type=month].es-in::-webkit-date-and-time-value{text-align:left}#esEdit .page-in{overflow-x:hidden;max-width:780px}@media(min-width:620px){textarea.es-in{min-height:320px}textarea.es-in.sh{min-height:70px}}
.es-pick{display:flex;gap:10px;align-items:center;border-radius:14px;padding:8px;background:var(--card);box-shadow:var(--raise-s)}.es-pick .es-cv{width:42px}
.es-res{display:grid;gap:6px;margin-top:8px;max-height:46vh;overflow:auto}.es-res button{display:flex;gap:10px;align-items:center;text-align:left;border:0;border-radius:12px;padding:6px;background:var(--card);font:inherit;color:var(--ink);cursor:pointer}.es-res .es-cv{width:36px}
.es-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.es-btn{border:0;border-radius:999px;padding:11px 18px;font:inherit;font-weight:800;cursor:pointer;background:var(--card);color:var(--forest-d);box-shadow:var(--raise-s)}.es-btn.dk{background:var(--forest);color:#F3EFE6;box-shadow:none}.es-btn.sm{padding:7px 12px;font-size:13px}.es-btn.red{color:#B4552B}
.es-piece{border-radius:14px;padding:10px;margin-bottom:10px;background:var(--soft)}.es-piece .es-row{margin-bottom:6px}.es-piece input.es-in{padding:7px 10px;font-size:14.5px}
.es-tog{display:flex;align-items:center;gap:10px;font-weight:700;font-size:14.5px}.es-tog input{width:22px;height:22px;accent-color:var(--forest)}
.es-note{font-size:12.5px;color:var(--muted);margin:4px 0 0;line-height:1.5}
.es-gb{border-radius:16px;background:var(--card);box-shadow:var(--raise-s);padding:14px;margin:0 0 12px}.es-gb h4{margin:0 0 8px;font-size:15px;color:var(--forest-d)}
.es-code{font-size:22px;font-weight:800;letter-spacing:.06em;color:var(--forest-d)}
.es-st{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line);font-size:14px}
.es-hit{padding:8px 0;border-bottom:1px solid var(--line)}.es-hit b{font-size:14.5px}.es-hit small{display:block;color:var(--muted);font-size:12.5px}
.es-wr{border-bottom:1px solid var(--line);padding:6px 0}.es-wr summary{cursor:pointer;font-size:14.5px}.es-wr summary small{color:var(--muted);margin-left:6px}.es-wr p{white-space:pre-wrap;line-height:1.8;font-size:14.5px;margin:8px 0 4px}
@media(min-width:620px){.es-bk{grid-template-columns:84px minmax(0,1fr)}.es-cv{width:84px}.es-ess{grid-column:2/-1}.es-stats b{font-size:26px}}`;
  document.head.appendChild(css);
  const top = (id, title, extra = "") => `<div class="page-top"><button type="button" class="x-btn" data-x="${id}" aria-label="닫기">✕</button>${extra}</div><h2 class="page-title">${title}</h2>`;
  document.body.insertAdjacentHTML("beforeend", `
<dialog id="esPage" class="page"><div class="page-in">
 ${top("esPage", "독후감 책장", `<span class="es-top-btns"><button type="button" class="es-chip" id="esGbBtn">글방</button></span>`)}
 <div class="es-kids" id="esKids"></div>
 <div class="es-tabs" id="esTabs"><button type="button" data-t="book" class="on">책</button><button type="button" data-t="other">다른 글</button></div>
 <section class="es-hero"><div class="es-mos" id="esMos" aria-hidden="true"></div><div class="es-stats" id="esSum"></div></section>
 <div class="es-chips" id="esChips"></div>
 <input type="search" class="rec-q" id="esQ" placeholder="제목·지은이로 찾기" aria-label="제목·지은이로 찾기" autocomplete="off">
 <div id="esList"></div>
 <button type="button" class="es-fab" id="esAdd">＋ 독후감 쓰기</button>
</div></dialog>
<dialog id="esEdit" class="page"><div class="page-in">${top("esEdit", "독후감 쓰기")}<div id="esEditBody"></div></div></dialog>
<dialog id="esGb" class="page"><div class="page-in">${top("esGb", "글방")}<div id="esGbBody"></div></div></dialog>`);
  document.addEventListener("click", (e) => { const x = e.target.closest("[data-x]"); if (x && x.dataset.x.startsWith("es")) $(x.dataset.x).close(); });
  $("esKids").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; kidSel = b.dataset.k; ctx.setKid?.(kidSel); flt = "all"; renderList(); });
  $("esTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (!b || b.dataset.t === tab) return; tab = b.dataset.t; flt = "all"; renderList(); });
  $("esChips").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; flt = b.dataset.f; renderList(); });
  $("esQ").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); renderList(); });
  $("esList").addEventListener("click", (e) => {
    const op = e.target.closest("[data-op]"); if (op) { toggleEss(op); return; }
    const ed = e.target.closest("[data-ed]"); if (ed) openEdit(books.find((b) => b.id === ed.dataset.ed) || null);
  });
  $("esAdd").addEventListener("click", () => openEdit(null));
  $("esGbBtn").addEventListener("click", openGb);
}

// ---------- 불러오기 ----------
async function load(force) {
  const me = myId();
  if (!me) { books = []; return; }
  if (!force && loadedFor === me) return;
  const c = await sbClient();
  const { data, error } = await c.from("essay_books").select("*").eq("user_id", me);
  if (error) throw error;
  books = data || []; sortBooks(); loadedFor = me;
}
// 읽은 순서대로 (오래된 것부터) — 날짜 모르는 글은 맨 뒤
const sortBooks = () => books.sort((a, b) => (String(a.ym || "9999").localeCompare(String(b.ym || "9999"))) || (a.ord ?? 0) - (b.ord ?? 0) || String(a.created_at || "").localeCompare(String(b.created_at || "")));
const kindOf = (b) => b.kind || "book";
const kidBooks = () => books.filter((b) => b.kid === kidSel && kindOf(b) === tab);
const kidPieces = (b, k) => (b.pieces || []).filter((p) => p.k === k && String(p.x || "").trim()).length;
const yrOf = (b) => String(b.ym || "").slice(0, 4);
const ymText = (b) => (String(b.ym || "").slice(0, 7) ? ymLabel(String(b.ym).slice(0, 7)) + (b.approx ? " 쯤" : "") : "");

// ---------- 책장 목록 ----------
function cardHtml(b, n) {
  const pcs = (b.pieces || []).filter((p) => String(p.x || "").trim());
  const ne = kidPieces(b, "kid"), np = (b.photos || []).length + (b.files || []).length;
  const other = kindOf(b) === "other";
  const has = pcs.length || np;
  const lbl = other ? "글 보기" : "독후감 보기";
  const tag = b.cat || b.grp;
  return `<article class="es-bk${other ? " o" : ""}">
  ${other ? "" : `<div class="es-cw">${b.cover ? `<img class="es-cv" src="${esc(b.cover)}" alt="${esc(b.title)} 표지" loading="lazy">` : `<span class="es-cv"></span>`}<span class="es-no">${n}</span></div>`}
  <div><h4>${other ? `<span class="es-no">${n}</span>` : ""}${esc(b.title)}</h4>
   <div class="es-meta">${other ? `<span>${esc(pcs[0]?.l || "")}</span>` : `${b.authors ? `<span>${esc(b.authors)}</span>` : ""}${tag ? `<span class="es-tg" style="--c:${GCOL[b.grp] || "#E8E1D3"}">${esc(tag)}</span>` : ""}<span>${esc(ymText(b))}</span>`}${b.glbang ? `<span class="es-gl">글방</span>` : ""}</div>
   ${b.descr ? `<p class="es-desc">${esc(b.descr)}</p>` : ""}
   ${b.note ? `<p class="es-bn">${esc(b.note)}</p>` : ""}
   <div class="es-acts">${has ? `<button type="button" class="es-open" data-op="${esc(b.id)}" data-l="${lbl}${ne > 1 ? ` (${ne}편)` : ""}" aria-expanded="false">${lbl}${ne > 1 ? ` (${ne}편)` : ""}</button>` : ""}<button type="button" class="es-ed" data-ed="${esc(b.id)}">${pcs.length ? "고치기" : other ? "쓰기" : "독후감 쓰기"}</button></div>
  </div>
  <div class="es-ess" id="ess_${esc(b.id)}" hidden></div></article>`;
}
async function toggleEss(btn) {
  const b = books.find((x) => x.id === btn.dataset.op); if (!b) return;
  const box = $(`ess_${b.id}`); const open = btn.getAttribute("aria-expanded") !== "true";
  btn.setAttribute("aria-expanded", open); box.hidden = !open; btn.textContent = open ? "접기" : btn.dataset.l;
  if (!open || box.dataset.done) return;
  box.dataset.done = "1";
  const pcs = (b.pieces || []).filter((p) => String(p.x || "").trim());
  box.innerHTML = pcs.map((p) => `<section class="es-pc${p.k === "teacher" ? " t" : ""}"><h5>${esc(p.l || KIND[p.k] || "")}</h5><p>${esc(p.x)}</p></section>`).join("")
    + ((b.photos || []).length ? `<div class="es-ph"></div>` : "")
    + ((b.files || []).length ? `<div>${b.files.map((f, i) => `<button type="button" class="es-file" data-fi="${i}">${ico("paperclip")}${esc(f.name)}</button>`).join("")}</div>` : "");
  box.querySelectorAll("[data-fi]").forEach((bt) => bt.addEventListener("click", async () => {
    const f = b.files[+bt.dataset.fi]; try { location.href = await fileUrl(f.path, f.name); } catch { alert("파일을 못 받았어요."); }
  }));
  if ((b.photos || []).length) {
    const ph = box.querySelector(".es-ph"); const th = await thumbUrls(b.photos);
    ph.innerHTML = th.map((u, i) => `<img src="${esc(u)}" alt="첨부 사진" data-pi="${i}">`).join("");
    ph.onclick = async (e) => { const im = e.target.closest("[data-pi]"); if (!im) return; const [u] = await photoUrls([b.photos[+im.dataset.pi]]); if (u) window.open(u, "_blank"); };
  }
}
function renderList() {
  const kids = (ctx.kids() || []).filter((k) => !k.adult);
  if (!kids.some((k) => k.id === kidSel)) kidSel = kids[0]?.id || null;
  const nick = kids.find((k) => k.id === kidSel)?.nick || "";
  $("esPage").querySelector(".page-title").textContent = nick ? `${nick}의 독후감 책장` : "독후감 책장";
  $("esKids").innerHTML = kids.length > 1 ? kids.map((k) => `<button type="button" class="kid${k.id === kidSel ? " on" : ""}" data-k="${esc(k.id)}">${esc(k.nick)}</button>`).join("") : "";
  $("esTabs").querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === tab));
  $("esAdd").textContent = tab === "other" ? "＋ 글 쓰기" : "＋ 독후감 쓰기";
  const mine = kidBooks(), ot = tab === "other";
  const withEs = mine.filter((b) => kidPieces(b, "kid")), nEs = mine.reduce((s, b) => s + kidPieces(b, "kid"), 0);
  const covs = mine.map((b) => b.cover).filter(Boolean);
  $("esMos").innerHTML = covs.length ? covs.concat(covs, covs).slice(0, 96).map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("") : "";
  $("esSum").innerHTML = ot
    ? `<div><b>${mine.length}편</b><span>쓴 글</span></div><div><b>${mine.filter((b) => b.glbang).length}편</b><span>선생님께 보임</span></div><div><b>${mine.filter((b) => kidPieces(b, "teacher")).length}편</b><span>선생님 코멘트</span></div>`
    : `<div><b>${mine.length}권</b><span>읽은 책</span></div><div><b>${withEs.length}권</b><span>독후감 있음</span></div><div><b>${nEs}편</b><span>${esc(nick || "아이")}의 글</span></div>`;
  // 분류 단추: 전체 · 독후감 있는 책 · 책에 적힌 분류들
  const gs = [...new Set(mine.map((b) => b.grp).filter(Boolean))].sort((a, b) => Object.keys(GCOL).indexOf(a) - Object.keys(GCOL).indexOf(b));
  const chips = ot ? [] : [["all", "전체", mine.length], ["essay", "독후감 있는 책", withEs.length], ...gs.map((g) => [g, g, mine.filter((b) => b.grp === g).length])];
  if (!chips.some((c) => c[0] === flt)) flt = "all";
  $("esChips").hidden = !chips.length;
  $("esChips").innerHTML = chips.map(([k, l, n]) => `<button type="button" class="es-chip" data-f="${esc(k)}" aria-pressed="${k === flt}">${esc(l)}<small>${n}</small></button>`).join("");
  if (!myId()) { $("esList").innerHTML = `<p class="es-empty">로그인하면 독후감 책장을 쓸 수 있어요.</p>`; return; }
  if (!kidSel) { $("esList").innerHTML = `<p class="es-empty">설정에서 아이를 먼저 더해 주세요.</p>`; return; }
  const num = new Map(mine.map((b, i) => [b.id, i + 1]));
  const list = mine.filter((b) => (flt === "all" || (flt === "essay" ? kidPieces(b, "kid") : b.grp === flt)) && (!q || `${b.title} ${b.authors || ""}`.toLowerCase().includes(q)));
  if (!list.length) { $("esList").innerHTML = `<p class="es-empty">${q || flt !== "all" ? "찾는 글이 없어요." : ot ? "아직 쓴 글이 없어요.<br>책 없이 쓴 시·산문·소설을 여기 모아요." : "아직 독후감이 없어요.<br>아래 <b>＋ 독후감 쓰기</b>로 첫 책을 넣어 보세요."}</p>`; return; }
  let out = "", yr = null;
  for (const b of list) {
    const y = yrOf(b);
    if (y !== yr) { yr = y; out += `<div class="es-yr"><h3>${y ? `${y}년` : "날짜 모름"}</h3><span>${list.filter((x) => yrOf(x) === y).length}${ot ? "편" : "권"}</span></div>`; }
    out += cardHtml(b, num.get(b.id));
  }
  $("esList").innerHTML = out;
}

// focus: 책 기록에서 "독후감" 단추로 들어오면 그 책을 바로 펼치거나 새로 써요
export const esStale = () => { loadedFor = ""; }; // v389: 글방쪽지 아이 글이 책장 '다른 글'에 들어가면 다시 불러오게
export async function openShelf(c, focus = null) {
  ctx = c; build();
  kidSel = focus?.kid || c.activeKid?.() || kidSel;
  if (focus) { tab = "book"; flt = "all"; q = ""; $("esQ").value = ""; }
  $("esList").innerHTML = `<p class="es-empty">책장을 꺼내는 중…</p>`;
  $("esPage").showModal(); $("esPage").scrollTop = 0;
  renderList();
  try { await load(); renderList(); } catch { $("esList").innerHTML = `<p class="es-empty">책장을 못 불러왔어요. 인터넷 연결을 확인해 주세요.</p>`; return; }
  if (!focus) return;
  const norm = (s) => String(s || "").replace(/\s/g, "");
  const hit = books.find((b) => b.kid === kidSel && kindOf(b) === "book" && ((focus.isbn && b.isbn === focus.isbn) || norm(b.title) === norm(focus.title)));
  if (hit) { const bt = document.querySelector(`[data-op="${CSS.escape(hit.id)}"]`); if (bt) { bt.scrollIntoView({ block: "center" }); toggleEss(bt); } else openEdit(hit); }
  else { openEdit(null); Object.assign(draft, { title: focus.title || "", authors: focus.authors || "", publisher: focus.publisher || "", cover: focus.cover || "", isbn: focus.isbn || "" }); renderEdit(); }
}

// ---------- 쓰기 · 고치기 ----------
function openEdit(b) {
  if (!myId()) { alert("로그인하면 쓸 수 있어요."); return; }
  draft = b ? JSON.parse(JSON.stringify(b)) : { kind: tab, kid: kidSel, title: "", authors: "", publisher: "", cover: "", isbn: "", ym: thisYm(), approx: false, glbang: false, pieces: [{ k: "kid", l: tab === "other" ? "글" : "독후감", x: "" }], photos: [], files: [], note: "" };
  draft._newPhotos = []; draft._newFiles = []; draft._delPhotos = []; draft._delFiles = [];
  draft.kind = draft.kind || "book";
  const ot = draft.kind === "other";
  $("esEdit").querySelector(".page-title").textContent = ot ? (b ? "글 고치기" : "글 쓰기") : b ? "독후감 고치기" : "독후감 쓰기";
  renderEdit(); $("esEdit").showModal(); $("esEdit").scrollTop = 0;
}
function bookPicked() {
  return draft.title ? `<div class="es-pick">${draft.cover ? `<img class="es-cv" src="${esc(draft.cover)}" alt="">` : `<span class="es-cv"></span>`}<div><b>${esc(draft.title)}</b><div class="es-note">${esc([draft.authors, draft.publisher].filter(Boolean).join(" · "))}</div></div><button type="button" class="es-btn sm" id="esRepick" style="margin-left:auto">바꾸기</button></div>` : "";
}
function renderEdit() {
  const recs = (ctx.records?.() || []).filter((r) => r.kid === draft.kid && r.title).slice(0, 60);
  const ot = draft.kind === "other";
  $("esEditBody").innerHTML = `
  ${ot ? `<div class="es-f"><label for="esTi">제목</label><input class="es-in" id="esTi" value="${esc(draft.title)}" placeholder="글 제목" maxlength="200"></div>` : `<div class="es-f"><b>책</b>${draft.title ? bookPicked() : `
   <input class="es-in" id="esBq" type="search" placeholder="책 제목·지은이로 검색" autocomplete="off" enterkeyhint="search">
   <div class="es-res" id="esRes">${recs.length ? `<p class="es-note">이 아이가 기록한 책에서 고르거나, 위에서 검색해요.</p>${recs.map((r, i) => `<button type="button" data-ri="${i}">${r.cover ? `<img class="es-cv" src="${esc(r.cover)}" alt="">` : `<span class="es-cv"></span>`}<span><b>${esc(r.title)}</b><div class="es-note">${esc(r.authors || "")}</div></span></button>`).join("")}` : ""}</div>`}
  </div>`}
  ${ot ? "" : `<div class="es-f"><label for="esDs">한 줄 소개</label><textarea class="es-in sh" id="esDs" placeholder="어떤 이야기인지 한두 줄로">${esc(draft.descr || "")}</textarea></div>
  <div class="es-f"><label for="esGr">분류</label><select class="es-in" id="esGr"><option value="">고르지 않음</option>${Object.keys(GCOL).map((g) => `<option${g === draft.grp ? " selected" : ""}>${g}</option>`).join("")}</select></div>`}
  <div class="es-f"><label for="esYm">${ot ? "쓴 달" : "읽은 달"}</label><input class="es-in" id="esYm" type="month" value="${esc(String(draft.ym).slice(0, 7))}"></div>
  <div class="es-f"><label class="es-tog"><input type="checkbox" id="esGlb"${draft.glbang ? " checked" : ""}> ${ot ? "글방 선생님께 보이기" : "글방 책이에요"}</label><p class="es-note">${ot ? "켜 두면 연결한 글방 선생님이 <b>글 내용까지</b> 읽을 수 있어요." : "켜 두면 연결한 글방 선생님이 <b>책 제목만</b> 볼 수 있어요. 독후감 내용은 안 보여요."}</p></div>
  <div class="es-f"><b>글</b><div id="esPcs">${draft.pieces.map((p, i) => `
   <div class="es-piece"><div class="es-row"><input class="es-in" data-pl="${i}" value="${esc(p.l || KIND[p.k])}" aria-label="글 이름" style="flex:1"><button type="button" class="es-btn sm red" data-pd="${i}">지우기</button></div>
   <textarea class="es-in" data-px="${i}" placeholder="${p.k === "teacher" ? "선생님 코멘트를 옮겨 적어요" : ot ? "글을 써요" : "독후감을 써요"}">${esc(p.x)}</textarea></div>`).join("")}</div>
   <div class="es-row"><button type="button" class="es-btn sm" data-padd="kid">＋ ${ot ? "글" : "독후감"} · 고쳐 쓴 글</button><button type="button" class="es-btn sm" data-padd="teacher">＋ 선생님 코멘트</button></div></div>
  <div class="es-f"><b>사진 · 파일</b>
   <div class="es-ph" id="esEPh"></div>
   <div>${draft.files.map((f, i) => `<span class="es-file">${ico("paperclip")}${esc(f.name)} <button type="button" class="es-btn sm red" data-fd="${i}">✕</button></span>`).join("")}${draft._newFiles.map((f) => `<span class="es-file">${ico("paperclip")}${esc(f.name)} (새로)</span>`).join("")}</div>
   <div class="es-row"><label class="es-btn sm">${ico("camera")}사진 더하기<input type="file" id="esPhIn" accept="image/*" multiple hidden></label><label class="es-btn sm">${ico("paperclip")}파일 더하기<input type="file" id="esFiIn" accept="${Object.keys(FILE_TYPES).map((x) => "." + x).join(",")}" multiple hidden></label></div>
   <p class="es-note">사진과 파일도 나만 볼 수 있어요.</p></div>
  <div class="es-row" style="margin:18px 0 30px">${draft.id ? `<button type="button" class="es-btn red" id="esDel">${ot ? "글 지우기" : "책장에서 빼기"}</button>` : ""}<span style="flex:1"></span><button type="button" class="es-btn" data-x="esEdit">취소</button><button type="button" class="es-btn dk" id="esSave">저장</button></div>`;
  wireEdit(recs);
  showEditPhotos();
}
async function showEditPhotos() {
  const box = $("esEPh"); if (!box) return;
  const olds = draft.photos.filter((p) => !draft._delPhotos.includes(p));
  const th = olds.length ? await thumbUrls(olds) : [];
  box.innerHTML = olds.map((p, i) => `<span style="position:relative"><img src="${esc(th[i] || "")}" alt=""><button type="button" class="es-btn sm red" data-phd="${esc(p)}" style="position:absolute;top:-6px;right:-6px;padding:2px 7px">✕</button></span>`).join("")
    + draft._newPhotos.map((f) => `<img src="${esc(f.url)}" alt="">`).join("");
  box.querySelectorAll("[data-phd]").forEach((bt) => bt.addEventListener("click", () => { draft._delPhotos.push(bt.dataset.phd); showEditPhotos(); }));
}
function keepTyping() {
  const ym = $("esYm")?.value; if (ym) draft.ym = ym;
  if ($("esTi")) draft.title = $("esTi").value;
  if ($("esDs")) draft.descr = $("esDs").value;
  if ($("esGr")) { if (draft.grp !== $("esGr").value) draft.cat = ""; draft.grp = $("esGr").value; }
  draft.glbang = !!$("esGlb")?.checked;
  document.querySelectorAll("[data-pl]").forEach((el) => { draft.pieces[+el.dataset.pl].l = el.value; });
  document.querySelectorAll("[data-px]").forEach((el) => { draft.pieces[+el.dataset.px].x = el.value; });
}
function wireEdit(recs) {
  const body = $("esEditBody");
  const pick = (r) => { keepTyping(); Object.assign(draft, { title: r.title || "", authors: Array.isArray(r.authors) ? r.authors.join(", ") : r.authors || "", publisher: r.publisher || "", cover: r.cover || "", isbn: r.isbn || "" }); renderEdit(); };
  $("esRepick")?.addEventListener("click", () => { keepTyping(); draft.title = ""; renderEdit(); });
  body.querySelectorAll("[data-ri]").forEach((bt) => bt.addEventListener("click", () => pick(recs[+bt.dataset.ri])));
  const bq = $("esBq");
  if (bq) {
    let t = 0;
    bq.addEventListener("input", () => {
      clearTimeout(t); const v = bq.value.trim(); if (v.length < 2) return;
      t = setTimeout(async () => {
        $("esRes").innerHTML = `<p class="es-note">찾는 중…</p>`;
        try {
          const j = await (await fetch(`/api/search?q=${encodeURIComponent(v)}`)).json();
          const rs = (j.results || []).slice(0, 15);
          $("esRes").innerHTML = rs.length ? rs.map((r, i) => `<button type="button" data-si="${i}">${r.cover ? `<img class="es-cv" src="${esc(r.cover)}" alt="">` : `<span class="es-cv"></span>`}<span><b>${esc(r.title)}</b><div class="es-note">${esc([(r.authors || []).join ? r.authors.join(", ") : r.authors, r.publisher].filter(Boolean).join(" · "))}</div></span></button>`).join("")
            + `<button type="button" data-own="1"><span class="es-cv"></span><span><b>“${esc(v)}” 그대로 넣기</b><div class="es-note">검색에 없는 책</div></span></button>` : `<button type="button" data-own="1"><span class="es-cv"></span><span><b>“${esc(v)}” 그대로 넣기</b><div class="es-note">검색에 없는 책</div></span></button>`;
          $("esRes").querySelectorAll("[data-si]").forEach((b2) => b2.addEventListener("click", () => pick(rs[+b2.dataset.si])));
          $("esRes").querySelector("[data-own]")?.addEventListener("click", () => pick({ title: v }));
        } catch { $("esRes").innerHTML = `<p class="es-note">검색이 안 돼요. 인터넷 연결을 확인해 주세요.</p>`; }
      }, 350);
    });
  }
  body.querySelectorAll("[data-pd]").forEach((bt) => bt.addEventListener("click", () => { keepTyping(); draft.pieces.splice(+bt.dataset.pd, 1); renderEdit(); }));
  body.querySelectorAll("[data-padd]").forEach((bt) => bt.addEventListener("click", () => {
    keepTyping(); const k = bt.dataset.padd;
    draft.pieces.push({ k, l: k === "teacher" ? "선생님 코멘트" : draft.pieces.some((p) => p.k === "kid") ? "고쳐 쓴 글" : draft.kind === "other" ? "글" : "독후감", x: "" }); renderEdit();
  }));
  body.querySelectorAll("[data-fd]").forEach((bt) => bt.addEventListener("click", () => { keepTyping(); draft._delFiles.push(draft.files[+bt.dataset.fd]); draft.files.splice(+bt.dataset.fd, 1); renderEdit(); }));
  $("esPhIn").addEventListener("change", (e) => { keepTyping(); for (const f of e.target.files) draft._newPhotos.push({ file: f, url: URL.createObjectURL(f) }); showEditPhotos(); });
  $("esFiIn").addEventListener("change", (e) => {
    keepTyping();
    for (const f of e.target.files) { if (!FILE_TYPES[fileExt(f.name)]) { alert(`${f.name}: 올릴 수 없는 파일이에요 (pdf·한글·워드·엑셀·파워포인트·txt)`); continue; } if (f.size > 20 * 1024 * 1024) { alert(`${f.name}: 20MB보다 커요`); continue; } draft._newFiles.push(f); }
    renderEdit();
  });
  $("esSave").addEventListener("click", save);
  $("esDel")?.addEventListener("click", del);
}
// 사진 줄이기 (긴 쪽 1600px 원본 + 320px 미리보기)
async function shrink(file, max, type = "image/jpeg", qty = 0.85) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
  return await new Promise((r) => cv.toBlob((b) => r(b || file), type, qty));
}
async function save() {
  keepTyping();
  if (!draft.title.trim()) { alert(draft.kind === "other" ? "제목을 써 주세요." : "책을 먼저 골라 주세요."); return; }
  const btn = $("esSave"); btn.disabled = true; btn.textContent = "저장하는 중…";
  try {
    const photos = draft.photos.filter((p) => !draft._delPhotos.includes(p));
    for (const np of draft._newPhotos) photos.push(await uploadPhoto(await shrink(np.file, 1600), "private", await shrink(np.file, 320, "image/webp", 0.8)));
    const files = [...draft.files];
    for (const f of draft._newFiles) files.push({ path: await uploadFile(f, "private"), name: f.name });
    const row = { kind: draft.kind || "book", kid: draft.kid, isbn: draft.isbn || null, title: draft.title.trim(), authors: draft.authors || null, publisher: draft.publisher || null, cover: draft.cover || null,
      ym: draft.ym != null ? draft.ym : thisYm(), approx: !!draft.approx, glbang: !!draft.glbang, note: draft.note || null, descr: (draft.descr || "").trim() || null, grp: draft.grp || null, cat: draft.cat || draft.grp || null,
      pieces: draft.pieces.filter((p) => String(p.x || "").trim()).map((p) => ({ k: p.k, l: (p.l || KIND[p.k]).trim(), x: p.x })), photos, files, updated_at: new Date().toISOString() };
    const c = await sbClient();
    const res = draft.id ? await c.from("essay_books").update(row).eq("id", draft.id).select().single() : await c.from("essay_books").insert(row).select().single();
    if (res.error) throw res.error;
    if (draft._delPhotos.length) deletePhotos(draft._delPhotos);
    if (draft._delFiles.length) deleteFiles(draft._delFiles.map((f) => f.path));
    const i = books.findIndex((b) => b.id === res.data.id);
    if (i >= 0) books[i] = res.data; else books.unshift(res.data);
    sortBooks();
    tab = kindOf(res.data); $("esEdit").close(); renderList();
    const bt = document.querySelector(`[data-op="${CSS.escape(res.data.id)}"]`); if (bt) { bt.scrollIntoView({ block: "center" }); toggleEss(bt); }
  } catch (e) { alert("저장을 못 했어요. 인터넷 연결을 확인하고 다시 해 주세요."); btn.disabled = false; btn.textContent = "저장"; }
}
async function del() {
  if (!confirm(draft.kind === "other" ? `「${draft.title}」 글을 지울까요? 사진과 파일도 함께 지워져요.` : `「${draft.title}」을(를) 책장에서 뺄까요? 쓴 글과 사진도 함께 지워져요.`)) return;
  try {
    const c = await sbClient(); const { error } = await c.from("essay_books").delete().eq("id", draft.id); if (error) throw error;
    deletePhotos(draft.photos || []); deleteFiles((draft.files || []).map((f) => f.path));
    books = books.filter((b) => b.id !== draft.id); $("esEdit").close(); renderList();
  } catch { alert("못 뺐어요. 다시 해 주세요."); }
}

// ---------- 글방 (엄마: 아이 연결 · 선생님: 내 글방) ----------
let gbRooms = [], gbBooks = {}, gbQ = "";
async function openGb() {
  $("esGbBody").innerHTML = `<p class="es-empty">불러오는 중…</p>`;
  $("esGb").showModal();
  await renderGb();
}
async function renderGb() {
  const c = await sbClient();
  const [links, rooms] = await Promise.all([c.rpc("glbang_links"), c.from("glbang_rooms").select("id,name,code,created_at").eq("teacher_id", myId()).order("created_at")]);
  gbRooms = rooms.data || [];
  const kids = (ctx.kids() || []).filter((k) => !k.adult);
  const L = links.data || [];
  let h = `<div class="es-gb"><h4>우리 아이 글방 연결</h4>
   ${L.length ? L.map((l) => `<div class="es-st"><span><b>${esc(l.kid_name)}</b> → ${esc(l.room_name)}</span><button type="button" class="es-btn sm red" data-unl="${esc(l.room_id)}|${esc(l.kid)}">연결 끊기</button></div>`).join("") : `<p class="es-note">아직 연결한 글방이 없어요.</p>`}
   <div class="es-row" style="margin-top:10px"><select class="es-in" id="gbKid" style="flex:1">${kids.map((k) => `<option value="${esc(k.id)}"${k.id === kidSel ? " selected" : ""}>${esc(k.nick)}</option>`).join("")}</select><input class="es-in" id="gbCode" placeholder="GB-1234" style="flex:1" autocapitalize="characters"><button type="button" class="es-btn dk sm" id="gbJoin">연결</button></div>
   <p class="es-note">글방 선생님께 받은 코드를 넣어요. 연결하면 <b>글방 책</b>으로 표시한 책은 <b>제목만</b>, <b>다른 글</b>에서 "글방 선생님께 보이기"를 켠 글은 <b>내용까지</b> 선생님이 볼 수 있어요.</p></div>`;
  h += gbRooms.length ? gbRooms.map((r) => `<div class="es-gb"><h4>내 글방 · ${esc(r.name)}</h4><p class="es-note">학부모에게 알려 줄 코드</p><div class="es-code">${esc(r.code)}</div><div id="gbSt_${esc(r.id)}" style="margin-top:10px"></div>
    <input class="es-in" data-gbq="${esc(r.id)}" placeholder="책 제목으로 찾기 — 이 책 읽은 학생" style="margin-top:10px"><div id="gbHit_${esc(r.id)}"></div><div id="gbWr_${esc(r.id)}" style="margin-top:14px"></div></div>`).join("")
    : `<div class="es-gb"><h4>글방 선생님이세요?</h4><p class="es-note">글방을 만들면 학부모에게 줄 코드가 생겨요. 연결된 학생들의 글방 책 목록을 볼 수 있어요.</p><div class="es-row"><input class="es-in" id="gbName" placeholder="글방 이름" style="flex:1"><button type="button" class="es-btn sm" id="gbMake">글방 만들기</button></div></div>`;
  $("esGbBody").innerHTML = h;
  $("gbJoin").addEventListener("click", async () => {
    const code = $("gbCode").value.trim(), kid = $("gbKid").value, k = kids.find((x) => x.id === kid);
    if (!code || !k) return;
    const { data, error } = await c.rpc("glbang_join", { p_code: code, p_kid: kid, p_kid_name: k.nick });
    if (error) { alert(/nocode/.test(error.message) ? "코드를 다시 확인해 주세요." : "연결을 못 했어요."); return; }
    alert(`${k.nick} → ${data} 글방에 연결했어요.`); renderGb();
  });
  $("esGbBody").querySelectorAll("[data-unl]").forEach((b) => b.addEventListener("click", async () => {
    const [room, kid] = b.dataset.unl.split("|");
    if (!confirm("연결을 끊을까요? 선생님이 더는 이 아이 책 목록을 못 봐요.")) return;
    await c.from("glbang_members").delete().eq("room_id", room).eq("kid", kid).eq("user_id", myId()); renderGb();
  }));
  $("gbMake")?.addEventListener("click", async () => {
    const n = $("gbName").value.trim(); if (!n) return;
    const { error } = await c.rpc("glbang_create", { p_name: n }); if (error) { alert("못 만들었어요."); return; } renderGb();
  });
  for (const r of gbRooms) {
    const [st, bk, wr] = await Promise.all([c.rpc("glbang_students", { p_room: r.id }), c.rpc("glbang_books", { p_room: r.id }), c.rpc("glbang_writings", { p_room: r.id })]);
    const W = wr.data || [];
    $(`gbWr_${r.id}`).innerHTML = W.length ? `<b style="font-size:13.5px">학생들이 보여 준 글 ${W.length}편</b>${W.map((w) => `<details class="es-wr"><summary><b>${esc(w.title)}</b><small>${esc(w.kid_name)} · ${esc(w.ym ? ymLabel(w.ym) : "날짜 모름")}</small></summary>${(w.pieces || []).filter((p) => String(p.x || "").trim()).map((p) => `<p><b style="font-size:12.5px;color:var(--forest-d)">${esc(p.l || KIND[p.k] || "")}</b>\n${esc(p.x)}</p>`).join("")}</details>`).join("")}` : "";
    gbBooks[r.id] = bk.data || [];
    const S = st.data || [];
    $(`gbSt_${r.id}`).innerHTML = S.length ? `<b style="font-size:13.5px">학생 ${S.length}명</b>${S.map((s) => `<div class="es-st"><span><b>${esc(s.kid_name)}</b> <small style="color:var(--muted)">${esc(s.parent_nick || "")}</small></span><span>글방 책 ${s.n}권</span></div>`).join("")}` : `<p class="es-note">아직 연결된 학생이 없어요.</p>`;
    const inp = $("esGbBody").querySelector(`[data-gbq="${r.id}"]`);
    inp.addEventListener("input", () => gbFind(r.id, inp.value));
  }
}
function gbFind(room, v) {
  const s = v.trim().toLowerCase(), box = $(`gbHit_${room}`);
  if (s.length < 1) { box.innerHTML = ""; return; }
  const by = new Map();
  for (const b of gbBooks[room] || []) if (`${b.title} ${b.authors || ""}`.toLowerCase().includes(s)) { const k = b.title; if (!by.has(k)) by.set(k, []); by.get(k).push(b); }
  box.innerHTML = by.size ? [...by].map(([t, L]) => `<div class="es-hit"><b>${esc(t)}</b><small>읽은 학생 ${L.length}명 · ${L.map((x) => `${esc(x.kid_name)}(${esc(ymLabel(x.ym))}${x.has_essay ? ", 독후감 있음" : ""})`).join(", ")}</small></div>`).join("") : `<p class="es-note">이 책을 글방 책으로 표시한 학생이 없어요.</p>`;
}
export async function openGlbang(c) { ctx = c; build(); try { await openGb(); } catch { $("esGbBody").innerHTML = `<p class="es-empty">불러오지 못했어요. 로그인과 인터넷 연결을 확인해 주세요.</p>`; } }
