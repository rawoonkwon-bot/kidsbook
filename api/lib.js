// v504: 도서관에서 빌릴 책 — 도서관 정보나루(data4library.kr) Open API를 우리 서버에서 대신 불러요
// 인증키 LIB_API_KEY는 Vercel 환경변수에만 둬요 (앱에는 안 보임). 같은 질문은 CDN에 기억해 여러 집이 같이 써요.
//   ?a=libs&region=11            → 그 시·도 공공도서관 목록 { libs:[{code,name,addr}] }   (하루 기억)
//   ?a=has&lib=111001&isbn=978…   → 그 도서관에 있는지 · 지금 빌릴 수 있는지 { has, loan } (1시간 기억)
//   ?a=call&lib=111001&isbn=978…  → 그 도서관 청구기호 { list:[{room,sep,cls,book,vol}] } (7일 기억)
//   ?a=info&isbn=978…             → 분류번호(KDC) { kdc, kdcName }                         (30일 기억)
//   ?a=all&lib=111001&isbns=978…,978… → 책 10권까지 한 번에 { books:{ isbn:{ has, loan, list } } } (loan null = 오늘은 모름)
//      청구기호는 21일, 없는 책은 5일, 빌릴 수 있는지는 그날(한국 날짜) 하루 — 우리 DB(lib_ask)에 기억해 모두 같이 써요
import { createHash } from "node:crypto";
const OK_HOST = /^(www\.)?bananabookcode\.com$|^kidsbook[a-z0-9-]*\.vercel\.app$|^localhost$/; // v646: 우리 주소만 (남의 vercel.app 주소는 거절)
const BASE = "https://data4library.kr/api";

