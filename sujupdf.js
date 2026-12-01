// 잠수네 책벌레 PDF → 엑셀에서 읽은 줄과 같은 모양으로 바꿔요.
// 기기 안에서만 처리해요. PDF 읽는 부품(pdf.js)은 진행글 가져오기와 같은 것을 써요.
import { loadLib } from "./jinpdf.js";
const CMAPS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/";

// 평가 그림(29×14) 가운데 '5점' 그림의 모양. 글자 자리만 1로 적은 것.
const BADGE5 = "29x14:0000000000000000000000000000000000000000000000000000000000000000000000011111101000000000000000111110001000010000000000000001000000011011100000000000000010000001001001000000000000000111100100001010000000000000000000100000000000000000000000000001001111111000000000000000100010010000010000000000000000111000100000100000000000000000000001111111000000000000000000000000000000000000000000000000000000000000000000";
const SCORE_WORD = { 5: "아주 재미있다" };

const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

// 그림을 흰 바탕 위 밝기 값으로 (기기마다 그림을 주는 모양이 달라요)
function lum(img) {
  if (!img || !img.width) return null;
  const w = img.width, h = img.height;
  if (img.bitmap && typeof document !== "undefined") {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img.bitmap, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
    return { w, h, v: out };
  }
  const d = img.data; if (!d) return null;
  const out = new Uint8Array(w * h), n = w * h;
  if (d.length >= n * 4) for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255, g = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10; out[i] = g * a + 255 * (1 - a); }
  else if (d.length >= n * 3) for (let i = 0; i < n; i++) out[i] = (d[i * 3] * 3 + d[i * 3 + 1] * 6 + d[i * 3 + 2]) / 10;
  else if (d.length >= n) for (let i = 0; i < n; i++) out[i] = d[i];
  else return null;
  return { w, h, v: out };
}
// 밝기 → 글자 자리만 1인 줄 (바탕보다 뚜렷이 밝은 곳)
export function badgeBits(img) {
  const l = lum(img); if (!l) return "";
  const s = [...l.v].sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.3)], hi = s[s.length - 1];
  if (hi - lo < 40) return "";
  const cut = (lo + hi) / 2; let bits = "";
  for (let i = 0; i < l.v.length; i++) bits += l.v[i] > cut ? "1" : "0";
  return `${l.w}x${l.h}:${bits}`;
}
function scoreOf(bits) {
  if (!bits || !BADGE5.includes(":")) return 0;
  const [sa, a] = bits.split(":"), [sb, b] = BADGE5.split(":");
  if (sa !== sb || a.length !== b.length) return 0;
  let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  return diff <= 4 ? 5 : 0; // 숫자 하나만 달라도 이보다 많이 달라요
}

async function pageParts(page, OPS) {
  const H = page.getViewport({ scale: 1 }).height;
  const txt = [];
  for (const it of (await page.getTextContent()).items) {
    if (!it.str || !it.str.trim()) continue;
    const h = it.height || Math.abs(it.transform[3]) || 10;
    txt.push({ x: it.transform[4], top: H - it.transform[5] - h, mid: H - it.transform[5] - h / 2, str: it.str });
  }
  const ops = await page.getOperatorList();
  let ctm = [1, 0, 0, 1, 0, 0]; const st = [], pics = [];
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
      pics.push({ id: fn === OPS.paintImageXObject ? a[0] : null, inline: fn === OPS.paintInlineImageXObject ? a[0] : null, x: x0, w, h, mid: H - yb - h / 2 });
    }
  }
  const got = new Map();
  const image = async (p) => {
    if (p.inline) return p.inline;
    if (!got.has(p.id)) {
      const store = p.id.startsWith("g_") ? page.commonObjs : page.objs;
      got.set(p.id, await new Promise((res) => { try { store.get(p.id, res); } catch { res(null); } setTimeout(() => res(null), 4000); }));
    }
    return got.get(p.id);
  };
  return { txt, pics, image };
}

