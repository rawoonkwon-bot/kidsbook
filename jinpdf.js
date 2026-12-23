// 잠수네 진행글 PDF → 블로그 글 (글 · 사진 · 책 그림 묶음)
// 기기 안에서만 처리해요. PDF 읽는 부품(pdf.js)은 이 기능을 쓸 때만 받아 와요.
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
const CMAPS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/";
let lib = null;
export async function loadLib(mod) {
  if (mod) { lib = mod; return lib; }
  if (!lib) { lib = await import(PDFJS); lib.GlobalWorkerOptions.workerSrc = WORKER; }
  return lib;
}
export const MARK = "\uFFFC";
const FOOT = /^\s*(※ 잠수네의 모든 내용을|되며, 법적 제재를 받을 수 있습니다)/;
const TAIL = /^(추천\s*\d*|인쇄|목록|\d+)$/;
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

// 그림 한 장의 지문 (쪽이 넘어가며 두 번 찍힌 같은 사진을 가려내려고)
function finger(img) {
  if (!img) return "";
  if (img.fp) return img.fp;
  const d = img.data;
  if (!d) return `b${img.width}x${img.height}`;
  let h = 0; const step = Math.max(1, Math.floor(d.length / 997));
  for (let i = 0; i < d.length; i += step) h = (h * 31 + d[i]) >>> 0;
  return `${img.width}x${img.height}:${d.length}:${h}`;
}

// 브라우저는 그림을 잠깐 쓰고 닫아 버려서, 받자마자 내 캔버스로 옮겨 둠 (지문도 같이)
function snap(bm) {
  const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0);
  const s = document.createElement("canvas"); s.width = s.height = 8; const y = s.getContext("2d", { willReadFrequently: true }); y.drawImage(c, 0, 0, 8, 8);
  return { width: c.width, height: c.height, canvas: c, fp: `${c.width}x${c.height}:${Array.from(y.getImageData(0, 0, 8, 8).data).filter((v, i) => i % 4 !== 3).join(".")}` };
}

