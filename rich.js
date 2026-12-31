// 사진이 글 사이에 들어가는 글쓰기 (블로그 · 메모 같이 씀)
// 저장 모양: 글(body) 안에서 사진 자리는 한 줄짜리 "￼" 표시, 사진 경로는 photos 배열에 같은 순서로
import { jinTables } from "./jintab.js";
export const MARK = "￼";
// 글 사이에 넣는 책 카드 자리 표시 (책 정보는 글의 topic.books 에 같은 순서로)
export const BMARK = "\uE003";
// 포트폴리오 묶음 자리 표시 (묶음 내용은 글의 topic.folio 에 같은 순서로)
export const FMARK = "\uE004";
// 묶음 한 개: 제목 줄(이름 + 합계) · 작은 표지 줄 · 목록(v472: 처음부터 펼침, 접을 수 있음)
// 같은 묶음인지 보는 열쇠 (두 번 붙이지 않게): 이름 + 합계 + 목록 제목
export const folioSig = (f) => Array.isArray(f?.g) ? ["day", f?.n || "", ...f.g.map((x) => folioSig(x))].join("¦") : [f?.n || "", f?.s || "", f?.m || "", ...(Array.isArray(f?.i) ? f.i.map((x) => x.t) : [])].join("|");
// v693: 제목 뒤 — 몇 번째 읽음 · 들음 (0이면 읽는 중 반달). 예전에 붙인 묶음(q 없음)은 그대로
const FO_Y = new Set(["ko", "en", "fo", "li"]);
const foNth = (x) => { if (x.q == null) return ""; const n = Number(x.q) || 0, y = FO_Y.has(x.y) ? x.y : "ko", w = y === "fo" || y === "li" ? ["듣는 중", "들었어요"] : ["읽는 중", "읽었어요"];
  return n ? `<i class="sib-n di-n ${y}" title="${n}번째 ${w[1]}">${n}</i>` : `<i class="dm dm-${y}" role="img" title="${w[0]}" aria-label="${w[0]}"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 2a6 6 0 0 1 0 12z"/></svg></i>`; };
const foRow = (x, ps) => (ps && Array.isArray(x?.f) ? `<div class="ph-row" data-paths="${esc(ps.slice(x.f[0], x.f[0] + x.f[1]).join("|"))}"></div>` : "");
const foMemoIn = (f, ps) => { // 메모 상자: 사진이 있던 자리에 그대로
  const p = (t) => (t.trim() ? `<p class="fo-m">${linkHtml(esc(t.trim()))}</p>` : ""); if (!ps || !Array.isArray(f.f) || typeof f.mx !== "string") return p(f.m) + foRow(f, ps);
  let k = f.f[0], h = "", tx = [], im = []; const end = f.f[0] + f.f[1], row = () => { if (im.length) h += `<div class="ph-row" data-paths="${esc(im.join("|"))}"></div>`; im = []; };
  for (const l of f.mx.split("\n")) { if (l.trim() === MARK) { h += p(tx.join("\n")); tx = []; if (k < end) im.push(ps[k++]); } else { if (l.trim()) row(); tx.push(l); } }
  row(); h += p(tx.join("\n")); while (k < end) im.push(ps[k++]); row(); return h; };