// PDF → [{ 책제목, "작가(글)", 출판사, 쪽수, 읽은날짜, 평가, 우리집책장 }]  + info
export async function readSujuNetPdf(data) {
  const L = await loadLib();
  const pdf = await L.getDocument({ data, useSystemFonts: true, isEvalSupported: false, cMapUrl: CMAPS, cMapPacked: true }).promise;
  const rows = []; let geo = null, any = false, stars = 0, unknown = 0;
  const bitsById = new Map();
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const { txt, pics, image } = await pageParts(page, L.OPS);
    if (txt.length) any = true;
    // 표 머리: '번호' … '평가' 가 한 줄에 있는 곳. 칸 자리를 여기에 맞춰요.
    let headTop = -1;
    const no = txt.find((t) => t.str.trim() === "번호");
    const ev = no && txt.find((t) => t.str.trim() === "평가" && Math.abs(t.top - no.top) < 4);
    if (no && ev && ev.x - no.x > 100) { geo = { x0: no.x, k: (ev.x - no.x) / 522 }; headTop = no.top; }
    if (!geo) continue;
    const u = (x) => (x - geo.x0) / geo.k + 33; // 기준 쪽(너비 595)에서의 가로 자리
    const anchors = txt.filter((t) => t.top > headTop + 2 && u(t.x) < 60 && /^\d+$/.test(t.str.trim()))
      .map((t) => ({ mid: t.mid, no: +t.str.trim(), stage: "", title: [], author: [], pub: [], pages: "", date: "", home: false, badge: null }));
    if (!anchors.length) { page.cleanup?.(); continue; }
    const near = (mid) => { let best = null, d = 11 * geo.k; for (const a of anchors) { const e = Math.abs(a.mid - mid); if (e < d) { d = e; best = a; } } return best; };
    for (const t of txt) {
      if (t.top <= headTop + 2) continue;
      const a = near(t.mid), x = u(t.x); if (!a || x < 60) continue;
      if (x < 84) { const m = t.str.match(/^\s*(JK?\d+)\s*(.*)$/i); if (m) { a.stage = m[1].toUpperCase(); if (m[2].trim()) a.title.push({ top: t.top - 1, x: t.x, s: m[2] }); } else a.title.push({ top: t.top, x: t.x, s: t.str }); }
      else if (x < 338) a.title.push({ top: t.top, x: t.x, s: t.str });
      else if (x < 405) a.author.push({ top: t.top, x: t.x, s: t.str });
      else if (x < 472) a.pub.push({ top: t.top, x: t.x, s: t.str });
      else if (x < 503) a.pages += t.str;
      else if (x < 548) a.date += t.str;
    }
    for (const pic of pics) {
      const a = near(pic.mid), x = u(pic.x); if (!a) continue;
      if (x >= 540) a.badge = pic;
      else if (x >= 84 && x < 345 && pic.w < 24 * geo.k && Math.abs(pic.w - pic.h) < 4 * geo.k) a.home = true;
    }
    const join = (arr) => arr.sort((m, n) => Math.round(m.top / 4) - Math.round(n.top / 4) || m.x - n.x).map((m) => m.s.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    for (const a of anchors) {
      const title = join(a.title); if (!title) continue;
      const d = a.date.match(/(\d{2,4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
      const day = d ? `${d[1].length === 2 ? "20" + d[1] : d[1]}-${d[2].padStart(2, "0")}-${d[3].padStart(2, "0")}` : "";
      let score = 0;
      if (a.badge) {
        const key = a.badge.id || a.badge;
        if (!bitsById.has(key)) bitsById.set(key, badgeBits(await image(a.badge)));
        score = scoreOf(bitsById.get(key));
        if (score) stars++; else unknown++;
      }
      rows.push({
        "번호": String(a.no),
        "책제목": (a.stage ? `[${a.stage}] ` : "") + title,
        "작가(글)": join(a.author),
        "출판사": join(a.pub).replace(/…$/, "").trim(),
        "쪽수": (a.pages.match(/\d+/) || [""])[0],
        "읽은날짜": day,
        "평가": SCORE_WORD[score] || "",
        "우리집책장": a.home ? "O" : "",
      });
    }
    page.cleanup?.();
  }
  if (!any) throw new Error("no-text");
  if (!geo || !rows.length) throw new Error("not-bookworm");
  return { rows, info: { stars, unknown, home: rows.filter((r) => r["우리집책장"]).length, badges: [...new Set(bitsById.values())] } };
}
