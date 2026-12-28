// v686: 붙인 파일을 글에서 바로 보기 — PDF는 첫 장이 바로 보이고 누르면 끝까지, 워드·엑셀·파워포인트는 「바로 보기」를 누르면 열려요
const B = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/", BIG = 6 * 1048576;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ext = (f) => (String(f.path || f.name).match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
const OFFICE = { doc: "워드", docx: "워드", xls: "엑셀", xlsx: "엑셀", ppt: "파워포인트", pptx: "파워포인트" };
let lib = null; // 오래된 휴대폰에서도 열리는 판
const load = () => (lib ||= import(B + "legacy/build/pdf.min.mjs").then((m) => { m.GlobalWorkerOptions.workerSrc = B + "legacy/build/pdf.worker.min.mjs"; return m; }).catch((e) => { lib = null; throw e; }));
let live = []; // 지금 화면에 열린 것 (글을 닫으면 모두 치움)
export function clearDocs(box) { live = live.filter((x) => { if (box && x.box !== box) return true; x.stop(); return false; }); if (box) box.innerHTML = ""; }

// files: [{path,name,size}] · url(path) → 볼 수 있는 주소 · office: 워드·엑셀·파워포인트도 보여 줄지 · zoom(그림 주소) → 크게 보기
export function mountDocs(box, files, { url, office = false, zoom = null }) {
  clearDocs(box);
  for (const f of files || []) {
    const x = ext(f), kind = x === "pdf" ? "pdf" : office && OFFICE[x] ? "office" : ""; if (!kind) continue;
    const el = document.createElement("section"); el.className = "dv dv-" + kind; box.append(el);
    if (kind === "pdf") pdfBox(box, el, f, url, zoom); else officeBox(box, el, f, url, OFFICE[x]);
  }
}
function officeBox(box, el, f, url, ko) {
  const btn = (on) => { el.innerHTML = `<button type="button" class="dv-b" aria-expanded="${on}"><b>${esc(f.name)}</b><span>${on ? "닫기" : "바로 보기 ›"}</span></button>`; };
  btn(false); let on = false;
  const click = async (e) => {
    if (!e.target.closest(".dv-b")) return;
    on = !on; btn(on); if (!on) return;
    const wait = document.createElement("p"); wait.className = "dv-m"; wait.textContent = `${ko} 파일을 여는 중이에요…`; el.append(wait);
    try {
      const u = await url(f.path); if (!on || !el.isConnected) return;
      const fr = document.createElement("iframe"); fr.className = "dv-f"; fr.title = f.name; fr.allowFullscreen = true; fr.referrerPolicy = "no-referrer";
      fr.src = "https://view.officeapps.live.com/op/embed.aspx?src=" + encodeURIComponent(u);
      fr.addEventListener("load", () => { wait.textContent = "마이크로소프트 문서 보기예요 · 안 보이면 아래에서 내려받아 주세요"; }, { once: true });
      wait.before(fr);
    } catch { wait.textContent = "열지 못했어요. 아래에서 내려받아 주세요"; }
  };
  el.addEventListener("click", click);
  live.push({ box, stop() { on = false; el.remove(); } });
}
function pdfBox(box, el, f, url, zoom) {
  let doc = null, dead = false, open = false, io = null, task = null;
  const pages = new Map(); // 쪽 칸 → { n, busy, done }
  el.innerHTML = `<p class="dv-n">${esc(f.name)}</p><div class="dv-ps"></div><p class="dv-m"></p>`;
  const ps = el.querySelector(".dv-ps"), msg = el.querySelector(".dv-m");
  const draw = async (n, cv, w) => {
    const pg = await doc.getPage(n), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: w / v0.width });
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    await pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise; pg.cleanup();
  };
  const width = () => Math.min(1500, Math.round((ps.clientWidth || 340) * Math.min(3, Math.max(2, devicePixelRatio || 1))));
  const show = async (d) => { const s = pages.get(d); if (!s || s.busy || s.done || dead) return; s.busy = true;
    try { const cv = document.createElement("canvas"); await draw(s.n, cv, width()); if (dead) return; d.replaceChildren(cv); d.style.aspectRatio = `${cv.width}/${cv.height}`; s.done = true; if (!s.near) hide(d); }
    catch { if (!dead) d.textContent = "이 쪽은 못 그렸어요"; } finally { s.busy = false; } };
  const hide = (d) => { const s = pages.get(d); if (!s?.done || s.n === 1) return; const cv = d.querySelector("canvas"); if (cv) cv.width = cv.height = 0; d.replaceChildren(); s.done = false; }; // 멀어진 쪽은 지워서 휴대폰이 안 느려지게
  const add = (n, ratio) => { const d = document.createElement("div"); d.className = "dv-p"; d.dataset.n = n; d.style.aspectRatio = ratio; if (zoom) { d.role = "button"; d.tabIndex = 0; d.setAttribute("aria-label", `${n}쪽 크게 보기`); } pages.set(d, { n, near: n === 1 }); ps.append(d); return d; };
  const foot = () => { const n = doc.numPages; msg.innerHTML = n > 1 ? `<button type="button" class="dv-more">${open ? "첫 장만 보기" : `나머지 ${n - 1}장 펼쳐 보기 ›`}</button>` : ""; };
  const start = async () => {
    msg.textContent = "PDF를 여는 중이에요…";
    try {
      const [L, u] = await Promise.all([load(), url(f.path)]); if (dead) return;
      task = L.getDocument({ url: u, cMapUrl: B + "cmaps/", cMapPacked: true, standardFontDataUrl: B + "standard_fonts/", isEvalSupported: false }); doc = await task.promise; if (dead) { task.destroy(); return; }
      const v = (await doc.getPage(1)).getViewport({ scale: 1 }), first = add(1, `${v.width}/${v.height}`); await show(first); if (!dead) foot();
    } catch { if (!dead) { ps.replaceChildren(); msg.textContent = "여기서는 못 보여 드려요. 아래에서 내려받아 주세요"; } }
  };
  el.addEventListener("click", async (e) => {
    if (e.target.closest(".dv-go")) { start(); return; }
    if (e.target.closest(".dv-more")) {
      open = !open; const first = ps.firstElementChild;
      if (open) { io ||= new IntersectionObserver((es) => { for (const x of es) { const s = pages.get(x.target); if (!s) continue; s.near = x.isIntersecting; if (s.near) show(x.target); else hide(x.target); } }, { root: box.closest("dialog"), rootMargin: "1200px 0px" }); for (let n = 2; n <= doc.numPages; n++) io.observe(add(n, first.style.aspectRatio)); }
      else { io?.disconnect(); io = null; for (const d of [...pages.keys()]) if (pages.get(d).n > 1) { hide(d); d.remove(); pages.delete(d); } el.scrollIntoView({ block: "nearest" }); }
      foot(); return;
    }
    const d = e.target.closest(".dv-p"); if (!d || !zoom || !doc || d.dataset.w) return; d.dataset.w = 1;
    try { const cv = document.createElement("canvas"); await draw(+d.dataset.n, cv, 1800); cv.toBlob((b) => { cv.width = cv.height = 0; if (b && !dead) zoom(URL.createObjectURL(b)); }, "image/jpeg", 0.9); } catch { /* 그대로 */ } finally { delete d.dataset.w; }
  });
  if ((f.size || 0) > BIG) msg.innerHTML = `<button type="button" class="dv-more dv-go">PDF 바로 보기 (${(f.size / 1048576).toFixed(1)}MB) ›</button>`; // 큰 파일은 눌렀을 때만 (데이터)
  else { const see = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { see.disconnect(); start(); } }, { root: box.closest("dialog"), rootMargin: "300px 0px" }); see.observe(el); }
  live.push({ box, stop() { dead = true; io?.disconnect(); for (const d of pages.keys()) { const cv = d.querySelector("canvas"); if (cv) cv.width = cv.height = 0; } task?.destroy(); el.remove(); } });
}