// v606: 숫자 표(학습노트 시간표 · 책 단계표)는 PDF에 글자로 들어 있어 칸이 풀어짐 → 자리를 찾아 그 부분만 사진으로
// 찾는 법: 한 줄에 칸이 4개 넘고 거의 숫자인 줄이 3줄 넘게 이어지는 곳. 위의 「초1 》 2023년 3월 ~」 제목 줄과 아래 점수 줄도 함께
const T_NUM = /^(?:[-–—.·:]+|\(?\d[\d,.]*\s*(?:%|일|월|년|h|m|권|쪽|점)?\)?(?:\s*[~\d][\d,.]*\s*(?:%|일|월|년|h|m|권|쪽|점)?)*|\d+월\s*~\s*\d+월)$/;
const T_HEAD = /》.*20\d\d\s*년|학습노트|책벌레|^\s*20\d\d년(\s+20\d\d년)?\s*(구분)?$|^(연간|구분|\(총기록일\)|\s)+$|^(한글책|영어책)$/;
const T_LAB = /^(기록일수|DVD\s*흘려듣기|흘려듣기|집중듣기|영어책\s*읽기|한글책\s*읽기|메인교재.*|수학|감사일기|총\s*시간|총\s*쪽수|영어\s*소계|.{0,16}기타|영어교실|수학교실|한글책|영어책|:|JK?\d{0,2}-?|(적응|발전|심화|고수)\s*\d?|[-–\d.,%:\s]+)+$/;
const T_KEY = /^(기록일수|DVD\s*흘려듣기|흘려듣기|집중듣기|영어책\s*읽기|한글책\s*읽기|메인교재.*|총\s*시간|총\s*쪽수|영어\s*소계|JK?\d{1,2})$/;
export function findTables(chunks) {
  const cs = chunks.filter((c) => c.t.trim()).map((c) => ({ ...c, mid: (c.top + c.bot) / 2 })).sort((a, b) => a.mid - b.mid);
  const rows = [];
  for (const c of cs) { const l = rows[rows.length - 1]; if (l && c.mid - l.mid < 5) { l.cs.push(c); l.top = Math.min(l.top, c.top); l.bot = Math.max(l.bot, c.bot); } else rows.push({ mid: c.mid, top: c.top, bot: c.bot, cs: [c] }); }
  for (const w of rows) {
    const cells = [];
    for (const c of w.cs.sort((a, b) => a.x0 - b.x0)) { const l = cells[cells.length - 1]; if (l && c.x0 - l.x1 < 5) { l.t += (c.x0 - l.x1 > 1.5 ? " " : "") + c.t; l.x1 = Math.max(l.x1, c.x1); } else cells.push({ t: c.t, x0: c.x0, x1: c.x1 }); }
    w.x0 = Math.min(...cells.map((c) => c.x0)); w.x1 = Math.max(...cells.map((c) => c.x1)); w.t = cells.map((c) => c.t.trim()).join(" ");
    const num = cells.filter((c) => T_NUM.test(c.t.trim())).length;
    w.tiny = cells.every((c) => c.t.trim().length <= 12); // 칸이 좁아 꺾인 글자 조각만 있는 줄
    w.tab = cells.length >= 4 && num / cells.length >= 0.6;
    w.lab = num >= 1 && cells.some((c) => T_KEY.test(c.t.trim())); // 「집중듣기 | 3m | 2m」처럼 이름이 있는 표 줄 (쪽이 나뉘어 달 이름 줄이 앞쪽에 남은 표)
    w.soft = w.tab || (num >= 1 && cells.length >= 2 && num >= cells.length - 1) || T_LAB.test(w.t); // 달이 아직 적어 칸이 빈 줄 · 이름만 떨어진 줄
  }
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].tab && !rows[i].lab) continue;
    let a = i, z = i;
    for (let j = i + 1; j < rows.length && rows[j].top - rows[z].bot < 34 && rows[j].soft; j++) z = j;
    while (a > 0 && rows[a].top - rows[a - 1].bot < 34 && (rows[a - 1].soft || T_HEAD.test(rows[a - 1].t))) a--;
    { let q = a; while (q > 0 && a - q < 12 && rows[a].top - rows[q - 1].bot < 110 && (rows[q - 1].tiny || rows[q - 1].soft)) q--; /* 달 이름이 꺾여도 「초1 》 2023년 ~」 제목 줄까지 */
      if (q > 0 && /》.*20\d\d\s*년/.test(rows[q - 1].t) && rows[a].top - rows[q - 1].bot < 130) a = q - 1; }
    const g = rows.slice(a, z + 1), n = g.filter((w) => w.tab).length, lab = g.filter((w) => w.lab).length;
    if (n >= 3 || lab >= 3 || (n + lab >= 1 && g.some((w) => /》.*20\d\d\s*년/.test(w.t)))) out.push({ a, z, top: rows[a].top, bot: rows[z].bot, x0: Math.min(...rows.slice(a, z + 1).map((w) => w.x0)), x1: Math.max(...rows.slice(a, z + 1).map((w) => w.x1)) });
    i = z;
  }
  // 표 가운데 이름이 두 줄로 꺾여 끊긴 곳은 이어 붙임
  for (let i = 0; i + 1 < out.length; i++) {
    const p = out[i], q = out[i + 1], mid = rows.slice(p.z + 1, q.a);
    if (q.a > p.z && (q.top - p.bot > 45 || mid.length > 3 || !mid.every((w) => w.tiny) || /》.*20\d\d\s*년/.test(rows[q.a].t))) continue;
    out[i] = { a: Math.min(p.a, q.a), z: Math.max(p.z, q.z), top: Math.min(p.top, q.top), bot: Math.max(p.bot, q.bot), x0: Math.min(p.x0, q.x0), x1: Math.max(p.x1, q.x1) }; out.splice(i + 1, 1); i--;
  }
  return out;
}
async function tableShot(page, b) {
  const P = 7, w = b.x1 - b.x0, h = b.bot - b.top + P * 2, k = Math.min(3, 1280 / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
  await page.render({ canvasContext: c.getContext("2d"), viewport: page.getViewport({ scale: k, offsetX: -b.x0 * k, offsetY: -(b.top - P) * k }), background: "#fff" }).promise;
  return { shot: true, width: c.width, height: c.height, canvas: c, fp: `t${Math.round(b.top)}:${c.width}x${c.height}:${Math.random()}` };
}

// 한 쪽에서 글줄과 그림을 자리와 함께 꺼냄
async function pageItems(page, pi, OPS, ext = null) {
  const vp = page.getViewport({ scale: 1 }); const H = vp.height; const out = [];
  const tc = await page.getTextContent();
  const lines = [];
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) { if (it.str && lines.length) lines[lines.length - 1].sp = true; continue; }
    const x = it.transform[4], base = it.transform[5], h = it.height || Math.abs(it.transform[3]) || 10;
    const top = H - base - h, x1 = x + (it.width || 0);
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.base - base) < 2 && x >= last.x1 - 2) { last.t += (x - last.x1 > 1.5 || last.sp ? " " : "") + it.str; last.x1 = Math.max(last.x1, x1); last.sp = false; }
    else lines.push({ t: it.str, x0: x, x1, top, bot: top + h, base, sp: false });
  }
  let tabs = [];
  if (typeof document !== "undefined") {
    const ch = tc.items.filter((it) => it.str && it.str.trim()).map((it) => { const hh = it.height || Math.abs(it.transform[3]) || 10; return { t: it.str, x0: it.transform[4], x1: it.transform[4] + (it.width || 0), top: H - it.transform[5] - hh, bot: H - it.transform[5] }; });
    // 문서 전체의 글 너비로 찍어야 칸 끝이 안 잘리고, 쪽이 나뉜 표도 크기가 같아요
    const X0 = Math.max(0, Math.min(ext?.x0 ?? 1e9, ...ch.map((c) => c.x0)) - 14), X1 = Math.min(vp.width, Math.max(ext?.x1 ?? 0, ...ch.map((c) => c.x1)) + 14);
    for (const t of findTables(ch)) { const b = { ...t, x0: X0, x1: X1 };
      try { tabs.push({ ...b, img: await tableShot(page, b) }); } catch { /* 사진으로 못 만들면 예전처럼 글자로 */ }
    }
  }
  const inTab = (t, b) => tabs.some((x) => (t + b) / 2 >= x.top - 1 && (t + b) / 2 <= x.bot + 1);
  for (const t of tabs) out.push({ pi, top: t.top, bot: t.bot, x0: t.x0, x1: t.x1, kind: "tab", img: t.img });
  for (const l of lines) if (!inTab(l.top, l.bot)) out.push({ pi, top: l.top, bot: l.bot, x0: l.x0, x1: l.x1, kind: "txt", t: l.t });
  const ops = await page.getOperatorList();
  let ctm = [1, 0, 0, 1, 0, 0]; const st = [];
  const want = [];
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], a = ops.argsArray[i];
    if (fn === OPS.save) st.push(ctm);
    else if (fn === OPS.restore) ctm = st.pop() || ctm;
    else if (fn === OPS.transform) ctm = mul(ctm, a);
    else if (fn === OPS.paintFormXObjectBegin) { st.push(ctm); if (a && a[0]) ctm = mul(ctm, a[0]); }
    else if (fn === OPS.paintFormXObjectEnd) ctm = st.pop() || ctm;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const w = Math.abs(ctm[0]) || Math.abs(ctm[2]), h = Math.abs(ctm[3]) || Math.abs(ctm[1]);
      const x0 = Math.min(ctm[4], ctm[4] + ctm[0]), yb = Math.min(ctm[5], ctm[5] + ctm[3]);
      want.push({ id: fn === OPS.paintImageXObject ? a[0] : null, inline: fn === OPS.paintInlineImageXObject ? a[0] : null, x0, bw: w, top: H - yb - h, bot: H - yb });
    }
  }
  for (const w of want) {
    let img = w.inline;
    if (w.id) {
      const store = w.id.startsWith("g_") ? page.commonObjs : page.objs;
      img = await new Promise((res) => { try { store.get(w.id, res); } catch { res(null); } setTimeout(() => res(null), 4000); });
    }
    if (!img || !img.width) continue;
    if (img.bitmap && typeof document !== "undefined") { try { img = snap(img.bitmap); } catch { continue; } }
    const pw = img.width, ph = img.height;
    let kind = null;
    if (pw >= 300 && ph >= 150) kind = "big";
    else if (pw < 60 || ph < 60) kind = null;
    else if (w.bw >= 55 && w.bw <= 76) kind = "cov";
    else if (w.bw >= 90) kind = "tab";
    if (kind) out.push({ pi, top: w.top, bot: w.bot, x0: w.x0, x1: w.x0 + w.bw, kind, img });
  }
  return out;
}

