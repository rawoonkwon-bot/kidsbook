// v376: 책 표지 그림을 우리 서버가 대신 받아 줌 → 앱이 줄여서(200px webp) 우리 표지 보관함(covers)에 사본을 둠
// 책 표지 사이트만 받아요 (다른 주소는 거절)
const HOSTS = /^(search1\.kakaocdn\.net|t1\.daumcdn\.net|covers\.openlibrary\.org|image\.aladin\.co\.kr|books\.google\.com|books\.googleusercontent\.com|www\.nl\.go\.kr|cover\.nl\.go\.kr|image\.yes24\.com|contents\.kyobobook\.co\.kr)$/;

function pick(u) {
  // 카카오 작은 그림(120×174)이면 원본 주소로 (더 선명하게)
  if (u.hostname === "search1.kakaocdn.net") {
    const f = u.searchParams.get("fname");
    if (f) { try { const o = new URL(f.replace(/^http:/, "https:")); if (HOSTS.test(o.hostname)) return [o.href, u.href]; } catch { /* 아래로 */ } }
  }
  return [u.href];
}

export default async function handler(req, res) {
  let u;
  try { u = new URL(String(req.query.u || "")); } catch { return res.status(400).json({ error: "bad url" }); }
  if (!/^https?:$/.test(u.protocol) || !HOSTS.test(u.hostname)) return res.status(400).json({ error: "host not allowed" });
  u.protocol = "https:";
  for (const href of pick(u)) {
    try {
      const r = await fetch(href, { headers: { "user-agent": "Mozilla/5.0 bananabookcode-cover" }, redirect: "follow" });
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !/^image\//.test(type)) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 200 || buf.length > 3000000) continue; // 1×1 빈 그림이나 너무 큰 그림은 건너뜀
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "public, s-maxage=604800, stale-while-revalidate=2592000");
      return res.status(200).send(buf);
    } catch { /* 다음 주소 */ }
  }
  return res.status(404).json({ error: "no image" });
}
