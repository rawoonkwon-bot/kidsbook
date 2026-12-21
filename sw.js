// 앱 파일과 바코드 엔진을 기기에 저장해 두 번째 방문부터 즉시 실행
const CACHE = "kbc-v574";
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
const ASSETS = ["/", "/index.html", "/styles.css", "/app.js", "/scanner.js", "/lookup.js", "/isbn.js", "/sync.js", "/jam.js", "/bigstore.js", "/sujunet.js", "/anyimp.js", "/report.js", "/xlsx.js", "/mid.js", "/enrec.js", "/arref.js", "/bft.js", "/lv.js", "/twins.js", "/icons.js", "/essay.js", "/gbx.js", "/faces.js", "/fruits.js", "/math.js", "/ortqr.js", "/serqr.js", "/rich.js", "/photoedit.js", "/textbook.js", "/ws.css", "/ws.html", "/hanja.js", "/hj.html", "/hjcard.html",
  "/icon.svg", "/logo.svg", "/faces.svg", "/manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LIB_CACHE && k !== IMG_CACHE && k !== COVER_CACHE && k !== MISS_CACHE && k !== "kbc-data-v1").map((k) => caches.delete(k)))));
  self.clients.claim();
});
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
  // 앱 코드는 네트워크 우선(업데이트 반영), 실패 시 캐시
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
