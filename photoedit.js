// v564: 사진 꾸미기 — 스티커(바나나북코드 캐릭터·이모지) · 돌리기 · 자르기. editPhoto(file) → 고친 File (취소하면 null)
const EMOJI = ["🙂", "😊", "😆", "😎", "🥰", "🤓", "😺", "🐻", "🐰", "🐶", "🐼", "🦁", "🍌", "⭐", "❤️", "✨", "👍", "📚", "🎉", "🌈"];
const MAXPX = 2400;
let D = null, S = null; // 창 · 지금 상태

function charSvgs() { // 아래 메뉴의 캐릭터 얼굴 5개를 그대로 스티커로
  return [...document.querySelectorAll(".tabbar .tb-face svg")].map((s) => {
    const c = s.cloneNode(true); c.setAttribute("width", "200"); c.setAttribute("height", "213"); c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(c.outerHTML);
  });
}
async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* 아래로 */ }
  return await new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error("decode")); }; im.src = u; });
}
function toCanvas(img) {
  const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, s = Math.min(1, MAXPX / Math.max(w, h));
  const cv = document.createElement("canvas"); cv.width = Math.round(w * s); cv.height = Math.round(h * s);
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); return cv;
}
const loadImg = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });

// v570: 아이폰 사진 앱처럼 기호로 (글씨 설명 없이)
const SV = (d) => `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  st: SV('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2"/><path d="M9 9.5v.5M15 9.5v.5"/>'),
  rot: SV('<rect x="3.5" y="10" width="10.5" height="10.5" rx="1.5"/><path d="M19.5 14v-2.5a5 5 0 0 0-5-5H9"/><path d="M11.5 4 9 6.5 11.5 9"/>'),
  crop: SV('<path d="M6 2.5V16a2 2 0 0 0 2 2h13.5"/><path d="M2.5 6H16a2 2 0 0 1 2 2v13.5"/>'),
  rl: SV('<rect x="3.5" y="10" width="10.5" height="10.5" rx="1.5"/><path d="M19.5 14v-2.5a5 5 0 0 0-5-5H9"/><path d="M11.5 4 9 6.5 11.5 9"/>'),
  rr: SV('<rect x="10" y="10" width="10.5" height="10.5" rx="1.5"/><path d="M4.5 14v-2.5a5 5 0 0 1 5-5H15"/><path d="M12.5 4 15 6.5 12.5 9"/>'),
  flip: SV('<path d="M10 9 4 20h6z"/><path d="M14 9l6 11h-6z"/><path d="M5 5h14M7.5 2.8 5 5l2.5 2.2M16.5 2.8 19 5l-2.5 2.2"/>'),
  ok: SV('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};
function build() {
  D = document.createElement("dialog"); D.className = "page pe-dlg"; D.id = "photoEdit";
  D.innerHTML = `<div class="pe-in">
    <div class="pe-top"><button type="button" class="pe-x" data-pe="cancel">취소</button><b>사진 꾸미기</b><button type="button" class="pe-ok" data-pe="done">다 됐어요</button></div>
    <div class="pe-stage" id="peStage"><div class="pe-box" id="peBox"><canvas id="peCv"></canvas><div class="pe-layer" id="peLayer"></div><div class="pe-crop" id="peCrop" hidden><span class="pe-ch tl" data-h="tl"></span><span class="pe-ch tr" data-h="tr"></span><span class="pe-ch bl" data-h="bl"></span><span class="pe-ch br" data-h="br"></span></div></div></div>
    <div class="pe-tray" id="peTray"></div>
    <div class="pe-tabs"><button type="button" data-tab="st" class="on">${IC.st}<small>스티커</small></button><button type="button" data-tab="rot">${IC.rot}<small>돌리기</small></button><button type="button" data-tab="crop">${IC.crop}<small>자르기</small></button></div>
  </div>`;
  document.body.append(D);
  D.addEventListener("cancel", (e) => { e.preventDefault(); finish(null); });
  D.addEventListener("click", onClick);
  const L = D.querySelector("#peLayer"); L.addEventListener("pointerdown", stDown);
  L.addEventListener("wheel", (e) => { // v565: 컴퓨터 — 스티커 위에서 휠로 크기
    const el = e.target.closest(".pe-st"); if (!el || !S) return; const i = +el.dataset.i, t = S.sts[i]; if (!t) return;
    e.preventDefault(); S.sel = i; t.w = Math.min(1.5, Math.max(0.04, t.w * Math.exp(-e.deltaY * 0.0015))); paintSt();
  }, { passive: false });
  D.querySelector("#peCrop").addEventListener("pointerdown", cropDown);
  addEventListener("resize", () => { if (D.open) { fit(); paintSt(); if (S.tab === "crop") paintCrop(); } });
}
function tray() {
  const T = D.querySelector("#peTray");
  if (S.tab === "st") T.innerHTML = `<div class="pe-row">${S.chars.map((u, i) => `<button type="button" class="pe-s" data-add="c${i}"><img src="${u}" alt="캐릭터"></button>`).join("")}${EMOJI.map((e) => `<button type="button" class="pe-s" data-add="e${e}">${e}</button>`).join("")}</div>`;
  else if (S.tab === "rot") T.innerHTML = `<div class="pe-row pe-ic"><button type="button" data-rot="-90" aria-label="왼쪽으로 돌리기" title="왼쪽으로 돌리기">${IC.rl}</button><button type="button" data-flip="1" aria-label="좌우 뒤집기" title="좌우 뒤집기">${IC.flip}</button><button type="button" data-rot="90" aria-label="오른쪽으로 돌리기" title="오른쪽으로 돌리기">${IC.rr}</button></div>`;
  else T.innerHTML = `<div class="pe-row pe-big"><button type="button" data-ar="0" class="${S.ar === 0 ? "on" : ""}">자유</button><button type="button" data-ar="1" class="${S.ar === 1 ? "on" : ""}">1:1</button><button type="button" data-ar="1.3333" class="${S.ar === 1.3333 ? "on" : ""}">4:3</button><button type="button" data-ar="0.75" class="${S.ar === 0.75 ? "on" : ""}">3:4</button><button type="button" class="pe-apply" data-crop="go" aria-label="자르기" title="자르기">${IC.ok}</button></div>`;
}
function fit() { // 사진을 화면 안에 맞춤
  const st = D.querySelector("#peStage"), cv = D.querySelector("#peCv"), box = D.querySelector("#peBox");
  const W = st.clientWidth - 16, H = st.clientHeight - 16, s = Math.min(W / S.src.width, H / S.src.height);
  S.dw = Math.max(1, Math.round(S.src.width * s)); S.dh = Math.max(1, Math.round(S.src.height * s));
  box.style.width = S.dw + "px"; box.style.height = S.dh + "px";
  const r = devicePixelRatio || 1; cv.width = Math.round(S.dw * r); cv.height = Math.round(S.dh * r); cv.style.width = S.dw + "px"; cv.style.height = S.dh + "px";
  cv.getContext("2d").drawImage(S.src, 0, 0, cv.width, cv.height);
}
function paintSt() {
  const L = D.querySelector("#peLayer");
  L.innerHTML = S.sts.map((t, i) => { const sz = t.w * S.dw;
    return `<div class="pe-st${i === S.sel ? " sel" : ""}" data-i="${i}" style="left:${t.x * S.dw}px;top:${t.y * S.dh}px;width:${sz}px;height:${t.k === "c" ? sz * 1.065 : sz}px;transform:translate(-50%,-50%) rotate(${t.a}rad)">${t.k === "c" ? `<img src="${S.chars[t.v]}" alt="" draggable="false">` : `<span style="font-size:${sz * 0.86}px">${t.v}</span>`}${i === S.sel ? `<button type="button" class="pe-del" data-del="${i}" aria-label="스티커 지우기">✕</button><span class="pe-rs" data-rs="${i}" aria-hidden="true">⤡</span>` : ""}</div>`; }).join("");
}
// 스티커 끌기 · 두 손가락 크기/돌리기 · 모서리 손잡이
const ptr = new Map(); let g = null;
function stDown(e) {
  const del = e.target.closest("[data-del]"); if (del) return;
  if (g && ptr.size >= 1) { ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); D.querySelector("#peLayer").setPointerCapture(e.pointerId); const [p1, p2] = [...ptr.values()]; g = { m: "pin", t: g.t, d0: Math.hypot(p2.x - p1.x, p2.y - p1.y), a0: Math.atan2(p2.y - p1.y, p2.x - p1.x), w0: g.t.w, ta0: g.t.a }; return; } // 두 번째 손가락
  const el = e.target.closest(".pe-st"); if (!el) { if (S.sel !== -1) { S.sel = -1; paintSt(); } return; }
  e.preventDefault(); const i = +el.dataset.i, t = S.sts[i];
  if (S.sel !== i) { S.sel = i; paintSt(); }
  const L = D.querySelector("#peLayer"); L.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const rect = D.querySelector("#peBox").getBoundingClientRect(), cx = rect.left + t.x * S.dw, cy = rect.top + t.y * S.dh;
  const rs = e.target.closest("[data-rs]");
  if (rs) g = { m: "rs", t, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy), a0: Math.atan2(e.clientY - cy, e.clientX - cx), w0: t.w, ta0: t.a };
  else if (ptr.size >= 2) { const [p1, p2] = [...ptr.values()]; g = { m: "pin", t, d0: Math.hypot(p2.x - p1.x, p2.y - p1.y), a0: Math.atan2(p2.y - p1.y, p2.x - p1.x), w0: t.w, ta0: t.a }; }
  else g = { m: "mv", t, x0: e.clientX, y0: e.clientY, tx: t.x, ty: t.y };
  L.onpointermove = (ev) => {
    if (!ptr.has(ev.pointerId)) return; ptr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!g) return; const u = g.t;
    if (g.m === "mv") { u.x = Math.min(1, Math.max(0, g.tx + (ev.clientX - g.x0) / S.dw)); u.y = Math.min(1, Math.max(0, g.ty + (ev.clientY - g.y0) / S.dh)); }
    else if (g.m === "rs") { const d = Math.hypot(ev.clientX - g.cx, ev.clientY - g.cy); u.w = Math.min(1.5, Math.max(0.04, g.w0 * d / Math.max(4, g.d0))); u.a = g.ta0 + Math.atan2(ev.clientY - g.cy, ev.clientX - g.cx) - g.a0; }
    else if (ptr.size >= 2) { const [p1, p2] = [...ptr.values()]; const d = Math.hypot(p2.x - p1.x, p2.y - p1.y); u.w = Math.min(1.5, Math.max(0.04, g.w0 * d / Math.max(4, g.d0))); u.a = g.ta0 + Math.atan2(p2.y - p1.y, p2.x - p1.x) - g.a0; }
    paintSt();
  };
  const up = (ev) => { ptr.delete(ev.pointerId); if (ptr.size === 0) { g = null; L.onpointermove = null; } else if (ptr.size === 1 && g?.m === "pin") { const [p] = [...ptr.values()]; g = { m: "mv", t: g.t, x0: p.x, y0: p.y, tx: g.t.x, ty: g.t.y }; } };
  L.onpointerup = up; L.onpointercancel = up;
}
// 자르기 네모 (화면 좌표 0~1)
function paintCrop() { const c = S.crop, el = D.querySelector("#peCrop"); el.hidden = S.tab !== "crop"; Object.assign(el.style, { left: c.x * S.dw + "px", top: c.y * S.dh + "px", width: c.w * S.dw + "px", height: c.h * S.dh + "px" }); }
function arFix(c, keepCorner) { // 비율 맞추기 (실제 픽셀 기준)
  if (!S.ar) return c; const W = S.src.width, H = S.src.height; let w = c.w * W, h = c.h * H;
  if (w / h > S.ar) w = h * S.ar; else h = w / S.ar;
  const n = { ...c, w: w / W, h: h / H }; if (keepCorner === "tl" || keepCorner === "bl") n.x = c.x + c.w - n.w; if (keepCorner === "tl" || keepCorner === "tr") n.y = c.y + c.h - n.h; return n;
}
function cropDown(e) {
  e.preventDefault(); const el = D.querySelector("#peCrop"); el.setPointerCapture(e.pointerId);
  const h = e.target.dataset.h || "", c0 = { ...S.crop }, x0 = e.clientX, y0 = e.clientY;
  el.onpointermove = (ev) => {
    const dx = (ev.clientX - x0) / S.dw, dy = (ev.clientY - y0) / S.dh; let c = { ...c0 };
    if (!h) { c.x = Math.min(1 - c.w, Math.max(0, c0.x + dx)); c.y = Math.min(1 - c.h, Math.max(0, c0.y + dy)); }
    else {
      if (h.includes("l")) { c.x = Math.min(c0.x + c0.w - 0.06, Math.max(0, c0.x + dx)); c.w = c0.x + c0.w - c.x; }
      if (h.includes("r")) c.w = Math.min(1 - c0.x, Math.max(0.06, c0.w + dx));
      if (h.includes("t")) { c.y = Math.min(c0.y + c0.h - 0.06, Math.max(0, c0.y + dy)); c.h = c0.y + c0.h - c.y; }
      if (h.includes("b")) c.h = Math.min(1 - c0.y, Math.max(0.06, c0.h + dy));
      c = arFix(c, h);
    }
    S.crop = c; paintCrop();
  };
  el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
}
// 스티커까지 사진에 붙여서 새 바탕으로 (돌리기·자르기 전에, 다 됐을 때)
async function flatten() {
  if (!S.sts.length) return S.src;
  const W = S.src.width, H = S.src.height, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d"); x.drawImage(S.src, 0, 0);
  for (const t of S.sts) {
    const sz = t.w * W; x.save(); x.translate(t.x * W, t.y * H); x.rotate(t.a);
    if (t.k === "c") { const im = S.imgs[t.v] || (S.imgs[t.v] = await loadImg(S.chars[t.v])); if (im) x.drawImage(im, -sz / 2, -sz / 2 * 1.065, sz, sz * 1.065); }
    else { x.font = `${sz * 0.86}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t.v, 0, sz * 0.04); }
    x.restore();
  }
  S.sts = []; S.sel = -1; return cv;
}
async function onClick(e) {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.pe === "cancel") return finish(null);
  if (b.dataset.pe === "done") { if (S.ask && !confirm(S.ask)) return; b.disabled = true; try { const cv = await flatten(); const blob = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.9)); finish(blob ? new File([blob], (S.name || "photo").replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : null); } finally { b.disabled = false; } return; }
  if (b.dataset.tab) { if (S.tab === "crop" && b.dataset.tab !== "crop") D.querySelector("#peCrop").hidden = true; S.tab = b.dataset.tab; D.querySelectorAll(".pe-tabs button").forEach((x) => x.classList.toggle("on", x === b));
    if (S.tab === "crop") { S.src = await flatten(); fit(); paintSt(); S.crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; S.crop = arFix(S.crop); paintCrop(); }
    tray(); return; }
  if (b.dataset.add) { const v = b.dataset.add; S.sts.push({ k: v[0], v: v[0] === "c" ? +v.slice(1) : v.slice(1), x: 0.5, y: 0.5, w: 0.28, a: 0 }); S.sel = S.sts.length - 1; paintSt(); return; }
  if (b.dataset.del) { S.sts.splice(+b.dataset.del, 1); S.sel = -1; paintSt(); return; }
  if (b.dataset.rot || b.dataset.flip) {
    const src = await flatten(), r = +(b.dataset.rot || 0), cv = document.createElement("canvas"), turn = Math.abs(r) === 90;
    cv.width = turn ? src.height : src.width; cv.height = turn ? src.width : src.height; const x = cv.getContext("2d");
    x.translate(cv.width / 2, cv.height / 2); if (b.dataset.flip) x.scale(-1, 1); else x.rotate((r * Math.PI) / 180); x.drawImage(src, -src.width / 2, -src.height / 2);
    S.src = cv; fit(); paintSt(); return;
  }
  if (b.dataset.ar != null) { S.ar = +b.dataset.ar; S.crop = arFix({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 }); paintCrop(); tray(); return; }
  if (b.dataset.crop) {
    const c = S.crop, W = S.src.width, H = S.src.height, cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(c.w * W)); cv.height = Math.max(1, Math.round(c.h * H));
    cv.getContext("2d").drawImage(S.src, c.x * W, c.y * H, c.w * W, c.h * H, 0, 0, cv.width, cv.height);
    S.src = cv; S.crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; S.crop = arFix(S.crop); fit(); paintSt(); paintCrop();
  }
}
let done = null;
function finish(v) { if (D?.open) D.close(); const d = done; done = null; S = null; d?.(v); }
export async function editPhoto(file, ask = "") { // ask: 「다 됐어요」 전에 한 번 묻는 글 (v782)
  if (!D) build();
  let img; try { img = await decode(file); } catch { return null; }
  S = { ask, src: toCanvas(img), name: file.name || "photo", tab: "st", sts: [], sel: -1, crop: { x: 0, y: 0, w: 1, h: 1 }, ar: 0, chars: charSvgs(), imgs: {} };
  D.querySelectorAll(".pe-tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === "st"));
  D.querySelector("#peCrop").hidden = true; tray();
  D.showModal(); requestAnimationFrame(() => { fit(); paintSt(); });
  return new Promise((ok) => { done = ok; });
}