export const folioHtml = (f, g = 0, ps = null) => { // ps: 이 상자에 딸린 사진 주소들 (있으면 제자리에)
  if (Array.isArray(f?.g)) return `<section class="fo-day" data-fg="${g}"><p class="fo-dh">📚 ${esc(f?.n || "포트폴리오")}</p>${f.g.map((x, k) => folioHtml(x, `${g}.${k}`, ps)).join("")}</section>`; // v524: 하루치 포트폴리오를 한 상자로
  if (typeof f?.m === "string") return `<section class="fo fo-memo" data-fg="${g}"><p class="fo-h"><b>📝 ${esc(f?.n || "메모")}</b></p>${foMemoIn(f, ps)}</section>`; // v524: 포트폴리오에서 가져온 메모는 상자로 (내 글과 구분)
  const its = Array.isArray(f?.i) ? f.i : [], cv = its.some((x) => x.c);
  // v472: 표지 줄 따로 없이 목록 줄마다 작은 표지 · 「목록」 글씨 없이 바로 보여요
  return `<section class="fo" data-fg="${g}"><p class="fo-h"><b>${esc(f?.n || "")}</b>${f?.s ? `<span>${esc(f.s)}</span>` : ""}</p>`
    + (f?.h ? `<p class="fo-k">${linkHtml(esc(f.h))}</p>` : "") + foRow(f?.hp, ps) + (its.length ? `<ul class="fo-ls">${its.map((x, k) => `<li data-fi="${k}">${x.c ? `<button type="button" class="fo-t" data-fi="${k}" title="${esc(x.t)}"><img src="${esc(x.c)}" alt="" loading="lazy"></button>` : cv ? `<span class="fo-t0"></span>` : ""}<span class="fo-li">${x.u ? `<span class="fo-lv vlv" title="영어 듣기 단계 V${Number(x.u)}">V${Number(x.u)}</span>` : ""}${x.l ? `<span class="fo-lv${x.e ? " fo-e" : ""}"${x.e ? ` title="기록으로 어림한 단계"` : ""}>${esc(x.l)}</span>` : ""}${esc(x.t)}${x.b ? `<span class="fo-b" title="교과서·교과연계 도서" aria-label="교과서·교과연계 도서">B</span>` : ""}${foNth(x)}${Number(x.r) > 0 ? `<i class="di-sc" title="별점 ${Number(x.r)}점">${Number(x.r)}점</i>` : ""}${x.p || x.m ? `<small class="fo-p">${esc(x.p || x.m)}</small>` : ""}${x.v ? `<span class="fo-w">“${linkHtml(esc(x.v))}”</span>` : ""}${x.w ? `<span class="fo-w">${linkHtml(esc(x.w))}</span>` : ""}</span></li>${ps && x.f ? `<li class="fo-kl">${foRow(x, ps)}</li>` : ""}${x.k ? `<li class="fo-kl"><p class="fo-k">${linkHtml(esc(x.k))}</p></li>` : ""}${ps && x.kp?.f ? `<li class="fo-kl">${foRow(x.kp, ps)}</li>` : ""}`).join("")}</ul>` : "")
    + (f?.z ? `<p class="fo-k">${linkHtml(esc(f.z))}</p>` : "") + foRow(f?.zp, ps) + `</section>`;
};
export const bookCardHtml = (b, i, tag = "button") => `<${tag}${tag === "button" ? ' type="button"' : ""} class="bk-card" data-bk="${i}">${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy">` : `<span class="noimg"></span>`}<span><b>${esc(b.title)}</b>${b.by || b.pub ? `<small>${esc([b.by, b.pub].filter(Boolean).join(" · "))}</small>` : ""}</span></${tag}>`;
const jOff = (s) => (s.includes("[") ? s.replace(/\[\s*J[KD]?\s*[\d-]{0,3}\s*\]\s*/gi, "") : s); // v714: 제목에 적힌 [J5] · [JK5] · [JD4] 표시는 보여 줄 때만 뗌 (회원 기록은 그대로)
const TERM = { "흘려듣기": "영어영상", "집중듣기": "청독" }; // v714: 예전에 붙인 포트폴리오의 칸 이름
const esc = (s) => { s = jOff(String(s ?? "")); return (Object.hasOwn(TERM, s) ? TERM[s] : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); };

// 글씨 꾸미기(블로그): 고른 글자를 "\uE000 s3c2u \uE001 글자 \uE002" 로 저장. 크기 s1(작게)/s3(크게), 색 c1~c4, 밑줄 u (v340) 만 허용
const TOK = /\uE000(s[13])?(c[1-4])?(u)?\uE001([^\uE000-\uE002]*)\uE002/g;
const stripTok = (t) => String(t || "").replace(TOK, "$4").replace(/[\uE000-\uE002]/g, "");
// 이미 esc 된 글에서 꾸밈 표시만 정해진 span 으로 바꿈 (다른 html 은 들어갈 수 없음)
const tokHtml = (h) => h.replace(TOK, (m, sz, c, u, t) => (sz || c || u ? `<span class="${[sz ? "fs-" + sz[1] : "", c ? "fc-" + c[1] : "", u ? "fu-1" : ""].filter(Boolean).join(" ")}">${t}</span>` : t)).replace(/[\uE000-\uE002]/g, "");

// v287: 글 속 주소(https://…, www.…)를 눌러서 바로 가는 링크로. 이미 esc 된 글에 씀 (끝에 붙은 문장부호는 빼고)
export const linkHtml = (h) => String(h).replace(/(\bhttps?:\/\/|\bwww\.)[^\s<>"]+?(?=(?:[.,!?;:)\]]|&quot;|&#39;|&lt;|&gt;)*(?:\s|$|<|&quot;|&#39;|&lt;|&gt;))/gi, (u) => {
  const href = /^www\./i.test(u) ? "https://" + u : u;
  return `<a class="ulink" href="${href}" target="_blank" rel="noopener noreferrer nofollow ugc">${u}</a>`;
});
// v472: 글 속 유튜브 주소 → 썸네일 카드 (누르면 유튜브로). 한 문단에 3개까지
const YT_RE = /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^\s<>"]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/g;
export const ytIds = (t) => [...new Set([...String(t || "").matchAll(YT_RE)].map((m) => m[1]))].slice(0, 3);
const ytCard = (id) => `<a class="yt-card" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener noreferrer nofollow"><span class="yt-im"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy"><i aria-hidden="true">▶</i></span><span class="yt-tx"><b>유튜브 영상</b><small>youtube.com · 눌러서 보기</small></span></a>`;
export const ytCards = (t) => ytIds(t).map(ytCard);
// 사진 표시를 뺀 글만 (목록 미리보기 · 기록장 내보내기용)
export const plainText = (body) => stripTok(String(body || "").split("\n").filter((l) => l.trim() !== MARK && l.trim() !== BMARK && l.trim() !== FMARK).join("\n")).replace(/\n{3,}/g, "\n\n").trim();

// 글 + 사진을 쓴 순서대로 html 로. 이어진 사진은 한 줄에 모음. 표시보다 사진이 많으면(예전 글) 남은 사진은 맨 뒤에
export function richHtml(body, photos = [], rowCls = "ph-row", textCls = "rt-p", books = [], folios = [], widths = []) {
  const lines = String(body || "").split("\n");
  const out = []; let text = [], pics = [], ws = [], i = 0, j = 0, q = 0;
  const wOf = (k) => { const w = Number(Array.isArray(widths) ? widths[k] : 0); return w >= 20 && w < 100 ? Math.round(w) : 0; }; // v495: 사진 크기 (%)
  // v573: 고치기 화면에서 사진·책 앞뒤에 둔 빈 줄을 올라간 글에서도 그대로 띄움 (전에는 trim으로 붙어 버림)
  const gap = (n) => (n > 1 ? `<div class="rt-gap" style="height:${(Math.min(n, 9) - 1) * 1.6}em" aria-hidden="true"></div>` : ""); /* 빈 줄 하나는 원래 간격, 둘부터 한 줄씩 더 */
  const flushText = (end = false) => {
    let a = 0, z = text.length; while (a < z && !text[a].trim()) a++; while (z > a && !text[z - 1].trim()) z--;
    const t = text.slice(a, z).join("\n"), before = out.length ? a : 0, after = end ? 0 : text.length - z;
    if (stripTok(t).trim()) {
      /* v670: 영상 카드는 주소를 적은 바로 그 줄 아래에 (전에는 다음 사진 앞까지 밀려 내려감). 꾸민 글씨가 여러 줄에 걸쳐 있으면 그 글씨가 끝난 줄 아래에 */
      const seen = new Set(); let part = [];
      const put = (cards) => { let x = 0, y = part.length; while (x < y && !part[x].trim()) x++; while (y > x && !part[y - 1].trim()) y--; if (y > x) out.push(gap(x), `<p class="${textCls}">${linkHtml(tokHtml(esc(part.slice(x, y).join("\n"))))}</p>`); else out.push(gap(part.length)); out.push(...cards); part = []; };
      out.push(gap(before));
      for (const l of text.slice(a, z)) {
        part.push(l); const p = part.join("\n");
        if (p.split("\uE000").length !== p.split("\uE002").length) continue;
        const ids = ytIds(p).filter((id) => !seen.has(id)).slice(0, 3 - seen.size);
        if (ids.length) { ids.forEach((id) => seen.add(id)); put(ids.map(ytCard)); }
      }
      if (part.length) put([]);
      out.push(gap(after));
    }
    else if (out.length && !end) out.push(gap(text.length)); /* 사진과 사진 사이 빈 줄만 있을 때 */
    text = [];
  };
  const flushPics = () => { if (pics.length) out.push(`<div class="${rowCls}" data-paths="${esc(pics.join("|"))}"${ws.some(Boolean) ? ` data-w="${ws.join("|")}"` : ""}></div>`); pics = []; ws = []; };
  let tabs = null; try { tabs = jinTables(lines); } catch { /* 못 읽으면 글자 그대로 */ }
  for (let n = 0; n < lines.length; n++) {
    const l = lines[n];
    if (tabs?.[n]) { flushText(); flushPics(); out.push(tabs[n].html); n = tabs[n].end - 1; continue; }
    if (l.trim() === MARK) { flushText(); if (i < photos.length) { ws.push(wOf(i)); pics.push(photos[i++]); } }
    else if (l.trim() === BMARK) { flushText(); flushPics(); if (j < books.length) { out.push(bookCardHtml(books[j], j)); j++; } }
    else if (l.trim() === FMARK) { flushText(); flushPics(); const fo = folios[q], pn = Number(fo?.pn) || 0; let m = 0, z = n + 1;
      for (let y = n + 1; pn && m < pn && y < lines.length && (lines[y].trim() === MARK || !lines[y].trim()); y++) if (lines[y].trim() === MARK) { m++; z = y + 1; }
      const ok = pn && m === pn && i + pn <= photos.length; /* 상자에 딸린 사진이 다 있으면 제자리에, 몇 장 뺐으면 상자 아래에 */
      if (fo) out.push(folioHtml(fo, q, ok ? photos.slice(i, i + pn) : null)); if (ok) { i += pn; n = z - 1; } q++; }
    else { flushPics(); text.push(l); }
  }
  flushText(true); flushPics();
  if (i < photos.length) out.push(`<div class="${rowCls}" data-paths="${esc(photos.slice(i).join("|"))}"></div>`);
  return out.join("");
}

// ---------- v686: 워드·한글·구글 문서에서 복사한 글 붙여넣기 — 그림도 같이 ----------
// 워드 글 속 그림은 html에는 "내 컴퓨터 파일" 주소만 있고, 진짜 그림은 rtf 안에 16진수로 들어 있어요
export function rtfPics(rtf) {
  const s = String(rtf || ""), out = [], end = (i) => { let d = 0; for (let k = i; k < s.length; k++) { const c = s[k]; if (c === "\\") k++; else if (c === "{") d++; else if (c === "}" && !--d) return k; } return s.length; };
  const skip = []; for (const w of ["{\\*\\listpicture", "{\\nonshppict"]) for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + 1)) skip.push([i, end(i)]);
  for (let i = s.indexOf("{\\pict"); i >= 0; ) {
    const z = end(i), at = i; i = s.indexOf("{\\pict", z);
    if (skip.some(([a, b]) => at > a && at < b)) continue;
    let g = s.slice(at + 1, z), p; do { p = g; g = g.replace(/\{[^{}]*\}/g, " "); } while (g !== p); // 안쪽 묶음은 버림
    const type = /\\pngblip/.test(g) ? "image/png" : /\\jpegblip/.test(g) ? "image/jpeg" : "", hex = g.replace(/\\[a-z]+-?\d* ?/gi, " ").replace(/[^0-9a-f]/gi, "");
    if (!type || hex.length < 200) { out.push(null); continue; }
    const b = new Uint8Array(hex.length >> 1); for (let k = 0; k < b.length; k++) b[k] = parseInt(hex.substr(k * 2, 2), 16);
    out.push(new File([b], `word${out.length + 1}.${type.slice(6)}`, { type }));
  }
  return out;
}
const CLIP_BLOCK = new Set(["P", "DIV", "LI", "TR", "TABLE", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "SECTION", "ARTICLE", "FIGURE", "FIGCAPTION", "PRE", "HR"]);
// 붙여 넣는 것 안에 그림이 있으면 { parts:[글자 | 그림(Promise<File|null>)], n, code }, 없으면 null (그때는 전처럼 글자만)
export function clipParts(dt) {
  if (!dt) return null;
  const html = dt.getData("text/html") || "", plain = dt.getData("text/plain") || "", files = [...(dt.files || [])].filter((f) => f.type.startsWith("image/"));
  const doc = /<img\b/i.test(html) ? new DOMParser().parseFromString(html, "text/html") : null;
  const small = (m) => ["width", "height"].some((k) => { const v = parseFloat(m.getAttribute(k)); return v > 0 && v <= 24; });
  const imgs = doc ? [...doc.body.querySelectorAll("img")].filter((m) => !small(m)) : [];
  if (!imgs.length) return files.length && !plain.trim() ? { parts: files.map((f) => Promise.resolve(f)), n: files.length, code: `f${files.length}` } : null; // 그림만 복사한 것
  const local = imgs.filter((m) => !/^(data:image|blob:|https?:)/i.test(m.getAttribute("src") || "")), pics = local.length ? rtfPics(dt.getData("text/rtf")) : [];
  const from = pics.some(Boolean) ? pics : files.length === local.length || (local.length === 1 && files.length) ? files : [];
  const get = (m) => {
    const src = m.getAttribute("src") || "", k = local.indexOf(m);
    if (k >= 0) return Promise.resolve(from[k] || null);
    return fetch(src).then((r) => (r.ok ? r.blob() : null)).then((b) => (b && b.type.startsWith("image/") && b.size > 100 ? new File([b], "paste." + b.type.slice(6).replace(/\W.*/, ""), { type: b.type }) : null)).catch(() => null);
  };
  const parts = []; let cur = "", open = false;
  const nl = (force) => { if (open || force) { parts.push(cur.replace(/\u00a0/g, " ").replace(/ +/g, " ").trim()); cur = ""; open = false; } };
  const walk = (node) => { for (const ch of node.childNodes) {
    if (ch.nodeType === 3) { const t = ch.textContent.replace(/[\t\r\n ]+/g, " "); if (t !== " " || open) { cur += t; if (t.trim() || /\u00a0/.test(t)) open = true; } continue; }
    if (ch.nodeType !== 1 || /^(STYLE|SCRIPT|TITLE|META|LINK|XML)$/.test(ch.tagName)) continue;
    if (ch.tagName === "IMG") { if (imgs.includes(ch)) { nl(); parts.push(get(ch)); } continue; }
    if (ch.tagName === "BR") { nl(true); continue; }
    const bl = CLIP_BLOCK.has(ch.tagName); if (bl) nl(); walk(ch); if (bl) nl(); else if (/^T[DH]$/.test(ch.tagName)) cur += " ";
  } };
  walk(doc.body); nl();
  while (parts[0] === "") parts.shift(); while (parts.at(-1) === "") parts.pop();
  return { parts, n: imgs.length, code: `h${imgs.length} l${local.length} r${pics.filter(Boolean).length}/${pics.length} f${files.length}` };
}
// 그림을 다 받아서 글 순서대로: [{text}|{photo}] 와 못 가져온 수
export async function clipLoad(c) {
  let bad = 0; const got = await Promise.all(c.parts.map((x) => (typeof x === "string" ? { text: x } : x.then((f) => (f ? { photo: { file: f, url: URL.createObjectURL(f) } } : (bad++, null))))));
  return { list: got.filter(Boolean), bad };
}

// 편집기: root 안에 글칸(textarea)과 사진을 번갈아 둠
export function makeRich(root, { placeholder = "", max = 10, onChange = () => {} } = {}) {
  let last = null, lastPos = 0;
  // 글칸 높이 맞추기. 창이 숨어 있을 때는 높이를 잴 수 없어서 건너뜀 (0으로 줄어들어 글이 잘려 보이던 문제)
  const grow = (ta) => { if (!ta.getClientRects().length) return; ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };
  const textBox = (v = "") => {
    const ta = document.createElement("textarea");
    ta.className = "rt-ta"; ta.rows = 1; ta.value = v; ta.maxLength = 20000;
    ta.placeholder = " "; // v535: 비어 있는지 CSS로 알 수 있게 (사진 사이 빈 칸을 얇게)
    ta.addEventListener("input", () => { grow(ta); onChange(); });
    const mark = () => { last = ta; lastPos = ta.selectionStart ?? ta.value.length; };
    ta.addEventListener("focus", mark); ta.addEventListener("keyup", mark); ta.addEventListener("click", mark); ta.addEventListener("blur", mark);
    return ta;
  };
  const photoBox = (p) => {
    const f = document.createElement("figure");
    f.className = "rt-ph"; f._p = p;
    f.innerHTML = `<img alt="" src="${esc(p.url || "")}"><button type="button" class="rt-x" aria-label="사진 빼기">✕</button>`;
    f.querySelector(".rt-x").addEventListener("click", () => remove(f));
    return f;
  };
  const bookBox = (b) => {
    const f = document.createElement("aside");
    f.className = "rt-bk"; f._b = b;
    f.innerHTML = `${bookCardHtml(b, 0, "div")}<button type="button" class="rt-x" aria-label="책 빼기">✕</button>`;
    f.querySelector(".rt-x").addEventListener("click", () => { f.remove(); tidy(); onChange(); });
    return f;
  };
  const blocks = () => [...root.children];
  const photos = () => blocks().filter((b) => b.tagName === "FIGURE").map((b) => b._p);
  const books = () => blocks().filter((b) => b.tagName === "ASIDE").map((b) => b._b);
  const placeholders = () => { const tas = blocks().filter((b) => b.tagName === "TEXTAREA"); tas.forEach((t, k) => (t.placeholder = k === 0 && tas.length === 1 && !photos().length && !books().length ? placeholder : " ")); }; // v535: 빈 칸도 " " (사진 사이 빈 칸 CSS)
  // 사진 앞뒤에는 항상 글칸이 있게, 붙은 글칸은 합침
  function tidy() {
    let bs = blocks();
    for (let k = 0; k < bs.length - 1; k++) {
      if (bs[k].tagName === "TEXTAREA" && bs[k + 1].tagName === "TEXTAREA") {
        const a = bs[k], b = bs[k + 1];
        a.value = [a.value.replace(/\n+$/, ""), b.value.replace(/^\n+/, "")].filter(Boolean).join("\n");
        if (last === b) { last = a; lastPos = a.value.length; }
        b.remove(); bs = blocks(); k--;
      }
    }
    if (!bs.length || bs[0].tagName !== "TEXTAREA") root.prepend(textBox());
    bs = blocks();
    if (bs.at(-1).tagName !== "TEXTAREA") root.append(textBox());
    blocks().forEach((b, k, arr) => { if (b.tagName !== "TEXTAREA" && arr[k + 1] && arr[k + 1].tagName !== "TEXTAREA") b.after(textBox()); });
    blocks().filter((b) => b.tagName === "TEXTAREA").forEach(grow);
    placeholders();
  }
  function remove(f) { const p = f._p; f.remove(); tidy(); onChange(p); }
  function set(body = "", list = [], bookList = []) {
    root.innerHTML = ""; last = null; let j = 0;
    const lines = String(body || "").split("\n");
    const marks = lines.filter((l) => l.trim() === MARK).length;
    let i = 0;
    // 예전 글(표시 없이 사진만 있는 글): 남는 사진은 글 맨 앞에
    for (; i < list.length - marks; i++) root.append(photoBox(list[i]));
    let buf = [];
    for (const l of lines) {
      if (l.trim() === MARK) { root.append(textBox(buf.join("\n"))); buf = []; if (i < list.length) root.append(photoBox(list[i++])); }
      else if (l.trim() === BMARK) { root.append(textBox(buf.join("\n"))); buf = []; if (j < bookList.length) root.append(bookBox(bookList[j++])); }
      else buf.push(l);
    }
    root.append(textBox(buf.join("\n")));
    tidy();
  }
  function insert(list) {
    const room = max - photos().length;
    list = list.slice(0, Math.max(0, room));
    if (!list.length) return 0;
    let ta = last && root.contains(last) ? last : blocks().filter((b) => b.tagName === "TEXTAREA").at(-1);
    const pos = ta === last ? Math.min(lastPos, ta.value.length) : ta.value.length;
    const before = ta.value.slice(0, pos).replace(/\n+$/, ""), after = ta.value.slice(pos).replace(/^\n+/, "");
    ta.value = before;
    let at = ta;
    for (const p of list) { const f = photoBox(p); at.after(f); at = f; }
    const next = textBox(after); at.after(next);
    tidy();
    last = next; lastPos = 0;
    setTimeout(() => { if (root.isConnected) next.focus({ preventScroll: true }); }, 30);
    onChange();
    return list.length;
  }
  // v685: 고른 자리에 글과 사진을 순서대로 붙이기 (사진 자리는 MARK 줄)
  function pasteDoc(ta, body, list) {
    if (!ta || !root.contains(ta)) ta = blocks().filter((b) => b.tagName === "TEXTAREA").at(-1);
    const a = ta.value.slice(0, ta.selectionStart), z = ta.value.slice(ta.selectionEnd);
    let at = ta, buf = a ? [a] : [], i = 0, first = true;
    const flush = (tail = "") => { const v = buf.join("\n") + tail; if (first) { ta.value = v; first = false; } else { const n = textBox(v); at.after(n); at = n; } buf = []; };
    for (const l of String(body || "").split("\n")) { if (l.trim() === MARK) { flush(); if (i < list.length) { const f = photoBox(list[i++]); at.after(f); at = f; } } else buf.push(l); }
    flush(z); last = at; lastPos = at.value.length - z.length;
    tidy(); onChange();
  }
  // 글 쓰던 자리에 책 카드 넣기
  function insertBook(b) {
    let ta = last && root.contains(last) ? last : blocks().filter((x) => x.tagName === "TEXTAREA").at(-1);
    const pos = ta === last ? Math.min(lastPos, ta.value.length) : ta.value.length;
    const before = ta.value.slice(0, pos).replace(/\n+$/, ""), after = ta.value.slice(pos).replace(/^\n+/, "");
    ta.value = before;
    const f = bookBox(b); ta.after(f);
    const next = textBox(after); f.after(next);
    tidy();
    last = next; lastPos = 0;
    setTimeout(() => { if (root.isConnected) next.focus({ preventScroll: true }); }, 30);
    onChange();
  }
  // 저장할 값: body(사진·책 자리 표시 포함), items(쓴 순서의 사진), books(쓴 순서의 책)
  function get() {
    const parts = [], items = [], bks = [];
    for (const b of blocks()) {
      if (b.tagName === "FIGURE") { parts.push(MARK); items.push(b._p); }
      else if (b.tagName === "ASIDE") { parts.push(BMARK); bks.push(b._b); }
      else if (b.value.trim()) parts.push(b.value.replace(/\s+$/, ""));
    }
    return { body: parts.join("\n").trim(), items, books: bks, text: parts.filter((x) => x !== MARK && x !== BMARK).join("\n").trim() };
  }
  // 사진 주소를 나중에 채울 때 (고치기)
  function refresh() { for (const b of blocks()) if (b.tagName === "FIGURE") b.querySelector("img").src = b._p.url || ""; }
  const focus = () => { const t = blocks().filter((b) => b.tagName === "TEXTAREA").at(-1); t?.focus(); };
  // 숨겨진 창에서 글을 채우면 글칸 높이를 못 재서 글이 잘려 보임 → 창이 보이거나 폭이 바뀌면 다시 맞춤
  let lastW = 0;
  new ResizeObserver(() => { const w = root.clientWidth; if (!w) { lastW = 0; return; } if (w !== lastW) { lastW = w; blocks().filter((b) => b.tagName === "TEXTAREA").forEach(grow); } }).observe(root);
  set("");
  // 창을 연 뒤 다시 맞춤 (고치기로 열 때 본문 전체가 보이게)
  const fit = () => blocks().filter((b) => b.tagName === "TEXTAREA").forEach(grow);
  return { set, get, insert, insertBook, pasteDoc, books, photos, refresh, focus, fit, clear: () => set("") };
}

// ---------- 블로그용: 글씨 크기·색까지 되는 편집기 (contenteditable) ----------
// 같은 저장 모양(사진 자리 표시 + 꾸밈 표시)을 쓰고, 화면에는 정해진 class 의 span 만 둠
export function makeRichCE(root, { placeholder = "", max = 10, onChange = () => {}, onEdit = null, onClip = null } = {}) { // v564: onEdit(p) → 고친 File (사진 꾸미기)
  root.contentEditable = "true";
  root.classList.add("ce");
  root.dataset.ph = placeholder;
  let saved = null, prev = [];
  const figs = () => [...root.querySelectorAll(":scope > figure.rt-ph")];
  const photos = () => figs().map((f) => f._p);
  const asides = () => [...root.querySelectorAll(":scope > aside")];
  const folios = () => asides().filter((a) => a._f).map((a) => a._f);
  const books = () => asides().filter((a) => a._b).map((a) => a._b);
  const isBox = (el) => !!el && (el.tagName === "FIGURE" || el.tagName === "ASIDE");
  const line = (html) => { const d = document.createElement("div"); d.innerHTML = html || "<br>"; return d; };
  const photoBox = (p) => {
    const f = document.createElement("figure");
    f.className = "rt-ph"; f.contentEditable = "false"; f._p = p;
    f.innerHTML = `<span class="rt-im"><img alt="" src="${esc(p.url || "")}"><span class="rt-hd" title="끌어서 크기 바꾸기" aria-hidden="true">↘</span></span><button type="button" class="rt-x" aria-label="사진 빼기">✕</button><span class="rt-sz"><button type="button" data-w="33">작게</button><button type="button" data-w="50">중간</button><button type="button" data-w="100">크게</button>${onEdit ? `<button type="button" class="rt-ed" data-ed="1">🎨 꾸미기</button>` : ""}</span>`;
    f.querySelector(".rt-x").addEventListener("click", () => { f.remove(); tidy(); changed(); });
    // v495: 사진 크기 — 사진을 누르면 단추와 모서리 손잡이가 나와요 (글 폭에 대한 % · 20~100)
    const setW = (w) => { w = Math.max(20, Math.min(100, Math.round(w / 5) * 5)); p.w = w >= 100 ? 0 : w; f.style.width = p.w ? p.w + "%" : ""; f.querySelectorAll(".rt-sz button").forEach((b) => b.classList.toggle("on", +b.dataset.w === (p.w || 100))); };
    setW(p.w || 100);
    f.querySelector("img").addEventListener("click", () => { for (const o of root.querySelectorAll(".rt-ph.sel")) if (o !== f) o.classList.remove("sel"); f.classList.toggle("sel"); });
    f.querySelector(".rt-sz").addEventListener("click", async (e) => {
      if (e.target.closest("[data-ed]") && onEdit) { // v564: 사진 꾸미기 → 고친 사진으로 바꿔 끼움 (예전에 올린 사진이면 새로 올려요)
        const nf = await onEdit(p); if (!nf) return;
        if (p.file && p.url?.startsWith("blob:")) URL.revokeObjectURL(p.url);
        p.file = nf; delete p.path; p.url = URL.createObjectURL(nf); f.querySelector("img").src = p.url; f.classList.remove("sel"); changed(); return;
      }
      const b = e.target.closest("[data-w]"); if (!b) return; setW(+b.dataset.w); changed(); });
    const hd = f.querySelector(".rt-hd");
    hd.addEventListener("pointerdown", (e) => {
      e.preventDefault(); hd.setPointerCapture(e.pointerId);
      const left = f.getBoundingClientRect().left, full = root.clientWidth || 1;
      const mv = (ev) => setW(((ev.clientX - left) / full) * 100);
      const up = () => { hd.removeEventListener("pointermove", mv); hd.removeEventListener("pointerup", up); hd.removeEventListener("pointercancel", up); changed(); };
      hd.addEventListener("pointermove", mv); hd.addEventListener("pointerup", up); hd.addEventListener("pointercancel", up);
    });
    return f;
  };
  // 포트폴리오 묶음: 글 사이에 통째로 들어가는 칸 (안의 글은 못 고치고, ✕ 로 뺌)
  const folioBox = (f) => {
    const a = document.createElement("aside");
    a.className = "rt-fo"; a.contentEditable = "false"; a._f = f;
    a.innerHTML = `${folioHtml(f)}<button type="button" class="rt-x" aria-label="묶음 빼기">✕</button>`;
    a.querySelector(".rt-x").addEventListener("click", () => { a.remove(); tidy(); changed(); });
    return a;
  };
  // 책 카드 (게시판): 글 사이에 통째로 들어가는 칸
  const bookBox = (b) => {
    const a = document.createElement("aside");
    a.className = "rt-bk"; a.contentEditable = "false"; a._b = b;
    a.innerHTML = `${bookCardHtml(b, 0, "div")}<button type="button" class="rt-x" aria-label="책 빼기">✕</button>`;
    a.querySelector(".rt-x").addEventListener("click", () => { a.remove(); tidy(); changed(); });
    return a;
  };
  // 맨 위 칸은 모두 div(글줄) · figure(사진) · aside(묶음)로 맞춤
  function tidy() {
    const s0 = getSelection(), k0 = s0?.rangeCount && s0.isCollapsed && root.contains(s0.anchorNode) && s0.anchorNode !== root ? [s0.anchorNode, s0.anchorOffset] : null; // v729: 글자를 옮겨 담아도 커서는 그 글자 뒤에 그대로 (안 그러면 맨 위로 가서 한 글자마다 줄이 갈라짐)
    let stray = [];
    const wrap = (before) => { if (!stray.length) return; const d = document.createElement("div"); stray.forEach((n) => d.append(n)); root.insertBefore(d, before); stray = []; };
    for (const n of [...root.childNodes]) {
      if (n.nodeType === 1 && (n.tagName === "DIV" || n.tagName === "FIGURE" || n.tagName === "ASIDE" || n.tagName === "P")) { wrap(n); continue; }
      if (n.nodeType === 3 && !n.textContent.length) { n.remove(); continue; }
      stray.push(n);
    }
    wrap(null);
    if (!root.lastElementChild || isBox(root.lastElementChild)) root.append(line());
    figs().forEach((f) => { if (f.nextElementSibling?.tagName === "FIGURE") f.after(line()); });
    asides().forEach((a) => { if (isBox(a.nextElementSibling)) a.after(line()); });
    if (k0 && root.contains(k0[0]) && (s0.anchorNode !== k0[0] || s0.anchorOffset !== k0[1])) try { s0.collapse(k0[0], Math.min(k0[1], k0[0].nodeType === 3 ? k0[0].length : k0[0].childNodes.length)); } catch { /* 커서만 못 돌림 */ }
    paintEmpty();
  }
  // v729: 커서가 글줄 밖(편집기 맨 바깥)에 놓이면 가까운 글줄 안으로 — two민이네에서 글자가 한 자씩 거꾸로 갈라지던 일
  function caretIn() {
    const s = getSelection(); if (!s?.rangeCount || !s.isCollapsed || s.anchorNode !== root) return;
    const at = root.childNodes[s.anchorOffset], pv = root.childNodes[s.anchorOffset - 1], ok = (n) => n?.nodeType === 1 && !isBox(n) && n.tagName !== "BR";
    if (ok(at)) s.collapse(at, 0);
    else if (ok(pv)) { const c = document.createRange(); c.selectNodeContents(pv); c.collapse(false); if (pv.lastChild?.nodeName === "BR") c.setStart(pv, pv.childNodes.length - 1), c.collapse(true); s.removeAllRanges(); s.addRange(c); }
    else if (!at || isBox(at) || at.nodeName === "BR") { const d = line(); root.insertBefore(d, at || null); if (at?.nodeName === "BR") at.remove(); s.collapse(d, 0); }
  }
  const paintEmpty = () => root.classList.toggle("empty", !figs().length && !asides().length && !root.textContent.replace(/\u200B/g, "").trim());
  function changed() {
    const now = photos();
    for (const p of prev) if (!now.includes(p)) onChange(p);
    prev = now; paintEmpty(); onChange();
  }
  root.addEventListener("beforeinput", (e) => { if (!e.isComposing) caretIn(); });
  root.addEventListener("compositionstart", caretIn);
  root.addEventListener("compositionend", () => { if ([...root.childNodes].some((n) => n.nodeType === 3)) { tidy(); changed(); } });
  root.addEventListener("input", (e) => { if (e.isComposing && figs().length === prev.length) { changed(); return; } /* 글자를 만드는 중에는 건드리지 않음 */ if (figs().length !== prev.length || [...root.childNodes].some((n) => n.nodeType === 3)) tidy(); changed(); });
  // 붙여넣기: 그림이 있으면 그림도(v686), 없으면 글자만
  root.addEventListener("paste", (e) => { e.preventDefault();
    let clip = null; try { clip = onClip && clipParts(e.clipboardData); } catch { /* 못 읽으면 글자만 */ }
    if (clip) {
      const plain = e.clipboardData.getData("text/plain"); onClip("start");
      clipLoad(clip).then(({ list, bad }) => {
        if (!root.isConnected || !root.getClientRects().length) return; // 그사이 창을 닫음
        if (!list.some((x) => x.photo)) { restore(); document.execCommand("insertText", false, plain); onClip("done", { put: 0, bad, over: 0, code: clip.code }); return; }
        const r = restore(); if (!r.collapsed) document.execCommand("delete");
        const over = insertParts(list); onClip("done", { put: list.filter((x) => x.photo).length - over, bad, over, code: clip.code });
      }).catch(() => onClip("done", { put: 0, bad: clip.n, over: 0, code: clip.code }));
      return;
    }
    const t = (e.clipboardData || window.clipboardData).getData("text/plain"); document.execCommand("insertText", false, t); });
  document.addEventListener("selectionchange", () => {
    const s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0);
    if (root.contains(r.startContainer) && root.contains(r.endContainer)) saved = r.cloneRange();
  });
  const restore = () => {
    const s = getSelection();
    if (saved && root.contains(saved.startContainer)) { s.removeAllRanges(); s.addRange(saved); return saved; }
    const r = document.createRange(); const last = root.lastElementChild; r.selectNodeContents(last); r.collapse(false);
    s.removeAllRanges(); s.addRange(r); return r;
  };
  const topOf = (n) => { while (n && n.parentNode !== root) n = n.parentNode; return n; };

  function set(body = "", list = [], fl = [], bl = []) {
    root.innerHTML = "";
    const lines = String(body || "").split("\n");
    const marks = lines.filter((l) => l.trim() === MARK).length;
    let i = 0, q = 0, j = 0;
    for (; i < list.length - marks; i++) root.append(photoBox(list[i]));
    for (const l of lines) {
      if (l.trim() === MARK) { if (i < list.length) root.append(photoBox(list[i++])); }
      else if (l.trim() === FMARK) { if (q < fl.length) root.append(folioBox(fl[q++])); }
      else if (l.trim() === BMARK) { if (j < bl.length) root.append(bookBox(bl[j++])); }
      else root.append(line(tokHtml(esc(l))));
    }
    saved = null; tidy(); prev = photos();
  }
  function insert(list) {
    list = list.slice(0, Math.max(0, max - figs().length));
    if (!list.length) return 0;
    tidy();
    const r = restore();
    let top = topOf(r.startContainer);
    if (!top || top === root) top = root.lastElementChild;
    let at;
    if (isBox(top)) at = top;
    else {
      const tail = document.createRange(); tail.setStart(r.startContainer, r.startOffset); tail.setEnd(top, top.childNodes.length);
      const frag = tail.extractContents();
      const next = line(); next.innerHTML = ""; next.append(frag);
      if (!next.textContent.replace(/\u200B/g, "").length) next.innerHTML = "<br>";
      if (!top.textContent.replace(/\u200B/g, "").length) top.innerHTML = "<br>";
      top.after(next);
      at = top;
    }
    for (const p of list) { const f = photoBox(p); at.after(f); at = f; }
    let after = at.nextElementSibling;
    if (!after || isBox(after)) { after = line(); at.after(after); }
    tidy();
    const s = getSelection(), c = document.createRange(); c.setStart(after, 0); c.collapse(true); s.removeAllRanges(); s.addRange(c); saved = c.cloneRange();
    changed();
    return list.length;
  }
  // 글 쓰던 자리에 여러 가지를 차례로 넣기: { text } 글줄 · { photo } 사진 · { folio } 포트폴리오 묶음. 넣지 못한 사진 수를 돌려줌
  function insertParts(parts) {
    if (!parts.length) return 0;
    tidy();
    const r = restore();
    let top = topOf(r.startContainer);
    if (!top || top === root) top = root.lastElementChild;
    let at;
    if (isBox(top)) at = top;
    else {
      const tail = document.createRange(); tail.setStart(r.startContainer, r.startOffset); tail.setEnd(top, top.childNodes.length);
      const frag = tail.extractContents();
      const next = line(); next.innerHTML = ""; next.append(frag);
      if (!top.textContent.replace(/\u200B/g, "").length) top.innerHTML = "<br>";
      if (next.textContent.replace(/\u200B/g, "").length) top.after(next);
      at = top;
    }
    let skipped = 0;
    for (const p of parts) {
      if (p.folio) { const a = folioBox(p.folio); at.after(a); at = a; }
      else if (p.book) { const a = bookBox(p.book); at.after(a); at = a; }
      else if (p.photo) { if (figs().length >= max) { skipped++; continue; } const f = photoBox(p.photo); at.after(f); at = f; }
      else for (const t of String(p.text ?? "").split("\n")) { const d = line(tokHtml(esc(t))); at.after(d); at = d; }
    }
    let after = at.nextElementSibling;
    if (!after || isBox(after)) { after = line(); at.after(after); }
    tidy();
    const s = getSelection(), c = document.createRange(); c.setStart(after, 0); c.collapse(true); s.removeAllRanges(); s.addRange(c); saved = c.cloneRange();
    changed();
    return skipped;
  }
  // 글씨 꾸미기: kind "s"(1 작게·2 보통·3 크게) · "c"(0 기본·1~4) · "u"(1 밑줄 · 0 밑줄 빼기)
  function style(kind, v) {
    const cls = (kind === "s" ? "fs-" : kind === "u" ? "fu-" : "fc-") + v;
    const r = restore();
    const s = getSelection();
    if (r.collapsed) {
      const sp = document.createElement("span"); sp.className = cls; sp.textContent = "\u200B";
      r.insertNode(sp);
      const c = document.createRange(); c.setStart(sp.firstChild, 1); c.collapse(true); s.removeAllRanges(); s.addRange(c); saved = c.cloneRange();
      return;
    }
    const nodes = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (r.intersectsNode(n) && n.textContent.length && !n.parentElement.closest("figure, aside")) nodes.push(n);
    const spans = [];
    for (let n of nodes) {
      let a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.textContent.length;
      if (a >= b) continue;
      if (b < n.textContent.length) n.splitText(b);
      if (a > 0) n = n.splitText(a);
      const sp = document.createElement("span"); sp.className = cls; n.before(sp); sp.append(n); spans.push(sp);
    }
    // 밑줄 빼기: 밑줄 친 칸 안에 있으면 그 칸을 앞·가운데·뒤로 나눠서 가운데만 밑줄을 뺌 (밑줄은 안쪽에서 지울 수 없어서)
    if (kind === "u" && v === "0") for (const sp of spans) {
      for (let anc = sp.parentElement?.closest(".fu-1"); anc && root.contains(anc); anc = sp.parentElement?.closest(".fu-1")) {
        const r1 = document.createRange(); r1.setStart(anc, 0); r1.setEndBefore(sp); const pre = r1.extractContents();
        const r2 = document.createRange(); r2.setStartAfter(sp); r2.setEnd(anc, anc.childNodes.length); const post = r2.extractContents();
        const mid = anc.cloneNode(false); mid.classList.remove("fu-1"); mid.append(...anc.childNodes);
        const a1 = anc.cloneNode(false); a1.append(pre); const a2 = anc.cloneNode(false); a2.append(post);
        anc.replaceWith(...[a1, mid, a2].filter((x) => x === mid || x.textContent.replace(/\u200B/g, "").length));
      }
    }
    if (spans.length) { const c = document.createRange(); c.setStartBefore(spans[0]); c.setEndAfter(spans.at(-1)); s.removeAllRanges(); s.addRange(c); saved = c.cloneRange(); }
    onChange();
  }
  // 화면 → 저장 모양
  function get() {
    const lines = [], items = [], fos = [], bks = []; let cur = [], just = true;
    const flush = () => { lines.push(cur); cur = []; just = true; };
    const styleOf = (el, st) => {
      const c = el.classList; const n = { ...st };
      for (const k of c) { let m = /^fs-([123])$/.exec(k); if (m) n.s = m[1]; m = /^fc-([0-4])$/.exec(k); if (m) n.c = m[1]; m = /^fu-([01])$/.exec(k); if (m) n.u = m[1]; }
      return n;
    };
    const walk = (node, st) => {
      for (const ch of node.childNodes) {
        if (ch.nodeType === 3) { const t = ch.textContent.replace(/\u200B/g, "").replace(/[\uE000-\uE004\uFFFC]/g, ""); const parts = t.split("\n"); parts.forEach((p, k) => { if (k) flush(); if (p) { cur.push([p, st]); just = false; } }); continue; }
        if (ch.nodeType !== 1) continue;
        const tag = ch.tagName;
        if (tag === "BR") { flush(); continue; }
        if (tag === "FIGURE") { if (cur.length) flush(); if (ch._p) { lines.push(MARK); items.push(ch._p); } just = true; continue; }
        if (tag === "ASIDE") { if (cur.length) flush(); if (ch._f) { lines.push(FMARK); fos.push(ch._f); } else if (ch._b) { lines.push(BMARK); bks.push(ch._b); } just = true; continue; }
        if (tag === "DIV" || tag === "P") { if (cur.length) flush(); walk(ch, st); if (cur.length || !just) flush(); continue; }
        walk(ch, tag === "SPAN" ? styleOf(ch, st) : st);
      }
    };
    walk(root, {});
    if (cur.length) flush();
    const code = (st) => (st.s === "1" || st.s === "3" ? "s" + st.s : "") + (st.c && st.c !== "0" ? "c" + st.c : "") + (st.u === "1" ? "u" : "");
    const txt = lines.map((l) => {
      if (l === MARK || l === FMARK || l === BMARK) return l;
      const runs = [];
      for (const [t, st] of l) { const k = code(st); if (runs.length && runs.at(-1)[1] === k) runs.at(-1)[0] += t; else runs.push([t, k]); }
      return runs.map(([t, k]) => (k ? `\uE000${k}\uE001${t}\uE002` : t)).join("");
    });
    const isM = (x) => x === MARK || x === FMARK || x === BMARK;
    while (txt.length && !stripTok(txt.at(-1)).trim() && !isM(txt.at(-1))) txt.pop();
    while (txt.length && !stripTok(txt[0]).trim() && !isM(txt[0])) txt.shift();
    const body = txt.join("\n");
    return { body, items, folios: fos, books: bks, text: plainText(body) };
  }
  function refresh() { for (const f of figs()) f.querySelector("img").src = f._p.url || ""; }
  set("");
  const insertBook = (b) => insertParts([{ book: b }]);
  const insertText = (t) => { root.focus(); restore(); document.execCommand("insertText", false, t); changed(); }; // v515: 유튜브 주소 넣기
  return { set, get, insert, insertParts, insertBook, insertText, photos, folios, books, refresh, style, fit: () => {}, clear: () => set(""), focus: () => root.focus() };
}