const KW = [["집중듣기", /집듣|집중\s*듣기/], ["흘려듣기", /흘듣|흘려\s*듣기|DVD|dvd|영상/], ["한글책", /한글\s*책|한책|우리말/], ["영어책", /영책|영어\s*책|책\s*읽기|읽기/]];
const KEY = "(DVD\\s*)?(집듣|집중\\s*듣기|흘듣|흘려\\s*듣기|한글\\s*책|한책|영책|영어\\s*책)";
const BARE = new RegExp("^[:\\s]*" + KEY + "(\\s*읽기)?[.:\\s]*$"), SHORT = new RegExp("^" + KEY + "[은는도]?\\s*$");
// 소제목만 묶음을 바꿈: "1. 흘려듣기"처럼 번호가 붙었거나, "한글책" "집듣은"처럼 낱말만 있는 줄 (본문 속 문장은 아님)
const head = (t) => {
  t = t.trim();
  if (t.length > 40) return null;
  if (!(/^(\d{1,2}\s*[.)]|[①-⑩]|#+|<)\s*\S/.test(t) || BARE.test(t) || (t.length <= 8 && SHORT.test(t)))) return null;
  for (const [c, re] of KW) if (re.test(t)) return c;
  return null;
};

// PDF 한 개 → { title, date:[y,m,d]|null, body, pics:[{kind:"big"|"tab", img} | {kind:"col", label, imgs}] }
export async function parsePdf(data, { maxPics = 15 } = {}) {
  const L = await loadLib();
  const pdf = await L.getDocument({ data, useSystemFonts: true, isEvalSupported: false, cMapUrl: CMAPS, cMapPacked: true }).promise;
  let rows = []; const seen = new Set();
  const ext = { x0: 1e9, x1: 0 };
  for (let p = 1; p <= pdf.numPages; p++) for (const it of (await (await pdf.getPage(p)).getTextContent()).items) if (it.str && it.str.trim() && !FOOT.test(it.str)) { ext.x0 = Math.min(ext.x0, it.transform[4]); ext.x1 = Math.max(ext.x1, it.transform[4] + (it.width || 0)); }
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    for (const it of await pageItems(page, p - 1, L.OPS, ext)) {
      if (it.kind === "txt" && FOOT.test(it.t)) continue;
      if (it.kind === "big" || it.kind === "tab") { const f = finger(it.img); if (seen.has(f)) continue; seen.add(f); }
      rows.push(it);
    }
    page.cleanup?.();
  }
  rows.sort((a, b) => a.pi - b.pi || Math.round(a.top) - Math.round(b.top) || a.x0 - b.x0);
  // 쪽이 바뀌며 둘로 나뉜 표는 한 장으로 붙임
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i], b = rows[i + 1];
    if (!a.img?.shot || !b.img?.shot || b.pi !== (a.pe ?? a.pi) + 1 || a.img.height + b.img.height > 2600) continue;
    const c = document.createElement("canvas"), k = a.img.width / b.img.width, h2 = Math.round(b.img.height * k); c.width = a.img.width; c.height = a.img.height + h2;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(a.img.canvas, 0, 0); x.drawImage(b.img.canvas, 0, a.img.height, c.width, h2);
    rows[i] = { ...a, pe: b.pi, img: { shot: true, width: c.width, height: c.height, canvas: c, fp: a.img.fp } }; rows.splice(i + 1, 1); i--;
  }
  const txt = rows.filter((r) => r.kind === "txt");
  if (!txt.length) throw new Error("no-text");
  const maxx = Math.max(...txt.map((r) => r.x1));
  // 제목 · 날짜 · 본문이 시작하는 줄
  const clean = (s) => s.replace(/\u00a0/g, " ").trim();
  const title = clean(txt[0].t).slice(0, 100); let n = 1, date = null;
  for (let i = 1; i < Math.min(6, txt.length); i++) {
    const m = clean(txt[i].t).match(/(20\d\d)[-.](\d\d)[-.](\d\d)/);
    if (m) { date = [+m[1], +m[2], +m[3]]; n = i + 1; break; }
  }
  if (n < txt.length && /^\d+$/.test(clean(txt[n].t))) n++;
  const isZam = /작성자\s*:|조회\s*\d|조회수/.test(txt.slice(1, 5).map((r) => r.t).join(" "));
  // 책 그림마다 한글책(JK)·영상(JD)·영어책(J) 표시 찾기
  const tags = new Map();
  for (let i = 0; i < rows.length;) {
    if (rows[i].kind !== "cov") { i++; continue; }
    let j = i; while (j < rows.length && rows[j].kind === "cov") j++;
    const tg = [];
    for (let m = j; m < rows.length && rows[m].kind !== "cov" && tg.length < j - i; m++) {
      if (rows[m].kind === "txt") { const mm = rows[m].t.match(/^\s*\[(JK|JD|J)\d/); if (mm) tg.push(mm[1]); }
    }
    for (let q = i; q < j; q++) tags.set(q, q - i < tg.length ? tg[q - i] : (tg.length ? tg[tg.length - 1] : null));
    i = j;
  }
  const out = [], pics = [], groups = new Map(); let k = 0, prev = null, state = null;
  rows.forEach((r, qi) => {
    if (r.kind === "txt") {
      k++; if (k <= n) return;
      const t = r.t.replace(/\u00a0/g, " ").replace(/\s+$/, "");
      const h = head(t); if (h) state = h;
      const gap = prev && prev.pi === r.pi && r.top - prev.bot > 9;
      if (gap && out.length && out[out.length - 1] !== "") out.push("");
      const lastOut = out[out.length - 1];
      if (out.length && prev && prev.kind === "txt" && prev.x1 >= maxx - 12 && !gap && lastOut !== "" && lastOut !== MARK) out[out.length - 1] = lastOut + (/\s$/.test(lastOut) ? "" : " ") + t.replace(/^\s+/, "");
      else out.push(t);
      prev = r;
    } else if (k >= n) {
      if (r.kind === "cov") {
        const tg = tags.get(qi);
        const cat = tg === "JK" ? "한글책" : tg === "JD" ? "흘려듣기" : (["집중듣기", "흘려듣기", "영어책"].includes(state) ? state : (tg === "J" ? "영어책" : (state || "책")));
        if (!groups.has(cat)) { const g = { kind: "col", label: cat, imgs: [] }; groups.set(cat, g); out.push(MARK); pics.push(g); }
        groups.get(cat).imgs.push(r.img);
      } else { out.push(MARK); pics.push({ kind: r.kind, img: r.img }); prev = r; }
    }
  });
  while (out.length && (out[out.length - 1] === "" || TAIL.test(out[out.length - 1].trim()))) out.pop();
  while (out.length && out[0] === "") out.shift();
  // 사진이 너무 많으면 뒤쪽 큰 사진부터 뺌 (책 그림 묶음과 표는 남김)
  let lines = out, dropped = 0;
  if (pics.length > maxPics) {
    let over = pics.length - maxPics; const drop = new Set();
    for (let i = pics.length - 1; i >= 0 && over > 0; i--) if (pics[i].kind === "big") { drop.add(i); over--; }
    for (let i = pics.length - 1; i >= 0 && over > 0; i--) if (!drop.has(i)) { drop.add(i); over--; }
    dropped = drop.size;
    let c = -1; lines = out.filter((l) => (l === MARK ? !drop.has(++c) : true));
    for (const i of [...drop].sort((a, b) => b - a)) pics.splice(i, 1);
  }
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n");
  try { await pdf.destroy(); } catch { /* 무시 */ }
  return { title, date, body, pics, isZam, dropped };
}