const arr = (x) => Array.isArray(x) ? x : x ? [x] : [], tx = (x, n = 30) => typeof x === "string" || typeof x === "number" ? String(x).trim().slice(0, n) : "";
// 정보나루는 완성된 청구기호가 아니라 조각(별치·분류·도서기호·권)으로 줘요
function callsOf(docs) {
  const list = [], seen = new Set();
  for (const d of docs) for (const c0 of arr(d.callNumbers)) for (const c of arr(c0?.callNumber || c0)) {
    const o = { room: tx(c.shelf_loc_name, 40), sep: tx(c.separate_shelf_name) || tx(c.separate_shelf_code), cls: tx(d.class_no, 20), book: tx(c.book_code), vol: tx(d.vol, 20) };
    const k = JSON.stringify(o); if ((o.book || o.room) && !seen.has(k)) { seen.add(k); list.push(o); } // 복본은 한 번만
  }
  return list.slice(0, 8);
}
const homeOf = (u) => { u = tx(u, 200); if (u && !/^https?:\/\//i.test(u)) u = `http://${u}`; try { return u && /\./.test(new URL(u).hostname) ? u : ""; } catch { return ""; } }; // v616: 도서관 누리집 주소
const to13 = (n) => { if (n.length !== 10) return n; const b = `978${n.slice(0, 9)}`; return b + ((10 - [...b].reduce((t, c, i) => t + c * (i % 2 ? 3 : 1), 0) % 10) % 10); };

export default async function handler(req, res) {
  try {
    const ref = req.headers.referer || req.headers.origin || "";
    if (!ref || !OK_HOST.test(new URL(ref).hostname)) return res.status(403).json({ error: "forbidden" }); // v646: 어디서 불렀는지 안 밝히면 거절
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
        for (const x of libs) out.push({ code: String(x.libCode), name: String(x.libName || "").slice(0, 60), addr: String(x.address || "").slice(0, 120), ...(homeOf(x.homepage) ? { url: homeOf(x.homepage) } : {}) });
        if (libs.length < 500) break;
      }
      if (out.length) res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800"); // 빈 답은 기억 안 함
      return res.status(200).json({ libs: out });
    }
    if (a === "all") {
      if (!(req.headers.referer || req.headers.origin)) return res.status(403).json({ error: "forbidden" }); // 우리 앱에서만 (하루 횟수를 아껴요)
      const lib = String(req.query.lib || "").replace(/\D/g, "").slice(0, 12), ask = [...new Set(String(req.query.isbns || "").split(",").filter((x) => /^(97[89]\d{10}|\d{9}[\dXx])$/.test(x)))].slice(0, 10);
      if (!lib || !ask.length) return res.status(400).json({ error: "isbns" });
      const ns = [...new Set(ask.map(to13))], url = (process.env.SUPABASE_URL || "").trim(), pk = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
      const tok = createHash("sha256").update(`kbc-lib|${key}`).digest("hex"); // DB에 적을 수 있는 건 이 서버뿐
      const rpc = async (fn, body) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000); try { const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", signal: ac.signal, headers: { apikey: pk, Authorization: `Bearer ${pk}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("db"); return await r.json(); } finally { clearTimeout(t); } };
      let mem = {}, db = true; try { mem = (await rpc("lib_ask_get", { p_tok: tok, p_lib: lib, p_isbns: ns })) || {}; } catch { db = false; } // DB가 안 되면 기억 없이 바로 물어봐요
      const put = {}, B = {}; let used = 0, msg = "";
      const need = ns.filter((n) => !mem[n]?.fresh), look = [];
      for (let i = 0; i < need.length; i += 5) look.push(need.slice(i, i + 5)); // 한 번에 5권까지 물을 수 있어요
      await Promise.all(look.map(async (g) => {
        try {
          used++; const r = await get("itemSrch", { type: "ALL", libCode: lib, isbn13: g.join(";"), pageNo: 1, pageSize: 100 });
          const docs = arr(r.docs).map((d) => d?.doc || d || {});
          for (const n of g) { const mine = docs.filter((d) => tx(d.isbn13, 13) === n); put[n] = { has: mine.length > 0, list: callsOf(mine) }; }
        } catch (e) { msg = e?.msg || "fail"; }
      }));
      for (const n of ns) { const m = put[n] || mem[n]; B[n] = m ? { has: !!m.has, list: m.list || [], loan: put[n] ? null : mem[n].loan ?? null } : { error: "fail" }; }
      const q = ns.filter((n) => B[n].has && (B[n].loan === null)); let i = 0;
      await Promise.all(Array.from({ length: 4 }, async () => { while (i < q.length) { const n = q[i++]; try { used++; const x = (await get("bookExist", { libCode: lib, isbn13: n })).result || {}; if (x.hasBook === "Y") { B[n].loan = x.loanAvailable === "Y"; put[n] = { ...(put[n] || {}), loan: B[n].loan }; } } catch (e) { msg = e?.msg || "fail"; } } }));
      if (db && (used || Object.keys(put).length)) try { await rpc("lib_ask_put", { p_tok: tok, p_lib: lib, p_rows: Object.entries(put).map(([isbn, v]) => ({ isbn, ...v })), p_used: used }); } catch { /* 기억만 못 함 */ }
      res.setHeader("Cache-Control", "private, no-store");
      return res.status(200).json({ books: Object.fromEntries(ask.map((n) => [n, B[to13(n)]])), ...(msg ? { msg } : {}), used, db });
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
    if (a === "call") { // 청구기호 — 정보나루는 완성된 글자가 아니라 조각(별치·분류·도서기호·권)으로 줘요
      const lib = String(req.query.lib || "").replace(/\D/g, "").slice(0, 12);
      if (!lib) return res.status(400).json({ error: "lib" });
      const r = await get("itemSrch", { type: "ALL", libCode: lib, isbn13: isbn, pageNo: 1, pageSize: 10 });
      const list = callsOf(arr(r.docs).map((d) => d?.doc || d || {}));
      res.setHeader("Cache-Control", list.length ? "public, s-maxage=604800, stale-while-revalidate=2592000" : "public, s-maxage=3600");
      return res.status(200).json({ list });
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
