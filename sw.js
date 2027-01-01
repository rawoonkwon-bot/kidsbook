// 앱 파일과 바코드 엔진을 기기에 저장해 두 번째 방문부터 즉시 실행
const CACHE = "kbc-v762";
// v580: 요청 줄이기 — 파일 지문표. 올리기 전에 mksw.py 가 채움. FILES_FOR 가 CACHE 와 다르면(깜빡하고 안 돌리면) 예전처럼 늘 서버 먼저
const FILES_FOR = "kbc-v762";
const FILES = {"/anyimp.js":"dcfcdeae674b","/app.js":"4e1fca3fcbee","/arref.js":"d145f86f9099","/authors.js":"f1d7e35638df","/bft.js":"9b393e443f5c","/bigstore.js":"f65603a74538","/docview.js":"99fb59020205","/enrec.js":"4688a37f5949","/era.js":"ed4710d95466","/essay.js":"fc97dbeb389f","/faces.js":"4b983a6954cd","/faces.svg":"f43f0244644a","/fruits.js":"593098ddda9f","/gb.html":"df4fc8192cae","/gbx.js":"9bfb1b3d97c7","/hanja.js":"17aa818c44a2","/hj.html":"0440f67b57c6","/hjcard.html":"c793cc055d3f","/hjstroke.json":"c385b2d53c4e","/hunt.html":"05d4754d1331","/icon-h.svg":"03eb9bbf50eb","/icon.svg":"82874de7df76","/icons.js":"9aae4ca2ba03","/index.html":"faa5efd2496e","/isbn.js":"8df244397048","/jam.js":"704a5c8a2ca6","/jinpdf.js":"0d35b87c13de","/jintab.js":"ab079a4335da","/logo.svg":"c69030f39046","/lookup.js":"b2a4a5d05d18","/lv.js":"64df88b6c425","/math.js":"c6c0568d5a14","/mid.js":"4e1bb0c1a732","/nsl.js":"0240e2bbefb3","/ortqr.js":"30d216222326","/photoedit.js":"42a01102a5f3","/plan.js":"a696d0fd6a9d","/privacy-next.html":"b62a60f36aeb","/privacy.html":"ff74cc19d35c","/report.js":"e9abab82ea31","/rich.js":"8b5888ec62f8","/saja.js":"17491e85a680","/scanner.js":"20abaa3ef066","/serqr.js":"e4adbd1f5976","/sjcard.html":"3e24735cf777","/snu.js":"5ecde96fb159","/snucovers.js":"4b220a1bbdfc","/styles.css":"c4afba477cf3","/sub.js":"0d71dcc15eab","/sujunet.js":"0fac01bc58b5","/sujupdf.js":"0d35b87c13de","/sync.js":"8d566d122a1f","/tbcovers.js":"24bc68d80acd","/textbook.js":"8211586ad2ae","/twins.js":"4d42b55c16b7","/us.js":"662f6e4adf12","/ws.css":"968ed1d22f8a","/ws.html":"75db0b8f81fd","/xlsx.js":"195fa7f56c91"};
const MAPPED = FILES_FOR === CACHE;
const fileOf = (p) => (p === "/" ? "/index.html" : p);
const hashOf = (p) => (MAPPED && Object.hasOwn(FILES, fileOf(p)) ? FILES[fileOf(p)] : "");
const keyOf = (p) => `${fileOf(p)}?h=${hashOf(p)}`;
const sha = async (buf) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", buf))].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 12);
// 서버에서 받아 지문이 맞을 때만 보관 (안 맞으면 보관하지 않고 그대로 보여 줌)
async function takeFile(c, p) {
  const res = await fetch(fileOf(p) === "/index.html" ? "/" : p, { cache: "no-cache" });
  if (res.ok && !res.redirected && (await sha(await res.clone().arrayBuffer())) === hashOf(p)) await c.put(keyOf(p), res.clone());
  return res;
}
// 새 버전 준비: 지문이 같은 파일은 이 기기의 지난 보관함에서 옮기고, 바뀐 것만 받음
async function prepare() {
  const c = await caches.open(CACHE), olds = (await caches.keys()).filter((k) => /^kbc-v\d+$/.test(k) && k !== CACHE), need = new Set(ASSETS.map(fileOf));
  for (const p of Object.keys(FILES)) {
    let hit = await c.match(keyOf(p));
    if (hit) continue;
    for (const o of olds) { hit = await (await caches.open(o)).match(keyOf(p)); if (hit) { await c.put(keyOf(p), hit); break; } }
    if (!hit && need.has(p)) { const r = await takeFile(c, p); if (!r.ok) throw new Error(p); }
  }
}
// 바코드 엔진(JS+WASM)은 버전 고정 주소라 업데이트해도 지우지 않는 별도 보관함에 둠
const LIB_CACHE = "kbc-lib-v1";
// v350: 프로필 사진 보관함 (업데이트해도 지우지 않음)
const IMG_CACHE = "kbc-img-v1";
// v364: 책 표지 보관함 (미국 학교 추천 표지 · Open Library 표지를 옮겨 둔 것, 업데이트해도 지우지 않음, 최대 2000장)
const COVER_CACHE = "kbc-cover-v1";
const COVERS = "https://eijfdogmyoxvjwmnryct.supabase.co/storage/v1/object/public/covers/";
const coverMiss = new Set(), coverSent = new Set();
// v447: 보관함에 없다고 나온 표지는 하루 동안 다시 묻지 않음 (서비스워커가 다시 켜져도 기억)
const MISS_CACHE = "kbc-covmiss-v1", MISS_DAY = 864e5;
const missUrl = (key) => "https://kbc.miss/" + key;
async function missHas(key) {
  if (coverMiss.has(key)) return true;
  try { const r = await (await caches.open(MISS_CACHE)).match(missUrl(key)); if (r && Date.now() - Number(await r.text()) < MISS_DAY) { coverMiss.add(key); return true; } } catch {}
  return false;
}
async function missPut(key) {
  try {
    const c = await caches.open(MISS_CACHE); await c.put(missUrl(key), new Response(String(Date.now())));
    if (Math.random() < 0.05) { const ks = await c.keys(); if (ks.length > 3000) await Promise.all(ks.slice(0, ks.length - 3000).map((k) => c.delete(k))); }
  } catch {}
}
const putCover = (c, key, res) => { c.put(key, res); c.keys().then((ks) => { if (ks.length > 2000) c.delete(ks[0]); }); };
const ASSETS = ["/", "/index.html", "/styles.css", "/app.js", "/scanner.js", "/lookup.js", "/isbn.js", "/sync.js", "/jam.js", "/bigstore.js", "/sujunet.js", "/anyimp.js", "/report.js", "/xlsx.js", "/mid.js", "/enrec.js", "/arref.js", "/bft.js", "/lv.js", "/twins.js", "/icons.js", "/essay.js", "/gbx.js", "/plan.js", "/faces.js", "/fruits.js", "/math.js", "/ortqr.js", "/serqr.js", "/rich.js", "/jintab.js", "/photoedit.js", "/textbook.js", "/ws.css", "/ws.html", "/hanja.js", "/hj.html", "/hjcard.html",
  "/icon.svg", "/logo.svg", "/faces.svg", "/manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(MAPPED ? prepare() : caches.open(CACHE).then((c) => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LIB_CACHE && k !== IMG_CACHE && k !== COVER_CACHE && k !== MISS_CACHE && k !== "kbc-data-v1").map((k) => caches.delete(k)))));
  self.clients.claim();
});
// 앱이 "지금 몇 버전으로 열렸는지" 물어보면 답함
self.addEventListener("message", (e) => { if (e.data?.type === "ver") e.ports[0]?.postMessage(CACHE); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // 바코드 엔진(jsDelivr JS + fastly WASM, 버전 고정)은 캐시 우선 → 한 번 받으면 업데이트 후에도 바로 인식
  if (url.hostname === "cdn.jsdelivr.net" || url.hostname === "fastly.jsdelivr.net") {
    e.respondWith(caches.open(LIB_CACHE).then((c) => c.match(e.request).then((r) => r ||
      fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  // v364: Open Library 표지(한 장 2초 넘게 걸림) → 우리 보관함(covers)에 있으면 거기서, 없으면 원래 주소 + 앱에 "채워 줘" 알림
  const ol = url.hostname === "covers.openlibrary.org" && url.pathname.match(/^\/b\/(isbn|id)\/([0-9Xx]{1,13})-[SML]\.jpg$/);
  if (ol) {
    const key = `${ol[1]}/${ol[2].toUpperCase()}.webp`, src = COVERS + key;
    e.respondWith(caches.open(COVER_CACHE).then((c) => c.match(src).then((r) => r || missHas(key).then((miss) => miss ? Promise.reject() :
      fetch(src, { mode: "cors", credentials: "omit" }).then((res) => { if (!res.ok) { missPut(key); throw 0; } putCover(c, src, res.clone()); return res; }))))
      .catch(() => {
        if (!coverSent.has(key)) { coverSent.add(key); coverMiss.add(key); self.clients.get(e.clientId).then((cl) => cl?.postMessage({ type: "cover-miss", key, src: url.href })).catch(() => {}); }
        return fetch(e.request);
      }));
    return;
  }
  // v350: 프로필 사진(파일 이름이 바뀔 때마다 새 주소)은 한 번 받으면 기기에 두고 다시 받지 않음 · 최대 300장
  // v364: 미국 학교 추천 표지(avatars/…/us/)는 표지 보관함에 (프로필 사진 300장 자리를 밀어내지 않게)
  if (url.pathname.includes("/storage/v1/object/public/avatars/")) {
    const key = url.origin + url.pathname, cov = url.pathname.includes("/us/"); // 그림 요청(no-cors)도 열어 볼 수 있게 cors로 받아 보관
    e.respondWith(caches.open(cov ? COVER_CACHE : IMG_CACHE).then((c) => c.match(key).then((r) => r ||
      fetch(key, { mode: "cors", credentials: "omit" }).then((res) => { if (res.ok) { if (cov) putCover(c, key, res.clone()); else { c.put(key, res.clone()); c.keys().then((ks) => { if (ks.length > 300) c.delete(ks[0]); }); } } return res; })
        .catch(() => fetch(e.request)))));
    return;
  }
  if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return; // 도서 조회는 항상 네트워크
  if (url.pathname === "/sw.js") return;
  // v580: 지문이 있는 파일은 이 기기 것 먼저 (지문이 바뀐 새 버전이 오면 prepare 가 새로 받아 둠)
  if (hashOf(url.pathname)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(keyOf(url.pathname)).then((r) => r || takeFile(c, url.pathname))).catch(() => fetch(e.request)));
    return;
  }
  if (MAPPED && /^\/(i\/)?[\w-]+\.(png|svg)$/.test(url.pathname)) { // 아이콘 그림은 버전마다 한 번
    e.respondWith(caches.open(CACHE).then((c) => c.match(url.pathname).then((r) => r || fetch(e.request).then((res) => { if (res.ok) c.put(url.pathname, res.clone()); return res; }))));
    return;
  }
  // 앱 코드는 네트워크 우선(업데이트 반영), 실패 시 캐시
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