// ----- 아래는 브라우저에서만: 그림을 JPEG 로 -----
function toCanvas(img) {
  if (img.canvas) return img.canvas;
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  if (img.bitmap) { x.drawImage(img.bitmap, 0, 0); return c; }
  const d = img.data, n = img.width * img.height; const id = x.createImageData(img.width, img.height); const o = id.data;
  if (d.length === n * 4) { for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255; o[i * 4] = d[i * 4] * a + 255 * (1 - a); o[i * 4 + 1] = d[i * 4 + 1] * a + 255 * (1 - a); o[i * 4 + 2] = d[i * 4 + 2] * a + 255 * (1 - a); o[i * 4 + 3] = 255; } }
  else if (d.length === n * 3) { for (let i = 0; i < n; i++) { o[i * 4] = d[i * 3]; o[i * 4 + 1] = d[i * 3 + 1]; o[i * 4 + 2] = d[i * 3 + 2]; o[i * 4 + 3] = 255; } }
  else { const rb = Math.ceil(img.width / 8); for (let y = 0; y < img.height; y++) for (let xx = 0; xx < img.width; xx++) { const v = (d[y * rb + (xx >> 3)] >> (7 - (xx & 7))) & 1 ? 255 : 0; const i = (y * img.width + xx) * 4; o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = 255; } }
  x.putImageData(id, 0, 0); return c;
}
const toBlob = (c, q = 0.85) => new Promise((res) => c.toBlob(res, "image/jpeg", q));
export async function photoBlob(img, max = 1280) {
  let c = toCanvas(img); const s = Math.min(1, max / Math.max(c.width, c.height));
  if (s < 1) { const d = document.createElement("canvas"); d.width = Math.round(c.width * s); d.height = Math.round(c.height * s); d.getContext("2d").drawImage(c, 0, 0, d.width, d.height); c = d; }
  return toBlob(c);
}
// 책 그림 여러 장을 한 장으로 (위에 "한글책 21권")
export async function collageBlob(label, imgs, cols = 8) {
  const CW = 140, CH = 194, G = 8, HD = 44;
  cols = Math.min(cols, Math.max(imgs.length, 4)); const R = Math.ceil(imgs.length / cols);
  const c = document.createElement("canvas"); c.width = cols * CW + (cols + 1) * G; c.height = HD + R * CH + (R + 1) * G; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#3c3c3c"; x.font = '700 24px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; x.textBaseline = "top";
  x.fillText(`${label} ${imgs.length}${label === "흘려듣기" ? "편" : "권"}`, G + 2, 10);
  imgs.forEach((im, i) => {
    let s; try { s = toCanvas(im); } catch { return; }
    const k = Math.min(CW / s.width, CH / s.height, 1), w = Math.round(s.width * k), h = Math.round(s.height * k);
    x.drawImage(s, G + (i % cols) * (CW + G) + Math.round((CW - w) / 2), HD + G + Math.floor(i / cols) * (CH + G) + Math.round((CH - h) / 2), w, h);
  });
  return toBlob(c, 0.86);
}
