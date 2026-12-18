// v504: 도서관에서 빌릴 책 — 도서관 정보나루(data4library.kr) Open API를 우리 서버에서 대신 불러요
// 인증키 LIB_API_KEY는 Vercel 환경변수에만 둬요 (앱에는 안 보임). 같은 질문은 CDN에 기억해 여러 집이 같이 써요.
//   ?a=libs&region=11            → 그 시·도 공공도서관 목록 { libs:[{code,name,addr}] }   (하루 기억)
//   ?a=has&lib=111001&isbn=978…   → 그 도서관에 있는지 · 지금 빌릴 수 있는지 { has, loan } (1시간 기억)
//   ?a=info&isbn=978…             → 분류번호(KDC) { kdc, kdcName }                         (30일 기억)
const OK_HOST = /(^|\.)bananabookcode\.com$|(^|\.)vercel\.app$|^localhost$/;
const BASE = "https://data4library.kr/api";

export default async function handler(req, res) {
  try {
    const ref = req.headers.referer || req.headers.origin || "";
    if (ref && !OK_HOST.test(new URL(ref).hostname)) return res.status(403).json({ error: "forbidden" });
  } catch { return res.status(403).json({ error: "forbidden" }); }
  const key = (process.env.LIB_API_KEY || "").trim();
  if (!key) return res.status(200).json({ error: "no key" });
  const a = String(req.query.a || "");
  const get = async (path, params, ms = 8000) => {
    const u = `${BASE}/${path}?authKey=${encodeURIComponent(key)}&format=json&${new URLSearchParams(params)}`;
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(u, { signal: ac.signal }); if (!r.ok) throw new Error(`lib ${r.status}`);
      const j = (await r.json())?.response || {};
      if (j.error) { const e = new Error("api"); e.msg = String(j.error).slice(0, 120); throw e; } // 인증키 승인 전 등
      return j;
    }
    finally { clearTimeout(t); }
  };
  try {
    if (a === "libs") {
      const region = String(req.query.region || "").replace(/\D/g, "").slice(0, 2);
      if (!region) return res.status(400).json({ error: "region" });
      const out = [];
      for (let page = 1; page <= 5; page++) {
        const r = await get("libSrch", { region, pageNo: page, pageSize: 500 });
        const libs = (r.libs || []).map((x) => x.lib || x).filter((x) => x?.libCode);
        for (const x of libs) out.push({ code: String(x.libCode), name: String(x.libName || "").slice(0, 60), addr: String(x.address || "").slice(0, 120) });
        if (libs.length < 500) break;
      }
      if (out.length) res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800"); // 빈 답은 기억 안 함
      return res.status(200).json({ libs: out });
    }
    const isbn = String(req.query.isbn || "").replace(/[^0-9Xx]/g, "").slice(0, 13);
    if (!/^(\d{13}|\d{9}[\dXx])$/.test(isbn)) return res.status(400).json({ error: "isbn" });
    if (a === "has") {
      const lib = String(req.query.lib || "").replace(/\D/g, "").slice(0, 12);
      if (!lib) return res.status(400).json({ error: "lib" });
      const r = await get("bookExist", { libCode: lib, isbn13: isbn });
      const x = r.result || {};
      res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=21600");
      return res.status(200).json({ has: x.hasBook === "Y", loan: x.loanAvailable === "Y" });
    }
    if (a === "info") {
      const r = await get("srchDtlList", { isbn13: isbn, loaninfoYN: "N" });
      const d = (r.detail || [])[0]?.book || {};
      res.setHeader("Cache-Control", "public, s-maxage=2592000, stale-while-revalidate=2592000");
      return res.status(200).json({ kdc: String(d.class_no || "").slice(0, 20), kdcName: String(d.class_nm || "").slice(0, 80) });
    }
    return res.status(400).json({ error: "a" });
  } catch (e) {
    return res.status(200).json({ error: "fail", msg: e?.msg || "" });
  }
}
